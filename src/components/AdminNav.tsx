"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { cmsLogout, useCmsSession } from "@/lib/cms/session";

const items = [
  { href: "/cms", label: "개요" },
  { href: "/cms/problems", label: "문제" },
  { href: "/cms/tags", label: "태그" },
  { href: "/cms/difficulty", label: "난이도 관리" },
];

/** 개요(/cms)는 정확히 일치할 때만, 나머지는 하위 경로까지 활성. */
function isActive(path: string, href: string) {
  if (href === "/cms") return path === href;
  return path === href || path.startsWith(`${href}/`);
}

export default function AdminNav() {
  const path = usePathname();
  const router = useRouter();
  const session = useCmsSession();
  const [loggingOut, setLoggingOut] = useState(false);

  async function onLogout() {
    setLoggingOut(true);
    await cmsLogout();
    router.replace("/cms/login");
  }

  return (
    <header className="border-b border-slate-800 bg-slate-900 text-slate-100">
      <div className="flex w-full items-center gap-6 px-4 py-3 md:px-8">
        <Link href="/cms" className="text-lg font-bold">
          algo-route <span className="ml-1 rounded bg-red-500 px-1.5 py-0.5 text-xs font-semibold text-white">ADMIN</span>
        </Link>
        <nav className="flex gap-1">
          {items.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              className={`rounded-md px-3 py-1.5 text-sm ${isActive(path, i.href) ? "bg-slate-700 font-semibold text-white" : "text-slate-300 hover:bg-slate-800"}`}
            >
              {i.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-4 text-xs">
          {session.status === "authenticated" && (
            <>
              <span className="text-slate-300">{session.admin.email}</span>
              <button
                type="button"
                onClick={onLogout}
                disabled={loggingOut}
                className="rounded-md border border-slate-700 px-2.5 py-1 text-slate-200 hover:bg-slate-800 disabled:opacity-50"
              >
                {loggingOut ? "로그아웃 중…" : "로그아웃"}
              </button>
            </>
          )}
          <Link href="/" className="text-slate-400 hover:text-white">
            서비스로 돌아가기 →
          </Link>
        </div>
      </div>
    </header>
  );
}
