import { Suspense } from "react";
import CmsLogin from "@/components/cms/CmsLogin";

export const metadata = { title: "관리자 로그인 · algo-route" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function CmsLoginWithParams({ searchParams }: Pick<PageProps<"/cms/login">, "searchParams">) {
  const sp = await searchParams;
  return <CmsLogin error={first(sp.error)} />;
}

/** searchParams는 Suspense 안에서 읽어 정적 셸(로그인 버튼)은 미리 렌더한다. */
export default function CmsLoginPage({ searchParams }: PageProps<"/cms/login">) {
  return (
    <Suspense fallback={<CmsLogin />}>
      <CmsLoginWithParams searchParams={searchParams} />
    </Suspense>
  );
}
