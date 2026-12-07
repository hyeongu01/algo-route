"use client";

import { estimateTemperature, type ProbeAnswer } from "@/lib/initial-temperature";
import { saveOnboarding } from "@/lib/onboarding";
import { hasLocalPrefs, setPrefsRemote, writeServerPrefs } from "@/lib/prefs";
import {
  SettingsApiError,
  fetchMySettings,
  patchPreferences,
  putOnboarding,
  toLocalOnboarding,
  toOnboardingBody,
} from "@/lib/api/settings";

// localStorage 는 서버 값의 로컬 캐시다. 로그인 시 한 번 서버와 맞춘다.

let syncedFor: string | null = null;
let inflight: Promise<void> | null = null;

function readLocalOnboarding(): ProbeAnswer[] | null {
  try {
    const raw = localStorage.getItem("algo-route:onboarding:v2");
    const v = raw ? JSON.parse(raw) : null;
    return v && Array.isArray(v.answers) ? (v.answers as ProbeAnswer[]) : null;
  } catch {
    return null;
  }
}

async function run(): Promise<void> {
  const settings = await fetchMySettings();

  // 온보딩: 서버 우선, 없으면 로컬 답변을 한 번 올린다
  if (settings.onboarding) {
    saveOnboarding(toLocalOnboarding(settings.onboarding));
  } else {
    const local = readLocalOnboarding();
    const body = local && toOnboardingBody(local);
    if (body) {
      try {
        saveOnboarding(toLocalOnboarding(await putOnboarding(body)));
      } catch (e) {
        // 400(예전 목업 문제로만 답함)은 로컬 값을 그대로 둔다
        if (!(e instanceof SettingsApiError && e.status === 400)) throw e;
      }
    }
  }

  // 설정: 서버에 저장한 적 없으면 로컬에 있는 것만 올리고, 있으면 서버 값을 로컬에 쓴다
  const prefs = settings.preferences;
  if (prefs.updatedAt === null) {
    const local = hasLocalPrefs();
    if (local.platforms || local.defaultLanguage) await patchPreferences(local);
  } else {
    writeServerPrefs({ platforms: prefs.platforms, defaultLanguage: prefs.defaultLanguage });
  }

  setPrefsRemote((patch) => {
    patchPreferences(patch).catch((e) => console.error(e));
  });
}

/** 같은 사용자로 여러 번 불러도 한 번만 돈다. 실패하면 로컬 값으로 계속 동작하고 다음 로드 때 다시 시도된다. */
export function syncSettings(userId: string): Promise<void> {
  if (syncedFor === userId && inflight) return inflight;
  syncedFor = userId;
  inflight = run().catch((e) => {
    console.error(e);
  });
  return inflight;
}

export function resetSync() {
  syncedFor = null;
  inflight = null;
  setPrefsRemote(null);
}

const synced = () => syncedFor !== null;

/**
 * 온보딩 결과 저장. 동기화된 로그인 상태면 서버에 PUT 후 응답을 로컬에 저장,
 * 실패하거나 비로그인이면 클라이언트 추정값을 로컬에만 저장한다.
 */
export async function submitOnboarding(answers: ProbeAnswer[]): Promise<void> {
  const local = () => saveOnboarding({ temperature: estimateTemperature(answers), answers, at: new Date().toISOString() });
  const body = synced() ? toOnboardingBody(answers) : null;
  if (!body) return local();
  try {
    saveOnboarding(toLocalOnboarding(await putOnboarding(body)));
  } catch (e) {
    console.error(e);
    local();
  }
}
