import ProblemExplorer from "@/components/ProblemExplorer";
import { getTags } from "@/lib/api/tags";
import { TagNamesProvider } from "@/lib/api/tags.client";

// getTags()는 'use cache'이고 실패하면 []를 돌려준다 → 정적 셸에 포함되고, 백엔드가 꺼져 있어도 빌드가 깨지지 않는다.
// 문제 목록 자체(필터·내 상태)는 ProblemExplorer가 브라우저에서 가져온다.
export default async function Problems() {
  const tags = await getTags();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">전체 문제</h1>
        <p className="mt-1 text-sm text-gray-500">
          난이도는 각 플랫폼 기준이 아니라 algo-route 자체 &lsquo;라면 맵기&rsquo;(1 순한맛 ~ 5 극강 매운맛)입니다.
        </p>
      </div>
      <TagNamesProvider tags={tags}>
        <ProblemExplorer tags={tags} />
      </TagNamesProvider>
    </div>
  );
}
