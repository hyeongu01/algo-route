"use client";

import Link from "next/link";
import { useLocalDrafts, useRecords } from "@/lib/records";
import { problemHref } from "@/lib/slug";
import { useEffect, useMemo, useState } from "react";
import { Card, PlatformBadge, TempBadge } from "@/components/ui";
import { TEMP_BANDS, type TempBand } from "@/lib/temperature";
import { fetchProblemPage, type PaginationResponse, type ProblemListQuery } from "@/lib/api/problems";
import { useSession } from "@/lib/auth/client";
import type { Platform, Problem, Status } from "@/lib/types";

const STATUS: Record<Status, { label: string; chip: string }> = {
  solved: { label: "푼 문제", chip: "bg-emerald-100 text-emerald-700" },
  in_progress: { label: "시도중", chip: "bg-amber-100 text-amber-700" },
  failed: { label: "못 푼 문제", chip: "bg-rose-100 text-rose-700" },
  unsolved: { label: "안 푼 문제", chip: "bg-gray-100 text-gray-600" },
};
/** 온도 필터: 전체 또는 온도 구간 하나 (TEMP_BANDS 의 band) */
type BandFilter = "all" | `${TempBand}`;

/** 목록 칸: 플랫폼 · 제목 · 난이도 · 풀이 여부 (필드명 행과 같은 격자) */
const COLS = "grid grid-cols-[7.5rem_minmax(0,1fr)_8rem_6.5rem]";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;
const LOAD_ERROR = "문제를 불러오지 못했어요";

