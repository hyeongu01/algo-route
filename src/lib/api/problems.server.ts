import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { api } from "./client";
import { apiErrorMessage, toProblem, type ApiPlatform } from "./problems";
import type { Problem } from "@/lib/types";
import { TEMP_MIN, TEMP_STEP } from "@/lib/temperature";

// 공개 데이터 전용 서버 캐시. 쿠키를 보내지 않으므로 `my`는 항상 null (status는 "unsolved").

/**
 * 문제 상세 (공개 필드만).
 * - 200 → { apiId, problem, summary, constraints } (cacheLife "hours"). apiId는 API 문제 id(ULID) — `exclude` 등에 쓴다.
 * - 404 → null (cacheLife "minutes": 새로 추가된 문제가 금방 보이도록)
 * - 그 외 실패(네트워크·5xx·API_ORIGIN 없음) → Error throw (캐시되지 않음). 가짜 404를 캐시하지 않기 위함.
 */
export async function getProblemDetail(
  platform: ApiPlatform,
  externalId: string,
): Promise<{ apiId: string; problem: Problem; summary: string | null; constraints: string | null } | null> {
  "use cache";
  cacheTag(`problem:${platform}:${externalId}`);

  const { data, error, response } = await api.GET("/api/v1/problems/{platform}/{externalId}", {
    params: { path: { platform, externalId } },
  });
  if (data) {
    cacheLife("hours");
    const d = data.data;
    return { apiId: d.id, problem: toProblem(d), summary: d.summary, constraints: d.constraints };
  }
  if (response.status === 404) {
    cacheLife("minutes");
    return null;
  }
  throw new Error(apiErrorMessage(error, response, `GET /api/v1/problems/${platform}/${externalId}`));
}

/**
 * 못 풀었을 때 권하는 워밍업: 태그가 하나라도 겹치고 TEMP_STEP(10°) 이상 덜 뜨거운 문제 (자기 자신 제외).
 * 겹치는 태그 수 많은 순 → 온도 높은 순으로 최대 3개.
 * - 더 낮은 온도가 없거나(temperature < 10) tags가 비면 [] (요청하지 않음)
 * - 실패(네트워크·비 2xx·API_ORIGIN 없음) → [] (cacheLife "minutes"로 짧게 캐시해 곧 재시도). throw하지 않는다.
 */
export async function getWarmups(apiId: string, tags: string[], temperature: number): Promise<Problem[]> {
  "use cache";
  cacheTag("problems");

  const max = temperature - TEMP_STEP;
  if (max < TEMP_MIN || tags.length === 0) {
    cacheLife("hours");
    return [];
  }
  try {
    const { data, error, response } = await api.GET("/api/v1/problems", {
      params: {
        query: { tags, tagsMatch: "any", temperatureMax: max, exclude: apiId, sort: "temperature-desc", size: 10 },
      },
    });
    if (!data) throw new Error(apiErrorMessage(error, response, "GET /api/v1/problems (warmups)"));
    cacheLife("hours");
    const overlap = (p: Problem) => p.tags.filter((t) => tags.includes(t)).length;
    return data.data
      .map(toProblem)
      .sort((a, b) => overlap(b) - overlap(a) || b.temperature - a.temperature)
      .slice(0, 3);
  } catch (e) {
    console.error("[problems] getWarmups failed", e);
    cacheLife("minutes");
    return [];
  }
}
