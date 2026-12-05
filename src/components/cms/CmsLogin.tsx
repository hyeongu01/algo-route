"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { cmsErrorMessage } from "@/lib/cms/errors";
import { CMS_LOGIN_HREF, useCmsSession } from "@/lib/cms/session";

/** 로그인 화면 공통 틀: AdminNav와 같은 다크 헤더 + 가운데 정렬 카드. */
export function CmsAuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="border-b border-slate-800 bg-slate-900 text-slate-100">
        <div className="flex w-full items-center gap-6 px-4 py-3 md:px-8">
          <span className="text-lg font-bold">
            algo-route{" "}
            <span className="ml-1 rounded bg-red-500 px-1.5 py-0.5 text-xs font-semibold text-white">ADMIN</span>
          </span>
          <Link href="/" className="ml-auto text-xs text-slate-400 hover:text-white">
            서비스로 돌아가기 →
          </Link>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {children}
        </div>
      </main>
    </div>
  );
}

/** `?error=` 값을 문구 코드로. `not_admin` 외에 값이 있으면 모두 `failed`. */
function loginErrorCode(error?: string): "not_admin" | "failed" | null {
  if (!error) return null;
  return error === "not_admin" ? "not_admin" : "failed";
}

/** 관리자 로그인 시작. fetch가 아니라 링크 이동이어야 Google 302 체인과 쿠키 설정이 동작한다. */
export default function CmsLogin({ error }: { error?: string }) {
  const session = useCmsSession();
  const router = useRouter();
  const code = loginErrorCode(error);

  useEffect(() => {
    if (session.status === "authenticated") router.replace("/cms");
    else if (session.status === "totp_required") router.replace("/cms/login/verify");
  }, [session.status, router]);

  return (
    <CmsAuthShell>
      <div>
        <h1 className="text-xl font-bold text-slate-900">관리자 로그인</h1>
        <p className="mt-1 text-sm text-slate-500">관리자 Google 계정으로 로그인한 뒤 인증 앱 코드를 확인해요.</p>
      </div>
      {code && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {cmsErrorMessage(code)}
        </p>
      )}
      <a
        href={CMS_LOGIN_HREF}
        className="flex w-full items-center justify-center gap-2 rounded-md bg-slate-900 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
      >
        <svg aria-hidden viewBox="0 0 48 48" className="h-4 w-4 rounded-sm bg-white p-px">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        Google로 관리자 로그인
      </a>
    </CmsAuthShell>
  );
}
