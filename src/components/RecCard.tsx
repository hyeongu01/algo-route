"use client";

import Link from "next/link";
import { PlatformBadge, Tag } from "@/components/ui";
import { useTagNames } from "@/lib/api/tags.client";
import { problemHref } from "@/lib/slug";
import { EXPECTED_MIN } from "@/lib/solution";
import { bandInfo, bandOf, formatTemp } from "@/lib/temperature";
import type { Problem } from "@/lib/types";
import Thermometer from "./Thermometer";

/** 추천 카드 (규칙 기반·AI 공용). onPass 가 없으면 "패스" 버튼을 숨긴다. */
export default function RecCard({
  problem: p,
  reason,
  bar,
  chip,
  index,
  onPass,
}: {
  problem: Problem;
  reason: string;
  bar: string;
  chip: React.ReactNode;
  index?: number;
  onPass?: () => void;
}) {
  const tagName = useTagNames();
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className={`h-1.5 ${bar}`} />
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-3 flex items-center gap-2">
          {chip}
          <PlatformBadge p={p.platform} />
          {index !== undefined && <span className="ml-auto text-xs text-gray-400">추천 {index + 1}</span>}
        </div>

        <h3 className="text-lg font-semibold leading-snug">{p.title}</h3>

        <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
          <Thermometer t={p.temperature} size={16} />
          <span className="tabular-nums">{formatTemp(p.temperature)}</span>
          <span>{bandInfo(p.temperature).name}</span>
          <span className="text-gray-300">·</span>
          <span>⏱ 권장 {EXPECTED_MIN[bandOf(p.temperature)]}분</span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1">
          {p.tags.map((t) => (
            <Tag key={t}>{tagName(t)}</Tag>
          ))}
        </div>

        <div className="mt-4 flex-1 rounded-lg bg-gray-50 p-3">
          <div className="text-[11px] font-semibold text-gray-400">왜 이 문제?</div>
          <p className="mt-0.5 text-sm text-gray-700">{reason}</p>
        </div>

        <div className="mt-4 flex gap-2">
          <Link href={problemHref(p.id)} className="flex-1 rounded-md bg-indigo-600 py-2 text-center text-sm font-medium text-white hover:bg-indigo-700">
            풀어보기 →
          </Link>
          {onPass && (
            <button onClick={onPass} className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50">
              패스
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
