import { Card } from "@/components/ui";

/** 문제 요약·제약 조건 카드 (Server Component). 둘 다 없으면 렌더하지 않는다. */
export default function ProblemSummary({ summary, constraints }: { summary: string | null; constraints: string | null }) {
  const lines = (constraints ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (!summary && lines.length === 0) return null;
  return (
    <Card title="문제 요약">
      {summary && <p className="whitespace-pre-line text-sm leading-relaxed text-gray-700">{summary}</p>}
      {lines.length > 0 && (
        <div className={summary ? "mt-4" : ""}>
          <h3 className="mb-1.5 text-xs font-semibold text-gray-500">제약 조건</h3>
          <ul className="list-disc space-y-0.5 pl-5 text-sm text-gray-700">
            {lines.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
