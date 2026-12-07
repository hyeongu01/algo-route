"use client";

import Link from "next/link";
import { useRecords } from "@/lib/records";
import { problemHref } from "@/lib/slug";
import { useEffect, useMemo, useState } from "react";
import { Card, PlatformBadge, TempBadge, Tag } from "@/components/ui";
import { TEMP_BANDS } from "@/lib/temperature";
import Thermometer from "./Thermometer";
import { fetchProblemPage, type PaginationResponse, type ProblemListQuery, type TemperatureVoteValue } from "@/lib/api/problems";
import { putTemperatureVote } from "@/lib/api/attempts";
import type { Tag as ApiTag } from "@/lib/api/tags";
import { useTagNames } from "@/lib/api/tags.client";
import { useSession } from "@/lib/auth/client";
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

function omit<T>(obj: Record<string, T>, key: string): Record<string, T> {
  const out = { ...obj };
  delete out[key];
  return out;
}

// 체감 온도 투표 (로그인 사용자만, 서버에 저장)
const VOTES = [
  { v: "easier", label: "덜 뜨거워요" },
  { v: "fit", label: "딱 좋아요" },
  { v: "harder", label: "더 뜨거워요" },
] as const;

/** 한 조건(key)에 대해 받아온 목록. key가 현재 조건과 다르면 아직 로딩 중. */
interface ListState {
  key: string;
  items: Problem[];
  pagination: PaginationResponse | null;
  error: boolean;
}

const STATUSES: Status[] = ["solved", "failed", "unsolved"];

/** 상태를 뺀 서버 조건 (플랫폼·태그·검색). 상태별 개수 요청에도 쓴다. */
function baseQuery(platform: Platform | "all", tags: string[], q: string): ProblemListQuery {
  const query: ProblemListQuery = {};
  if (platform !== "all") query.platform = platform;
  if (tags.length > 0) query.tags = tags;
  const term = q.trim();
  if (term) query.q = term;
  return query;
}

/**
 * 목록 요청 조건. 상태(status)는 로그인했을 때만 서버에 보낸다 (서버 기록 = 내 기록).
 * 비로그인이면 보내지 않고 로컬 기록 병합 후 클라이언트에서 거른다 (결정 사항 3).
 */
function buildQuery(base: ProblemListQuery, sort: Sort, serverStatus: Status | null): ProblemListQuery {
  const query: ProblemListQuery = { ...base, size: PAGE_SIZE, sort };
  if (serverStatus) query.status = serverStatus;
  return query;
}

/** 상태별 개수 (로그인 시). 상태마다 size=1 요청을 보내 pagination.total을 쓴다 (이슈 #3 답변). */
async function fetchStatusCounts(base: ProblemListQuery): Promise<Record<Status, number>> {
  const totals = await Promise.all(
    STATUSES.map((status) => fetchProblemPage({ ...base, status, page: 1, size: 1 }).then((r) => r.pagination.total)),
  );
  return { solved: totals[0], failed: totals[1], unsolved: totals[2] };
}

function appendUnique(cur: Problem[], next: Problem[]): Problem[] {
  const seen = new Set(cur.map((p) => p.id));
  return [...cur, ...next.filter((p) => !seen.has(p.id))];
}

