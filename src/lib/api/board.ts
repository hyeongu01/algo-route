// 게시판 API 타입·조회·쓰기 (브라우저 전용: same-origin rewrite로 세션 쿠키가 붙는다).
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./client";
import { toDate, type ApiErrorResponse, type DateResponse } from "./types";
import { splitProblemId, type PaginationResponse } from "./problems";
import type { components } from "./api.schema";
import { refreshSession } from "@/lib/auth/client";

type Schemas = components["schemas"];

export type Question = Schemas["BoardQuestionResponse"];
export type QuestionDetail = Schemas["BoardQuestionDetailResponse"];
export type Answer = Schemas["BoardAnswerResponse"];
export type CreateQuestionBody = Schemas["CreateBoardQuestionBody"];
export type UpdateQuestionBody = Schemas["UpdateBoardQuestionBody"];
export type CreateAnswerBody = Schemas["CreateBoardAnswerBody"];
export type UpdateAnswerBody = Schemas["UpdateBoardAnswerBody"];

export class BoardError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "BoardError";
    this.status = status;
    this.code = code;
  }
}

/** 상태코드·error.code 로 사용자 문구를 고른다 (서버 message 는 쓰지 않는다). */
export function boardErrorMessage(status: number, code?: string, details?: string[]): string {
  if (status === 401) return "로그인이 필요해요";
  if (status === 403 && code === "no_attempts") return "이 문제의 풀이 기록이 있어야 글을 쓸 수 있어요";
  if (status === 403 && code === "not_author") return "내가 쓴 글만 고칠 수 있어요";
  if (status === 409 && code === "post_deleted") return "삭제된 글이에요";
  if (status === 400 && code === "answer_not_in_question") return "이 질문의 답변이 아니에요";
  if (status === 400) return details && details.length > 0 ? details.join("\n") : "입력을 확인해주세요";
  if (status === 404) return "글을 찾을 수 없어요 (삭제되었을 수 있어요)";
  return "잠시 후 다시 시도해주세요";
}

async function toBoardError(error: unknown, response: Response | undefined): Promise<BoardError> {
  const status = response?.status ?? 0;
  const e = (error && typeof error === "object" ? error : {}) as Partial<ApiErrorResponse>;
  if (status === 401) await refreshSession().catch(() => {});
  const d = e.error?.details;
  const details = Array.isArray(d) ? d.filter((x): x is string => typeof x === "string") : undefined;
  return new BoardError(boardErrorMessage(status, e.error?.code, details), status, e.error?.code);
}

