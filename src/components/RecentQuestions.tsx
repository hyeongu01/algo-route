import Link from "next/link";
import { getRecentQuestions } from "@/lib/api/board.server";
import { toDate } from "@/lib/api/types";
import { problemHref } from "@/lib/slug";

// board.ts 는 훅을 쓰는 브라우저 모듈이라 서버 컴포넌트에서 import 하지 않는다 (날짜는 formatBoardDate 와 같은 형식).
/** 홈 미리보기용 최근 질문 (공개 데이터, 서버 캐시). 스포일러 방지를 위해 제목과 답변 수만 쓴다. */
export default async function RecentQuestions() {
  const questions = (await getRecentQuestions(4)).filter((q) => !q.deleted);
  if (questions.length === 0) {
    return <p className="mt-6 rounded-xl border border-gray-200 bg-white px-5 py-6 text-center text-sm text-gray-400 shadow-sm">아직 질문이 없어요</p>;
  }
  return (
    <ul className="mt-6 divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      {questions.map((q) => (
        <li key={q.id}>
          <Link href={`${problemHref(`${q.problem.platform}:${q.problem.externalId}`)}/qna`} className="flex items-center gap-3 px-5 py-4 hover:bg-gray-50">
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{q.title}</div>
              <div className="mt-0.5 truncate text-xs text-gray-500">
                {q.problem.title} · {q.author?.name} · {toDate(q.createdAt).toISOString().slice(0, 10)}
              </div>
            </div>
            {q.acceptedAnswerId !== null && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">채택됨</span>}
            <span className={`rounded-full px-2 py-0.5 text-xs ${q.answerCount ? "bg-indigo-50 text-indigo-600" : "bg-gray-100 text-gray-400"}`}>답변 {q.answerCount}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
