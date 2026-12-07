import type { components, paths } from "@/lib/api/cms.schema";

type Schemas = components["schemas"];

export type CmsPlatform = Schemas["Platform"];
export type CmsAdmin = Schemas["CmsAdminResponse"];
export type CmsTag = Schemas["CmsTagResponse"];
export type CmsProblemListItem = Schemas["CmsProblemListItemResponse"];
export type CmsProblemDetail = Schemas["CmsProblemDetailResponse"];
export type CmsPagination = Schemas["PaginationResponse"];
export type CmsErrorResponse = Schemas["ErrorResponse"];

export type CreateProblemBody = Schemas["CreateProblemBody"];
export type UpdateProblemBody = Schemas["UpdateProblemBody"];
export type CreateTagBody = Schemas["CreateTagBody"];
export type UpdateTagBody = Schemas["UpdateTagBody"];

export type CmsProblemListQuery = NonNullable<paths["/cms/v1/problems"]["get"]["parameters"]["query"]>;
export type CmsProblemSort = NonNullable<CmsProblemListQuery["sort"]>;

export type CmsTemperatureAuditItem = Schemas["TemperatureAuditItemResponse"];
export type CmsTemperatureVerdict = CmsTemperatureAuditItem["verdict"];
export type CmsTemperatureAuditQuery = NonNullable<paths["/cms/v1/problems/temperature-audit"]["get"]["parameters"]["query"]>;

export type CmsError = { status?: number; code?: string; details: string[] };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

/**
 * openapi-fetch의 `error`(+ 선택적으로 `response`)에서 상태·코드·상세 메시지를 꺼낸다.
 * `cmsErrorOf(error, response)` 또는 `cmsErrorOf(error)`.
 */
export function cmsErrorOf(error: unknown, response?: Response): CmsError {
  const body = isRecord(error) ? error : undefined;
  const status =
    response?.status ?? (typeof body?.statusCode === "number" ? body.statusCode : undefined);
  const detail = isRecord(body?.error) ? body.error : undefined;
  const code = typeof detail?.code === "string" ? detail.code : undefined;

  // details는 검증 실패 시 string[] (BR-2 #6 반영). 예상 밖 형태도 문자열로 바꿔 보여준다.
  const raw: unknown = detail?.details;
  let details: string[] = [];
  if (Array.isArray(raw)) details = raw.map((d) => String(d));
  else if (isRecord(raw)) details = Object.values(raw).map((d) => String(d));

  return { status, code, details };
}
