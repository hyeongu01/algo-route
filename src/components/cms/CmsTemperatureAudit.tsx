"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Card, PlatformBadge, TempBadge } from "@/components/ui";
import { cms } from "@/lib/api/client";
import { cmsErrorMessage } from "@/lib/cms/errors";
import { revalidatePublic } from "@/lib/cms/revalidate";
import { refreshCmsSession } from "@/lib/cms/session";
import {
  cmsErrorOf,
  type CmsError,
  type CmsPagination,
  type CmsTemperatureAuditItem,
  type CmsTemperatureAuditQuery,
  type CmsTemperatureVerdict,
  type UpdateProblemBody,
} from "@/lib/cms/types";

const PAGE_SIZE = 20;

/** 서버 판정 기준 (#5). 화면 설명용 — 판정 자체는 서버가 계산한다. */
const MIN_VOTES = 10;
const THRESHOLD = 0.3;

const VERDICTS: { value: CmsTemperatureVerdict; label: string; stat: string; chip: string }[] = [
  { value: "raise", label: "온도 상향 검토", stat: "상향 검토", chip: "bg-red-100 text-red-700" },
  { value: "lower", label: "온도 하향 검토", stat: "하향 검토", chip: "bg-sky-100 text-sky-700" },
  { value: "ok", label: "적정", stat: "적정", chip: "bg-emerald-100 text-emerald-700" },
  { value: "insufficient", label: "표본 부족", stat: "표본 부족", chip: "bg-gray-100 text-gray-500" },
];
const VERDICT_OF = Object.fromEntries(VERDICTS.map((v) => [v.value, v])) as Record<
  CmsTemperatureVerdict,
  (typeof VERDICTS)[number]
>;

type Counts = Record<CmsTemperatureVerdict, number>;

type CountsResult = { key: number; ok: true; counts: Counts } | { key: number; ok: false; message: string };

type ListResult =
  | { key: string; ok: true; items: CmsTemperatureAuditItem[]; pagination: CmsPagination }
  | { key: string; ok: false; message: string };

class CountError extends Error {
  constructor(readonly info: CmsError) {
    super(info.code ?? `status ${info.status ?? "unknown"}`);
  }
}

/** 판정별 문제 수만 필요하므로 size=1로 요청하고 pagination.total을 쓴다. */
async function countVerdict(verdict: CmsTemperatureVerdict): Promise<number> {
  const { data, error, response } = await cms.GET("/cms/v1/problems/temperature-audit", {
    params: { query: { verdict, page: 1, size: 1 } },
  });
  if (!data) throw new CountError(cmsErrorOf(error, response));
  return data.pagination.total;
}

async function loadCounts(): Promise<Counts> {
  const [raise, lower, ok, insufficient] = await Promise.all(VERDICTS.map((v) => countVerdict(v.value)));
  return { raise, lower, ok, insufficient };
}

/** URL 쿼리 → API 쿼리. 알 수 없는 값은 버린다. */
function readQuery(sp: URLSearchParams): Required<Pick<CmsTemperatureAuditQuery, "page" | "size">> & CmsTemperatureAuditQuery {
  const verdictRaw = sp.get("verdict");
  const verdict = VERDICTS.find((v) => v.value === verdictRaw)?.value;
  const pageNum = Number(sp.get("page"));
  const page = Number.isInteger(pageNum) && pageNum > 0 ? pageNum : 1;
  return { page, size: PAGE_SIZE, verdict };
}



/** 부호 포함 소수 둘째 자리. 반올림해서 0이면 부호 없이. */
function formatSkew(skew: number): string {
  const r = Math.round(skew * 100) / 100;
  if (r === 0) return "0.00";
  return `${r > 0 ? "+" : ""}${r.toFixed(2)}`;
}

function pct(n: number, total: number): string {
  return `${total ? (n / total) * 100 : 0}%`;
}

