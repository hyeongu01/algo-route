"use client";

import { useEffect, useState } from "react";
import { Card, PlatformBadge } from "@/components/ui";
import {
  fetchMyRanking,
  fetchRankingPage,
  type MyRanking,
  type Pagination,
  type RankingItem,
  type RankingPeriod,
} from "@/lib/api/rankings";
import { useSession } from "@/lib/auth/client";
import { loginHref } from "@/lib/auth/redirect";

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ok"; items: RankingItem[]; pagination: Pagination };

type Metric = "score" | "weeklyScore";

const SIZE = 20;

function Avatar({ item }: { item: RankingItem }) {
  const { name, picture } = item.user;
  return picture ? (
    // eslint-disable-next-line @next/next/no-img-element -- 외부 프로필 이미지 (도메인 미설정)
    <img src={picture} alt="" className="h-6 w-6 rounded-full" referrerPolicy="no-referrer" />
  ) : (
    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-600">
      {name.slice(0, 1)}
    </span>
  );
}

function Row({ item, metric, mine }: { item: RankingItem; metric: Metric; mine: boolean }) {
  const sub = metric === "score" ? item.solved : item.weeklySolved;
  return (
    <tr className={`border-b border-gray-50 ${mine ? "bg-indigo-50 font-semibold" : ""}`}>
      <td className="py-2 pr-2">{item.rank}</td>
      <td>
        <span className="flex items-center gap-2">
          <Avatar item={item} />
          <span>{item.user.name}</span>
          <span className="hidden gap-1 sm:flex">
            {item.platforms.map((p) => (
              <PlatformBadge key={p} p={p} />
            ))}
          </span>
        </span>
      </td>
      <td className="text-right">{item[metric]}</td>
      <td className="text-right text-gray-500">{sub}</td>
      <td className="text-right text-gray-500">{item.streak}일</td>
    </tr>
  );
}

function MyRankRow({ my, period, metric }: { my: MyRanking | undefined; period: RankingPeriod; metric: Metric }) {
  if (!my) return null;
  if (!my.item) {
    return (
      <p className="mt-3 border-t border-gray-100 pt-3 text-sm text-gray-500">
        {period === "weekly" ? "이번 주에 푼 문제가 없어요." : "아직 순위가 없어요. 문제를 풀면 랭킹에 올라가요."}
      </p>
    );
  }
  return (
    <div className="mt-3 border-t border-gray-100 pt-3">
      <div className="mb-1 text-xs text-gray-400">
        내 순위 · {my.rankedUsers}명 중 {my.item.rank}위
      </div>
      <table className="w-full text-sm">
        <tbody>
          <Row item={my.item} metric={metric} mine />
        </tbody>
      </table>
    </div>
  );
}

function RankingCard({
  period,
  title,
  metric,
  label,
}: {
  period: RankingPeriod;
  title: string;
  metric: Metric;
  label: string;
}) {
  const session = useSession();
  const [state, setState] = useState<State>({ status: "loading" });
  const [more, setMore] = useState(false);
  const [my, setMy] = useState<MyRanking | undefined>();

  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchRankingPage(period, 1, SIZE).then(
      (r) => {
        if (!cancelled) setState({ status: "ok", ...r });
      },
      (e: unknown) => {
        console.error("[ranking] load failed", e);
        if (!cancelled) setState({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [period, retry]);

  const authed = session.status === "authenticated";
  useEffect(() => {
    if (!authed) return;
    let cancelled = false;
    void fetchMyRanking(period).then((r) => {
      if (!cancelled) setMy(r);
    });
    return () => {
      cancelled = true;
    };
  }, [authed, period]);

  async function loadMore() {
    if (state.status !== "ok") return;
    setMore(true);
    try {
      const r = await fetchRankingPage(period, state.pagination.page + 1, SIZE);
      setState({ status: "ok", items: [...state.items, ...r.items], pagination: r.pagination });
    } catch (e) {
      console.error("[ranking] load more failed", e);
    } finally {
      setMore(false);
    }
  }

  const myId = session.status === "authenticated" ? session.user.id : null;

  return (
    <Card title={title}>
      {state.status === "loading" && <p className="text-sm text-gray-500">불러오는 중…</p>}
      {state.status === "error" && (
        <div className="flex items-center gap-3 text-sm text-gray-600">
          <span>랭킹을 불러오지 못했어요</span>
          <button
            onClick={() => {
              setState({ status: "loading" });
              setRetry((n) => n + 1);
            }}
            className="rounded-lg border border-gray-200 px-3 py-1 hover:border-gray-300">
            다시 시도
          </button>
        </div>
      )}
      {state.status === "ok" &&
        (state.items.length === 0 ? (
          <p className="text-sm text-gray-500">아직 랭킹에 오른 사용자가 없어요</p>
        ) : (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                  <th className="py-2 pr-2">#</th>
                  <th>사용자</th>
                  <th className="text-right">{label}</th>
                  <th className="text-right">푼 문제</th>
                  <th className="text-right">연속</th>
                </tr>
              </thead>
              <tbody>
                {state.items.map((it) => (
                  <Row key={it.user.id} item={it} metric={metric} mine={it.user.id === myId} />
                ))}
              </tbody>
            </table>
            {state.pagination.page < state.pagination.totalPages && (
              <button
                onClick={() => void loadMore()}
                disabled={more}
                className="mt-3 w-full rounded-lg border border-gray-200 py-1.5 text-sm text-gray-600 hover:border-gray-300 disabled:opacity-50"
              >
                {more ? "불러오는 중…" : "더 보기"}
              </button>
            )}
          </>
        ))}

      {session.status === "anonymous" && (
        <p className="mt-3 border-t border-gray-100 pt-3 text-sm text-gray-500">
          <a href={loginHref("/ranking")} className="font-medium text-indigo-600 hover:underline">
            로그인하면 내 순위를 볼 수 있어요
          </a>
        </p>
      )}
      {authed &&
        state.status === "ok" &&
        (my?.item && state.items.some((it) => it.user.id === my.item?.user.id) ? null : (
          <MyRankRow my={my} period={period} metric={metric} />
        ))}
    </Card>
  );
}

export default function RankingBoard() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <RankingCard period="all" title="전체 점수" metric="score" label="점수" />
      <RankingCard period="weekly" title="이번 주 풀이" metric="weeklyScore" label="주간" />
    </div>
  );
}