/** 네트워크 실패 등 fetch 자체가 던진 예외를 BoardError 로 바꾼다. */
async function call<T>(fn: () => Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T | undefined> {
  let r;
  try {
    r = await fn();
  } catch {
    throw new BoardError(boardErrorMessage(0), 0);
  }
  if (!r.response.ok) throw await toBoardError(r.error, r.response);
  return r.data;
}

function pathOf(problemId: string) {
  const p = splitProblemId(problemId);
  if (!p) throw new BoardError("잘못된 문제 id", 400);
  return p;
}

export function formatBoardDate(d: DateResponse): string {
  return toDate(d).toISOString().slice(0, 10);
}

// ── 조회 ──

export async function fetchProblemQuestions(
  problemId: string,
  page: number,
  size = 20,
): Promise<{ items: Question[]; pagination: PaginationResponse }> {
  const { platform, externalId } = pathOf(problemId);
  const data = await call(() =>
    api.GET("/api/v1/problems/{platform}/{externalId}/questions", {
      params: { path: { platform, externalId }, query: { page, size } },
    }),
  );
  if (!data) throw new BoardError(boardErrorMessage(0), 0);
  return { items: data.data, pagination: data.pagination };
}

export async function fetchQuestion(id: string): Promise<QuestionDetail> {
  const data = await call(() => api.GET("/api/v1/questions/{id}", { params: { path: { id } } }));
  if (!data) throw new BoardError(boardErrorMessage(0), 0);
  return data.data;
}

// ── 쓰기 ──

export async function createQuestion(problemId: string, body: CreateQuestionBody): Promise<Question> {
  const { platform, externalId } = pathOf(problemId);
  const data = await call(() =>
    api.POST("/api/v1/problems/{platform}/{externalId}/questions", {
      params: { path: { platform, externalId } },
      body,
    }),
  );
  if (!data) throw new BoardError(boardErrorMessage(0), 0);
  return data.data;
}

export async function updateQuestion(id: string, body: UpdateQuestionBody): Promise<Question> {
  const data = await call(() => api.PATCH("/api/v1/questions/{id}", { params: { path: { id } }, body }));
  if (!data) throw new BoardError(boardErrorMessage(0), 0);
  return data.data;
}

/** 204 — 본문 없음. */
export async function deleteQuestion(id: string): Promise<void> {
  await call(() => api.DELETE("/api/v1/questions/{id}", { params: { path: { id } } }));
}

export async function createAnswer(questionId: string, body: CreateAnswerBody): Promise<Answer> {
  const data = await call(() =>
    api.POST("/api/v1/questions/{id}/answers", { params: { path: { id: questionId } }, body }),
  );
  if (!data) throw new BoardError(boardErrorMessage(0), 0);
  return data.data;
}

export async function updateAnswer(id: string, body: UpdateAnswerBody): Promise<Answer> {
  const data = await call(() => api.PATCH("/api/v1/answers/{id}", { params: { path: { id } }, body }));
  if (!data) throw new BoardError(boardErrorMessage(0), 0);
  return data.data;
}

/** 204 — 본문 없음. */
export async function deleteAnswer(id: string): Promise<void> {
  await call(() => api.DELETE("/api/v1/answers/{id}", { params: { path: { id } } }));
}

/** `answerId: null` 은 채택 취소. */
export async function acceptAnswer(questionId: string, answerId: string | null): Promise<void> {
  await call(() =>
    api.PUT("/api/v1/questions/{id}/accepted", { params: { path: { id: questionId } }, body: { answerId } }),
  );
}

// ── 훅 ──

export function useProblemQuestions(problemId: string) {
  const [items, setItems] = useState<Question[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const load = useCallback(
    async (target: number) => {
      const my = ++seq.current;
      setLoading(true);
      setError(null);
      try {
        const r = await fetchProblemQuestions(problemId, target);
        if (my !== seq.current) return;
        setItems((prev) => (target === 1 ? r.items : [...prev, ...r.items]));
        setTotal(r.pagination.total);
        setTotalPages(r.pagination.totalPages);
        setPage(target);
      } catch (e) {
        if (my !== seq.current) return;
        setError(e instanceof Error ? e.message : "질문을 불러오지 못했어요");
      } finally {
        if (my === seq.current) setLoading(false);
      }
    },
    [problemId],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 마운트/문제 변경 시 1페이지 조회
    void load(1);
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- 카운터(DOM 노드 아님): 진행 중 요청 무효화
      seq.current++;
    };
  }, [load]);

  const loadMore = useCallback(() => load(page + 1), [load, page]);
  const reload = useCallback(() => load(1), [load]);
  return { items, total, loading, error, hasMore: page < totalPages, loadMore, reload };
}

/** 문제의 질문 수 (`size=1` 요청의 pagination.total). 로딩 중·실패 시 null. */
export function useQuestionCount(problemId: string): number | null {
  const [state, setState] = useState<{ id: string; total: number } | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetchProblemQuestions(problemId, 1, 1)
      .then((r) => {
        if (!cancelled) setState({ id: problemId, total: r.pagination.total });
      })
      .catch(() => {
        if (!cancelled) setState(null);
      });
    return () => {
      cancelled = true;
    };
  }, [problemId]);
  return state && state.id === problemId ? state.total : null;
}
