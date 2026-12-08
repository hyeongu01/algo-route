import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import QnaPage from "@/components/QnaPage";
import { PlatformBadge, TempBadge } from "@/components/ui";
import { splitProblemId } from "@/lib/api/problems";
import { getProblemDetail } from "@/lib/api/problems.server";
import { idFromSlug, problemHref } from "@/lib/slug";

// params는 <Suspense> 안에서 await한다 (결정 사항 6). 게시판(QnaPage → ProblemBoard)은 브라우저에서 API 로 조회·작성한다.
async function QnaContent({ params }: Pick<PageProps<"/problems/[id]/qna">, "params">) {
  const { id } = await params;
  const key = splitProblemId(idFromSlug(id));
  if (!key) notFound();
  const detail = await getProblemDetail(key.platform, key.externalId);
  if (!detail) notFound();
  const { problem } = detail;

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <Link href={problemHref(problem.id)} className="text-sm text-gray-500 hover:text-indigo-600">
        ← {problem.title}
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        <PlatformBadge p={problem.platform} />
        <TempBadge t={problem.temperature} />
      </div>
      <h1 className="text-2xl font-bold">질문 &amp; 답변</h1>
      <p className="text-sm text-gray-500">{problem.title}</p>
      <QnaPage problem={problem} />
    </div>
  );
}

export default function Qna(props: PageProps<"/problems/[id]/qna">) {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-gray-400">문제를 불러오는 중…</div>}>
      <QnaContent params={props.params} />
    </Suspense>
  );
}
