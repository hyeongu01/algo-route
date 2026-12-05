import CmsOverview from "@/components/cms/CmsOverview";

// CmsGate가 세션 확인 전까지 화면을 막으므로 instant-navigation 검증에서 뺀다 ((panel)/layout.tsx 참고).
export const instant = false;

/** 관리자 데이터는 서버에서 읽지 않는다 — 수치는 CmsOverview가 브라우저에서 CMS API로 가져온다. */
export default function CmsHome() {
  return <CmsOverview />;
}
