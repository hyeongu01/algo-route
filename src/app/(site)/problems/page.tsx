import ProblemExplorer from "@/components/ProblemExplorer";

// 문제 목록(필터·내 상태)은 ProblemExplorer가 브라우저에서 가져온다. 문제 태그는 사용자에게 보여주지 않는다.
export default function Problems() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">전체 문제</h1>
        <p className="mt-1 text-sm text-gray-500">
          난이도는 각 플랫폼 기준이 아니라 algo-route 자체 &lsquo;온도&rsquo;(0° 차가움 ~ 100° 펄펄)입니다.
        </p>
      </div>
      <ProblemExplorer />
    </div>
  );
}
