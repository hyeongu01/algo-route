import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { api } from "./client";
import type { components } from "./api.schema";

// 클라이언트 컴포넌트에서는 `import type { Tag } from "@/lib/api/tags"`로만 가져온다 (server-only).
// 표시 이름 컨텍스트는 ./tags.client.tsx.
export type Tag = components["schemas"]["TagWithCountResponse"];

/**
 * 전체 태그 (이름순). 서버 전용.
 * 실패(네트워크·비 2xx·API_ORIGIN 없음) → [] 반환 (cacheLife "minutes"로 짧게 캐시해 곧 재시도). throw하지 않으므로
 * 빌드 때 백엔드가 꺼져 있어도 prerender가 깨지지 않는다.
 */
export async function getTags(): Promise<Tag[]> {
  "use cache";
  cacheTag("tags");

  try {
    const { data, response } = await api.GET("/api/v1/tags");
    if (!data) throw new Error(`[tags] GET /api/v1/tags failed ${response.status}`);
    cacheLife("hours");
    return data.data;
  } catch (e) {
    console.error("[tags] getTags failed", e);
    cacheLife("minutes");
    return [];
  }
}
