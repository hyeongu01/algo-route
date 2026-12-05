"use client";

import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui";
import { cms } from "@/lib/api/client";
import { cmsErrorMessage } from "@/lib/cms/errors";
import { revalidatePublic } from "@/lib/cms/revalidate";
import { refreshCmsSession } from "@/lib/cms/session";
import type { CmsTag, UpdateTagBody } from "@/lib/cms/types";
import { cmsErrorOf } from "@/lib/cms/types";

/** 소문자·숫자, 하이픈은 사이에만 (예: sliding-window). */
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_HINT = "소문자·숫자와 하이픈만 쓸 수 있어요 (예: sliding-window).";

type FormError = { message: string; details: string[] };

const STATUS_FALLBACK: Record<number, string> = {
  400: "입력 형식이 맞지 않아요.",
  403: "다른 주소에서 보낸 요청이라 거부됐어요.",
  404: "이미 없는 태그예요. 목록을 새로 불러왔어요.",
};

function toFormError(error: unknown, response?: Response): FormError {
  const e = cmsErrorOf(error, response);
  // 세션이 만료됐으면 게이트가 로그인 화면으로 보내도록 세션을 다시 읽는다.
  if (e.status === 401) void refreshCmsSession();
  return {
    message: cmsErrorMessage(e.code, e.status ? STATUS_FALLBACK[e.status] : undefined),
    details: e.details,
  };
}

function networkError(e: unknown, what: string): FormError {
  console.error(`[cms] ${what} failed`, e);
  return { message: cmsErrorMessage(), details: [] };
}

