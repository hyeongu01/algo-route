"use server";

import { updateTag } from "next/cache";
import { cookies } from "next/headers";
import { cms } from "@/lib/api/client";
import type { CmsPlatform } from "./types";

const CMS_SESSION_COOKIE = "__Host-cms_sid";

/** Server Action은 공개 엔드포인트라 요청의 관리자 세션을 백엔드에 직접 확인한다. */
async function isCmsAdmin(): Promise<boolean> {
  const sid = (await cookies()).get(CMS_SESSION_COOKIE)?.value;
  if (!sid) return false;
  try {
    const { response } = await cms.GET("/cms/v1/auth/me", {
      headers: { Cookie: `${CMS_SESSION_COOKIE}=${sid}` },
      cache: "no-store",
    });
    return response.status === 200;
  } catch (e) {
    console.error("[cms] revalidatePublic: GET /cms/v1/auth/me failed", e);
    return false;
  }
}

/**
 * CMS에서 문제·태그를 바꾼 뒤 공개 화면 캐시를 즉시 만료시킨다.
 * 태그 이름은 `src/lib/api/problems.server.ts`·`src/lib/api/tags.ts`의 `cacheTag`와 같아야 한다.
 * 관리자 세션이 아니면 아무것도 하지 않는다.
 */
export async function revalidatePublic(input: {
  problem?: { platform: CmsPlatform; externalId: string };
  tags?: boolean;
}): Promise<void> {
  if (!(await isCmsAdmin())) return;

  // 태그 이름·문제 정보는 문제 목록에도 나오므로 항상 목록을 만료시킨다.
  updateTag("problems");
  if (input.problem) updateTag(`problem:${input.problem.platform}:${input.problem.externalId}`);
  if (input.tags) updateTag("tags");
}
