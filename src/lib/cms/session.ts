"use client";

import { useSyncExternalStore } from "react";
import { cms } from "@/lib/api/client";
import type { CmsAdmin } from "./types";
import { cmsErrorOf } from "./types";

/** 로그인 시작은 fetch가 아니라 이 주소로 이동한다 (Google로 302). */
export const CMS_LOGIN_HREF = "/cms/v1/auth/oidc/google/login";

export type CmsSession =
  | { status: "loading" }
  | { status: "login_required" }
  | { status: "totp_required" }
  | { status: "authenticated"; admin: CmsAdmin };

const LOADING: CmsSession = { status: "loading" };
const LOGIN_REQUIRED: CmsSession = { status: "login_required" };
const TOTP_REQUIRED: CmsSession = { status: "totp_required" };

let session: CmsSession = LOADING;
let loaded = false;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(next: CmsSession) {
  session = next;
  for (const l of listeners) l();
}

async function fetchSession(): Promise<CmsSession> {
  try {
    const { data, error, response } = await cms.GET("/cms/v1/auth/me");
    if (data) return { status: "authenticated", admin: data.data };
    if (response.status === 401) {
      return cmsErrorOf(error, response).code === "totp_required" ? TOTP_REQUIRED : LOGIN_REQUIRED;
    }
    console.error("[cms] GET /cms/v1/auth/me failed", response.status);
    return LOGIN_REQUIRED;
  } catch (e) {
    console.error("[cms] GET /cms/v1/auth/me failed", e);
    return LOGIN_REQUIRED;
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

/** 관리자 세션. 첫 구독 때 `/cms/v1/auth/me`를 한 번 호출하고 모든 구독자가 결과를 공유한다. */
export function useCmsSession(): CmsSession {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** 세션을 다시 읽는다 (2차 확인 성공 후 등). 읽는 동안에는 기존 값을 유지한다. */
export function refreshCmsSession(): Promise<void> {
  loaded = true;
  return load();
}

/** 로그아웃. 실패해도 클라이언트 세션은 login_required로 바꾼다. */
export async function cmsLogout(): Promise<void> {
  try {
    const { response } = await cms.POST("/cms/v1/auth/logout");
    if (!response.ok) console.error("[cms] POST /cms/v1/auth/logout failed", response.status);
  } catch (e) {
    console.error("[cms] POST /cms/v1/auth/logout failed", e);
  }
  loaded = true;
  set(LOGIN_REQUIRED);
}
