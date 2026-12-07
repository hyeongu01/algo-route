import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { api } from "./client";
import type { Question } from "./board";

/**
 * 홈 "최근 질문" (공개 데이터, 쿠키 없음).
 * 실패(네트워크·비 2xx·API_ORIGIN 없음) → [] (짧게 캐시해 곧 재시도). throw하지 않는다.
 */
export async function getRecentQuestions(size = 4): Promise<Question[]> {
  "use cache";
  cacheTag("questions");

  try {
    const { data, response } = await api.GET("/api/v1/questions", { params: { query: { page: 1, size } } });
    if (!data) throw new Error(`GET /api/v1/questions failed ${response.status}`);
    cacheLife("minutes");
    return data.data;
  } catch (e) {
    console.error("[board] getRecentQuestions failed", e);
    cacheLife("minutes");
    return [];
  }
}
