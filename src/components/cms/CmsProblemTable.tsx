"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PlatformBadge, SpiceBadge, Tag } from "@/components/ui";
import { cms } from "@/lib/api/client";
import { toDate } from "@/lib/api/types";
import { cmsErrorMessage } from "@/lib/cms/errors";
import { revalidatePublic } from "@/lib/cms/revalidate";
import {
  cmsErrorOf,
  type CmsPagination,
  type CmsPlatform,
  type CmsProblemListItem,
  type CmsProblemListQuery,
  type CmsProblemSort,
  type CmsTag,
} from "@/lib/cms/types";
import type { Spice } from "@/lib/types";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

const PLATFORM_OPTIONS: { value: CmsPlatform; label: string }[] = [
  { value: "leetcode", label: "LeetCode" },
  { value: "programmers", label: "프로그래머스" },
];

const SORT_OPTIONS: { value: CmsProblemSort; label: string }[] = [
  { value: "updated-desc", label: "최근 수정순" },
  { value: "created-desc", label: "최근 등록순" },
  { value: "spice-asc", label: "맵기 낮은순" },
  { value: "title", label: "제목순" },
];
const DEFAULT_SORT: CmsProblemSort = "updated-desc";

const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

type ListResult =
  | { key: string; ok: true; items: CmsProblemListItem[]; pagination: CmsPagination }
  | { key: string; ok: false; message: string };

/** URL 쿼리 → API 쿼리. 알 수 없는 값은 버린다. */
function readQuery(sp: URLSearchParams): Required<Pick<CmsProblemListQuery, "page" | "size" | "sort">> &
  CmsProblemListQuery {
  const platformRaw = sp.get("platform");
  const platform = PLATFORM_OPTIONS.find((o) => o.value === platformRaw)?.value;
  const sortRaw = sp.get("sort");
  const sort = SORT_OPTIONS.find((o) => o.value === sortRaw)?.value ?? DEFAULT_SORT;
  const pageNum = Number(sp.get("page"));
  const page = Number.isInteger(pageNum) && pageNum > 0 ? pageNum : 1;
  const q = sp.get("q")?.trim() || undefined;
  const tag = sp.get("tag") || undefined;
  const incomplete = sp.get("incomplete") === "true" ? true : undefined;
  // 화면은 태그 하나만 고른다 (URL `tag`). API는 `tags` 배열 + `tagsMatch` (기본 all).
  return { page, size: PAGE_SIZE, sort, platform, q, tags: tag ? [tag] : undefined, incomplete };
}

function toSpice(n: number): Spice {
  return Math.min(5, Math.max(1, Math.round(n))) as Spice;
}

function DoneMark({ done, label }: { done: boolean; label: string }) {
  return (
    <span
      className={done ? "text-emerald-600" : "text-gray-300"}
      title={`${label} ${done ? "작성됨" : "미작성"}`}
      aria-label={`${label} ${done ? "작성됨" : "미작성"}`}
    >
      {done ? "●" : "○"}
    </span>
  );
}

