import { Suspense } from "react";
import Link from "next/link";
import { CmsProblemEditor } from "@/components/cms/CmsProblemForm";

// CmsGate가 세션 확인 전까지 화면을 막으므로 instant-navigation 검증에서 뺀다 ((panel)/layout.tsx 참고).
export const instant = false;

export const metadata = { title: "문제 수정 · algo-route 관리자" };

function Loading() {
  return <div className="py-12 text-center text-sm text-gray-400">문제를 불러오는 중…</div>;
}

// params는 <Suspense> 안에서 await한다. 문제 데이터는 관리자 세션 쿠키가 필요해 브라우저(CmsProblemEditor)에서 읽는다.
async function EditorWithParams({ params }: Pick<PageProps<"/cms/problems/[id]">, "params">) {
  const { id } = await params;
  return <CmsProblemEditor id={id} />;
}

export default function CmsProblemEdit({ params }: PageProps<"/cms/problems/[id]">) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/cms/problems" className="text-sm text-gray-500 hover:text-indigo-600">
        ← 문제 목록
      </Link>
      <h1 className="text-2xl font-bold">문제 수정</h1>
      <Suspense fallback={<Loading />}>
        <EditorWithParams params={params} />
      </Suspense>
    </div>
  );
}
