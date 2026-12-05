import Link from "next/link";
import CmsProblemForm from "@/components/cms/CmsProblemForm";

// CmsGate가 세션 확인 전까지 화면을 막으므로 instant-navigation 검증에서 뺀다 ((panel)/layout.tsx 참고).
export const instant = false;

export const metadata = { title: "문제 등록 · algo-route 관리자" };

export default function CmsProblemNew() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/cms/problems" className="text-sm text-gray-500 hover:text-indigo-600">
        ← 문제 목록
      </Link>
      <h1 className="text-2xl font-bold">문제 등록</h1>
      <CmsProblemForm mode="create" />
    </div>
  );
}
