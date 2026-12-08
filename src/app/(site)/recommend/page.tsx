import RecommendClient from "@/components/RecommendClient";

export default function Recommend() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-2xl font-bold">오늘의 추천</h1>
      <RecommendClient />
    </div>
  );
}
