import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "algo-route 관리자",
  robots: { index: false, follow: false },
};

export default function CmsLayout({ children }: LayoutProps<"/cms">) {
  return children;
}
