import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import AttemptHistory from "@/components/AttemptHistory";
import QnaLink from "@/components/QnaLink";
import ProblemSummary from "@/components/ProblemSummary";
import ProblemWorkspace from "@/components/ProblemWorkspace";
import { splitProblemId } from "@/lib/api/problems";
import { getProblemDetail, getWarmups } from "@/lib/api/problems.server";
import { getTags } from "@/lib/api/tags";
import { TagNamesProvider } from "@/lib/api/tags.client";
import { idFromSlug } from "@/lib/slug";

// params는 <Suspense> 안에서 await한다 (결정 사항 6, ISR with Cache Components).
async function ProblemDetailContent({
  params,
}: Pick<PageProps<"/problems/[id]">, "params">) {
  const { id } = await params;
  const key = splitProblemId(idFromSlug(id));
  if (!key) notFound();
  const detail = await getProblemDetail(key.platform, key.externalId);
  if (!detail) notFound();
  const { problem, summary, constraints } = detail;
  const [related, tags] = await Promise.all([
    getWarmups(detail.apiId, problem.tags, problem.temperature),
    getTags(),
  ]);

  return (
    <TagNamesProvider tags={tags}>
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
    </TagNamesProvider>
  );
}

export default function ProblemDetail(props: PageProps<"/problems/[id]">) {
  return (
    <div className="space-y-4">
      <Link
        href="/problems"
        className="text-sm text-gray-500 hover:text-indigo-600"
      >
        ← 전체 문제
      </Link>
      <Suspense
        fallback={
          <div className="py-12 text-center text-sm text-gray-400">
            문제를 불러오는 중…
          </div>
        }
      >
        <ProblemDetailContent params={props.params} />
      </Suspense>
    </div>
  );
}
