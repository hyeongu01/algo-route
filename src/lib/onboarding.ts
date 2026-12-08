"use client";

import { useSyncExternalStore } from "react";
import type { ProbeAnswer } from "./initial-temperature";

/** 온보딩 결과 */
export interface Onboarding {
  /** 초기 온도 0~100° */
  temperature: number;
  answers: ProbeAnswer[];
  at: string;
}

const EVT = "algo-route:onboarding";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVT, cb);
  };
}

/** localStorage 한 키를 useSyncExternalStore로 읽는 스토어. 같은 원문이면 같은 객체를 돌려준다. */
function createStore<T>(key: string, valid: (v: unknown) => v is T) {
  let raw: string | null = null;
  let cache: T | null = null;
  const read = () => {
    try {
      const r = localStorage.getItem(key) ?? "";
      if (r !== raw) {
        raw = r;
        try {
          const v = r ? JSON.parse(r) : null;
          cache = valid(v) ? v : null;
        } catch {
          cache = null;
        }
      }
    } catch {}
    return cache;
  };
  return {
    use: () => useSyncExternalStore(subscribe, read, () => null),
    set(v: T) {
      try {
        localStorage.setItem(key, JSON.stringify(v));
      } catch {
        return;
      }
      window.dispatchEvent(new Event(EVT));
    },
    clear() {
      try {
        localStorage.removeItem(key);
      } catch {
        return;
      }
      window.dispatchEvent(new Event(EVT));
    },
  };
}

const obj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

const onboardingStore = createStore<Onboarding>(
  // v2: 맵기(1~5) → 온도(0~100). v1 에 남은 이전 결과는 읽지 않는다 (온보딩을 다시 한다).
  "algo-route:onboarding:v2",
  (v): v is Onboarding =>
    obj(v) && typeof v.temperature === "number" && v.temperature >= 0 && v.temperature <= 100 && Array.isArray(v.answers),
);

export const useOnboarding = onboardingStore.use;
export const saveOnboarding = onboardingStore.set;

/** 로컬 계정 데이터(초기 온도) 삭제 — 세션 종료는 `signOut()`. 풀이 기록과 화면 설정은 이 브라우저에 남긴다. */
export function logout() {
  onboardingStore.clear();
}
