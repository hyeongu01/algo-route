"use client";

import { useSyncExternalStore } from "react";
import { api } from "@/lib/api/client";
import { isUnauthorized, unwrap, type User } from "@/lib/api/types";

export type Session =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "authenticated"; user: User };

const LOADING: Session = { status: "loading" };
const ANONYMOUS: Session = { status: "anonymous" };

let session: Session = LOADING;
let loaded = false;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(next: Session) {
  session = next;
  for (const l of listeners) l();
}

async function fetchSession(): Promise<Session> {
  try {
    const { data, response } = await api.GET("/api/v1/users/me");
    if (data) return { status: "authenticated", user: unwrap(data) };
    if (!isUnauthorized(response)) console.error("[auth] GET /api/v1/users/me failed", response.status);
    return ANONYMOUS;
  } catch (e) {
    console.error("[auth] GET /api/v1/users/me failed", e);
    return ANONYMOUS;
  }
}

function load(): Promise<void> {
  if (!inflight) {
    inflight = fetchSession()
      .then(set)
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!loaded) {
    loaded = true;
    void load();
  }
  return () => {
    listeners.delete(cb);
  };
}

const getSnapshot = () => session;
const getServerSnapshot = () => LOADING;

/** 현재 로그인 세션. 첫 구독 때 `/api/v1/users/me`를 한 번 호출하고 모든 구독자가 결과를 공유한다. */
export function useSession(): Session {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** 세션을 다시 읽는다 (연동/해제 후 등). 읽는 동안에는 기존 값을 유지한다. */
export function refreshSession(): Promise<void> {
  loaded = true;
  return load();
}

/** 로그아웃. 응답이 401이거나 실패해도 클라이언트 세션은 anonymous로 바꾼다. */
export async function signOut(): Promise<void> {
  try {
    const { response } = await api.POST("/api/v1/auth/logout");
    if (!response.ok && !isUnauthorized(response)) {
      console.error("[auth] POST /api/v1/auth/logout failed", response.status);
    }
  } catch (e) {
    console.error("[auth] POST /api/v1/auth/logout failed", e);
  }
  set(ANONYMOUS);
}
