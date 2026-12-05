"use client";

import Link from "next/link";
import { useRecords } from "@/lib/records";
import { problemHref } from "@/lib/slug";
import { useEffect, useMemo, useState } from "react";
import { Card, PlatformBadge, SpiceBadge, Tag } from "@/components/ui";
import { SPICE_LEVELS } from "@/lib/spice";
import { fetchProblemPage, type PaginationResponse, type ProblemListQuery } from "@/lib/api/problems";
import type { Tag as ApiTag } from "@/lib/api/tags";
import { useTagNames } from "@/lib/api/tags.client";
import type { Platform, Problem, Status } from "@/lib/types";

const STATUS: Record<Status, { label: string; chip: string }> = {
  solved: { label: "푼 문제", chip: "bg-emerald-100 text-emerald-700" },
  failed: { label: "못 푼 문제", chip: "bg-rose-100 text-rose-700" },
  unsolved: { label: "안 푼 문제", chip: "bg-gray-100 text-gray-600" },
};
type Sort = NonNullable<ProblemListQuery["sort"]>;

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;
const LOAD_ERROR = "문제를 불러오지 못했어요";

function Pills<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { v: T; label: string }[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map((o) => (
        <button
          key={o.v}
          onClick={() => onChange(o.v)}
          className={`rounded-md px-3 py-1 text-sm ${value === o.v ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// 체감 난이도 투표 (목업: 브라우저 상태에만 저장)
const VOTES = [
  { v: "easier", label: "덜 매워요" },
  { v: "fit", label: "딱 좋아요" },
  { v: "harder", label: "더 매워요" },
] as const;

/** 한 조건(key)에 대해 받아온 목록. key가 현재 조건과 다르면 아직 로딩 중. */
interface ListState {
  key: string;
  items: Problem[];
  pagination: PaginationResponse | null;
  error: boolean;
}

/** 서버에 보내는 조건. 상태(status)는 보내지 않는다 (결정 사항 3: 로컬 기록 병합 후 클라이언트에서 거른다). */
function buildQuery(platform: Platform | "all", tags: string[], q: string, sort: Sort): ProblemListQuery {
  const query: ProblemListQuery = { size: PAGE_SIZE, sort };
  if (platform !== "all") query.platform = platform;
  if (tags.length > 0) query.tags = tags;
  const term = q.trim();
  if (term) query.q = term;
  return query;
}

function appendUnique(cur: Problem[], next: Problem[]): Problem[] {
  const seen = new Set(cur.map((p) => p.id));
  return [...cur, ...next.filter((p) => !seen.has(p.id))];
}

export default function ProblemExplorer({ tags: allTags }: { tags: ApiTag[] }) {
  const records = useRecords();
  const tagName = useTagNames();
  const [platform, setPlatform] = useState<Platform | "all">("all");
  const [status, setStatus] = useState<Status | "all">("all");
  const [sort, setSort] = useState<Sort>("spice-asc");
  const [tags, setTags] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [retry, setRetry] = useState(0);
  const [votes, setVotes] = useState<Record<string, string>>({});

  // 검색어 300ms 디바운스 (결정 사항 4)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [q]);

  const query = useMemo(() => buildQuery(platform, tags, debouncedQ, sort), [platform, tags, debouncedQ, sort]);
  // retry를 key에 넣어 "다시 시도"가 같은 조건을 새로 요청하게 한다.
  const key = `${JSON.stringify(query)}#${retry}`;

  const [list, setList] = useState<ListState>({ key: "", items: [], pagination: null, error: false });
  const [more, setMore] = useState<{ key: string; error: boolean } | null>(null);
  const loading = list.key !== key;
  const loadingMore = more !== null && more.key === key && !more.error;
  const moreError = more !== null && more.key === key && more.error;

  // 조건이 바뀌면 1페이지부터 다시 (결정 사항 4)
  useEffect(() => {
    let cancelled = false;
    fetchProblemPage({ ...query, page: 1 }).then(
      ({ items, pagination }) => {
        if (!cancelled) setList({ key, items, pagination, error: false });
      },
      (e: unknown) => {
        console.error(e);
        if (!cancelled) setList({ key, items: [], pagination: null, error: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key, query]);

  const hasMore = !loading && !list.error && list.pagination !== null && list.pagination.page < list.pagination.totalPages;

  const loadMore = () => {
    if (!list.pagination || loadingMore) return;
    const requestKey = key;
    const page = list.pagination.page + 1;
    setMore({ key: requestKey, error: false });
    fetchProblemPage({ ...query, page }).then(
      ({ items, pagination }) => {
        setList((cur) => (cur.key === requestKey ? { ...cur, items: appendUnique(cur.items, items), pagination } : cur));
        setMore((cur) => (cur?.key === requestKey ? null : cur));
      },
      (e: unknown) => {
        console.error(e);
        setMore((cur) => (cur?.key === requestKey ? { key: requestKey, error: true } : cur));
      },
    );
  };

  // 이 앱에서 푼/포기한 기록이 있으면 상태에 반영 (TODO(BR-1): 쓰기 API 반영 후 서버 상태·서버 필터로)
  const problems = useMemo(
    () => (loading ? [] : list.items.map((p) => (records[p.id] ? { ...p, status: records[p.id].status } : p))),
    [loading, list.items, records],
  );
  const rows = useMemo(() => problems.filter((p) => status === "all" || p.status === status), [problems, status]);

  const tagOptions = useMemo(() => [...allTags].sort((a, b) => a.name.localeCompare(b.name, "ko")), [allTags]);
  const toggleTag = (t: string) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  const total = list.pagination && !loading ? list.pagination.total : null;

  return (
    <div className="space-y-4">
      <Card>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Pills
              value={platform}
              onChange={setPlatform}
              options={[{ v: "all", label: "전체 플랫폼" }, { v: "leetcode", label: "LeetCode" }, { v: "programmers", label: "프로그래머스" }]}
            />
            {/* 상태별 개수는 API 집계가 없어 숨긴다 (결정 사항 5, TODO(BR-2)) */}
            <Pills
              value={status}
              onChange={setStatus}
              options={[
                { v: "all", label: total !== null ? `전체 ${total}` : "전체" },
                { v: "solved", label: "푼" },
                { v: "failed", label: "못 푼" },
                { v: "unsolved", label: "안 푼" },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="제목 검색"
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm"
            />
            <label className="flex items-center gap-2 text-sm text-gray-500">
              정렬
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-800">
                <option value="spice-asc">맵기 낮은 순 (순한맛 → 매운맛)</option>
                <option value="spice-desc">맵기 높은 순 (매운맛 → 순한맛)</option>
                <option value="title">제목 순</option>
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {tagOptions.map((t) => (
              <button
                key={t.slug}
                onClick={() => toggleTag(t.slug)}
                className={`rounded-full px-2.5 py-0.5 text-xs ${tags.includes(t.slug) ? "bg-indigo-600 text-white" : "bg-indigo-50 text-indigo-600 hover:bg-indigo-100"}`}
              >
                {t.name}
              </button>
            ))}
            {tags.length > 0 && (
              <button onClick={() => setTags([])} className="px-2 text-xs text-gray-400 hover:text-gray-600">
                키워드 초기화
              </button>
            )}
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap gap-3 text-xs text-gray-500">
        <span>{loading ? "불러오는 중…" : total !== null ? `${rows.length}개 표시 (전체 ${total}개 중 ${list.items.length}개 불러옴)` : `${rows.length}개 표시`}</span>
        {SPICE_LEVELS.map((l) => (
          <span key={l.level}>
            🌶{l.level} {l.name}({l.ramen})
          </span>
        ))}
      </div>

      <Card className="!p-0">
        <ul className="divide-y divide-gray-100">
          {rows.map((p) => (
            <li key={p.id} className="space-y-2 px-5 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <PlatformBadge p={p.platform} />
                <SpiceBadge s={p.spice} />
                <span className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS[p.status].chip}`}>
                  {STATUS[p.status].label}
                  {p.attempts > 1 ? ` · ${p.attempts}회` : ""}
                </span>
                <Link href={problemHref(p.id)} className="font-medium hover:text-indigo-600 hover:underline">
                  {p.title}
                </Link>
                {p.lastDate && <span className="ml-auto text-xs text-gray-400">{p.lastDate}</span>}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {p.tags.map((t) => (
                  <Tag key={t}>{tagName(t)}</Tag>
                ))}
                {p.status === "solved" && (
                  <span className="ml-auto flex items-center gap-1 text-xs text-gray-400">
                    이 문제, 얼마나 매웠나요?
                    {VOTES.map((o) => (
                      <button
                        key={o.v}
                        onClick={() => setVotes((cur) => ({ ...cur, [p.id]: o.v }))}
                        className={`rounded px-2 py-0.5 ${votes[p.id] === o.v ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </span>
                )}
              </div>
            </li>
          ))}
          {loading && <li className="px-5 py-10 text-center text-sm text-gray-400">문제를 불러오는 중…</li>}
          {!loading && list.error && (
            <li className="space-y-3 px-5 py-10 text-center text-sm text-gray-500">
              <p>{LOAD_ERROR}</p>
              <button onClick={() => setRetry((n) => n + 1)} className="rounded-md bg-indigo-600 px-3 py-1 text-sm text-white hover:bg-indigo-700">
                다시 시도
              </button>
            </li>
          )}
          {!loading && !list.error && rows.length === 0 && (
            <li className="px-5 py-10 text-center text-sm text-gray-400">
              {status !== "all" && hasMore ? "불러온 문제 중에는 조건에 맞는 문제가 없습니다. 더 불러와 보세요." : "조건에 맞는 문제가 없습니다."}
            </li>
          )}
        </ul>
      </Card>

      {(hasMore || moreError) && (
        <div className="flex flex-col items-center gap-2">
          {moreError && <p className="text-sm text-gray-500">{LOAD_ERROR}</p>}
          <button
            onClick={loadMore}
            disabled={loadingMore}
            className="rounded-md border border-gray-300 bg-white px-4 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {loadingMore ? "불러오는 중…" : moreError ? "다시 시도" : "더 보기"}
          </button>
        </div>
      )}
    </div>
  );
}
