"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { cms } from "@/lib/api/client";
import { cmsErrorMessage } from "@/lib/cms/errors";
import { refreshCmsSession, useCmsSession } from "@/lib/cms/session";
import { cmsErrorOf } from "@/lib/cms/types";
import { CmsAuthShell } from "./CmsLogin";

const CODE_LENGTH = 6;
const CROSS_ORIGIN_MESSAGE = "다른 주소에서 요청했어요. 관리자 화면 주소로 다시 접속해주세요.";

type Failure = { message: string; relogin?: boolean };

/** 인증 앱 6자리 코드로 2차 확인. 성공하면 세션을 다시 읽고 /cms로 간다. */
export default function CmsTotpForm() {
  const session = useCmsSession();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [locked, setLocked] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  useEffect(() => {
    if (session.status === "authenticated") router.replace("/cms");
    else if (session.status === "login_required") router.replace("/cms/login");
  }, [session.status, router]);

  async function submit(value: string) {
    if (submitting || locked || value.length !== CODE_LENGTH) return;
    setSubmitting(true);
    setFailure(null);
    try {
      const { error, response } = await cms.POST("/cms/v1/auth/totp", { body: { code: value } });
      if (response.status === 204) {
        await refreshCmsSession();
        router.replace("/cms");
        return;
      }
      const { status, code: errorCode } = cmsErrorOf(error, response);
      if (status === 429) {
        setLocked(true);
        setFailure({ message: cmsErrorMessage(errorCode ?? "too_many_attempts") });
      } else if (status === 403) {
        setFailure({ message: cmsErrorMessage(undefined, CROSS_ORIGIN_MESSAGE) });
      } else if (status === 401 && errorCode === "login_required") {
        setFailure({ message: cmsErrorMessage("login_required"), relogin: true });
      } else if (status === 401) {
        setCode("");
        setFailure({ message: cmsErrorMessage(errorCode ?? "invalid_code") });
        requestAnimationFrame(() => inputRef.current?.focus());
      } else {
        console.error("[cms] POST /cms/v1/auth/totp failed", status, errorCode);
        setFailure({ message: cmsErrorMessage(errorCode) });
      }
    } catch (e) {
      console.error("[cms] POST /cms/v1/auth/totp failed", e);
      setFailure({ message: cmsErrorMessage() });
    } finally {
      setSubmitting(false);
    }
  }

  function onChange(raw: string) {
    const next = raw.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setCode(next);
    if (next.length === CODE_LENGTH) void submit(next);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void submit(code);
  }

  const disabled = submitting || locked;

  return (
    <CmsAuthShell>
      <div>
        <h1 className="text-xl font-bold text-slate-900">2차 확인</h1>
        <p className="mt-1 text-sm text-slate-500">인증 앱(Google Authenticator 등)에 표시된 6자리 코드를 입력해주세요.</p>
      </div>
      {failure && (
        <div role="alert" className="space-y-1 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          <p>{failure.message}</p>
          {failure.relogin && (
            <Link href="/cms/login" className="font-medium underline">
              다시 로그인하기
            </Link>
          )}
        </div>
      )}
      <form onSubmit={onSubmit} className="space-y-3">
        <label className="block">
          <span className="sr-only">인증 코드</span>
          <input
            ref={inputRef}
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={CODE_LENGTH}
            placeholder="000000"
            autoFocus
            value={code}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
            aria-invalid={failure ? true : undefined}
            className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-center font-mono text-2xl tracking-[0.5em] text-slate-900 outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
          />
        </label>
        <button
          type="submit"
          disabled={disabled || code.length !== CODE_LENGTH}
          className="w-full rounded-md bg-slate-900 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {submitting ? "확인 중…" : "확인"}
        </button>
      </form>
      <p className="text-xs text-slate-500">
        다른 계정으로 로그인하려면{" "}
        <Link href="/cms/login" className="font-medium text-slate-700 underline">
          처음으로
        </Link>
      </p>
    </CmsAuthShell>
  );
}
