"use client";

import Link from "next/link";
import { GoogleButton, oidcErrorMessage } from "@/components/LoginForm";
import { loginHref } from "@/lib/auth/redirect";

/** 회원가입 = 첫 Google 로그인. 가입 후 온보딩(시작 맵기 정하기)으로 이동한다. */
export default function SignupForm({ error }: { error?: string }) {
  const message = oidcErrorMessage(error);

  return (
    <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <div>
        <h1 className="text-2xl font-bold">회원가입</h1>
        <p className="mt-1 text-sm text-gray-500">Google 계정으로 가입하면 바로 시작 맵기를 정해요.</p>
      </div>
      {message && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {message}
        </p>
      )}
      <GoogleButton href={loginHref("/onboarding")} />
      <p className="text-sm text-gray-500">
        이미 계정이 있나요?{" "}
        <Link href="/login" className="font-medium text-indigo-600 underline">
          로그인
        </Link>
      </p>
      <p className="text-xs text-gray-400">
        가입 전에 먼저 보고 싶다면{" "}
        <Link href="/recommend" className="underline">
          둘러보기
        </Link>
      </p>
    </div>
  );
}
