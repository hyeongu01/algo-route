import Link from "next/link";
import CmsProblemForm from "@/components/cms/CmsProblemForm";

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
