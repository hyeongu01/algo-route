import createClient from "openapi-fetch";
import type {paths as ApiPaths} from './api.schema';
import type {paths as CmsPaths} from './cms.schema';

/**
 * 브라우저: same-origin("") — next.config.ts의 rewrite(/api/v1/*)를 거쳐 백엔드로 간다 (세션 쿠키 자동 전송).
 * 서버: 백엔드 실제 주소(API_ORIGIN)로 직접 호출.
 */
export const api = createClient<ApiPaths>({
    baseUrl: typeof window === "undefined" ? process.env.API_ORIGIN : "",
    credentials: "include",
});

export const cms = createClient<CmsPaths>({
    baseUrl: process.env.NEXT_PUBLIC_CMS_URL,
});
