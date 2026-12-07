import RecommendClient from "@/components/RecommendClient";
import { catalog, myTemperature, ranking, summary } from "@/lib/analysis";
import { bandInfo } from "@/lib/temperature";

export default function Recommend() {
  const s = summary();
  const sp = myTemperature();
  const weekly = ranking().find((u) => u.me)?.weekly ?? 0;
  const band = sp ? bandInfo(sp.avg).name : null;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">오늘의 추천</h1>
      <RecommendClient catalog={catalog()} stats={{ streak: s.streak, weekly, avg: sp?.avg ?? null, band }} />
    </div>
  );
}
