"use client";

// 풀이 기록(시도) API 연동. 로그인 시 서버(`my.attempts`, POST .../attempts), 비로그인 시 localStorage(@/lib/records).
// API 응답 ↔ SolveRecord 변환과 요청 body 변환은 이 파일 한 곳에서만 한다.
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { api } from "./client";
import { splitProblemId, type TemperatureVoteValue } from "./problems";
import { invalidateMyRecords } from "./my-records";
import { toDate } from "./types";
import type { components } from "./api.schema";
import { refreshSession, useSession } from "@/lib/auth/client";
import { saveRecord, useAttempts, type SolveRecord } from "@/lib/records";
import { analyze } from "@/lib/solution";
import type { Problem } from "@/lib/types";

export type { SolveRecord };

type Schemas = components["schemas"];
export type AttemptResponse = Schemas["AttemptResponse"];
export type CreateAttemptBody = Schemas["CreateAttemptBody"];

const MAX_SECONDS = 86400;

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
  const seconds = Number.isFinite(r.seconds) ? Math.min(MAX_SECONDS, Math.max(0, Math.round(r.seconds))) : null;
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
}

const LOADING_ENTRY: Entry = { attempts: null, error: false, myVote: null };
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
      setEntry(key, { attempts: [], error: false, myVote: null });
      return;
    }
    try {
      const { data, error, response } = await api.GET("/api/v1/problems/{platform}/{externalId}", {
        params: { path: ids },
      });
      if (data) {
        setEntry(key, { attempts: data.data.my?.attempts ?? [], error: false, myVote: data.data.my?.myVote ?? null });
        return;
      }
      console.error("[attempts] GET problem detail failed", response.status, error);
      setEntry(key, { attempts: entries.get(key)?.attempts ?? null, error: true, myVote: entries.get(key)?.myVote ?? null });
      if (response.status === 401) void refreshSession();
    } catch (e) {
      console.error("[attempts] GET problem detail failed", e);
      setEntry(key, { attempts: entries.get(key)?.attempts ?? null, error: true, myVote: entries.get(key)?.myVote ?? null });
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
