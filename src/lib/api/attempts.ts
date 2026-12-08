"use client";

// 풀이 기록(시도) API 연동. 로그인 시 서버(`my.attempts`·`my.currentAttempt`, POST .../attempts, /attempts/{id}), 비로그인 시 localStorage(@/lib/records).
// API 응답 ↔ SolveRecord·Draft 변환과 요청 body 변환은 이 파일 한 곳에서만 한다.
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { api } from "./client";
import { splitProblemId, type TemperatureVoteValue } from "./problems";
import { invalidateMyRecords } from "./my-records";
import { toDate } from "./types";
import type { components } from "./api.schema";
import { refreshSession, useSession } from "@/lib/auth/client";
import {
  getLocalDraft,
  removeLocalDraft,
  saveRecord,
  setLocalDraft,
  useAttempts,
  useLocalDrafts,
  type Draft,
  type SolveRecord,
} from "@/lib/records";
import { analyze, type Lang } from "@/lib/solution";
import type { Problem } from "@/lib/types";

export type { Draft, SolveRecord };

type Schemas = components["schemas"];
export type AttemptResponse = Schemas["AttemptResponse"];
export type CreateAttemptBody = Schemas["CreateAttemptBody"];
export type CurrentAttemptResponse = Schemas["CurrentAttemptResponse"];
export type UpdateAttemptDraftBody = Schemas["UpdateAttemptDraftBody"];
export type FinishAttemptBody = Schemas["FinishAttemptBody"];

const MAX_SECONDS = 86400;

/** 정수 0~86400 으로 맞춘다. 숫자가 아니면 null. */
function clampSeconds(n: number): number | null {
  return Number.isFinite(n) ? Math.min(MAX_SECONDS, Math.max(0, Math.round(n))) : null;
}

/** 서버의 진행 중 풀이 → Draft. */
export function toDraft(c: CurrentAttemptResponse): Draft {
  return {
    id: c.id,
    lang: c.language,
    code: c.code,
    memo: c.memo,
    seconds: c.seconds,
    startedAt: toDate(c.createdAt).toISOString(),
    savedAt: toDate(c.updatedAt).toISOString(),
  };
}

/** 진행 중 시도가 다른 곳(다른 탭·기기)에서 이미 끝났거나 지워짐 (409 attempt_finished / 404 attempt_not_found). */
export class DraftGoneError extends Error {
  constructor() {
    super("다른 곳에서 이미 끝냈거나 지운 시도예요");
    this.name = "DraftGoneError";
  }
}

/** API 시도 → 화면용 SolveRecord. 분석은 통과했고 시간이 있을 때만 클라이언트에서 계산한다. */
export function toSolveRecord(a: AttemptResponse, problem: Problem): SolveRecord {
  return {
    problemId: problem.id,
    status: a.result,
    lang: a.language,
    memo: a.memo,
    code: a.code,
    seconds: a.seconds ?? 0,
    at: toDate(a.createdAt).toISOString(),
    analysis:
      a.result === "solved" && a.seconds != null
        ? analyze(a.code, a.seconds, problem.temperature, problem.tags, a.language)
        : null,
    blocker: a.blocker ?? undefined,
    id: a.id,
    aiAnalysis: a.aiAnalysis ?? null,
  };
}

/** SolveRecord → 요청 body. blocker는 failed일 때만, seconds는 정수 0~86400. */
function toCreateBody(r: SolveRecord): CreateAttemptBody {
  const seconds = clampSeconds(r.seconds);
  return {
    result: r.status,
    language: r.lang,
    code: r.code,
    memo: r.memo,
    seconds,
    blocker: r.status === "failed" ? (r.blocker ?? null) : null,
  };
}

/** ErrorResponse.error.details(검증 실패면 메시지 배열)를 한 줄로. */
function detailsMessage(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const detail = "error" in error ? (error as { error?: { details?: unknown } }).error?.details : undefined;
  const list = Array.isArray(detail) ? detail : detail && typeof detail === "object" ? Object.values(detail).flat() : [];
  const msgs = list.filter((m): m is string => typeof m === "string");
  if (msgs.length) return msgs.join(", ");
  return "message" in error && typeof error.message === "string" ? error.message : null;
}

const RELOGIN = "다시 로그인해주세요";

// ── 로그인 사용자의 문제별 시도 스토어 ────────────────────────────────
// 같은 화면의 ProblemWorkspace·AttemptHistory가 한 번의 조회 결과를 공유하고,
// 저장 후 다시 조회하면 둘 다 바로 갱신된다. 키는 `${userId}|${problemId}` (계정 전환 시 섞이지 않게).

