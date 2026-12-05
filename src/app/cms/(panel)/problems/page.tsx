import { Suspense } from "react";
import Link from "next/link";
import CmsProblemTable from "@/components/cms/CmsProblemTable";

/**
 * CmsGate가 관리자 세션을 브라우저에서 확인한 뒤에야 이 페이지를 그린다 (의도된 차단).
 * 레이아웃의 `instant = false`는 이 세그먼트까지 덮지 않아 dev에서 검증 오류가 나므로 여기서도 끈다.
 */
export const instant = false;

export default function CmsProblemsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">문제</h1>
          <p className="mt-1 text-sm text-gray-500">문제를 찾아 수정하거나, 요약·제한이 빠진 문제를 채워요.</p>
        </div>
        <Link
          href="/cms/problems/new"
          className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700"
        >
          문제 등록
        </Link>
      </div>

      {/* useSearchParams(필터)는 <Suspense> 안에서 */}
      <Suspense fallback={<p className="text-sm text-gray-500" role="status">불러오는 중…</p>}>
        <CmsProblemTable />
      </Suspense>
    </div>
  );
}
