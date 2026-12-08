import MySolutions from "@/components/MySolutions";

export default function My() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">내 풀이</h1>
        <p className="mt-1 text-sm text-gray-500">
          푼 문제와 못 푼 문제를 펼쳐서 문제 링크, 메모, 내 풀이, 분석 결과를 다시 볼 수 있어요. 로그인하면 계정에 저장돼 다른 기기에서도 볼 수 있어요.
        </p>
      </div>
      <MySolutions />
    </div>
  );
}
