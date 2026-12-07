import { api } from "./client";
import type { components } from "./api.schema";
import { isUnauthorized, unwrap } from "./types";
import { refreshSession } from "@/lib/auth/client";

export type RankingItem = components["schemas"]["RankingItemResponse"];
export type MyRanking = components["schemas"]["MyRankingResponse"];
export type RankingPeriod = components["schemas"]["RankingPeriod"];
export type Pagination = components["schemas"]["PaginationResponse"];

/** 랭킹 한 페이지. 실패하면 throw. */
export async function fetchRankingPage(
  period: RankingPeriod,
  page: number,
  size = 20,
): Promise<{ items: RankingItem[]; pagination: Pagination }> {
  const { data, response } = await api.GET("/api/v1/rankings", { params: { query: { period, page, size } } });
  if (!data) throw new Error(`GET /api/v1/rankings failed: ${response.status}`);
  return { items: data.data, pagination: data.pagination };
}

/** 내 순위. 401이면 세션을 다시 읽고 undefined, 그 밖의 실패도 undefined. */
export async function fetchMyRanking(period: RankingPeriod): Promise<MyRanking | undefined> {
  try {
    const { data, response } = await api.GET("/api/v1/rankings/me", { params: { query: { period } } });
    if (data) return unwrap(data);
    if (isUnauthorized(response)) {
      await refreshSession();
      return undefined;
    }
    console.error("[ranking] GET /api/v1/rankings/me failed", response.status);
  } catch (e) {
    console.error("[ranking] GET /api/v1/rankings/me failed", e);
  }
  return undefined;
}
