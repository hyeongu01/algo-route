import { Suspense } from "react";
import SignupForm from "@/components/SignupForm";

export const metadata = { title: "회원가입 · algo-route" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** 가입 후 목적지는 항상 /onboarding이라 `next`는 쓰지 않는다. */
async function SignupWithParams({ searchParams }: Pick<PageProps<"/signup">, "searchParams">) {
  const sp = await searchParams;
  return <SignupForm error={first(sp.error)} />;
}

/** searchParams는 Suspense 안에서 읽어 정적 셸(기본 버튼)은 미리 렌더한다. */
export default function Signup({ searchParams }: PageProps<"/signup">) {
  return (
    <Suspense fallback={<SignupForm />}>
      <SignupWithParams searchParams={searchParams} />
    </Suspense>
  );
}
