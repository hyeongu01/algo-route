import { Suspense } from "react";
import LoginForm from "@/components/LoginForm";

export const metadata = { title: "로그인 · algo-route" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function LoginWithParams({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const sp = await searchParams;
  return <LoginForm error={first(sp.error)} next={first(sp.next)} />;
}

/** searchParams는 Suspense 안에서 읽어 정적 셸(기본 버튼)은 미리 렌더한다. */
export default function Login({ searchParams }: PageProps<"/login">) {
  return (
    <Suspense fallback={<LoginForm />}>
      <LoginWithParams searchParams={searchParams} />
    </Suspense>
  );
}
