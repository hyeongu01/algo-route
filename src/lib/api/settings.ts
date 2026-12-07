import { api } from "./client";
import type { components } from "./api.schema";
import { splitProblemId } from "./problems";
import { toDate, unwrap } from "./types";
import type { Onboarding } from "@/lib/onboarding";
import type { ProbeAnswer } from "@/lib/initial-temperature";

type Schemas = components["schemas"];

export type UserSettings = Schemas["UserSettingsResponse"];
export type OnboardingResult = Schemas["OnboardingResponse"];
export type Preferences = Schemas["PreferencesResponse"];
export type OnboardingBody = Schemas["OnboardingBody"];
export type UpdatePreferencesBody = Schemas["UpdatePreferencesBody"];

/** 설정 API 실패. 호출자가 `status`(예: 400)로 분기할 수 있다. 네트워크 오류는 status 0. */
export class SettingsApiError extends Error {
  constructor(
    what: string,
    readonly status: number,
    detail?: string,
  ) {
    super(`[settings] ${what} failed${status ? ` ${status}` : ""}${detail ? `: ${detail}` : ""}`);
  }
}

function message(error: unknown): string | undefined {
  return error && typeof error === "object" && "message" in error && typeof error.message === "string"
    ? error.message
    : undefined;
}

// 세 함수 모두 실패하면 SettingsApiError 를 throw 한다.

export async function fetchMySettings(): Promise<UserSettings> {
  const { data, error, response } = await api.GET("/api/v1/users/me/settings");
  if (!data) throw new SettingsApiError("GET /api/v1/users/me/settings", response?.status ?? 0, message(error));
  return unwrap(data);
}

export async function putOnboarding(body: OnboardingBody): Promise<OnboardingResult> {
  const { data, error, response } = await api.PUT("/api/v1/users/me/onboarding", { body });
  if (!data) throw new SettingsApiError("PUT /api/v1/users/me/onboarding", response?.status ?? 0, message(error));
  return unwrap(data);
}

export async function patchPreferences(body: UpdatePreferencesBody): Promise<Preferences> {
  const { data, error, response } = await api.PATCH("/api/v1/users/me/preferences", { body });
  if (!data) throw new SettingsApiError("PATCH /api/v1/users/me/preferences", response?.status ?? 0, message(error));
  return unwrap(data);
}

/** 서버 온보딩 → 로컬 캐시 모양 */
export function toLocalOnboarding(res: OnboardingResult): Onboarding {
  return {
    temperature: res.temperature,
    answers: res.answers.map((a) => ({
      problemId: `${a.platform}:${a.externalId}`,
      temperature: a.temperature,
      easy: a.easy,
    })),
    at: toDate(res.completedAt).toISOString(),
  };
}

/** 로컬 답변 → 요청 본문. 나눌 수 없는 항목(예전 목업 id)은 빼고, 남은 게 없으면 null. */
export function toOnboardingBody(answers: ProbeAnswer[]): OnboardingBody | null {
  const list: OnboardingBody["answers"] = [];
  for (const a of answers) {
    const id = splitProblemId(a.problemId);
    if (id) list.push({ platform: id.platform, externalId: id.externalId, easy: a.easy });
  }
  return list.length ? { answers: list.slice(0, 20) } : null;
}
