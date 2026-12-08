"use client";

// AI 기능(풀이 분석·문제 추천·사용량) API 연동. 호출·변환·에러 문구는 이 파일 한 곳에서만 한다.
// AI POST 는 하루 한도를 1회 쓰므로 절대 자동으로 부르지 않는다 (사용자 클릭으로만).
// 사용량(GET quota)만 로그인 상태에서 마운트 시 조회한다 (차감 없음).
// 분석 결과는 모듈 메모리(Map)에만 둔다 (localStorage 에 저장하지 않는다).
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { api } from "./client";
import { toProblem } from "./problems";
import type { Problem } from "@/lib/types";
import type { components } from "./api.schema";
import { refreshSession, useSession } from "@/lib/auth/client";

type Schemas = components["schemas"];

export type AiQuota = Schemas["AiQuotaResponse"];
export type AiAnalysis = Schemas["AnalysisResponse"];
export interface AiRecommendation {
  problem: Problem;
  reason: string;
}
export type AiFeature = "analysis" | "recommend";

const QUOTA_EXCEEDED = "AI_QUOTA_EXCEEDED";
const ATTEMPT_NOT_FOUND = "attempt_not_found";

// ── 에러 ────────────────────────────────────────────────────────────

export class AiError extends Error {
  /** HTTP 상태. 네트워크 실패 등 fetch 자체 예외는 0 */
  status: number;
  code?: string;
  /** 429 한도 초과일 때 한도가 초기화되는 시각 (응답에 있을 때만) */
  resetAt?: Date;
  constructor(message: string, status: number, code?: string, resetAt?: Date) {
    super(message);
    this.name = "AiError";
    this.status = status;
    this.code = code;
    this.resetAt = resetAt;
  }
}

/** 한도 초기화 시각을 KST 기준 "오전 9시" 형식으로. */
export function formatResetTime(d: Date): string {
  return d.toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour: "numeric" });
}

const FEATURE_LABEL: Record<AiFeature, string> = { analysis: "분석", recommend: "추천" };

/** 상태코드·error.code 로 사용자 문구를 고른다 (서버 message 는 쓰지 않는다). */
export function aiErrorMessage(feature: AiFeature, status: number, code?: string, resetAt?: Date): string {
  const label = FEATURE_LABEL[feature];
  if (status === 429 || code === QUOTA_EXCEEDED) {
    const base = `오늘 AI ${label} 한도를 다 썼어요`;
    return resetAt ? `${base} · ${formatResetTime(resetAt)}에 다시 쓸 수 있어요` : base;
  }
  if (status === 401) return "다시 로그인해주세요";
  if (status === 404 && code === ATTEMPT_NOT_FOUND) return "이 풀이를 찾을 수 없어요 (삭제되었거나 내 기록이 아니에요)";
  return `AI ${label}을 받지 못했어요. 잠시 후 다시 시도해주세요`;
}

/** 실패 응답을 AiError 로. 401 이면 세션을 다시 읽는다. */
export async function toAiError(feature: AiFeature, error: unknown, response: Response | undefined): Promise<AiError> {
  const status = response?.status ?? 0;
  const detail =
    error && typeof error === "object" && "error" in error
      ? (error as { error?: { code?: unknown; details?: unknown } }).error
      : undefined;
  const code = typeof detail?.code === "string" ? detail.code : undefined;
  let resetAt: Date | undefined;
  if (status === 429) {
    const d = detail?.details;
    if (d && typeof d === "object" && !Array.isArray(d)) {
      const at = (d as { resetAt?: unknown }).resetAt;
      if (typeof at === "number" && Number.isFinite(at)) resetAt = new Date(at);
    }
  }
  if (status === 401) await refreshSession().catch(() => {});
  if (status !== 401 && status !== 429) console.error(`[ai] ${feature} failed`, status, error);
  return new AiError(aiErrorMessage(feature, status, code, resetAt), status, code, resetAt);
}

/** fetch 자체 예외(네트워크 실패)는 status 0 의 AiError 로 바꾼다. */
async function call<T>(
  feature: AiFeature,
  fn: () => Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  let r;
  try {
    r = await fn();
  } catch (e) {
    console.error(`[ai] ${feature} request failed`, e);
    throw new AiError(aiErrorMessage(feature, 0), 0);
  }
  if (r.data === undefined || !r.response.ok) {
    if (r.response.status === 429) invalidateAiQuota();
    throw await toAiError(feature, r.error, r.response);
  }
  return r.data;
}

// ── 호출 ────────────────────────────────────────────────────────────

/** 내 AI 사용량 (차감 없음). 실패 시 AiError throw. */
export async function fetchAiQuota(): Promise<AiQuota> {
  let r;
  try {
    r = await api.GET("/api/v1/ai/quota");
  } catch (e) {
    console.error("[ai] GET quota failed", e);
    throw new AiError("AI 사용량을 불러오지 못했어요", 0);
  }
  const { data, error, response } = r;
  if (data) return data.data;
  if (response.status === 401) await refreshSession().catch(() => {});
  else console.error("[ai] GET quota failed", response.status, error);
  throw new AiError(
    response.status === 401 ? "다시 로그인해주세요" : "AI 사용량을 불러오지 못했어요",
    response.status,
  );
}

/** 풀이 분석 (하루 한도 1회 차감). 실패 시 AiError throw. */
export async function requestAnalysis(recordId: string): Promise<AiAnalysis> {
  const body = await call("analysis", () => api.POST("/api/v1/ai/analyses", { body: { recordId } }));
  invalidateAiQuota();
  return body.data;
}

