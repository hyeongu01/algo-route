import CmsTagManager from "@/components/cms/CmsTagManager";

// CmsGate가 세션 확인 전까지 화면을 막으므로 instant-navigation 검증에서 뺀다 ((panel)/layout.tsx 참고).
export const instant = false;

export default function CmsTagsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">태그</h1>
        <p className="mt-1 text-sm text-gray-500">
          문제에 붙이는 태그를 추가·수정·삭제합니다. slug는 필터 링크(URL)에 쓰이고, 이름은 화면에 표시됩니다.
        </p>
      </div>
      <CmsTagManager />
    </div>
  );
}
