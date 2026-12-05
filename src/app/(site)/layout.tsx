import { Suspense } from "react";
import Nav from "@/components/Nav";

/** Nav는 usePathname()으로 현재 메뉴를 표시하므로 <Suspense> 안에 둔다 (URL 없이 prerender하는 동적 라우트의 App Shell 때문). */
function NavFallback() {
  return <header className="h-[57px] border-b border-gray-200 bg-white" aria-hidden />;
}

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Suspense fallback={<NavFallback />}>
        <Nav />
      </Suspense>
      <main className="w-full px-4 py-6 md:px-8">{children}</main>
    </>
  );
}
