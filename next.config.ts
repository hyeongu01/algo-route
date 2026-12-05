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
  async rewrites() {
    if (!API_ORIGIN) return [];
    return [
      {
        source: "/api/v1/:path*",
        destination: `${API_ORIGIN.replace(/\/+$/, "")}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
