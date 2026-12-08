"use client";

import { useState } from "react";
import { AiError, formatResetTime, requestRecommendations, useAiQuota, type AiRecommendation } from "@/lib/api/ai";
import { toDate } from "@/lib/api/types";
import { useSession } from "@/lib/auth/client";
import RecCard from "./RecCard";

export default function AiRecommendSection() {
  const session = useSession();
  if (session.status !== "authenticated") return null;
  return <Inner />;
}

function Inner() {
  const { quota } = useAiQuota();
  const [items, setItems] = useState<AiRecommendation[] | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const q = quota?.recommend;
  const exhausted = q != null && q.remaining === 0;

  const run = async () => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      setItems(await requestRecommendations());
    } catch (e) {
      setError(e instanceof AiError ? e.message : "AI 추천을 받지 못했어요. 잠시 후 다시 시도해주세요");
    } finally {
      setPending(false);
    }
  };

  return (
    <section className="space-y-4 rounded-xl border border-violet-100 bg-violet-50/50 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="font-semibold">🤖 AI 추천</div>
        <button
          type="button"
          onClick={run}
          disabled={pending || exhausted}
          className="rounded-md bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-gray-300"
        >
          {pending ? "추천 받는 중…" : "🤖 AI 추천 받기"}
        </button>
        <span className="text-xs text-gray-400">1회 차감</span>
        {q &&
          (exhausted ? (
            <span className="text-xs text-gray-500">오늘 한도를 다 썼어요 · {formatResetTime(toDate(q.resetAt))}에 초기화</span>
          ) : (
            <span className="text-xs text-gray-500">
              오늘 {q.remaining}/{q.limit}회 남음
            </span>
          ))}
      </div>

      {error && <p className="text-sm text-rose-600">{error}</p>}

      {!pending && items && items.length === 0 && !error && (
        <p className="text-sm text-gray-500">지금 추천할 문제가 없어요 (선호 플랫폼의 안 푼 문제가 없어요)</p>
      )}

      {items && items.length > 0 && (
        <div className="grid gap-4 md:grid-cols-3">
          {items.map(({ problem, reason }, i) => (
            <RecCard
              key={problem.id}
              problem={problem}
              reason={reason}
              bar="bg-violet-400"
              index={i}
              chip={<span className="rounded bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-700">🤖 AI 추천</span>}
            />
          ))}
        </div>
      )}
    </section>
  );
}
