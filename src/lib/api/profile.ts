import { api } from "./client";
import { refreshSession } from "@/lib/auth/client";

export const NAME_MIN = 2;
export const NAME_MAX = 20;

/** 앞뒤 공백을 지운 이름. 길이가 2~20자가 아니거나 제어 문자가 있으면 null. */
export function normalizeName(raw: string): string | null {
  const name = raw.trim();
  if (name.length < NAME_MIN || name.length > NAME_MAX) return null;
  if (/\p{Cc}/u.test(name)) return null;
  return name;
}

export type UpdateNameResult = { ok: true } | { ok: false; reason: "invalid" | "unauthorized" | "failed" };

/** 표시 이름 변경. 성공하면 세션 스토어를 갱신한다. */
export async function updateDisplayName(name: string): Promise<UpdateNameResult> {
  try {
    const { response } = await api.PATCH("/api/v1/users/me", { body: { name } });
    if (response.ok) {
      await refreshSession();
      return { ok: true };
    }
    if (response.status === 400) return { ok: false, reason: "invalid" };
    if (response.status === 401) {
      await refreshSession();
      return { ok: false, reason: "unauthorized" };
    }
    console.error("[profile] PATCH /api/v1/users/me failed", response.status);
  } catch (e) {
    console.error("[profile] PATCH /api/v1/users/me failed", e);
  }
  return { ok: false, reason: "failed" };
}
