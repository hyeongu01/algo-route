import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { api } from "./client";
import { apiErrorMessage, toProblem, type ApiPlatform } from "./problems";
import type { Problem } from "@/lib/types";

// 공개 데이터 전용 서버 캐시. 쿠키를 보내지 않으므로 `my`는 항상 null (status는 "unsolved").

/**
 * 문제 상세 (공개 필드만).
 * - 200 → { problem, summary, constraints } (cacheLife "hours")
 * - 404 → null (cacheLife "minutes": 새로 추가된 문제가 금방 보이도록)
 * - 그 외 실패(네트워크·5xx·API_ORIGIN 없음) → Error throw (캐시되지 않음). 가짜 404를 캐시하지 않기 위함.
 */
export async function getProblemDetail(
  platform: ApiPlatform,
  externalId: string,
): Promise<{ problem: Problem; summary: string | null; constraints: string | null } | null> {
  "use cache";
  cacheTag(`problem:${platform}:${externalId}`);

  const { data, error, response } = await api.GET("/api/v1/problems/{platform}/{externalId}", {
    params: { path: { platform, externalId } },
  });
  if (data) {
    cacheLife("hours");
    const d = data.data;
    return { problem: toProblem(d), summary: d.summary, constraints: d.constraints };
  }
  if (response.status === 404) {
    cacheLife("minutes");
    return null;
  }
  throw new Error(apiErrorMessage(error, response, `GET /api/v1/problems/${platform}/${externalId}`));
}

/**
 * 워밍업 추천 후보: 맵기 높은 순 최대 100개.
 * 실패(네트워크·비 2xx·API_ORIGIN 없음) → [] 반환 (cacheLife "minutes"로 짧게 캐시해 곧 재시도). throw하지 않는다.
 */
export async function getWarmupCandidates(): Promise<Problem[]> {
  "use cache";
  cacheTag("problems");

  // TODO(BR-2): 맵기 범위·태그 OR 필터가 생기면 교체
  try {
    const { data, error, response } = await api.GET("/api/v1/problems", {
      params: { query: { size: 100, sort: "spice-desc" } },
    });
    if (!data) throw new Error(apiErrorMessage(error, response, "GET /api/v1/problems"));
    cacheLife("hours");
    return data.data.map(toProblem);
  } catch (e) {
    console.error("[problems] getWarmupCandidates failed", e);
    cacheLife("minutes");
    return [];
  }
}
