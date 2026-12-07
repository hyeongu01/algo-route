import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { api } from "./client";
import { apiErrorMessage } from "./problems";
import type { Probe } from "@/components/OnboardingClient";

/**
 * 온보딩 질문 문제 (공개, 최대 10개, 쉬운 순).
 * 성공 → cacheLife "hours". 실패(네트워크·비 2xx·API_ORIGIN 없음) → [] 를 짧게(minutes) 캐시. throw 하지 않는다.
 */
export async function getProbes(): Promise<Probe[]> {
  "use cache";
  cacheTag("onboarding-probes");

  try {
    const { data, error, response } = await api.GET("/api/v1/onboarding/probes");
    if (!data) throw new Error(apiErrorMessage(error, response, "GET /api/v1/onboarding/probes"));
    cacheLife("hours");
    return data.data.map((p) => ({
      id: `${p.platform}:${p.externalId}`,
      title: p.title,
      platform: p.platform,
      tags: p.tags.map((t) => t.name),
      url: p.url,
      temperature: p.temperature,
    }));
  } catch (e) {
    console.error(e);
    cacheLife("minutes");
    return [];
  }
}
