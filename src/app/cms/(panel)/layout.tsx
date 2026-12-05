import { Suspense } from "react";
import AdminNav from "@/components/AdminNav";
import CmsGate, { CmsGateFallback } from "@/components/cms/CmsGate";

/**
 * 인증된 관리자만 보는 화면. CmsGate(useRouter)·AdminNav(usePathname)는 <Suspense> 안에 둔다
 * (cacheComponents에서 URL 없이 prerender하는 App Shell 때문 — (site)/layout.tsx와 같은 이유).
 */
/**
 * CmsGate는 관리자 세션을 브라우저에서 확인한 뒤에야 하위 페이지를 그린다 (의도된 차단).
 * 그래서 하위 세그먼트가 prerender에서 빠지므로 instant-navigation 검증에서 제외한다.
 */
export const instant = false;

export default function CmsPanelLayout({ children }: LayoutProps<"/cms">) {
  return (
    <Suspense fallback={<CmsGateFallback />}>
      <CmsGate>
        <AdminNav />
        <main className="w-full px-4 py-6 md:px-8">{children}</main>
      </CmsGate>
    </Suspense>
  );
}
