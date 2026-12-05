import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import AttemptHistory from "@/components/AttemptHistory";
import QnaLink from "@/components/QnaLink";
import ProblemSummary from "@/components/ProblemSummary";
import ProblemWorkspace from "@/components/ProblemWorkspace";
import { splitProblemId } from "@/lib/api/problems";
import { getProblemDetail, getWarmupCandidates } from "@/lib/api/problems.server";
import type { Problem } from "@/lib/types";
import { idFromSlug } from "@/lib/slug";

// generateStaticParams가 없어 [id]의 App Shell을 URL 없이 prerender하는데, (site) 레이아웃의 Nav가
// usePathname()을 <Suspense> 밖에서 읽어 빌드가 막힌다. Nav를 고치기 전까지 이 라우트는 blocking 허용.
// TODO: 레이아웃에서 <Nav />를 <Suspense>로 감싸면 제거.
export const instant = false;

/** 못 풀었을 때 권하는 워밍업: 태그가 겹치고 더 순한 문제 (안 푼/못 푼 우선 → 겹치는 태그 많은 순 → 맵기 높은 순, 3개). */
function pickRelated(problem: Problem, candidates: Problem[]): Problem[] {
  // 서버 캐시 데이터라 `my`가 없어 후보는 모두 unsolved로 온다 — 정렬 규칙은 그대로 둔다.
  const overlap = (p: Problem) => p.tags.filter((t) => problem.tags.includes(t)).length;
  return candidates
    .filter((p) => p.id !== problem.id && p.spice < problem.spice && overlap(p) > 0)
    .sort((a, b) => Number(a.status === "solved") - Number(b.status === "solved") || overlap(b) - overlap(a) || b.spice - a.spice)
    .slice(0, 3);
}

// params는 <Suspense> 안에서 await한다 (결정 사항 6, ISR with Cache Components).
async function ProblemDetailContent({ params }: Pick<PageProps<"/problems/[id]">, "params">) {
  const { id } = await params;
  const key = splitProblemId(idFromSlug(id));
  if (!key) notFound();
  const detail = await getProblemDetail(key.platform, key.externalId);
  if (!detail) notFound();
  const { problem, summary, constraints } = detail;
  const related = pickRelated(problem, await getWarmupCandidates());

  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
      <div className="order-2 space-y-4 lg:sticky lg:top-4 lg:order-1">
        <AttemptHistory problem={problem} />
        <QnaLink problem={problem} />
      </div>
      <div className="order-1 min-w-0 space-y-4 lg:order-2">
        <ProblemSummary summary={summary} constraints={constraints} />
        <ProblemWorkspace problem={problem} related={related} />
      </div>
    </div>
  );
}

export default function ProblemDetail(props: PageProps<"/problems/[id]">) {
  return (
    <div className="space-y-4">
      <Link href="/problems" className="text-sm text-gray-500 hover:text-indigo-600">
        ← 전체 문제
      </Link>
      <Suspense fallback={<div className="py-12 text-center text-sm text-gray-400">문제를 불러오는 중…</div>}>
        <ProblemDetailContent params={props.params} />
      </Suspense>
    </div>
  );
}
