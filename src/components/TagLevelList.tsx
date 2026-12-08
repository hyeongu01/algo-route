"use client";

import type { TagLevel } from "@/lib/api/my-records";
import { bandInfo, formatTemp, tempColor } from "@/lib/temperature";

const DAY_MS = 86400000;
const dayNum = (d: string) => Date.parse(`${d}T00:00:00Z`);
const dayStr = (n: number) => new Date(n).toISOString().slice(0, 10);

/** 태그별 숙련도 목록. today 는 KST `YYYY-MM-DD`. */
export default function TagLevelList({ levels, today }: { levels: TagLevel[]; today: string }) {
  const t = dayNum(today);
  const sorted = [...levels].sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
  return (
    <ul className="space-y-2 text-sm">
      {sorted.map((l) => {
        const idle = l.lastSolvedAt ? Math.floor((t - dayNum(dayStr(l.lastSolvedAt.getTime() + 9 * 3600_000))) / DAY_MS) : null;
        const color = tempColor(l.level);
        return (
          <li key={l.slug} className="flex items-center gap-3">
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
      })}
    </ul>
  );
}