function ErrorBox({ error }: { error: FormError | null }) {
  if (!error) return null;
  return (
    <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">
      <div>{error.message}</div>
      {error.details.length > 0 && (
        <ul className="mt-1 list-disc pl-4">
          {error.details.map((d, i) => (
            <li key={i}>{d}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-slate-500 focus:outline-none disabled:bg-gray-50";
const primaryButton =
  "rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButton =
  "rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";
const dangerButton =
  "rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50";

/** 공개 화면의 태그·문제 캐시를 만료시킨다. 실패해도 CMS 작업 자체는 끝난 것이라 로그만 남긴다. */
async function expirePublicTags() {
  try {
    await revalidatePublic({ tags: true });
  } catch (e) {
    console.error("[cms] revalidatePublic(tags) failed", e);
  }
}

type ListState =
  | { status: "loading" }
  | { status: "error"; error: FormError }
  | { status: "ready"; tags: CmsTag[] };

async function fetchTags(): Promise<ListState> {
  try {
    const { data, error, response } = await cms.GET("/cms/v1/tags");
    if (data) return { status: "ready", tags: data.data };
    return { status: "error", error: toFormError(error, response) };
  } catch (e) {
    return { status: "error", error: networkError(e, "GET /cms/v1/tags") };
  }
}

export default function CmsTagManager() {
  const [list, setList] = useState<ListState>({ status: "loading" });

  const load = useCallback(async () => {
    setList(await fetchTags());
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchTags().then((next) => {
      if (!cancelled) setList(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-6">
      <AddTagForm onCreated={load} />

      <Card title={list.status === "ready" ? `태그 ${list.tags.length}개` : "태그"}>
        {list.status === "loading" && <p className="py-6 text-center text-sm text-gray-400">불러오는 중…</p>}
        {list.status === "error" && (
          <div className="space-y-3">
            <ErrorBox error={list.error} />
            <button type="button" className={secondaryButton} onClick={() => void load()}>
              다시 시도
            </button>
          </div>
        )}
        {list.status === "ready" &&
          (list.tags.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-400">아직 태그가 없어요.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-xs text-gray-500">
                    <th className="py-2 pr-3 font-medium">slug</th>
                    <th className="py-2 pr-3 font-medium">이름</th>
                    <th className="py-2 pr-3 text-right font-medium">문제 수</th>
                    <th className="py-2 text-right font-medium">
                      <span className="sr-only">작업</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {list.tags.map((tag) => (
                    <TagRow key={tag.id} tag={tag} onChanged={load} />
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </Card>
    </div>
  );
}

function AddTagForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const [created, setCreated] = useState<string | null>(null);

  const slugInvalid = slug.length > 0 && !SLUG_RE.test(slug);
  const canSubmit = SLUG_RE.test(slug) && name.trim().length > 0 && !saving;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    setError(null);
    setCreated(null);
    try {
      const { data, error, response } = await cms.POST("/cms/v1/tags", {
        body: { slug, name: name.trim() },
      });
      if (data) {
        setSlug("");
        setName("");
        setCreated(data.data.name);
        await expirePublicTags();
        await onCreated();
      } else {
        setError(toFormError(error, response));
      }
    } catch (err) {
      setError(networkError(err, "POST /cms/v1/tags"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="태그 추가">
      <form onSubmit={submit} className="space-y-3">
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-start">
          <label className="block text-xs text-gray-600">
            slug
            <input
              className={`${inputClass} mt-1 font-mono`}
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="sliding-window"
              autoComplete="off"
              spellCheck={false}
              disabled={saving}
              aria-invalid={slugInvalid}
            />
            {slugInvalid && <span className="mt-1 block text-red-600">{SLUG_HINT}</span>}
          </label>
          <label className="block text-xs text-gray-600">
            이름
            <input
              className={`${inputClass} mt-1`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="슬라이딩 윈도우"
              autoComplete="off"
              disabled={saving}
            />
          </label>
          <button type="submit" className={`${primaryButton} md:mt-5`} disabled={!canSubmit}>
            {saving ? "추가 중…" : "추가"}
          </button>
        </div>
        <ErrorBox error={error} />
        {created && <p className="text-xs text-emerald-700">&lsquo;{created}&rsquo; 태그를 추가했어요.</p>}
      </form>
    </Card>
  );
}

type RowMode = "view" | "edit" | "delete";

function TagRow({ tag, onChanged }: { tag: CmsTag; onChanged: () => Promise<void> }) {
  const [mode, setMode] = useState<RowMode>("view");
  const [slug, setSlug] = useState(tag.slug);
  const [name, setName] = useState(tag.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<FormError | null>(null);

  function open(next: RowMode) {
    setSlug(tag.slug);
    setName(tag.name);
    setError(null);
    setMode(next);
  }

  const trimmedName = name.trim();
  const slugChanged = slug !== tag.slug;
  const nameChanged = trimmedName !== tag.name;
  const slugInvalid = !SLUG_RE.test(slug);
  const canSave = (slugChanged || nameChanged) && !slugInvalid && trimmedName.length > 0 && !busy;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    const body: UpdateTagBody = {};
    if (slugChanged) body.slug = slug;
    if (nameChanged) body.name = trimmedName;
    setBusy(true);
    setError(null);
    try {
      const { data, error, response } = await cms.PATCH("/cms/v1/tags/{id}", {
        params: { path: { id: tag.id } },
        body,
      });
      if (data) {
        await expirePublicTags();
        await onChanged();
        setMode("view");
      } else {
        setError(toFormError(error, response));
        if (response.status === 404) await onChanged();
      }
    } catch (err) {
      setError(networkError(err, "PATCH /cms/v1/tags/{id}"));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const { error, response } = await cms.DELETE("/cms/v1/tags/{id}", {
        params: { path: { id: tag.id } },
      });
      if (response.ok) {
        await expirePublicTags();
        await onChanged();
        // 성공하면 행이 목록에서 사라지므로 상태를 되돌릴 필요가 없다.
      } else {
        setError(toFormError(error, response));
        if (response.status === 404) await onChanged();
      }
    } catch (err) {
      setError(networkError(err, "DELETE /cms/v1/tags/{id}"));
    } finally {
      setBusy(false);
    }
  }

  if (mode === "edit") {
    return (
      <tr className="bg-slate-50 align-top">
        <td colSpan={4} className="p-3">
          <form onSubmit={save} className="space-y-3">
            <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-start">
              <label className="block text-xs text-gray-600">
                slug
                <input
                  className={`${inputClass} mt-1 font-mono`}
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  disabled={busy}
                  aria-invalid={slugInvalid}
                  autoFocus
                />
                {slugInvalid && <span className="mt-1 block text-red-600">{SLUG_HINT}</span>}
              </label>
              <label className="block text-xs text-gray-600">
                이름
                <input
                  className={`${inputClass} mt-1`}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="off"
                  disabled={busy}
                />
              </label>
              <div className="flex gap-2 md:mt-5">
                <button type="submit" className={primaryButton} disabled={!canSave}>
                  {busy ? "저장 중…" : "저장"}
                </button>
                <button type="button" className={secondaryButton} onClick={() => setMode("view")} disabled={busy}>
                  취소
                </button>
              </div>
            </div>
            {slugChanged && !slugInvalid && (
              <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
                slug를 <code className="font-mono">{tag.slug}</code> → <code className="font-mono">{slug}</code>로 바꾸면
                이 slug로 걸어 둔 필터 링크가 깨져요.
              </p>
            )}
            <ErrorBox error={error} />
          </form>
        </td>
      </tr>
    );
  }

  return (
    <>
      <tr className="align-middle">
        <td className="py-2 pr-3 font-mono text-xs text-gray-700">{tag.slug}</td>
        <td className="py-2 pr-3">{tag.name}</td>
        <td className="py-2 pr-3 text-right tabular-nums text-gray-600">{tag.problemCount}</td>
        <td className="py-2 text-right">
          {mode === "view" && (
            <div className="flex justify-end gap-2">
              <button type="button" className={secondaryButton} onClick={() => open("edit")}>
                수정
              </button>
              <button
                type="button"
                className="rounded-md px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                onClick={() => open("delete")}
              >
                삭제
              </button>
            </div>
          )}
        </td>
      </tr>
      {mode === "delete" && (
        <tr className="bg-red-50/50">
          <td colSpan={4} className="p-3">
            <div className="space-y-2">
              <p className="text-sm text-gray-800">
                &lsquo;{tag.name}&rsquo; 태그를 삭제할까요?
                {tag.problemCount > 0 && (
                  <span className="ml-1 text-red-700">문제 {tag.problemCount}개에서 빠져요.</span>
                )}
              </p>
              <div className="flex gap-2">
                <button type="button" className={dangerButton} onClick={() => void remove()} disabled={busy}>
                  {busy ? "삭제 중…" : "삭제"}
                </button>
                <button type="button" className={secondaryButton} onClick={() => setMode("view")} disabled={busy}>
                  취소
                </button>
              </div>
              <ErrorBox error={error} />
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