function VoteBar({ votes }: { votes: CmsTemperatureAuditItem["votes"] }) {
  const { easier, fit, harder, total } = votes;
  if (total === 0) return <span className="text-xs text-gray-400">투표 없음</span>;
  const rate = (n: number) => Math.round((n / total) * 100);
  return (
    <div className="w-48">
      <div
        className="flex h-2.5 overflow-hidden rounded-full bg-gray-100"
        title={`덜 뜨거워요 ${easier} · 딱 좋아요 ${fit} · 더 뜨거워요 ${harder}`}
        aria-label={`덜 뜨거워요 ${rate(easier)}%, 딱 좋아요 ${rate(fit)}%, 더 뜨거워요 ${rate(harder)}%`}
        role="img"
      >
        <div className="bg-sky-400" style={{ width: pct(easier, total) }} />
        <div className="bg-emerald-400" style={{ width: pct(fit, total) }} />
        <div className="bg-red-400" style={{ width: pct(harder, total) }} />
      </div>
      <div className="mt-0.5 flex justify-between text-xs text-gray-400 tabular-nums">
        <span>
          {rate(easier)}% / {rate(fit)}% / {rate(harder)}%
        </span>
        <span>총 {total.toLocaleString("ko-KR")}표</span>
      </div>
    </div>
  );
}

