import RankingBoard from "@/components/RankingBoard";
import { POINTS } from "@/lib/analysis";
import { TEMP_BANDS } from "@/lib/temperature";

const scoring = TEMP_BANDS.map((b) => `${b.name} ${POINTS[b.band]}`).join(" · ");

export default function Ranking() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">랭킹</h1>
        <p className="mt-1 text-sm text-gray-500">
          푼 문제의 온도에 따라 점수를 매겨요 ({scoring}점). 이번 주는 최근 7일 기준이에요.
        </p>
      </div>
      <RankingBoard />
    </div>
  );
}