interface Entry {
  /** null = 아직 받아오지 못함 */
  attempts: AttemptResponse[] | null;
  error: boolean;
  myVote: TemperatureVoteValue | null;
  /** 진행 중인 풀이 (없으면 null) */
  current: CurrentAttemptResponse | null;
}

const LOADING_ENTRY: Entry = { attempts: null, error: false, myVote: null, current: null };
const entries = new Map<string, Entry>();
const inflight = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

function setEntry(key: string, e: Entry) {
  entries.set(key, e);
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** 상세 GET(쿠키 포함)으로 my.attempts를 다시 읽는다. 같은 키의 요청이 진행 중이면 그것을 기다린다. */
function load(key: string, problemId: string): Promise<void> {
  const running = inflight.get(key);
  if (running) return running;
  const ids = splitProblemId(problemId);
  const p = (async () => {
    if (!ids) {
      setEntry(key, { attempts: [], error: false, myVote: null, current: null });
      return;
    }
    try {
      const { data, error, response } = await api.GET("/api/v1/problems/{platform}/{externalId}", {
        params: { path: ids },
      });
      if (data) {
        const my = data.data.my;
        setEntry(key, { attempts: my?.attempts ?? [], error: false, myVote: my?.myVote ?? null, current: my?.currentAttempt ?? null });
        return;
      }
      console.error("[attempts] GET problem detail failed", response.status, error);
      setEntry(key, { ...(entries.get(key) ?? LOADING_ENTRY), error: true });
      if (response.status === 401) void refreshSession();
    } catch (e) {
      console.error("[attempts] GET problem detail failed", e);
      setEntry(key, { ...(entries.get(key) ?? LOADING_ENTRY), error: true });
    }
  })().finally(() => {
    inflight.delete(key);
  });
  inflight.set(key, p);
  return p;
}

/** 시도를 저장하고 서버가 만든 시도를 돌려준다. */
async function post(problemId: string, r: SolveRecord): Promise<AttemptResponse> {
  const ids = splitProblemId(problemId);
  if (!ids) throw new Error("알 수 없는 문제예요");
  let res;
  try {
    res = await api.POST("/api/v1/problems/{platform}/{externalId}/attempts", {
      params: { path: ids },
      body: toCreateBody(r),
    });
  } catch (e) {
    console.error("[attempts] POST attempts failed", e);
    throw new Error("저장하지 못했어요. 네트워크 상태를 확인해주세요.");
  }
  const { data, error, response } = res;
  if (data) return data.data;
  if (response.status === 401) {
    await refreshSession();
    throw new Error(RELOGIN);
  }
  if (response.status === 400) throw new Error(detailsMessage(error) ?? "입력값을 확인해주세요");
  if (response.status === 404) throw new Error("문제를 찾을 수 없어요");
  console.error("[attempts] POST attempts failed", response.status, error);
  throw new Error("저장하지 못했어요. 잠시 후 다시 시도해주세요.");
}

/** 체감 온도 투표 (덮어쓰기). 실패하면 사용자에게 보여줄 메시지를 담은 Error를 throw한다. */
export async function putTemperatureVote(problemId: string, vote: TemperatureVoteValue): Promise<TemperatureVoteValue> {
  const ids = splitProblemId(problemId);
  if (!ids) throw new Error("알 수 없는 문제예요");
  let res;
  try {
    res = await api.PUT("/api/v1/problems/{platform}/{externalId}/temperature-vote", {
      params: { path: ids },
      body: { vote },
    });
  } catch (e) {
    console.error("[attempts] PUT temperature-vote failed", e);
    throw new Error("저장하지 못했어요. 네트워크 상태를 확인해주세요.");
  }
  const { data, error, response } = res;
  if (data) return data.data.vote;
  if (response.status === 401) {
    await refreshSession();
    throw new Error(RELOGIN);
  }
  if (response.status === 403) throw new Error("풀이 기록을 남긴 뒤에 투표할 수 있어요");
  if (response.status === 404) throw new Error("문제를 찾을 수 없어요");
  console.error("[attempts] PUT temperature-vote failed", response.status, error);
  throw new Error("저장하지 못했어요. 잠시 후 다시 시도해주세요.");
}

const EMPTY: SolveRecord[] = [];

export interface ProblemAttempts {
  /** 최신순 */
  attempts: SolveRecord[];
  loading: boolean;
  /** 로그인 상태에서 기록 조회 실패 */
  error: boolean;
  /**
   * 이미 저장한 시도를 같은 `at`으로 다시 save해서 고칠 수 있는지 (localStorage만 가능).
   * 서버에는 수정 API가 없으므로 false면 한 시도는 한 번만 save해야 한다.
   */
  editable: boolean;
  /** 내 체감 온도 투표 (비로그인·미투표면 null) */
  myVote: TemperatureVoteValue | null;
  /**
   * 실패하면 사용자에게 보여줄 메시지를 담은 Error를 throw한다.
   * 저장된 기록을 돌려준다: 로그인이면 서버 시도(`id` 포함), 비로그인이면 넘긴 `r` 그대로.
   */
  save(r: SolveRecord): Promise<SolveRecord>;
  /** 체감 온도 투표. 비로그인이면 Error를 throw한다. */
  vote(v: TemperatureVoteValue): Promise<void>;
}

/** 한 문제의 내 시도 목록과 저장. 로그인: 서버, 비로그인: 이 브라우저(localStorage). */
export function useProblemAttempts(problem: Problem): ProblemAttempts {
  const session = useSession();
  const local = useAttempts(problem.id);
  const userId = session.status === "authenticated" ? session.user.id : null;
  const key = userId ? `${userId}|${problem.id}` : null;

  const entry = useSyncExternalStore(
    subscribe,
    () => (key ? (entries.get(key) ?? LOADING_ENTRY) : LOADING_ENTRY),
    () => LOADING_ENTRY,
  );

  useEffect(() => {
    if (key && !entries.has(key)) void load(key, problem.id);
  }, [key, problem.id]);

  const remote = useMemo(
    () => (key && entry.attempts ? entry.attempts.map((a) => toSolveRecord(a, problem)) : EMPTY),
    [key, entry.attempts, problem],
  );

  const status = session.status;
  const save = useCallback(
    async (r: SolveRecord): Promise<SolveRecord> => {
      if (status === "loading") throw new Error("로그인 상태를 확인하는 중이에요. 잠시 후 다시 시도해주세요.");
      if (!key) {
        saveRecord(r);
        return r;
      }
      const created = await post(problem.id, r);
      // 저장 전에 시작된 조회는 새 기록을 모르므로 끝나길 기다린 뒤 다시 읽는다.
      await inflight.get(key);
      await load(key, problem.id);
      invalidateMyRecords();
      return toSolveRecord(created, problem);
    },
    [status, key, problem],
  );

  const vote = useCallback(
    async (v: TemperatureVoteValue) => {
      if (!key) throw new Error("로그인하면 체감 온도를 남길 수 있어요");
      const saved = await putTemperatureVote(problem.id, v);
      const cur = entries.get(key) ?? LOADING_ENTRY;
      setEntry(key, { ...cur, myVote: saved });
    },
    [key, problem.id],
  );

  if (status === "loading") return { attempts: EMPTY, loading: true, error: false, editable: false, myVote: null, save, vote };
  if (!key) return { attempts: local, loading: false, error: false, editable: true, myVote: null, save, vote };
  return {
    attempts: remote,
    loading: entry.attempts === null && !entry.error,
    error: entry.error,
    editable: false,
    myVote: entry.myVote,
    save,
    vote,
  };
}

// ── 진행 중 시도 (시작·저장·끝내기·버리기) ────────────────────────────

const NETWORK = "저장하지 못했어요. 네트워크 상태를 확인해주세요.";

/** 진행 중 시도 API 실패 응답 → Error. 404/409(지워졌거나 끝남)는 DraftGoneError. */
async function draftFailure(what: string, response: Response, error: unknown): Promise<Error> {
  if (response.status === 401) {
    await refreshSession();
    return new Error(RELOGIN);
  }
  if (response.status === 404 || response.status === 409) return new DraftGoneError();
  if (response.status === 400) return new Error(detailsMessage(error) ?? "입력값을 확인해주세요");
  console.error(`[attempts] ${what} failed`, response.status, error);
  return new Error("저장하지 못했어요. 잠시 후 다시 시도해주세요.");
}

/** 진행 중 풀이를 시작한다 (이미 있으면 그것). created = 새로 만들었는지 (201). */
async function postCurrent(problemId: string): Promise<{ current: CurrentAttemptResponse; created: boolean }> {
  const ids = splitProblemId(problemId);
  if (!ids) throw new Error("알 수 없는 문제예요");
  let res;
  try {
    res = await api.POST("/api/v1/problems/{platform}/{externalId}/attempts/current", { params: { path: ids } });
  } catch (e) {
    console.error("[attempts] POST attempts/current failed", e);
    throw new Error(NETWORK);
  }
  const { data, error, response } = res;
  if (data) return { current: data.data, created: response.status === 201 };
  if (response.status === 404) throw new Error("문제를 찾을 수 없어요");
  throw await draftFailure("POST attempts/current", response, error);
}

async function patchCurrent(id: string, body: UpdateAttemptDraftBody): Promise<CurrentAttemptResponse> {
  let res;
  try {
    res = await api.PATCH("/api/v1/attempts/{id}", { params: { path: { id } }, body });
  } catch (e) {
    console.error("[attempts] PATCH attempts failed", e);
    throw new Error(NETWORK);
  }
  const { data, error, response } = res;
  if (data) return data.data;
  throw await draftFailure("PATCH attempts", response, error);
}

async function postFinish(id: string, body: CreateAttemptBody): Promise<AttemptResponse> {
  let res;
  try {
    // 백엔드 FinishAttemptBody 는 CreateAttemptBody 와 같다. 생성된 스키마에 다른 DTO 의 필드
    // (platform·externalId·easy)가 잘못 섞여 있어 타입만 맞춘다.
    res = await api.POST("/api/v1/attempts/{id}/finish", { params: { path: { id } }, body: body as FinishAttemptBody });
  } catch (e) {
    console.error("[attempts] POST attempts/finish failed", e);
    throw new Error(NETWORK);
  }
  const { data, error, response } = res;
  if (data) return data.data;
  throw await draftFailure("POST attempts/finish", response, error);
}

async function deleteCurrent(id: string): Promise<void> {
  let res;
  try {
    res = await api.DELETE("/api/v1/attempts/{id}", { params: { path: { id } } });
  } catch (e) {
    console.error("[attempts] DELETE attempts failed", e);
    throw new Error("지우지 못했어요. 네트워크 상태를 확인해주세요.");
  }
  const { error, response } = res;
  if (response.ok) return;
  throw await draftFailure("DELETE attempts", response, error);
}

export type DraftPatch = Partial<Pick<Draft, "lang" | "code" | "memo" | "seconds">>;

export interface FinishInput {
  status: "solved" | "failed";
  lang: Lang;
  code: string;
  memo: string;
  seconds: number;
  blocker?: string;
}

export interface CurrentAttemptView {
  status: "loading" | "ready" | "error";
  /** 진행 중인 시도 (없으면 null) */
  draft: Draft | null;
  /** 시작한다. 이미 진행 중이면 그것을 돌려준다. */
  start(): Promise<Draft>;
  /** 진행 중일 때만 저장한다 (보낸 필드만). */
  save(patch: DraftPatch): Promise<void>;
  /** 완료 기록으로 남긴다. 로그인이면 서버 기록(`id` 포함), 비로그인이면 로컬 기록. */
  finish(body: FinishInput): Promise<SolveRecord>;
  /** 진행 중 시도를 버린다. */
  discard(): Promise<void>;
}

const CHECKING = "로그인 상태를 확인하는 중이에요. 잠시 후 다시 시도해주세요.";
const NO_DRAFT = "진행 중인 시도가 없어요";

/**
 * 한 문제의 진행 중 시도. 로그인: 서버(my.currentAttempt, useProblemAttempts 와 같은 문제별 스토어), 비로그인: localStorage.
 * 실패하면 사용자에게 보여줄 메시지를 담은 Error를 throw한다. 다른 곳에서 이미 끝났거나 지운 시도면
 * DraftGoneError를 throw하고 스토어를 다시 읽는다.
 */
export function useCurrentAttempt(problem: Problem): CurrentAttemptView {
  const session = useSession();
  const localDrafts = useLocalDrafts();
  const userId = session.status === "authenticated" ? session.user.id : null;
  const key = userId ? `${userId}|${problem.id}` : null;
  const status = session.status;

  const entry = useSyncExternalStore(
    subscribe,
    () => (key ? (entries.get(key) ?? LOADING_ENTRY) : LOADING_ENTRY),
    () => LOADING_ENTRY,
  );

  useEffect(() => {
    if (key && !entries.has(key)) void load(key, problem.id);
  }, [key, problem.id]);

  const serverCurrent = entry.current;
  const remoteDraft = useMemo(() => (serverCurrent ? toDraft(serverCurrent) : null), [serverCurrent]);
  const localDraft = localDrafts[problem.id] ?? null;

  /** 요청 전에 시작된 조회는 바뀐 내용을 모르므로 끝나길 기다린 뒤 다시 읽는다. */
  const refetch = useCallback(async () => {
    if (!key) return;
    await inflight.get(key);
    await load(key, problem.id);
  }, [key, problem.id]);

  /** 서버 호출을 감싸 DraftGoneError면 문제별 스토어를 다시 읽는다. */
  const guard = useCallback(
    async <T,>(run: () => Promise<T>): Promise<T> => {
      try {
        return await run();
      } catch (e) {
        if (e instanceof DraftGoneError) {
          await refetch();
          invalidateMyRecords();
        }
        throw e;
      }
    },
    [refetch],
  );

  const setCurrent = useCallback(
    (current: CurrentAttemptResponse) => {
      if (!key) return;
      setEntry(key, { ...(entries.get(key) ?? LOADING_ENTRY), current });
    },
    [key],
  );

  const start = useCallback(async (): Promise<Draft> => {
    if (status === "loading") throw new Error(CHECKING);
    if (!key) {
      const existing = getLocalDraft(problem.id);
      if (existing) return existing;
      const now = new Date().toISOString();
      const d: Draft = { id: null, lang: null, code: "", memo: "", seconds: 0, startedAt: now, savedAt: now };
      setLocalDraft(problem.id, d);
      return d;
    }
    const { current, created } = await postCurrent(problem.id);
    setCurrent(current);
    if (created) invalidateMyRecords();
    return toDraft(current);
  }, [status, key, problem.id, setCurrent]);

  const save = useCallback(
    async (patch: DraftPatch): Promise<void> => {
      if (status === "loading") throw new Error(CHECKING);
      if (!key) {
        const existing = getLocalDraft(problem.id);
        if (!existing) throw new Error(NO_DRAFT);
        setLocalDraft(problem.id, { ...existing, ...patch, savedAt: new Date().toISOString() });
        return;
      }
      const id = entries.get(key)?.current?.id;
      if (!id) throw new Error(NO_DRAFT);
      const body: UpdateAttemptDraftBody = {};
      if (patch.lang) body.language = patch.lang;
      if (patch.code !== undefined) body.code = patch.code;
      if (patch.memo !== undefined) body.memo = patch.memo;
      if (patch.seconds !== undefined) {
        const s = clampSeconds(patch.seconds);
        if (s !== null) body.seconds = s;
      }
      const updated = await guard(() => patchCurrent(id, body));
      // 저장하는 사이에 끝내기·버리기로 다른 시도가 되었으면 덮어쓰지 않는다.
      if (entries.get(key)?.current?.id === id) setCurrent(updated);
    },
    [status, key, problem.id, guard, setCurrent],
  );

  const finish = useCallback(
    async (body: FinishInput): Promise<SolveRecord> => {
      if (status === "loading") throw new Error(CHECKING);
      const r: SolveRecord = {
        problemId: problem.id,
        status: body.status,
        lang: body.lang,
        memo: body.memo,
        code: body.code,
        seconds: body.seconds,
        at: new Date().toISOString(),
        analysis: body.status === "solved" ? analyze(body.code, body.seconds, problem.temperature, problem.tags, body.lang) : null,
        blocker: body.status === "failed" ? body.blocker : undefined,
      };
      if (!key) {
        saveRecord(r);
        removeLocalDraft(problem.id);
        return r;
      }
      const id = entries.get(key)?.current?.id;
      if (!id) throw new Error(NO_DRAFT);
      const created = await guard(() => postFinish(id, toCreateBody(r)));
      await refetch();
      invalidateMyRecords();
      return toSolveRecord(created, problem);
    },
    [status, key, problem, guard, refetch],
  );

  const discard = useCallback(async (): Promise<void> => {
    if (status === "loading") throw new Error(CHECKING);
    if (!key) {
      removeLocalDraft(problem.id);
      return;
    }
    const id = entries.get(key)?.current?.id;
    if (!id) return;
    await guard(() => deleteCurrent(id));
    await refetch();
    invalidateMyRecords();
  }, [status, key, problem.id, guard, refetch]);

  if (status === "loading") return { status: "loading", draft: null, start, save, finish, discard };
  if (!key) return { status: "ready", draft: localDraft, start, save, finish, discard };
  return {
    status: entry.error && entry.attempts === null ? "error" : entry.attempts === null ? "loading" : "ready",
    draft: remoteDraft,
    start,
    save,
    finish,
    discard,
  };
}
