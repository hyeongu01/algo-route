"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import AttemptDetail from "@/components/AttemptDetail";
import { Card, PlatformBadge, TempBadge, Tag } from "@/components/ui";
import { useCatalog, useMyRecords } from "@/lib/api/my-records";
import { useTagNames } from "@/lib/api/tags.client";
import { useSession } from "@/lib/auth/client";
import { useRecords, type SolveRecord } from "@/lib/records";
import { problemHref } from "@/lib/slug";
import { fmtTime, LANGS } from "@/lib/solution";
import type { Problem } from "@/lib/types";

type Tab = "solved" | "failed";

interface Item {
  problem: Problem;
  record: SolveRecord | undefined;
  status: string;
  date: string;
}

function Notice({ children }: { children: React.ReactNode }) {
  return <p className="rounded-md bg-gray-50 px-4 py-3 text-sm text-gray-500">{children}</p>;
}

function Retry({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-md bg-gray-50 px-4 py-3 text-sm text-gray-500">
      기록을 불러오지 못했어요
      <button onClick={onRetry} className="rounded-md border border-gray-300 bg-white px-3 py-1 text-gray-700 hover:bg-gray-50">
        다시 시도
      </button>
    </div>
  );
}

export default function MySolutions() {
  const session = useSession();
  if (session.status === "loading") return <Notice>불러오는 중…</Notice>;
  return session.status === "authenticated" ? <MineList /> : <LocalList />;
}

/** 로그인: 서버 기록 (최근 시도순 그대로). localStorage 는 읽지 않는다. */
function MineList() {
  const mine = useMyRecords();
  const items = useMemo<Item[]>(
    () => mine.problems.map((p) => ({ problem: p, record: mine.records[p.id], status: p.status, date: p.lastDate })),
    [mine.problems, mine.records],
  );
  if (mine.status === "loading") return <Notice>불러오는 중…</Notice>;
  if (mine.status === "error") return <Retry onRetry={mine.reload} />;
  return <List items={items} />;
}

/** 비로그인: 이 브라우저(localStorage)의 기록 + API 카탈로그. */
function LocalList() {
  const catalog = useCatalog();
  const records = useRecords();
  const items = useMemo<Item[]>(() => {
    const byId = new Map(catalog.problems.map((p) => [p.id, p]));
    const ids = new Set<string>([...catalog.problems.filter((p) => p.status !== "unsolved").map((p) => p.id), ...Object.keys(records)]);
    return [...ids]
      .map((id) => {
        const problem = byId.get(id);
        const record = records[id];
        if (!problem) return null;
        const status = record?.status ?? problem.status;
        const date = record?.at.slice(0, 10) ?? problem.lastDate;
        return { problem, record, status, date, sort: record?.at ?? problem.lastDate };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.sort.localeCompare(a.sort));
  }, [catalog.problems, records]);
  return (
    <div className="space-y-4">
      <Notice>이 브라우저에만 저장된 기록이에요. 로그인한 뒤 남긴 기록은 계정에 저장돼요.</Notice>
      {catalog.status === "loading" ? (
        <Notice>불러오는 중…</Notice>
      ) : catalog.status === "error" ? (
        <Retry onRetry={catalog.reload} />
      ) : (
        <List items={items} />
      )}
    </div>
  );
}

function List({ items }: { items: Item[] }) {
  const tagName = useTagNames();
  const [tab, setTab] = useState<Tab>("solved");

  const count = (t: Tab) => items.filter((i) => i.status === t).length;
  const rows = items.filter((i) => i.status === tab);

  return (
    <div className="space-y-4">
      <div className="flex gap-1">
        {(["solved", "failed"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-md px-3 py-1 text-sm ${tab === t ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
          >
            {t === "solved" ? "푼 문제" : "못 푼 문제"} {count(t)}
          </button>
        ))}
      </div>

      <Card className="!p-0">
        <ul className="divide-y divide-gray-100">
          {rows.map(({ problem: p, record: r, date }) => (
            <li key={p.id}>
              <details className="group">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-3 hover:bg-gray-50">
                  <span className="text-gray-400 transition group-open:rotate-90">▸</span>
                  <PlatformBadge p={p.platform} />
                  <TempBadge t={p.temperature} />
                  <span className="font-medium">{p.title}</span>
                  <span className="ml-auto flex items-center gap-3 text-xs text-gray-400">
                    {r && <span>{LANGS.find((l) => l.v === r.lang)?.label} · {fmtTime(r.seconds)}</span>}
                    {!r?.memo && !r?.code && <span className="rounded bg-gray-100 px-1.5 py-0.5">기록 없음</span>}
                    <span>{date}</span>
                  </span>
                </summary>

                <div className="space-y-5 border-t border-gray-50 bg-gray-50/50 px-5 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {p.url && (
                      <a href={p.url} target="_blank" rel="noreferrer" className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
                        문제 링크 열기 ↗
                      </a>
                    )}
                    <Link href={problemHref(p.id)} className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm text-white hover:bg-indigo-700">
                      다시 풀기
                    </Link>
                    <span className="flex flex-wrap gap-1">
                      {p.tags.map((t) => (
                        <Tag key={t}>{tagName(t)}</Tag>
                      ))}
                    </span>
                  </div>

                  <AttemptDetail record={r} />
                </div>
              </details>
            </li>
          ))}
          {rows.length === 0 && (
            <li className="px-5 py-10 text-center text-sm text-gray-400">
              {tab === "solved" ? "아직 푼 문제가 없어요." : "못 푼 문제가 없어요. 풀이 중 '못 풀겠어요'를 누르면 여기에 쌓입니다."}
            </li>
          )}
        </ul>
      </Card>
    </div>
  );
}