/** 사이드바용 세로 선택 목록 */
function Pills<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { v: T; label: string }[] }) {
  return (
    <div className="flex flex-wrap gap-1 lg:flex-col">
      {options.map((o) => (
        <button
          key={o.v}
          onClick={() => onChange(o.v)}
          aria-pressed={value === o.v}
          className={`rounded-md px-3 py-1 text-left text-sm ${value === o.v ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200 lg:bg-transparent"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function FilterSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xs font-semibold text-gray-500">{title}</h2>
      {children}
    </section>
  );
}

/** 한 조건(key)에 대해 받아온 목록. key가 현재 조건과 다르면 아직 로딩 중. */
interface ListState {
  key: string;
  items: Problem[];
  pagination: PaginationResponse | null;
  error: boolean;
}

const STATUSES: Status[] = ["solved", "in_progress", "failed", "unsolved"];

/** 상태를 뺀 서버 조건 (플랫폼·온도·검색). 상태별 개수 요청에도 쓴다. */
function baseQuery(platform: Platform | "all", band: BandFilter, q: string): ProblemListQuery {
  const query: ProblemListQuery = {};
  if (platform !== "all") query.platform = platform;
  const info = band === "all" ? null : TEMP_BANDS[Number(band) - 1];
  if (info) {
    query.temperatureMin = info.min;
    query.temperatureMax = info.max;
  }
  const term = q.trim();
  if (term) query.q = term;
  return query;
}

/**
 * 목록 요청 조건. 정렬은 일단 제목순 고정.
 * 상태(status)는 로그인했을 때만 서버에 보낸다 (서버 기록 = 내 기록).
 * 비로그인이면 보내지 않고 로컬 기록 병합 후 클라이언트에서 거른다 (결정 사항 3).
 */
function buildQuery(base: ProblemListQuery, serverStatus: Status | null): ProblemListQuery {
  const query: ProblemListQuery = { ...base, size: PAGE_SIZE, sort: "title" };
  if (serverStatus) query.status = serverStatus;
  return query;
}

/** 상태별 개수 (로그인 시). 상태마다 size=1 요청을 보내 pagination.total을 쓴다 (이슈 #3 답변). */
async function fetchStatusCounts(base: ProblemListQuery): Promise<Record<Status, number>> {
  const totals = await Promise.all(
    STATUSES.map((status) => fetchProblemPage({ ...base, status, page: 1, size: 1 }).then((r) => r.pagination.total)),
  );
  return { solved: totals[0], in_progress: totals[1], failed: totals[2], unsolved: totals[3] };
}

function appendUnique(cur: Problem[], next: Problem[]): Problem[] {
  const seen = new Set(cur.map((p) => p.id));
  return [...cur, ...next.filter((p) => !seen.has(p.id))];
}

export default function ProblemExplorer() {
  const records = useRecords();
  const drafts = useLocalDrafts();
  const session = useSession();
  const authed = session.status === "authenticated";
  const [platform, setPlatform] = useState<Platform | "all">("all");
  const [status, setStatus] = useState<Status | "all">("all");
  const [band, setBand] = useState<BandFilter>("all");
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [retry, setRetry] = useState(0);
  // 검색어 300ms 디바운스 (결정 사항 4)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [q]);

  const base = useMemo(() => baseQuery(platform, band, debouncedQ), [platform, band, debouncedQ]);
  const serverStatus = authed && status !== "all" ? status : null;
  const query = useMemo(() => buildQuery(base, serverStatus), [base, serverStatus]);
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

  // 로그인: 서버 my 상태 그대로 + 서버에서 상태 필터.
  // 비로그인: 이 브라우저에서 푼/포기한 기록·진행 중 시도가 있으면 상태에 반영하고 클라이언트에서 거른다.
  // (품 > 시도중 > 못 품: 이미 푼 문제는 다시 풀고 있어도 품)
  const mergeLocal = session.status === "anonymous";
  const problems = useMemo(
    () =>
      loading
        ? []
        : mergeLocal
          ? list.items.map((p) => {
              const r = records[p.id];
              if (drafts[p.id] && r?.status !== "solved") return { ...p, status: "in_progress" as const };
              return r ? { ...p, status: r.status } : p;
            })
          : list.items,
    [loading, list.items, records, drafts, mergeLocal],
  );
  const clientFilter = status !== "all" && !serverStatus;
  const rows = useMemo(
    () => (clientFilter ? problems.filter((p) => p.status === status) : problems),
    [problems, status, clientFilter],
  );

  const total = list.pagination && !loading ? list.pagination.total : null;
  // "전체" pill: 상태별 개수가 있으면 그 합, 없으면 (상태 필터를 서버에 안 보냈을 때만) 목록의 total
  const allTotal = statusCounts
    ? statusCounts.solved + statusCounts.in_progress + statusCounts.failed + statusCounts.unsolved
    : serverStatus
      ? null
      : total;
  const countLabel = (label: string, s: Status) => (statusCounts ? `${label} ${statusCounts[s]}` : label);

  return (
    <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start">
      <aside className="space-y-5 rounded-xl border border-gray-200 bg-white p-4 shadow-sm lg:sticky lg:top-4">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="제목 검색"
          aria-label="제목 검색"
          className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm"
        />
        <FilterSection title="플랫폼">
          <Pills
            value={platform}
            onChange={setPlatform}
            options={[{ v: "all", label: "전체 플랫폼" }, { v: "leetcode", label: "LeetCode" }, { v: "programmers", label: "프로그래머스" }]}
          />
        </FilterSection>
        <FilterSection title="온도">
          <Pills
            value={band}
            onChange={setBand}
            options={[
              { v: "all", label: "전체 온도" },
              ...TEMP_BANDS.map((b) => ({ v: `${b.band}` as BandFilter, label: `${b.name} ${b.min}~${b.max}°` })),
            ]}
          />
        </FilterSection>
        <FilterSection title="상태">
          {/* 상태별 개수는 로그인했을 때만 (비로그인은 로컬 기록과 서버 집계가 달라 숨긴다) */}
          <Pills
            value={status}
            onChange={setStatus}
            options={[
              { v: "all", label: allTotal !== null ? `전체 ${allTotal}` : "전체" },
              { v: "unsolved", label: countLabel("시도 안 함", "unsolved") },
              { v: "in_progress", label: countLabel("시도중", "in_progress") },
              { v: "solved", label: countLabel("품", "solved") },
              { v: "failed", label: countLabel("못 품", "failed") },
            ]}
          />
        </FilterSection>
      </aside>

      <div className="min-w-0 space-y-4">
        <p className="text-right text-sm text-gray-400">제목순</p>

        <Card className="!p-0">
          {/* 필드명 행: 칸 사이에 반투명 구분선 */}
          <div className={`${COLS} border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500 [&>*]:px-4 [&>*]:py-2 [&>*+*]:border-l [&>*+*]:border-gray-400/30`}>
            <span>플랫폼</span>
            <span>제목</span>
            <span>난이도</span>
            <span>풀이 여부</span>
          </div>
          <ul className="divide-y divide-gray-200">
            {rows.map((p) => (
              <li key={p.id} className={`${COLS} items-center py-3 [&>*]:px-4`}>
                <span>
                  <PlatformBadge p={p.platform} />
                </span>
                <Link href={problemHref(p.id)} className="truncate font-medium hover:text-indigo-600 hover:underline" title={p.title}>
                  {p.title}
                </Link>
                <span>
                  <TempBadge t={p.temperature} />
                </span>
                <span>
                  <span className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS[p.status].chip}`}>{STATUS[p.status].label}</span>
                </span>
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
    </div>
  );
}
