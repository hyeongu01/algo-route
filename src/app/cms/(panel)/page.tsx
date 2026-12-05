import CmsOverview from "@/components/cms/CmsOverview";

/** 관리자 데이터는 서버에서 읽지 않는다 — 수치는 CmsOverview가 브라우저에서 CMS API로 가져온다. */
export default function CmsHome() {
  return <CmsOverview />;
}
