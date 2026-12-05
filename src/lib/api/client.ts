import createClient from "openapi-fetch";
import type {paths as ApiPaths} from './api.schema';
import type {paths as CmsPaths} from './cms.schema';

/**
 * 브라우저: same-origin("") — next.config.ts의 rewrite(/api/v1/*, /cms/v1/*)를 거쳐 백엔드로 간다 (세션 쿠키 자동 전송).
 * 서버: 백엔드 실제 주소(API_ORIGIN)로 직접 호출.
 */
const baseUrl = typeof window === "undefined" ? process.env.API_ORIGIN : "";

export const api = createClient<ApiPaths>({
    baseUrl,
    credentials: "include",
});

/** 관리자(CMS) API. 세션 쿠키는 `__Host-cms_sid` (사용자 세션 `__Host-sid`와 별개). */
export const cms = createClient<CmsPaths>({
    baseUrl,
    credentials: "include",
});
