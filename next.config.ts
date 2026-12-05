import type { NextConfig } from "next";

/** 백엔드 실제 주소 (서버 전용). 없으면 프록시를 만들지 않는다 (빌드가 깨지지 않게). */
const API_ORIGIN = process.env.API_ORIGIN;

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // 같은 origin 프록시: 세션 쿠키(__Host-sid)가 프론트 origin에 붙고 브라우저 요청에 CORS가 필요 없다.
  // 관리자(CMS) API도 같은 방식: 관리자 세션 쿠키(__Host-cms_sid)가 프론트 origin에 붙는다.
  // 프론트 페이지 /cms/* 와 API /cms/v1/* 는 겹치지 않는다 (v1 페이지를 만들지 않음).
  async rewrites() {
    if (!API_ORIGIN) return [];
    const origin = API_ORIGIN.replace(/\/+$/, "");
    return [
      {
        source: "/api/v1/:path*",
        destination: `${origin}/api/v1/:path*`,
      },
      {
        source: "/cms/v1/:path*",
        destination: `${origin}/cms/v1/:path*`,
      },
    ];
  },
  // 관리자 화면은 /admin → /cms 로 옮겼다 (백엔드 리다이렉트 경로 /cms/login 과 맞춤).
  async redirects() {
    return [
      { source: "/admin", destination: "/cms", permanent: false },
      { source: "/admin/:path*", destination: "/cms/:path*", permanent: false },
    ];
  },
};

export default nextConfig;
