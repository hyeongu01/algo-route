import { Suspense } from "react";
import CmsTemperatureAudit from "@/components/cms/CmsTemperatureAudit";

/**
 * CmsGate가 관리자 세션을 브라우저에서 확인한 뒤에야 이 페이지를 그린다 (의도된 차단).
 * 레이아웃의 `instant = false`는 이 세그먼트까지 덮지 않아 dev에서 검증 오류가 나므로 여기서도 끈다.
 */
export const instant = false;

export default function CmsDifficultyPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">난이도 관리</h1>
        <p className="mt-1 text-sm text-gray-500">
          문제를 푼 사용자의 &ldquo;체감 온도는?&rdquo; 투표로 현재 온도가 적절한지 확인하고, 제안된 온도로 바로
          바꿀 수 있어요.
        </p>
      </div>

      {/* useSearchParams(판정 필터)는 <Suspense> 안에서 */}
      <Suspense fallback={<p className="text-sm text-gray-500" role="status">불러오는 중…</p>}>
        <CmsTemperatureAudit />
      </Suspense>
    </div>
  );
}
