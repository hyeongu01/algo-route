"use client";

import Link from "next/link";
import { useSession } from "@/lib/auth/client";
import { loginHref } from "@/lib/auth/redirect";

const ERROR_MESSAGES = {
  email_taken: "이미 같은 이메일로 가입된 계정이 있어요. 기존 방법으로 로그인한 뒤 설정에서 연동해주세요.",
  not_allowed: "이 계정으로는 로그인할 수 없어요. 이메일 인증이 된 Google 계정인지 확인해주세요.",
  failed: "로그인에 실패했어요. 다시 시도해주세요.",
} as const;

/** OIDC callback의 `?error=` 값을 화면 문구로. 알 수 없는 값은 `failed` 문구, 없으면 null */
export function oidcErrorMessage(error?: string): string | null {
  if (!error) return null;
  return Object.hasOwn(ERROR_MESSAGES, error) ? ERROR_MESSAGES[error as keyof typeof ERROR_MESSAGES] : ERROR_MESSAGES.failed;
}

/** OIDC 로그인 시작 링크. fetch가 아니라 전체 페이지 이동이어야 302 체인과 쿠키 설정이 동작한다. */
export function GoogleButton({ href }: { href: string }) {
  return (
    <a
      href={href}
      className="flex w-full items-center justify-center gap-2 rounded-md border border-gray-300 bg-white py-2.5 text-sm font-medium text-gray-800 hover:bg-gray-50"
    >
      <svg aria-hidden viewBox="0 0 48 48" className="h-4 w-4">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
      Google로 계속하기
    </a>
  );
}

export default function LoginForm({ error, next }: { error?: string; next?: string }) {
  const session = useSession();
  const message = oidcErrorMessage(error);

  if (session.status === "authenticated") {
    return (
      <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold">이미 로그인돼 있어요</h1>
        <p className="text-sm text-gray-500">{session.user.name}님으로 로그인돼 있어요.</p>
        <Link href="/" className="block w-full rounded-md bg-indigo-600 py-2.5 text-center text-sm font-medium text-white hover:bg-indigo-700">
          홈으로
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <div>
        <h1 className="text-2xl font-bold">로그인</h1>
        <p className="mt-1 text-sm text-gray-500">다시 만나서 반가워요.</p>
      </div>
      {message && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {message}
        </p>
      )}
      <GoogleButton href={loginHref(next)} />
      <p className="text-sm text-gray-500">
        아직 계정이 없나요?{" "}
        <Link href="/signup" className="font-medium text-indigo-600 underline">
          회원가입
        </Link>
      </p>
    </div>
  );
}
