"use client";

// 내 풀이 기록·통계·문제 카탈로그 스토어 (로그인 사용자의 서버 데이터).
// 모듈 수준 스토어(useSyncExternalStore)로 여러 화면이 한 번의 조회 결과를 공유한다.
// 키에 userId를 넣어 계정이 바뀌어도 섞이지 않게 한다. 저장·투표 후 invalidateMyRecords()로 버린다.
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { api } from "./client";
import { apiErrorMessage, fetchProblemPage, toProblem, type PaginationResponse } from "./problems";
import { toSolveRecord } from "./attempts";
import { toDate } from "./types";
import type { components, operations } from "./api.schema";
import { refreshSession, useSession } from "@/lib/auth/client";
import type { SolveRecord } from "@/lib/records";
import type { Problem } from "@/lib/types";

type Schemas = components["schemas"];
export type MyProblemItem = Schemas["MyProblemItemResponse"];
export type MyStats = Schemas["MyStatsResponse"];
export type TopicStat = Schemas["TopicStatResponse"];
export type MyProblemsQuery = NonNullable<operations["MyRecordsController_listProblems"]["parameters"]["query"]>;

const MAX_PAGES = 20;
const PAGE_SIZE = 100;
const HEATMAP_WEEKS = 26;

// ── 도메인 변환 (이 파일 한 곳에서만) ─────────────────────────────

/** epoch 밀리초 → KST 날짜 `YYYY-MM-DD` (서버와 같은 기준). */
export function kstDay(utc: number): string {
  return new Date(utc + 9 * 3600_000).toISOString().slice(0, 10);
}

export function kstToday(): string {
  return kstDay(Date.now());
}

/** 내 기록 항목 → 화면용 Problem + 대표 기록. firstDate/lastDate 는 KST 날짜. */
export function toMyProblem(item: MyProblemItem): { problem: Problem; record: SolveRecord } {
  const r = item.record;
  const problem: Problem = {
    ...toProblem(item),
    firstDate: kstDay((r.firstSolvedAt ?? r.firstAttemptedAt).utc),
    lastDate: kstDay(r.lastAttempt.createdAt.utc),
  };
  return { problem, record: toSolveRecord(r.lastAttempt, problem) };
}

/** 카탈로그의 같은 id 를 내 기록 쪽 Problem 으로 바꾼다 (카탈로그의 날짜는 UTC 라 쓰지 않는다). */
export function mergeCatalog(catalog: Problem[], mine: Problem[]): Problem[] {
  const byId = new Map(mine.map((p) => [p.id, p]));
  return catalog.map((p) => byId.get(p.id) ?? p);
}

// ── 조회 ────────────────────────────────────────────────────────────

/** 내 기록 한 페이지. 실패 시 Error throw (401 이면 세션을 다시 읽는다). */
export async function fetchMyProblems(
  query: MyProblemsQuery,
): Promise<{ items: { problem: Problem; record: SolveRecord }[]; pagination: PaginationResponse }> {
  const { data, error, response } = await api.GET("/api/v1/users/me/problems", { params: { query } });
  if (!data) {
    if (response?.status === 401) await refreshSession();
    throw new Error(apiErrorMessage(error, response, "GET /api/v1/users/me/problems"));
  }
  return { items: data.data.map(toMyProblem), pagination: data.pagination };
}

async function fetchMyStats(): Promise<MyStats> {
  const { data, error, response } = await api.GET("/api/v1/users/me/stats", {
    params: { query: { heatmapWeeks: HEATMAP_WEEKS } },
  });
  if (!data) {
    if (response?.status === 401) await refreshSession();
    throw new Error(apiErrorMessage(error, response, "GET /api/v1/users/me/stats"));
  }
  return data.data;
}

export interface TagLevel {
  slug: string;
  name: string;
  level: number;
  lastSolvedAt: Date | null;
}

function toTagLevel(r: Schemas["TagLevelResponse"]): TagLevel {
  return { slug: r.slug, name: r.name, level: r.level, lastSolvedAt: r.lastSolvedAt ? toDate(r.lastSolvedAt) : null };
}

