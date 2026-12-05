import { Suspense } from "react";
import AccountSettings from "@/components/AccountSettings";

export const metadata = { title: "계정 설정 · algo-route" };

// searchParams는 런타임 데이터라 Suspense 안에서 읽는다 (cacheComponents).
async function AccountSettingsWithError({ searchParams }: { searchParams: PageProps<"/settings/account">["searchParams"] }) {
  const { error } = await searchParams;
  return <AccountSettings error={typeof error === "string" ? error : undefined} />;
}

export default function AccountSettingsPage({ searchParams }: PageProps<"/settings/account">) {
  return (
    <Suspense fallback={<AccountSettings />}>
      <AccountSettingsWithError searchParams={searchParams} />
    </Suspense>
  );
}