export default function CmsTemperatureAudit() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = useMemo(() => readQuery(new URLSearchParams(searchParams.toString())), [searchParams]);

  /** 쿼리를 바꿔 URL을 교체한다. 필터가 바뀌면 page는 1로. */
  const replaceQuery = useCallback(
    (patch: Record<string, string | undefined>, opts: { keepPage?: boolean } = {}) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined || v === "") next.delete(k);
        else next.set(k, v);
      }
      if (!opts.keepPage) next.delete("page");
      if (next.get("page") === "1") next.delete("page");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );
  const selectVerdict = (v: CmsTemperatureVerdict | undefined) => replaceQuery({ verdict: v });

  // ── 판정별 수치 ──
  const [countsToken, setCountsToken] = useState(0);
  const [countsResult, setCountsResult] = useState<CountsResult | null>(null);
  useEffect(() => {
    let alive = true;
    loadCounts().then(
      (counts) => {
        if (alive) setCountsResult({ key: countsToken, ok: true, counts });
      },
      (e: unknown) => {
        if (!alive) return;
        console.error("[cms] temperature-audit counts failed", e);
        const info = e instanceof CountError ? e.info : undefined;
        // 세션이 만료됐으면 게이트가 로그인 화면으로 보낸다.
        if (info?.status === 401) void refreshCmsSession();
        setCountsResult({
          key: countsToken,
          ok: false,
          message: cmsErrorMessage(info?.code, "수치를 불러오지 못했어요."),
        });
      },
    );
    return () => {
      alive = false;
    };
  }, [countsToken]);
  // 다시 불러오는 동안에는 이전 수치를 그대로 보여준다.
  const counts = countsResult?.ok ? countsResult.counts : undefined;

  // ── 목록 ──
  const [listToken, setListToken] = useState(0);
  const requestKey = `${JSON.stringify(query)}#${listToken}`;
  const [result, setResult] = useState<ListResult | null>(null);
  useEffect(() => {
    let alive = true;
    cms
      .GET("/cms/v1/problems/temperature-audit", { params: { query } })
      .then(({ data, error, response }) => {
        if (!alive) return;
        if (data) setResult({ key: requestKey, ok: true, items: data.data, pagination: data.pagination });
        else {
          const err = cmsErrorOf(error, response);
          console.error("[cms] GET /cms/v1/problems/temperature-audit failed", err);
          if (err.status === 401) void refreshCmsSession();
          setResult({ key: requestKey, ok: false, message: cmsErrorMessage(err.code, "목록을 불러오지 못했어요.") });
        }
      })
      .catch((e) => {
        console.error("[cms] GET /cms/v1/problems/temperature-audit failed", e);
        if (alive) setResult({ key: requestKey, ok: false, message: "목록을 불러오지 못했어요." });
      });
    return () => {
      alive = false;
    };
  }, [query, requestKey]);
  const loading = result?.key !== requestKey;

  // ── 온도 바로 적용 (행 안의 인라인 확인) ──
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; message: string; details: string[] } | null>(null);

  async function applyTemperature(p: CmsTemperatureAuditItem) {
    if (p.suggestedTemperature === null) return;
    setApplyingId(p.id);
    setRowError(null);
    try {
      const body: UpdateProblemBody = { temperature: p.suggestedTemperature };
      const { error, response } = await cms.PATCH("/cms/v1/problems/{id}", {
        params: { path: { id: p.id } },
        body,
      });
      if (!response.ok) {
        const err = cmsErrorOf(error, response);
        console.error("[cms] PATCH /cms/v1/problems/{id} failed", err);
        if (err.status === 401) void refreshCmsSession();
        setRowError({ id: p.id, message: cmsErrorMessage(err.code, "온도를 바꾸지 못했어요."), details: err.details });
        return;
      }
      setConfirmingId(null);
      await revalidatePublic({ problem: { platform: p.platform, externalId: p.externalId } });
      // 판정이 바뀌어 필터 목록의 마지막 행이 빠지면 앞 페이지로.
      if (query.verdict && result?.ok && result.items.length === 1 && query.page > 1) {
        replaceQuery({ page: String(query.page - 1) }, { keepPage: true });
      } else {
        setListToken((n) => n + 1);
      }
      setCountsToken((n) => n + 1);
    } catch (e) {
      console.error("[cms] PATCH /cms/v1/problems/{id} failed", e);
      setRowError({ id: p.id, message: "온도를 바꾸지 못했어요.", details: [] });
    } finally {
      setApplyingId(null);
    }
  }

  const pagination = result?.ok ? result.pagination : null;
  const v = (n: number | undefined) => (n === undefined ? "–" : n.toLocaleString("ko-KR"));
  const tabClass = (active: boolean) =>
    `rounded-full px-3 py-1 text-sm ${active ? "bg-slate-900 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`;

  return (
    <div className="space-y-6">
      {countsResult && !countsResult.ok && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{countsResult.message}</span>
          <button
            type="button"
            onClick={() => setCountsToken((n) => n + 1)}
            className="rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium hover:bg-red-100"
          >
            다시 시도
          </button>
        </div>
      )}

      {/* 판정별 수치 — 눌러서 그 판정만 보기 (다시 누르면 해제) */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4" aria-busy={!countsResult}>
        {VERDICTS.map((verdict) => {
          const active = query.verdict === verdict.value;
          return (
            <button
              key={verdict.value}
              type="button"
              onClick={() => selectVerdict(active ? undefined : verdict.value)}
              aria-pressed={active}
              className={`block rounded-xl border border-gray-200 bg-white p-5 text-left shadow-sm transition hover:ring-2 hover:ring-slate-300 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none ${
                active ? "ring-2 ring-slate-900" : ""
              }`}
            >
              {/* <Stat>은 <section>이라 버튼 안에 넣지 않고 같은 모양으로 그린다 */}
              <span className="block text-xs text-gray-500">{verdict.stat}</span>
              <span className="mt-1 block text-3xl font-bold text-gray-900">{v(counts?.[verdict.value])}</span>
              <span className="mt-1 block text-xs text-gray-400">
                {verdict.value === "insufficient"
                  ? `투표 ${MIN_VOTES}건 미만`
                  : active
                    ? "눌러서 필터 해제"
                    : "눌러서 이 판정만 보기"}
              </span>
            </button>
          );
        })}
      </div>

      <Card title="판정 기준">
        <ul className="list-disc space-y-1 pl-5 text-sm text-gray-600">
          <li>판정은 서버가 계산합니다.</li>
          <li>쏠림 지수 = (더 뜨거워요 − 덜 뜨거워요) ÷ 전체 투표. +면 현재 온도보다 실제로 더 어렵다는 뜻입니다.</li>
          <li>
            투표 {MIN_VOTES}건 미만(투표 없음 포함)은 표본 부족. {MIN_VOTES}건 이상에서 쏠림 지수가 +{THRESHOLD} 이상이면
            상향, −{THRESHOLD} 이하면 하향 검토이고 (경계 포함) 10°씩 올리거나 내린 온도를 제안합니다. 나머지는 적정입니다.
          </li>
          <li>목록은 상향·하향 검토 → 적정 → 표본 부족 순, 그 안에서 쏠림이 큰 순입니다.</li>
        </ul>
      </Card>

      <div className="space-y-4">
        {/* 판정 탭 */}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="판정 필터">
          <button
            type="button"
            onClick={() => selectVerdict(undefined)}
            aria-pressed={!query.verdict}
            className={tabClass(!query.verdict)}
          >
            전체
          </button>
          {VERDICTS.map((verdict) => (
            <button
              key={verdict.value}
              type="button"
              onClick={() => selectVerdict(verdict.value)}
              aria-pressed={query.verdict === verdict.value}
              className={tabClass(query.verdict === verdict.value)}
            >
              {verdict.stat}
            </button>
          ))}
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
                <th className="px-3 py-2 font-medium">현재 온도</th>
                <th className="px-3 py-2 font-medium">투표 (덜 / 딱 / 더 뜨거워요)</th>
                <th className="px-3 py-2 text-right font-medium">쏠림</th>
                <th className="px-3 py-2 font-medium">판정</th>
                <th className="px-3 py-2 font-medium">제안 온도</th>
              </tr>
            </thead>
            <tbody>
              {result && !result.ok && (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-red-600" role="alert">
                    {result.message}{" "}
                    <button type="button" onClick={() => setListToken((n) => n + 1)} className="ml-1 underline">
                      다시 시도
                    </button>
                  </td>
                </tr>
              )}
              {!result && (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-gray-500" role="status">
                    불러오는 중…
                  </td>
                </tr>
              )}
              {result?.ok && result.items.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-gray-500">
                    해당하는 문제가 없어요.
                  </td>
                </tr>
              )}
              {result?.ok &&
                result.items.map((p) => {
                  const verdict = VERDICT_OF[p.verdict];
                  const confirming = confirmingId === p.id;
                  const applying = applyingId === p.id;
                  return (
                    <tr key={p.id} className="border-b border-gray-100 align-middle last:border-0">
                      <td className="px-3 py-2">
                        <PlatformBadge p={p.platform} />
                      </td>
                      <td className="px-3 py-2">
                        <Link href={`/cms/problems/${p.id}`} className="font-medium text-gray-900 hover:underline">
                          {p.title}
                        </Link>
                        <div className="text-xs text-gray-400">{p.externalId}</div>
                      </td>
                      <td className="px-3 py-2">
                        <TempBadge t={p.temperature} />
                      </td>
                      <td className="px-3 py-2">
                        <VoteBar votes={p.votes} />
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatSkew(p.skew)}</td>
                      <td className="px-3 py-2">
                        <span className={`whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium ${verdict.chip}`}>
                          {verdict.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {p.suggestedTemperature === null ? (
                          <span className="text-xs text-gray-300">–</span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <TempBadge t={p.suggestedTemperature} />
                            {confirming ? (
                              <span className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void applyTemperature(p)}
                                  disabled={applying}
                                  className="rounded bg-slate-900 px-2 py-1 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                                >
                                  {applying ? "바꾸는 중…" : `${p.temperature} → ${p.suggestedTemperature} 확인`}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmingId(null);
                                    setRowError(null);
                                  }}
                                  disabled={applying}
                                  className="rounded border border-gray-300 px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                                >
                                  취소
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmingId(p.id);
                                  setRowError(null);
                                }}
                                disabled={applyingId !== null}
                                className="rounded border border-gray-300 px-2 py-1 text-xs text-gray-700 hover:bg-gray-100 disabled:opacity-40"
                              >
                                온도 {p.suggestedTemperature}°로 변경
                              </button>
                            )}
                          </div>
                        )}
                        {rowError?.id === p.id && (
                          <div className="mt-1 text-xs text-red-600" role="alert">
                            <p>{rowError.message}</p>
                            {rowError.details.length > 0 && (
                              <ul className="list-disc pl-4">
                                {rowError.details.map((d) => (
                                  <li key={d}>{d}</li>
                                ))}
                              </ul>
                            )}
                          </div>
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
    </div>
  );
}