export default function ProblemExplorer({ tags: allTags }: { tags: ApiTag[] }) {
  const records = useRecords();
  const session = useSession();
  const authed = session.status === "authenticated";
  const tagName = useTagNames();
  const [platform, setPlatform] = useState<Platform | "all">("all");
  const [status, setStatus] = useState<Status | "all">("all");
  const [sort, setSort] = useState<Sort>("temperature-asc");
  const [tags, setTags] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [retry, setRetry] = useState(0);
  const [votes, setVotes] = useState<Record<string, TemperatureVoteValue>>({});
  const [voteErrors, setVoteErrors] = useState<Record<string, string>>({});

  const vote = (id: string, v: TemperatureVoteValue) => {
    const prev = votes[id];
    setVotes((cur) => ({ ...cur, [id]: v }));
    setVoteErrors((cur) => omit(cur, id));
    putTemperatureVote(id, v).catch((e: unknown) => {
      setVotes((cur) => (prev ? { ...cur, [id]: prev } : omit(cur, id)));
      setVoteErrors((cur) => ({ ...cur, [id]: e instanceof Error ? e.message : "저장하지 못했어요" }));
    });
  };

  // 검색어 300ms 디바운스 (결정 사항 4)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [q]);

  const base = useMemo(() => baseQuery(platform, tags, debouncedQ), [platform, tags, debouncedQ]);
  const serverStatus = authed && status !== "all" ? status : null;
  const query = useMemo(() => buildQuery(base, sort, serverStatus), [base, sort, serverStatus]);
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
      ({ items, pagination, myVotes }) => {
        if (cancelled) return;
        setList({ key, items, pagination, error: false });
        setVotes(myVotes);
        setVoteErrors({});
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

  // 상태별 개수: 로그인했을 때만 (비로그인은 서버 기록이 없어 로컬과 다르므로 숨긴다)
  const countKey = authed ? `${JSON.stringify(base)}#${retry}` : null;
  const [counts, setCounts] = useState<{ key: string; value: Record<Status, number> | null } | null>(null);
  useEffect(() => {
    if (!countKey) return;
    let cancelled = false;
    fetchStatusCounts(base).then(
      (value) => {
        if (!cancelled) setCounts({ key: countKey, value });
      },
      (e: unknown) => {
        console.error(e);
        if (!cancelled) setCounts({ key: countKey, value: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [countKey, base]);
  const statusCounts = countKey && counts?.key === countKey ? counts.value : null;

  const hasMore = !loading && !list.error && list.pagination !== null && list.pagination.page < list.pagination.totalPages;

  const loadMore = () => {
    if (!list.pagination || loadingMore) return;
    const requestKey = key;
    const page = list.pagination.page + 1;
    setMore({ key: requestKey, error: false });
    fetchProblemPage({ ...query, page }).then(
      ({ items, pagination, myVotes }) => {
        setList((cur) => (cur.key === requestKey ? { ...cur, items: appendUnique(cur.items, items), pagination } : cur));
        setVotes((cur) => ({ ...myVotes, ...cur }));
        setMore((cur) => (cur?.key === requestKey ? null : cur));
      },
      (e: unknown) => {
        console.error(e);
        setMore((cur) => (cur?.key === requestKey ? { key: requestKey, error: true } : cur));
      },
    );
  };

  // 로그인: 서버 my 상태 그대로 + 서버에서 상태 필터.
  // 비로그인: 이 브라우저에서 푼/포기한 기록이 있으면 상태에 반영하고 클라이언트에서 거른다.
  const mergeLocal = session.status === "anonymous";
  const problems = useMemo(
    () =>
      loading
        ? []
        : mergeLocal
          ? list.items.map((p) => (records[p.id] ? { ...p, status: records[p.id].status } : p))
          : list.items,
    [loading, list.items, records, mergeLocal],
  );
  const clientFilter = status !== "all" && !serverStatus;
  const rows = useMemo(
    () => (clientFilter ? problems.filter((p) => p.status === status) : problems),
    [problems, status, clientFilter],
  );

  const tagOptions = useMemo(() => [...allTags].sort((a, b) => a.name.localeCompare(b.name, "ko")), [allTags]);
  const toggleTag = (t: string) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  const total = list.pagination && !loading ? list.pagination.total : null;
  // "전체" pill: 상태별 개수가 있으면 그 합, 없으면 (상태 필터를 서버에 안 보냈을 때만) 목록의 total
  const allTotal = statusCounts
    ? statusCounts.solved + statusCounts.failed + statusCounts.unsolved
    : serverStatus
      ? null
      : total;
  const countLabel = (label: string, s: Status) => (statusCounts ? `${label} ${statusCounts[s]}` : label);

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
            {/* 상태별 개수는 로그인했을 때만 (비로그인은 로컬 기록과 서버 집계가 달라 숨긴다) */}
            <Pills
              value={status}
              onChange={setStatus}
              options={[
                { v: "all", label: allTotal !== null ? `전체 ${allTotal}` : "전체" },
                { v: "solved", label: countLabel("푼", "solved") },
                { v: "failed", label: countLabel("못 푼", "failed") },
                { v: "unsolved", label: countLabel("안 푼", "unsolved") },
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
                <option value="temperature-asc">온도 낮은 순 (차가움 → 펄펄)</option>
                <option value="temperature-desc">온도 높은 순 (펄펄 → 차가움)</option>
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
        {TEMP_BANDS.map((b) => (
          <span key={b.band} className="inline-flex items-center gap-1">
            <Thermometer t={(b.min + b.max) / 2} size={12} />
            {b.min}~{b.max}° {b.name}
          </span>
        ))}
      </div>

      <Card className="!p-0">
        <ul className="divide-y divide-gray-100">
          {rows.map((p) => (
            <li key={p.id} className="space-y-2 px-5 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <PlatformBadge p={p.platform} />
                <TempBadge t={p.temperature} />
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
                {authed && p.status === "solved" && (
                  <span className="ml-auto flex items-center gap-1 text-xs text-gray-400">
                    이 문제, 체감 온도는?
                    {VOTES.map((o) => (
                      <button
                        key={o.v}
                        onClick={() => vote(p.id, o.v)}
                        className={`rounded px-2 py-0.5 ${votes[p.id] === o.v ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                      >
                        {o.label}
                      </button>
                    ))}
                    {voteErrors[p.id] && <span className="text-red-500">{voteErrors[p.id]}</span>}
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
              {clientFilter && hasMore ? "불러온 문제 중에는 조건에 맞는 문제가 없습니다. 더 불러와 보세요." : "조건에 맞는 문제가 없습니다."}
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
