"use client";

import { AiError, type AiAnalysis, formatResetTime, useAiAnalysis, useAiQuota } from "@/lib/api/ai";
import { toDate } from "@/lib/api/types";
import type { SolveRecord } from "@/lib/records";

const LOGIN_HINT = "로그인한 뒤 저장한 풀이는 AI 분석을 받을 수 있어요";

export default function AiAnalysisPanel({ record, compact = false }: { record: SolveRecord; compact?: boolean }) {
  if (!record.id) return <p className="mt-3 text-xs text-gray-400">{LOGIN_HINT}</p>;
  return <Inner id={record.id} initial={record.aiAnalysis} compact={compact} />;
}

function Inner({ id, initial, compact }: { id: string; initial: AiAnalysis | null | undefined; compact: boolean }) {
  const { analysis, pending, error, run } = useAiAnalysis(id, initial);
  const { status, quota } = useAiQuota();
  const box = `mt-4 rounded-md border border-violet-100 bg-violet-50/50 ${compact ? "p-3" : "p-4"}`;

  if (status === "anonymous") return <p className="mt-3 text-xs text-gray-400">{LOGIN_HINT}</p>;

  if (analysis) {
    return (
      <div className={box}>
        <div className="mb-2 text-xs font-semibold text-violet-600">🤖 AI 분석</div>
        <p className="text-sm font-bold">{analysis.summary}</p>
        <p className="mt-2 text-sm text-gray-700">시간 복잡도 {analysis.timeComplexity}</p>
        {analysis.suggestions.length > 0 && (
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-gray-700">
            {analysis.suggestions.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-gray-400">
          분석: {toDate(analysis.createdAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })}
        </p>
      </div>
    );
  }

  const q = quota?.analysis;
  const notFound = error?.code === "attempt_not_found";
  const exhausted = q != null && q.remaining === 0;
  return (
    <div className={box}>
      <div className="mb-2 text-xs font-semibold text-violet-600">🤖 AI 분석</div>
      <div className="flex flex-wrap items-center gap-3">
        {!notFound && (
          <button
            type="button"
            onClick={run}
            disabled={pending || exhausted}
            className="rounded-md bg-violet-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-gray-300"
          >
            {pending ? "분석 중…" : error && error.status !== 429 ? "다시 시도" : "🤖 AI 분석 받기"}
          </button>
        )}
        {q && !notFound &&
          (exhausted ? (
            <span className="text-xs text-gray-500">오늘 한도를 다 썼어요 · {formatResetTime(toDate(q.resetAt))}에 초기화</span>
          ) : (
            <span className="text-xs text-gray-500">
              오늘 {q.remaining}/{q.limit}회 남음
            </span>
          ))}
      </div>
      {error instanceof AiError && <p className="mt-2 text-xs text-rose-600">{error.message}</p>}
    </div>
  );
}
