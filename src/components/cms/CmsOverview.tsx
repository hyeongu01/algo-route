"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, Stat } from "@/components/ui";
import { cms } from "@/lib/api/client";
import { cmsErrorMessage } from "@/lib/cms/errors";
import { refreshCmsSession } from "@/lib/cms/session";
import { cmsErrorOf, type CmsError, type CmsProblemListQuery, type CmsTemperatureVerdict } from "@/lib/cms/types";

type Counts = {
  total: number;
  leetcode: number;
  programmers: number;
  incomplete: number;
  tags: number;
  temperatureRaise: number;
  temperatureLower: number;
};

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; counts: Counts };

class CountError extends Error {
  constructor(readonly info: CmsError) {
    super(info.code ?? `status ${info.status ?? "unknown"}`);
  }
}

/** 조건에 맞는 문제 수만 필요하므로 size=1로 요청하고 pagination.total을 쓴다. */
async function countProblems(filter: Omit<CmsProblemListQuery, "page" | "size" | "sort">): Promise<number> {
  const { data, error, response } = await cms.GET("/cms/v1/problems", {
    params: { query: { ...filter, page: 1, size: 1 } },
  });
  if (!data) throw new CountError(cmsErrorOf(error, response));
  return data.pagination.total;
}

async function countTags(): Promise<number> {
  const { data, error, response } = await cms.GET("/cms/v1/tags");
  if (!data) throw new CountError(cmsErrorOf(error, response));
  return data.data.length;
}

/** 온도 감사에서 이 판정의 문제 수 (size=1의 pagination.total). */
async function countTemperatureVerdict(verdict: CmsTemperatureVerdict): Promise<number> {
  const { data, error, response } = await cms.GET("/cms/v1/problems/temperature-audit", {
    params: { query: { verdict, page: 1, size: 1 } },
  });
  if (!data) throw new CountError(cmsErrorOf(error, response));
  return data.pagination.total;
}

async function loadCounts(): Promise<Counts> {
  const [total, leetcode, programmers, incomplete, tags, temperatureRaise, temperatureLower] = await Promise.all([
    countProblems({}),
    countProblems({ platform: "leetcode" }),
    countProblems({ platform: "programmers" }),
    countProblems({ incomplete: true }),
    countTags(),
    countTemperatureVerdict("raise"),
    countTemperatureVerdict("lower"),
  ]);
  return { total, leetcode, programmers, incomplete, tags, temperatureRaise, temperatureLower };
}

const MENU = [
  { href: "/cms/problems", title: "문제 관리", desc: "문제를 등록·수정·삭제하고 요약·제한을 채웁니다." },
  { href: "/cms/tags", title: "태그 관리", desc: "태그를 추가·수정·삭제합니다." },
  { href: "/cms/difficulty", title: "난이도(온도) 관리", desc: "푼 사람들의 체감 투표로 문제별 온도가 적절한지 확인합니다." },
] as const;

export default function CmsOverview() {
  const [state, setState] = useState<State>({ status: "loading" });

  // 다시 시도할 때 올려서 effect를 다시 돌린다.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadCounts().then(
      (counts) => {
        if (!cancelled) setState({ status: "ready", counts });
      },
      (e: unknown) => {
        if (cancelled) return;
        console.error("[cms] overview counts failed", e);
        const info = e instanceof CountError ? e.info : undefined;
        // 세션이 만료됐으면 게이트가 로그인 화면으로 보낸다.
        if (info?.status === 401) void refreshCmsSession();
        setState({ status: "error", message: cmsErrorMessage(info?.code, "수치를 불러오지 못했어요.") });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = () => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  };

  const c = state.status === "ready" ? state.counts : undefined;
  const v = (n: number | undefined) => (n === undefined ? "–" : n.toLocaleString());

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">관리자</h1>

      {state.status === "error" && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{state.message}</span>
          <button
            type="button"
            onClick={retry}
            className="rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium hover:bg-red-100"
          >
            다시 시도
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4" aria-busy={state.status === "loading"}>
        <Stat label="전체 문제" value={v(c?.total)} sub={c ? `LeetCode ${v(c.leetcode)} · 프로그래머스 ${v(c.programmers)}` : undefined} />
        <Link
          href="/cms/problems?incomplete=true"
          className="block rounded-xl transition hover:ring-2 hover:ring-slate-300 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none"
        >
          <Stat label="요약·제한 미작성" value={v(c?.incomplete)} sub="눌러서 채울 문제 보기" />
        </Link>
        <Stat label="태그" value={v(c?.tags)} />
        <Link
          href="/cms/difficulty"
          className="block rounded-xl transition hover:ring-2 hover:ring-slate-300 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none"
        >
          <Stat
            label="온도 조정 검토"
            value={c ? v(c.temperatureRaise + c.temperatureLower) : "–"}
            sub={c ? `상향 ${v(c.temperatureRaise)} · 하향 ${v(c.temperatureLower)}` : undefined}
          />
        </Link>
      </div>

      <Card title="관리 메뉴">
        <ul className="divide-y divide-gray-100 text-sm">
          {MENU.map((m) => (
            <li key={m.href} className="flex items-center justify-between py-2">
              <div>
                <div className="font-medium">{m.title}</div>
                <div className="text-xs text-gray-500">{m.desc}</div>
              </div>
              <Link href={m.href} className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700">
                열기
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
