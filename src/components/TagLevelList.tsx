"use client";

import { useState } from "react";
import type { TagLevel } from "@/lib/api/my-records";
import { bandInfo, formatTemp, tempColor } from "@/lib/temperature";

const DAY_MS = 86400000;
const dayNum = (d: string) => Date.parse(`${d}T00:00:00Z`);
const dayStr = (n: number) => new Date(n).toISOString().slice(0, 10);

/** 처음에 보여줄 푼 태그 수. 나머지는 "더 보기"로 편다. */
const INITIAL = 8;

function Row({ l, idle }: { l: TagLevel; idle: number | null }) {
  const color = tempColor(l.level);
  return (
    <li className="flex items-center gap-3">
      <span className="w-24 shrink-0 truncate" title={l.name}>{l.name}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100">
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, l.level))}%`, backgroundColor: color }} />
      </div>
      <span className="w-24 shrink-0 text-right tabular-nums" style={{ color }}>
        {formatTemp(l.level)} · {bandInfo(l.level).name}
      </span>
      <span className={`w-20 shrink-0 text-right ${idle === null ? "text-gray-400" : "text-gray-500"}`}>
        {idle === null ? "시작 온도 기준" : `${idle}일 전`}
      </span>
    </li>
  );
}

/**
 * 태그별 숙련도 목록. today 는 KST `YYYY-MM-DD`.
 * 푼 적 있는 태그만 숙련도 순으로 막대를 그리고(처음엔 INITIAL 개), 아직 안 푼 태그는 모두 시작 온도라 이름만 한 줄로 모은다.
 */
export default function TagLevelList({ levels, today }: { levels: TagLevel[]; today: string }) {
  const [all, setAll] = useState(false);
  const t = dayNum(today);
  const idleOf = (l: TagLevel) => (l.lastSolvedAt ? Math.floor((t - dayNum(dayStr(l.lastSolvedAt.getTime() + 9 * 3600_000))) / DAY_MS) : null);

  const solved = levels.filter((l) => l.lastSolvedAt).sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
  const untouched = levels.filter((l) => !l.lastSolvedAt).sort((a, b) => a.name.localeCompare(b.name));
  const shown = all ? solved : solved.slice(0, INITIAL);

  return (
    <div className="space-y-3 text-sm">
      {solved.length === 0 ? (
        <p className="text-gray-400">아직 푼 문제가 없어요. 문제를 풀면 태그별 숙련도가 여기에 쌓여요.</p>
      ) : (
        <ul className="space-y-2">
          {shown.map((l) => (
            <Row key={l.slug} l={l} idle={idleOf(l)} />
          ))}
        </ul>
      )}
      {solved.length > INITIAL && (
        <button onClick={() => setAll((v) => !v)} className="text-xs font-medium text-indigo-600 hover:underline">
          {all ? "접기" : `${solved.length - INITIAL}개 더 보기`}
        </button>
      )}
      {untouched.length > 0 && (
        <p className="border-t border-gray-100 pt-3 text-xs text-gray-400">
          아직 안 푼 태그 {untouched.length}개는 시작 온도 기준
          {untouched[0] && ` ${formatTemp(untouched[0].level)}`}이에요 · {untouched.map((l) => l.name).join(", ")}
        </p>
      )}
    </div>
  );
}
