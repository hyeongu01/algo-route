"use client";

import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui";
import { api } from "@/lib/api/client";
import { isUnauthorized, toDate, unwrap, type DateResponse, type Identity, type User } from "@/lib/api/types";
import { NAME_MAX, normalizeName, updateDisplayName } from "@/lib/api/profile";
import { refreshSession, useSession } from "@/lib/auth/client";
import { linkHref, loginHref, type OidcProvider } from "@/lib/auth/redirect";

/** 스키마의 provider 전체 (Record라 스키마에 provider가 늘면 타입 에러로 알려준다). */
const PROVIDER_LABELS: Record<OidcProvider, string> = {
  google: "Google",
};
const PROVIDERS = Object.keys(PROVIDER_LABELS) as OidcProvider[];

const ERROR_MESSAGES: Record<string, string> = {
  already_linked: "이 Google 계정은 이미 다른 사용자에 연결돼 있어요.",
};

function providerLabel(provider: string): string {
  return (PROVIDER_LABELS as Record<string, string>)[provider] ?? provider;
}

function formatDate(d: DateResponse): string {
  return toDate(d).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
}

type Identities = { status: "loading" } | { status: "error" } | { status: "ok"; items: Identity[] };

export default function AccountSettings({ error }: { error?: string }) {
  const session = useSession();
  const banner = error ? ERROR_MESSAGES[error] : undefined;

  return (
    <div className="space-y-6">
      {banner && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {banner}
        </p>
      )}
      {session.status === "loading" ? (
        <p className="text-sm text-gray-500">계정 정보를 불러오는 중…</p>
      ) : session.status === "anonymous" ? (
        <Card title="계정">
          <p className="mb-4 text-sm text-gray-600">로그인하면 로그인 수단을 연동하고 관리할 수 있어요.</p>
          <a
            href={loginHref("/settings/account")}
            className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            로그인
          </a>
        </Card>
      ) : (
        <AccountDetails user={session.user} />
      )}
    </div>
  );
}

/** 연동 목록을 읽는다. 401이면 세션을 다시 읽고(비로그인 안내로 전환) undefined. */
async function fetchIdentities(): Promise<Identities | undefined> {
  try {
    const { data, response } = await api.GET("/api/v1/auth/identities");
    if (data) return { status: "ok", items: unwrap(data) };
    if (isUnauthorized(response)) {
      await refreshSession();
      return undefined;
    }
    console.error("[account] GET /api/v1/auth/identities failed", response.status);
  } catch (e) {
    console.error("[account] GET /api/v1/auth/identities failed", e);
  }
  return { status: "error" };
}

function NameField({ user }: { user: User }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function start() {
    setValue(user.name);
    setError(null);
    setEditing(true);
  }

  async function save() {
    const name = normalizeName(value);
    if (!name) {
      setError("이름은 2~20자로 입력해주세요.");
      return;
    }
    setSaving(true);
    setError(null);
    const result = await updateDisplayName(name);
    setSaving(false);
    if (result.ok) setEditing(false);
    else if (result.reason === "invalid") setError("사용할 수 없는 이름이에요. 2~20자, 줄바꿈 없이 입력해주세요.");
    else if (result.reason === "failed") setError("이름을 바꾸지 못했어요. 다시 시도해주세요.");
  }

  if (!editing) {
    return (
      <dd className="flex items-center gap-2 font-semibold text-gray-900">
        {user.name}
        <button
          onClick={start}
          className="rounded-lg border border-gray-200 px-2 py-0.5 text-xs font-normal text-gray-600 hover:border-gray-300"
        >
          변경
        </button>
      </dd>
    );
  }

  return (
    <dd>
      <div className="flex items-center gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void save();
            else if (e.key === "Escape") setEditing(false);
          }}
          maxLength={NAME_MAX}
          autoFocus
          aria-label="표시 이름"
          className="w-40 rounded-lg border border-gray-200 px-2 py-1 text-sm"
        />
        <button
          onClick={() => void save()}
          disabled={saving}
          className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? "저장 중…" : "저장"}
        </button>
        <button
          onClick={() => setEditing(false)}
          disabled={saving}
          className="rounded-lg border border-gray-200 px-3 py-1 text-xs text-gray-600 hover:border-gray-300 disabled:opacity-50"
        >
          취소
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
      <p className="mt-1 text-xs text-gray-400">랭킹과 게시판에 이 이름이 보여요. 다른 사용자와 같아도 돼요.</p>
    </dd>
  );
}

