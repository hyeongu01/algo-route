/** CMS 에러 코드(`error.code`, 로그인 `?error=`) → 사용자 문구. 컴포넌트에서 문구를 따로 만들지 않는다. */
const MESSAGES: Record<string, string> = {
  // 로그인
  not_admin: "관리자 계정이 아니에요.",
  failed: "로그인에 실패했어요. 다시 시도해주세요.",
  // 2차 확인
  invalid_code: "코드가 맞지 않아요.",
  login_required: "로그인이 만료됐어요. 처음부터 다시 로그인해주세요.",
  too_many_attempts: "코드를 너무 많이 틀렸어요. 15분 뒤에 다시 시도해주세요.",
  // 충돌
  slug_taken: "이미 있는 slug예요.",
  problem_exists: "같은 플랫폼·식별자의 문제가 이미 있어요.",
  problem_has_attempts: "풀이 기록이 있는 문제는 지울 수 없어요.",
  // 문제 입력 검증
  invalid_external_id: "플랫폼 식별자 형식이 아니에요.",
  meta_required: "플랫폼 정보를 입력해주세요.",
  meta_platform_mismatch: "다른 플랫폼의 정보예요.",
  invalid_meta: "플랫폼 정보 값이 맞지 않아요.",
  unknown_tags: "없는 태그가 있어요.",
};

const DEFAULT_MESSAGE = "요청을 처리하지 못했어요. 잠시 후 다시 시도해주세요.";

export function cmsErrorMessage(code?: string, fallback?: string): string {
  return (code && MESSAGES[code]) || fallback || DEFAULT_MESSAGE;
}
