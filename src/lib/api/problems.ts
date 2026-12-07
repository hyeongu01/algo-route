// 문제 API 타입·변환 (브라우저·서버 공용).
// API 응답 → 화면 도메인 타입(Problem) 변환은 toProblem() 한 곳에서만 한다.
import { api } from "./client";
import { toDate } from "./types";
import type { components, operations } from "./api.schema";
import type { Problem } from "@/lib/types";
import { clampTemp, type Temperature } from "@/lib/temperature";

type Schemas = components["schemas"];

export type ProblemListItem = Schemas["ProblemListItemResponse"];
export type ProblemDetail = Schemas["ProblemDetailResponse"];
export type ProblemListQuery = NonNullable<operations["ProblemsController_list"]["parameters"]["query"]>;
export type ApiPlatform = Schemas["Platform"];
export type PaginationResponse = Schemas["PaginationResponse"];
export type TemperatureVoteValue = Schemas["TemperatureVoteValue"];

const PLATFORMS: readonly ApiPlatform[] = ["leetcode", "programmers"];

function isApiPlatform(v: string): v is ApiPlatform {
  return (PLATFORMS as readonly string[]).includes(v);
}

/** 스펙은 0~100 정수지만, 방어적으로 정수·범위를 맞춘다. */
function toTemperature(n: number): Temperature {
  if (!Number.isFinite(n)) return 0;
  return clampTemp(n);
}

/** API 응답 → Problem. `my`가 없으면(비로그인) unsolved/0/"". */
export function toProblem(item: ProblemListItem | ProblemDetail): Problem {
  const my = item.my;
  const lastDate = my?.lastAttemptedAt ? toDate(my.lastAttemptedAt).toISOString().slice(0, 10) : "";
  return {
    id: `${item.platform}:${item.externalId}`,
    platform: item.platform,
    title: item.title,
    url: item.url,
    tags: item.tags.map((t) => t.slug),
    temperature: toTemperature(item.temperature),
    status: my?.status ?? "unsolved",
    attempts: my?.attemptCount ?? 0,
    // firstDate는 API에 없으므로 lastDate와 같게 둔다.
    firstDate: lastDate,
    lastDate,
  };
}

/** "leetcode:move-zeroes" → { platform: "leetcode", externalId: "move-zeroes" }. 알 수 없는 플랫폼·빈 id면 null. */
export function splitProblemId(id: string): { platform: ApiPlatform; externalId: string } | null {
  const i = id.indexOf(":");
  if (i < 0) return null;
  const platform = id.slice(0, i);
  const externalId = id.slice(i + 1);
  if (!isApiPlatform(platform) || !externalId) return null;
  return { platform, externalId };
}

/** 에러 응답 본문(ErrorResponse 등)에서 메시지를 뽑는다. */
export function apiErrorMessage(error: unknown, response: Response | undefined, what: string): string {
  const message =
    error && typeof error === "object" && "message" in error && typeof error.message === "string"
      ? error.message
      : undefined;
  const status = response ? ` ${response.status}` : "";
  return `[problems] ${what} failed${status}${message ? `: ${message}` : ""}`;
}

/**
 * 문제 목록 한 페이지 (브라우저 호출용 — same-origin rewrite로 쿠키가 붙어 `my`가 채워진다).
 * 실패(네트워크·비 2xx) 시 Error를 throw한다.
 */
export async function fetchProblemPage(
  query: ProblemListQuery,
): Promise<{ items: Problem[]; pagination: PaginationResponse; myVotes: Record<string, TemperatureVoteValue> }> {
  const { data, error, response } = await api.GET("/api/v1/problems", { params: { query } });
  if (!data) throw new Error(apiErrorMessage(error, response, "GET /api/v1/problems"));
  const items = data.data.map(toProblem);
  const myVotes: Record<string, TemperatureVoteValue> = {};
  data.data.forEach((d, i) => {
    if (d.my?.myVote) myVotes[items[i].id] = d.my.myVote;
  });
  return { items, pagination: data.pagination, myVotes };
}