async function fetchMyTagLevels(): Promise<TagLevel[]> {
  const { data, error, response } = await api.GET("/api/v1/users/me/tag-levels");
  if (!data) {
    if (response?.status === 401) await refreshSession();
    throw new Error(apiErrorMessage(error, response, "GET /api/v1/users/me/tag-levels"));
  }
  return data.data.map(toTagLevel);
}

/** 첫 페이지부터 totalPages 까지 이어 받는다 (최대 20페이지). */
async function fetchAll<T>(page: (n: number) => Promise<{ items: T[]; pagination: PaginationResponse }>): Promise<T[]> {
  const all: T[] = [];
  for (let n = 1; n <= MAX_PAGES; n++) {
    const res = await page(n);
    all.push(...res.items);
    if (n >= res.pagination.totalPages) return all;
  }
  console.warn(`[my-records] more than ${MAX_PAGES} pages; truncated`);
  return all;
}

// ── 스토어 ──────────────────────────────────────────────────────────

type Slot = { status: "ready"; data: unknown } | { status: "error" };
const LOADING = { status: "loading" } as const;
type SlotState = Slot | typeof LOADING;

const slots = new Map<string, Slot>();
const inflight = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();
let generation = 0;

function notify() {
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function load(key: string, loader: () => Promise<unknown>): Promise<void> {
  const running = inflight.get(key);
  if (running) return running;
  const gen = generation;
  const p = (async () => {
    let slot: Slot;
    try {
      slot = { status: "ready", data: await loader() };
    } catch (e) {
      console.error("[my-records] load failed", key, e);
      slot = { status: "error" };
    }
    if (gen !== generation) {
      // 조회 중에 무효화됨 — 결과를 버리고 다시 받는다.
      inflight.delete(key);
      await load(key, loader);
      return;
    }
    slots.set(key, slot);
    notify();
  })().finally(() => {
    if (inflight.get(key) === p) inflight.delete(key);
  });
  inflight.set(key, p);
  return p;
}

/** 모든 내 기록·통계·태그 레벨·카탈로그를 버리고 구독 중인 화면이 다시 받게 한다 (풀이 저장 후 등). */
export function invalidateMyRecords() {
  generation++;
  slots.clear();
  notify();
}

type View<T> = { status: "loading" | "ready" | "error"; data: T | null; reload(): void };

function useSlot<T>(key: string | null, loader: () => Promise<T>): View<T> {
  const state = useSyncExternalStore<SlotState>(
    subscribe,
    () => (key ? (slots.get(key) ?? LOADING) : LOADING),
    () => LOADING,
  );
  const loaderRef = useRef(loader);
  useEffect(() => {
    loaderRef.current = loader;
  });
  useEffect(() => {
    if (key && !slots.has(key)) void load(key, () => loaderRef.current());
  }, [key, state]);
  const reload = useCallback(() => {
    if (!key) return;
    slots.delete(key);
    notify();
    void load(key, () => loaderRef.current());
  }, [key]);
  return {
    status: state.status,
    data: state.status === "ready" ? (state.data as T) : null,
    reload,
  };
}

// ── 훅 ──────────────────────────────────────────────────────────────

const EMPTY_PROBLEMS: Problem[] = [];
const EMPTY_RECORDS: Record<string, SolveRecord> = {};

function useUserId(): { loading: boolean; userId: string | null } {
  const session = useSession();
  return {
    loading: session.status === "loading",
    userId: session.status === "authenticated" ? session.user.id : null,
  };
}

interface MyRecordsData {
  problems: Problem[];
  records: Record<string, SolveRecord>;
}

export interface MyRecords {
  status: "loading" | "anonymous" | "ready" | "error";
  /** 최근 시도순 (서버 순서 그대로) */
  problems: Problem[];
  /** problemId → 대표 기록 */
  records: Record<string, SolveRecord>;
  reload(): void;
}

const loadAllMine = async (): Promise<MyRecordsData> => {
  const items = await fetchAll((page) => fetchMyProblems({ size: PAGE_SIZE, page }));
  return {
    problems: items.map((i) => i.problem),
    records: Object.fromEntries(items.map((i) => [i.problem.id, i.record])),
  };
};

/** 로그인 사용자의 내 풀이 전체. 비로그인이면 요청하지 않는다. */
export function useMyRecords(): MyRecords {
  const { loading, userId } = useUserId();
  const v = useSlot(userId ? `records|${userId}` : null, loadAllMine);
  if (loading) return { status: "loading", problems: EMPTY_PROBLEMS, records: EMPTY_RECORDS, reload: v.reload };
  if (!userId) return { status: "anonymous", problems: EMPTY_PROBLEMS, records: EMPTY_RECORDS, reload: v.reload };
  return {
    status: v.status,
    problems: v.data?.problems ?? EMPTY_PROBLEMS,
    records: v.data?.records ?? EMPTY_RECORDS,
    reload: v.reload,
  };
}

export interface MyStatsView {
  status: "loading" | "anonymous" | "ready" | "error";
  stats: MyStats | null;
  reload(): void;
}

/** 로그인 사용자의 통계. 비로그인이면 요청하지 않는다. */
export function useMyStats(): MyStatsView {
  const { loading, userId } = useUserId();
  const v = useSlot(userId ? `stats|${userId}` : null, fetchMyStats);
  if (loading) return { status: "loading", stats: null, reload: v.reload };
  if (!userId) return { status: "anonymous", stats: null, reload: v.reload };
  return { status: v.status, stats: v.data, reload: v.reload };
}

export interface MyTagLevelsView {
  status: "loading" | "ready" | "error" | "anonymous";
  levels: TagLevel[] | null;
  bySlug: Record<string, TagLevel>;
  reload(): void;
}

const EMPTY_BY_SLUG: Record<string, TagLevel> = {};

/** 로그인 사용자의 태그별 레벨 (전체 태그). 비로그인이면 요청하지 않는다. */
export function useMyTagLevels(): MyTagLevelsView {
  const { loading, userId } = useUserId();
  const v = useSlot(userId ? `tagLevels|${userId}` : null, fetchMyTagLevels);
  const levels = v.data;
  const bySlug = useMemo(
    () => (levels ? Object.fromEntries(levels.map((l) => [l.slug, l])) : EMPTY_BY_SLUG),
    [levels],
  );
  if (loading) return { status: "loading", levels: null, bySlug: EMPTY_BY_SLUG, reload: v.reload };
  if (!userId) return { status: "anonymous", levels: null, bySlug: EMPTY_BY_SLUG, reload: v.reload };
  return { status: v.status, levels, bySlug, reload: v.reload };
}

export interface Catalog {
  status: "loading" | "ready" | "error";
  problems: Problem[];
  reload(): void;
}

const loadCatalog = () =>
  fetchAll((page) => fetchProblemPage({ size: PAGE_SIZE, sort: "title", page }));

/** 문제 카탈로그 전체. 로그인 여부와 상관없이 부른다 (로그인이면 `my` 가 채워진다). */
export function useCatalog(): Catalog {
  const { loading, userId } = useUserId();
  const v = useSlot(loading ? null : `catalog|${userId ?? "anon"}`, loadCatalog);
  return { status: v.status, problems: v.data ?? EMPTY_PROBLEMS, reload: v.reload };
}

export interface RecentSolved {
  status: "loading" | "anonymous" | "ready" | "error";
  problems: Problem[];
  reload(): void;
}

/** 최근에 처음 푼 문제 n개 (로그인 전용). */
export function useRecentSolved(n = 6): RecentSolved {
  const { loading, userId } = useUserId();
  const v = useSlot(userId ? `recent|${userId}|${n}` : null, async () => {
    const res = await fetchMyProblems({ status: "solved", sort: "firstSolvedAt", size: n });
    return res.items.map((i) => i.problem);
  });
  if (loading) return { status: "loading", problems: EMPTY_PROBLEMS, reload: v.reload };
  if (!userId) return { status: "anonymous", problems: EMPTY_PROBLEMS, reload: v.reload };
  return { status: v.status, problems: v.data ?? EMPTY_PROBLEMS, reload: v.reload };
}
