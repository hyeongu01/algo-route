"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import AttemptDetail from "@/components/AttemptDetail";
import { Card, PlatformBadge, TempBadge } from "@/components/ui";
import { useCatalog, useMyRecords } from "@/lib/api/my-records";
import { useSession } from "@/lib/auth/client";
import { useLocalDrafts, useRecords, type Draft, type SolveRecord } from "@/lib/records";
import { problemHref } from "@/lib/slug";
import { fmtTime, LANGS } from "@/lib/solution";
import type { Problem } from "@/lib/types";

type Tab = "solved" | "in_progress" | "failed";

const TABS: { v: Tab; label: string }[] = [
  { v: "solved", label: "푼 문제" },
  { v: "in_progress", label: "시도중" },
  { v: "failed", label: "못 푼 문제" },
];

const fmtStamp = (iso: string) => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

interface Item {
  problem: Problem;
  record: SolveRecord | undefined;
  draft?: Draft;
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
    () => mine.problems.map((p) => ({
        problem: p,
        record: mine.records[p.id],
        draft: p.status === "in_progress" ? mine.currents[p.id] : undefined,
        status: p.status,
        date: p.lastDate,
      })),
    [mine.problems, mine.records, mine.currents],
  );
  if (mine.status === "loading") return <Notice>불러오는 중…</Notice>;
  if (mine.status === "error") return <Retry onRetry={mine.reload} />;
  return <List items={items} />;
}

/** 비로그인: 이 브라우저(localStorage)의 기록 + API 카탈로그. */
function LocalList() {
  const catalog = useCatalog();
  const records = useRecords();
  const drafts = useLocalDrafts();
  const items = useMemo<Item[]>(() => {
    const byId = new Map(catalog.problems.map((p) => [p.id, p]));
    const ids = new Set<string>([...catalog.problems.filter((p) => p.status !== "unsolved").map((p) => p.id), ...Object.keys(records), ...Object.keys(drafts)]);
    return [...ids]
      .map((id) => {
        const problem = byId.get(id);
        const record = records[id];
        if (!problem) return null;
        const draft = drafts[id];
        // 품 > 시도중 > 못 품 (문제 목록과 같은 규칙: 이미 푼 문제는 다시 풀고 있어도 품)
        const status: string = draft && record?.status !== "solved" && problem.status !== "solved" ? "in_progress" : (record?.status ?? problem.status);
        const stamp = record?.at ?? (status === "in_progress" ? draft?.savedAt : undefined);
        const date = stamp?.slice(0, 10) ?? problem.lastDate;
        return { problem, record, draft: status === "in_progress" ? draft : undefined, status, date, sort: stamp ?? problem.lastDate };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.sort.localeCompare(a.sort));
  }, [catalog.problems, records, drafts]);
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
  const [tab, setTab] = useState<Tab>("solved");

  const count = (t: Tab) => items.filter((i) => i.status === t).length;
  const rows = items.filter((i) => i.status === tab);

  return (
    <div className="space-y-4">
      <div className="flex gap-1">
        {TABS.map(({ v: t, label }) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-md px-3 py-1 text-sm ${tab === t ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
          >
            {label} {count(t)}
          </button>
        ))}
      </div>

      <Card className="!p-0">
        <ul className="divide-y divide-gray-100">
          {rows.map(({ problem: p, record: r, draft: d, date }) => (
            <li key={p.id}>
              <details className="group">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-5 py-3 hover:bg-gray-50">
                  <span className="text-gray-400 transition group-open:rotate-90">▸</span>
                  <PlatformBadge p={p.platform} />
                  <TempBadge t={p.temperature} />
                  <span className="font-medium">{p.title}</span>
                  <span className="ml-auto flex items-center gap-3 text-xs text-gray-400">
                    {r && <span>{LANGS.find((l) => l.v === r.lang)?.label} · {fmtTime(r.seconds)}</span>}
                    {d && <span>경과 {fmtTime(d.seconds)} · 마지막 저장 {fmtStamp(d.savedAt)}</span>}
                    {!d && !r?.memo && !r?.code && <span className="rounded bg-gray-100 px-1.5 py-0.5">기록 없음</span>}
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
                      {d ? "이어서 풀기" : "다시 풀기"}
                    </Link>
                  </div>

                  {d && (
                    <div className="space-y-2 text-sm">
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-700">시도중</span>
                      {d.memo && <p className="line-clamp-3 whitespace-pre-wrap text-gray-700">{d.memo}</p>}
                      {d.code && (
                        <pre className="max-h-40 overflow-auto rounded-md bg-gray-900 p-3 text-xs text-gray-100">{d.code.split("\n").slice(0, 10).join("\n")}</pre>
                      )}
                      {!d.memo && !d.code && <p className="text-gray-400">아직 작성한 내용이 없어요.</p>}
                    </div>
                  )}

                  {r && <AttemptDetail record={r} />}
                </div>
              </details>
            </li>
          ))}
          {rows.length === 0 && (
            <li className="px-5 py-10 text-center text-sm text-gray-400">
              {tab === "solved" ? "아직 푼 문제가 없어요." : tab === "in_progress" ? "시도중인 문제가 없어요." : "못 푼 문제가 없어요. 풀이 중 '못 풀겠어요'를 누르면 여기에 쌓입니다."}
            </li>
          )}
        </ul>
      </Card>
    </div>
  );
}