function AccountDetails({ user }: { user: User }) {
  const [identities, setIdentities] = useState<Identities>({ status: "loading" });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const next = await fetchIdentities();
    if (next) setIdentities(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchIdentities().then((next) => {
      if (next && !cancelled) setIdentities(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function unlink(identity: Identity) {
    setBusyId(identity.id);
    setMessage(null);
    try {
      const { response } = await api.DELETE("/api/v1/auth/identities/{id}", {
        params: { path: { id: identity.id } },
      });
      if (response.ok || response.status === 404) {
        // 404: 이미 내 연동이 아님 → 목록만 새로고침
        await load();
      } else if (response.status === 409) {
        setMessage("마지막 로그인 수단은 해제할 수 없어요.");
      } else if (isUnauthorized(response)) {
        await refreshSession();
      } else {
        console.error("[account] DELETE /api/v1/auth/identities/{id} failed", response.status);
        setMessage("연동을 해제하지 못했어요. 다시 시도해주세요.");
      }
    } catch (e) {
      console.error("[account] DELETE /api/v1/auth/identities/{id} failed", e);
      setMessage("연동을 해제하지 못했어요. 다시 시도해주세요.");
    } finally {
      setBusyId(null);
    }
  }

  const linked = identities.status === "ok" ? new Set(identities.items.map((i) => i.provider)) : null;
  const linkable = linked ? PROVIDERS.filter((p) => !linked.has(p)) : [];

  return (
    <div className="space-y-6">
      <Card title="프로필">
        <div className="flex items-center gap-4">
          {user.picture ? (
            // eslint-disable-next-line @next/next/no-img-element -- 외부 프로필 이미지 (도메인 미설정)
            <img src={user.picture} alt="" className="h-12 w-12 rounded-full" referrerPolicy="no-referrer" />
          ) : (
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-lg font-semibold text-indigo-600">
              {user.name.slice(0, 1)}
            </span>
          )}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-gray-500">이름</dt>
            <NameField user={user} />
            <dt className="text-gray-500">이메일</dt>
            <dd className="text-gray-900">{user.email}</dd>
            <dt className="text-gray-500">가입일</dt>
            <dd className="text-gray-900">{formatDate(user.createdAt)}</dd>
          </dl>
        </div>
      </Card>

      <Card title="로그인 수단">
        {message && (
          <p role="alert" className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {message}
          </p>
        )}

        {identities.status === "loading" && <p className="text-sm text-gray-500">불러오는 중…</p>}
        {identities.status === "error" && (
          <div className="flex items-center gap-3 text-sm text-gray-600">
            <span>연동 목록을 불러오지 못했어요.</span>
            <button
              onClick={() => {
                setIdentities({ status: "loading" });
                void load();
              }}
              className="rounded-lg border border-gray-200 px-3 py-1 hover:border-gray-300"
            >
              다시 시도
            </button>
          </div>
        )}
        {identities.status === "ok" && (
          <ul className="divide-y divide-gray-100">
            {identities.items.map((i) => (
              <li key={i.id} className="flex items-center justify-between py-3">
                <span>
                  <span className="block font-semibold">{providerLabel(i.provider)}</span>
                  <span className="block text-xs text-gray-500">{formatDate(i.createdAt)} 연동</span>
                </span>
                <button
                  onClick={() => void unlink(i)}
                  disabled={busyId !== null}
                  className="rounded-lg border border-gray-200 px-3 py-1 text-sm text-gray-700 hover:border-gray-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busyId === i.id ? "해제 중…" : "해제"}
                </button>
              </li>
            ))}
            {identities.items.length === 0 && <li className="py-3 text-sm text-gray-500">연동된 로그인 수단이 없어요.</li>}
          </ul>
        )}

        {linkable.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {linkable.map((p) => (
              <a
                key={p}
                href={linkHref(p)}
                className="rounded-lg border border-indigo-200 px-3 py-1.5 text-sm font-medium text-indigo-600 hover:border-indigo-400"
              >
                {PROVIDER_LABELS[p]} 연동하기
              </a>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
