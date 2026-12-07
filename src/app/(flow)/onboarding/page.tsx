import OnboardingClient from "@/components/OnboardingClient";
import { getProbes } from "@/lib/api/onboarding.server";

export const metadata = { title: "초기 온도 설정 · algo-route" };

export default async function Onboarding() {
  return <OnboardingClient probes={await getProbes()} />;
}