/** 문제 추천 (하루 한도 1회 차감). 실패 시 AiError throw. */
export async function requestRecommendations(count = 3): Promise<AiRecommendation[]> {
  const body = await call("recommend", () => api.POST("/api/v1/ai/recommendations", { body: { count } }));
  invalidateAiQuota();
  return body.data.recommendations.map((r) => ({ problem: toProblem({ ...r.problem, my: null }), reason: r.reason }));
}

// ── 사용량 스토어 ───────────────────────────────────────────────────
// 키는 userId. 무효화하면 이전 값을 보여준 채로 다시 받아 바꿔 끼운다.

type QuotaSlot = { status: "ready"; quota: AiQuota } | { status: "error" };

const quotaSlots = new Map<string, QuotaSlot>();
const quotaInflight = new Map<string, Promise<void>>();
const quotaStale = new Set<string>();
const listeners = new Set<() => void>();

function notify() {
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function loadQuota(userId: string): Promise<void> {
  const running = quotaInflight.get(userId);
  if (running) {
    // 진행 중인 조회는 무효화 이전 값일 수 있으니 끝난 뒤 한 번 더 받는다.
    quotaStale.add(userId);
    return running;
  }
  quotaStale.delete(userId);
  const p = (async () => {
    let slot: QuotaSlot;
    try {
      slot = { status: "ready", quota: await fetchAiQuota() };
    } catch {
      const prev = quotaSlots.get(userId);
      slot = prev?.status === "ready" ? prev : { status: "error" };
    }
    quotaSlots.set(userId, slot);
    notify();
  })().finally(() => {
    quotaInflight.delete(userId);
    if (quotaStale.has(userId)) void loadQuota(userId);
  });
  quotaInflight.set(userId, p);
  return p;
}

/** 사용량을 다시 받는다 (분석·추천 성공 또는 429 후). 구독 중인 화면은 새 값으로 바뀐다. */
export function invalidateAiQuota() {
  for (const userId of quotaSlots.keys()) void loadQuota(userId);
  for (const userId of quotaInflight.keys()) quotaStale.add(userId);
}

export interface AiQuotaView {
  status: "loading" | "ready" | "error" | "anonymous";
  quota: AiQuota | null;
  reload: () => void;
}

const QUOTA_LOADING = { status: "loading" } as const;

/** 내 AI 사용량. 로그인 상태에서만 조회한다. */
export function useAiQuota(): AiQuotaView {
  const session = useSession();
  const userId = session.status === "authenticated" ? session.user.id : null;
  const slot = useSyncExternalStore<QuotaSlot | typeof QUOTA_LOADING>(
    subscribe,
    () => (userId ? (quotaSlots.get(userId) ?? QUOTA_LOADING) : QUOTA_LOADING),
    () => QUOTA_LOADING,
  );

  useEffect(() => {
    if (userId && !quotaSlots.has(userId)) void loadQuota(userId);
  }, [userId]);

  const reload = useCallback(() => {
    if (!userId) return;
    quotaSlots.delete(userId);
    notify();
    void loadQuota(userId);
  }, [userId]);

  if (session.status === "loading") return { status: "loading", quota: null, reload };
  if (!userId) return { status: "anonymous", quota: null, reload };
  if (slot.status === "ready") return { status: "ready", quota: slot.quota, reload };
  return { status: slot.status, quota: null, reload };
}

// ── 분석 캐시 ───────────────────────────────────────────────────────
// 키는 `${userId}|${recordId}`. 결과·에러·진행 상태를 메모리에만 둔다.

interface AnalysisEntry {
  analysis: AiAnalysis | null;
  pending: boolean;
  error: AiError | null;
}

const EMPTY_ANALYSIS: AnalysisEntry = { analysis: null, pending: false, error: null };
const analyses = new Map<string, AnalysisEntry>();

function setAnalysis(key: string, e: AnalysisEntry) {
  analyses.set(key, e);
  notify();
}

export interface AiAnalysisView {
  analysis: AiAnalysis | null;
  pending: boolean;
  error: AiError | null;
  /** 분석 요청 (한도 1회 차감). 진행 중이거나 결과가 있으면, 또는 recordId 가 없거나 비로그인이면 아무것도 안 한다. */
  run: () => void;
}

/** 한 시도의 AI 분석. 자동으로 요청하지 않는다 (`run()` 을 불러야 한다). */
export function useAiAnalysis(recordId: string | undefined, initial?: AiAnalysis | null): AiAnalysisView {
  const session = useSession();
  const userId = session.status === "authenticated" ? session.user.id : null;
  const key = userId && recordId ? `${userId}|${recordId}` : null;
  const entry = useSyncExternalStore(
    subscribe,
    () => (key ? (analyses.get(key) ?? EMPTY_ANALYSIS) : EMPTY_ANALYSIS),
    () => EMPTY_ANALYSIS,
  );

  const run = useCallback(() => {
    if (!key || !recordId) return;
    const cur = analyses.get(key);
    if (cur?.pending || cur?.analysis || initial) return;
    setAnalysis(key, { analysis: null, pending: true, error: null });
    requestAnalysis(recordId).then(
      (analysis) => setAnalysis(key, { analysis, pending: false, error: null }),
      (e: unknown) =>
        setAnalysis(key, {
          analysis: null,
          pending: false,
          error: e instanceof AiError ? e : new AiError(aiErrorMessage("analysis", 0), 0),
        }),
    );
  }, [key, recordId, initial]);

  return { analysis: entry.analysis ?? initial ?? null, pending: entry.pending, error: entry.error, run };
}