export default function CmsProblemTable() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = useMemo(() => readQuery(new URLSearchParams(searchParams.toString())), [searchParams]);
  const selectedTag = query.tags?.[0];

  /** 쿼리를 바꿔 URL을 교체한다. 필터가 바뀌면 page는 1로. */
  const replaceQuery = useCallback(
    (patch: Record<string, string | undefined>, opts: { keepPage?: boolean } = {}) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined || v === "") next.delete(k);
        else next.set(k, v);
      }
      if (!opts.keepPage) next.delete("page");
      if (next.get("sort") === DEFAULT_SORT) next.delete("sort");
      if (next.get("page") === "1") next.delete("page");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  // ── 검색어: 입력은 즉시, URL 반영은 300ms 디바운스 ──
  const urlQ = searchParams.get("q") ?? "";
  const [qInput, setQInput] = useState(urlQ);
  const [syncedQ, setSyncedQ] = useState(urlQ);
  if (urlQ !== syncedQ) {
    // 뒤로가기 등으로 URL이 바뀌면 입력도 맞춘다.
    setSyncedQ(urlQ);
    setQInput(urlQ);
  }
  useEffect(() => {
    if (qInput.trim() === urlQ.trim()) return;
    const t = setTimeout(() => replaceQuery({ q: qInput.trim() || undefined }), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [qInput, urlQ, replaceQuery]);

  // ── 태그 선택지 ──
  const [tags, setTags] = useState<CmsTag[] | null>(null);
  useEffect(() => {
    let alive = true;
    cms
      .GET("/cms/v1/tags")
      .then(({ data, response }) => {
        if (!alive) return;
        if (data) setTags(data.data);
        else {
          console.error("[cms] GET /cms/v1/tags failed", response.status);
          setTags([]);
        }
      })
      .catch((e) => {
        console.error("[cms] GET /cms/v1/tags failed", e);
        if (alive) setTags([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  // ── 목록 ──
  const [reloadToken, setReloadToken] = useState(0);
  const requestKey = `${JSON.stringify(query)}#${reloadToken}`;
  const [result, setResult] = useState<ListResult | null>(null);
  useEffect(() => {
    let alive = true;
    cms
      .GET("/cms/v1/problems", { params: { query } })
      .then(({ data, error, response }) => {
        if (!alive) return;
        if (data) setResult({ key: requestKey, ok: true, items: data.data, pagination: data.pagination });
        else {
          const err = cmsErrorOf(error, response);
          console.error("[cms] GET /cms/v1/problems failed", err);
          setResult({ key: requestKey, ok: false, message: cmsErrorMessage(err.code, "목록을 불러오지 못했어요.") });
        }
      })
      .catch((e) => {
        console.error("[cms] GET /cms/v1/problems failed", e);
        if (alive) setResult({ key: requestKey, ok: false, message: "목록을 불러오지 못했어요." });
      });
    return () => {
      alive = false;
    };
  }, [query, requestKey]);
  const loading = result?.key !== requestKey;

  // ── 삭제 (행 안의 인라인 확인) ──
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(null);

  async function remove(p: CmsProblemListItem) {
    setDeletingId(p.id);
    setRowError(null);
    try {
      const { error, response } = await cms.DELETE("/cms/v1/problems/{id}", { params: { path: { id: p.id } } });
      if (!response.ok) {
        const err = cmsErrorOf(error, response);
        console.error("[cms] DELETE /cms/v1/problems/{id} failed", err);
        setRowError({ id: p.id, message: cmsErrorMessage(err.code, "삭제하지 못했어요.") });
        return;
      }
      setConfirmingId(null);
      await revalidatePublic({ problem: { platform: p.platform, externalId: p.externalId } });
      // 마지막 행을 지워 페이지가 비면 앞 페이지로.
      if (result?.ok && result.items.length === 1 && query.page > 1) {
        replaceQuery({ page: String(query.page - 1) }, { keepPage: true });
      } else {
        setReloadToken((n) => n + 1);
      }
    } catch (e) {
      console.error("[cms] DELETE /cms/v1/problems/{id} failed", e);
      setRowError({ id: p.id, message: "삭제하지 못했어요." });
    } finally {
      setDeletingId(null);
    }
  }

  const selectClass = "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm";
  const pagination = result?.ok ? result.pagination : null;

  return (
    <div className="space-y-4">
      {/* 필터 */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={qInput}
          onChange={(e) => setQInput(e.target.value)}
          placeholder="제목·식별자 검색"
          aria-label="제목·식별자 검색"
          className="w-56 rounded-lg border border-gray-300 px-3 py-2 text-sm"
        />
        <select
          aria-label="플랫폼"
          value={query.platform ?? ""}
          onChange={(e) => replaceQuery({ platform: e.target.value || undefined })}
          className={selectClass}
        >
          <option value="">모든 플랫폼</option>
          {PLATFORM_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          aria-label="태그"
          value={selectedTag ?? ""}
          onChange={(e) => replaceQuery({ tag: e.target.value || undefined })}
          className={selectClass}
          disabled={tags === null}
        >
          <option value="">모든 태그</option>
          {/* URL의 tag가 목록에 없어도 선택 상태를 보여준다 */}
          {selectedTag && tags && !tags.some((t) => t.slug === selectedTag) && (
            <option value={selectedTag}>{selectedTag}</option>
          )}
          {tags?.map((t) => (
            <option key={t.id} value={t.slug}>
              {t.name} ({t.problemCount})
            </option>
          ))}
        </select>
        <select
          aria-label="정렬"
          value={query.sort}
          onChange={(e) => replaceQuery({ sort: e.target.value })}
          className={selectClass}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1.5 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={query.incomplete === true}
            onChange={(e) => replaceQuery({ incomplete: e.target.checked ? "true" : undefined })}
          />
          요약·제한 미작성만
        </label>
        <span className="ml-auto text-sm text-gray-500" aria-live="polite">
          {pagination ? `총 ${pagination.total.toLocaleString("ko-KR")}개` : ""}
        </span>
      </div>

      {/* 표 */}
      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className={`w-full text-left text-sm ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
          <thead className="border-b border-gray-200 bg-gray-50 text-xs text-gray-500">
            <tr>
              <th className="px-3 py-2 font-medium">플랫폼</th>
              <th className="px-3 py-2 font-medium">제목</th>
              <th className="px-3 py-2 font-medium">맵기</th>
              <th className="px-3 py-2 font-medium">태그</th>
              <th className="px-3 py-2 text-center font-medium">요약</th>
              <th className="px-3 py-2 text-center font-medium">제한</th>
              <th className="px-3 py-2 text-right font-medium">풀이 기록</th>
              <th className="px-3 py-2 font-medium">수정일</th>
              <th className="px-3 py-2 font-medium">
                <span className="sr-only">관리</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {result && !result.ok && (
              <tr>
                <td colSpan={9} className="px-3 py-8 text-center text-red-600" role="alert">
                  {result.message}{" "}
                  <button
                    type="button"
                    onClick={() => setReloadToken((n) => n + 1)}
                    className="ml-1 underline"
                  >
                    다시 시도
                  </button>
                </td>
              </tr>
            )}
            {!result && (
              <tr>
                <td colSpan={9} className="px-3 py-8 text-center text-gray-500" role="status">
                  불러오는 중…
                </td>
              </tr>
            )}
            {result?.ok && result.items.length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-8 text-center text-gray-500">
                  조건에 맞는 문제가 없어요.
                </td>
              </tr>
            )}
            {result?.ok &&
              result.items.map((p) => {
                const href = `/cms/problems/${p.id}`;
                const confirming = confirmingId === p.id;
                const deleting = deletingId === p.id;
                const locked = p.attemptCount > 0;
                return (
                  <tr
                    key={p.id}
                    onClick={() => router.push(href)}
                    className="cursor-pointer border-b border-gray-100 last:border-0 hover:bg-gray-50"
                  >
                    <td className="px-3 py-2">
                      <PlatformBadge p={p.platform} />
                    </td>
                    <td className="px-3 py-2">
                      <Link
                        href={href}
                        onClick={(e) => e.stopPropagation()}
                        className="font-medium text-gray-900 hover:underline"
                      >
                        {p.title}
                      </Link>
                      <div className="text-xs text-gray-400">{p.externalId}</div>
                    </td>
                    <td className="px-3 py-2">
                      <SpiceBadge s={toSpice(p.spice)} />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {p.tags.map((t) => (
                          <Tag key={t.slug}>{t.name}</Tag>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-center">
                      <DoneMark done={p.hasSummary} label="요약" />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <DoneMark done={p.hasConstraints} label="제한" />
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{p.attemptCount.toLocaleString("ko-KR")}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-gray-500">
                      {dateFormat.format(toDate(p.updatedAt))}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                      {confirming ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void remove(p)}
                            disabled={deleting}
                            className="rounded bg-red-600 px-2 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            {deleting ? "삭제 중…" : "정말 삭제"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmingId(null);
                              setRowError(null);
                            }}
                            disabled={deleting}
                            className="rounded border border-gray-300 px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                          >
                            취소
                          </button>
                        </span>
                      ) : (
                        <span title={locked ? "풀이 기록이 있어 지울 수 없어요" : undefined}>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmingId(p.id);
                              setRowError(null);
                            }}
                            disabled={locked || deletingId !== null}
                            aria-label={locked ? "삭제 (풀이 기록이 있어 지울 수 없어요)" : "삭제"}
                            className="rounded border border-gray-300 px-2 py-1 text-xs text-gray-600 hover:border-red-300 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-gray-300 disabled:hover:text-gray-600"
                          >
                            삭제
                          </button>
                        </span>
                      )}
                      {rowError?.id === p.id && (
                        <p className="mt-1 text-xs text-red-600" role="alert">
                          {rowError.message}
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      {/* 페이지 이동 */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <button
            type="button"
            onClick={() => replaceQuery({ page: String(query.page - 1) }, { keepPage: true })}
            disabled={query.page <= 1 || loading}
            className="rounded-lg border border-gray-300 px-3 py-1.5 disabled:opacity-40"
          >
            이전
          </button>
          <span className="tabular-nums text-gray-600">
            {pagination.page} / {pagination.totalPages}
          </span>
          <button
            type="button"
            onClick={() => replaceQuery({ page: String(query.page + 1) }, { keepPage: true })}
            disabled={query.page >= pagination.totalPages || loading}
            className="rounded-lg border border-gray-300 px-3 py-1.5 disabled:opacity-40"
          >
            다음
          </button>
        </div>
      )}
    </div>
  );
}
