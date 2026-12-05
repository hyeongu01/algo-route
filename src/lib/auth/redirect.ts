import type { operations } from "@/lib/api/api.schema";

export type OidcProvider = operations["OidcController_login"]["parameters"]["path"]["provider"];

/**
 * 백엔드 redirectTo 허용 규칙과 같은 조건. 통과 못 하면 undefined
 * (백엔드는 400 대신 조용히 `/`로 바꾸므로 프론트가 미리 거른다).
 * 한글·공백 경로는 호출부에서 `encodeURI` 후 넘긴다.
 */
export function safePath(p?: string | null): string | undefined {
  if (typeof p !== "string") return undefined;
  const v = p;
  if (v.length <= 2048 && v.startsWith("/") && !v.startsWith("//") && !v.includes("\\") && /^[\x21-\x7e]+$/.test(v)) {
    return v;
  }
  return undefined;
}

function loginPath(provider: OidcProvider): string {
  return `/api/v1/auth/oidc/${provider}/login`;
}

/** Google 로그인 시작 링크 (`<a href>` 전체 페이지 이동). `next`가 안전한 경로일 때만 redirectTo를 붙인다. */
export function loginHref(next?: string): string {
  const to = safePath(next);
  const base = loginPath("google");
  return to ? `${base}?${new URLSearchParams({ redirectTo: to })}` : base;
}

/** 로그인한 사용자의 계정 연동 시작 링크 (`<a href>`). */
export function linkHref(provider: OidcProvider, next: string = "/settings/account"): string {
  const params = new URLSearchParams({ link: "true" });
  const to = safePath(next);
  if (to) params.set("redirectTo", to);
  return `${loginPath(provider)}?${params}`;
}
