"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useCmsSession } from "@/lib/cms/session";

export function CmsGateFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500" role="status">
      관리자 확인 중…
    </div>
  );
}

/**
 * 관리자 세션이 있을 때만 children을 보여준다 (UX용 — 데이터 보호는 백엔드가 한다).
 * login_required → /cms/login, totp_required → /cms/login/verify.
 */
export default function CmsGate({ children }: { children: ReactNode }) {
  const session = useCmsSession();
  const router = useRouter();

  useEffect(() => {
    if (session.status === "login_required") router.replace("/cms/login");
    else if (session.status === "totp_required") router.replace("/cms/login/verify");
  }, [session.status, router]);

  if (session.status !== "authenticated") return <CmsGateFallback />;
  return <>{children}</>;
}
