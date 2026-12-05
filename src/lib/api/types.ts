import type { components } from "./api.schema";

type Schemas = components["schemas"];

export type User = Schemas["UserResponse"];
export type Identity = Schemas["IdentityResponse"];
export type ApiErrorResponse = Schemas["ErrorResponse"];
export type DateResponse = Schemas["DateResponse"];

/** SuccessResponse 봉투에서 `data`를 꺼낸다. */
export function unwrap<T>(body: Schemas["SuccessResponse"] & { data: T }): T {
  return body.data;
}

/** 날짜는 `utc`만 쓴다 (`formatted`는 디버깅 전용). */
export function toDate(d: DateResponse): Date {
  return new Date(d.utc);
}

/** 401 = 비로그인 (에러 UI 없이 anonymous로 취급). */
export function isUnauthorized(response: Response): boolean {
  return response.status === 401;
}
