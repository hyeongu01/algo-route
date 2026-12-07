"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cms } from "@/lib/api/client";
import { toDate } from "@/lib/api/types";
import { cmsErrorMessage } from "@/lib/cms/errors";
import { revalidatePublic } from "@/lib/cms/revalidate";
import {
  cmsErrorOf,
  type CmsPlatform,
  type CmsProblemDetail,
  type CmsTag,
  type CreateProblemBody,
  type UpdateProblemBody,
} from "@/lib/cms/types";
import { TEMP_MAX, TEMP_MIN, bandInfo, formatTemp } from "@/lib/temperature";
import Thermometer from "@/components/Thermometer";
import { Card } from "@/components/ui";

const PLATFORMS: { value: CmsPlatform; label: string; placeholder: string }[] = [
  { value: "leetcode", label: "LeetCode", placeholder: "slug (예: move-zeroes)" },
  { value: "programmers", label: "프로그래머스", placeholder: "문제 번호 (예: 42576)" },
];

/** 입력 중인 폼 값 (요청 body는 이 값에서 CreateProblemBody/UpdateProblemBody로 만든다). */
type FormValues = {
  platform: CmsPlatform;
  externalId: string;
  title: string;
  temperature: number;
  tags: string[];
  summary: string;
  constraints: string;
};

const EMPTY: FormValues = {
  platform: "leetcode",
  externalId: "",
  title: "",
  temperature: 30,
  tags: [],
  summary: "",
  constraints: "",
};

function valuesOf(p: CmsProblemDetail): FormValues {
  return {
    platform: p.platform,
    externalId: p.externalId,
    title: p.title,
    temperature: p.temperature,
    tags: p.tags.map((t) => t.slug).sort(),
    summary: p.summary ?? "",
    constraints: p.constraints ?? "",
  };
}

/** 지우면 null (백엔드가 비운다). */
const textOrNull = (s: string) => (s.trim() ? s : null);

function createBodyOf(v: FormValues): CreateProblemBody {
  return {
    platform: v.platform,
    externalId: v.externalId.trim(),
    title: v.title.trim(),
    temperature: v.temperature,
    summary: textOrNull(v.summary),
    constraints: textOrNull(v.constraints),
    tags: v.tags,
  };
}

const sameTags = (a: string[], b: string[]) => a.length === b.length && a.every((t, i) => t === b[i]);

/** 바뀐 필드만 담는다 (보낸 필드만 바뀐다. tags는 바뀐 경우에만 전체 배열). */
function updateBodyOf(v: FormValues, base: FormValues): UpdateProblemBody {
  const body: UpdateProblemBody = {};
  if (v.title.trim() !== base.title) body.title = v.title.trim();
  if (v.temperature !== base.temperature) body.temperature = v.temperature;
  if (!sameTags(v.tags, base.tags)) body.tags = v.tags;
  if (v.summary !== base.summary) body.summary = textOrNull(v.summary);
  if (v.constraints !== base.constraints) body.constraints = textOrNull(v.constraints);
  return body;
}

type Feedback =
  | { kind: "none" }
  | { kind: "saved" }
  | { kind: "not_found" }
  | { kind: "error"; message: string; details: string[] };

const inputCls =
  "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-gray-50 disabled:text-gray-500";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-gray-700">{label}</span>
      {children}
      {hint && <span className="block text-xs text-gray-400">{hint}</span>}
    </label>
  );
}

function formatDate(d: CmsProblemDetail["createdAt"]) {
  return toDate(d).toLocaleString("ko-KR");
}

function NotFound() {
  return (
    <Card>
      <p className="text-sm text-gray-700">{cmsErrorMessage("not_found", "없는 문제예요.")}</p>
      <Link href="/cms/problems" className="mt-3 inline-block text-sm text-indigo-600 hover:underline">
        ← 문제 목록으로
      </Link>
    </Card>
  );
}

/** 문제 등록(create)·수정(edit) 폼. edit는 initial이 필요하다. */
export default function CmsProblemForm({
  mode,
  initial,
}: {
  mode: "create" | "edit";
  initial?: CmsProblemDetail;
}) {
  const router = useRouter();
  const [problem, setProblem] = useState<CmsProblemDetail | undefined>(initial);
  const base = useMemo(() => (problem ? valuesOf(problem) : EMPTY), [problem]);
  const [values, setValues] = useState<FormValues>(base);
  const [allTags, setAllTags] = useState<CmsTag[] | null>(null);
  const [tagsError, setTagsError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>({ kind: "none" });

  const isEdit = mode === "edit";
  const update: UpdateProblemBody | null = isEdit ? updateBodyOf(values, base) : null;
  const dirty = isEdit
    ? Object.keys(update ?? {}).length > 0
    : JSON.stringify(values) !== JSON.stringify(EMPTY);

  // 전체 태그 (선택지)
  useEffect(() => {
    let alive = true;
    cms
      .GET("/cms/v1/tags")
      .then(({ data, response }) => {
        if (!alive) return;
        if (data) setAllTags(data.data);
        else {
          console.error("[cms] GET /cms/v1/tags failed", response.status);
          setTagsError(true);
        }
      })
      .catch((e) => {
        console.error("[cms] GET /cms/v1/tags failed", e);
        if (alive) setTagsError(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  // 저장하지 않고 떠나면 경고 (변경이 있을 때만)
  useEffect(() => {
    if (!dirty || saving) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, saving]);

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setFeedback((f) => (f.kind === "saved" ? { kind: "none" } : f));
  };

  const toggleTag = (slug: string) => {
    const next = values.tags.includes(slug) ? values.tags.filter((t) => t !== slug) : [...values.tags, slug];
    set("tags", next.sort());
  };

  const fail = (error: unknown, response: Response) => {
    const e = cmsErrorOf(error, response);
    if (e.status === 404) {
      setFeedback({ kind: "not_found" });
      return;
    }
    console.error("[cms] problem save failed", e.status, e.code);
    setFeedback({ kind: "error", message: cmsErrorMessage(e.code), details: e.details });
  };

  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (saving) return;
    setSaving(true);
    setFeedback({ kind: "none" });
    try {
      if (!isEdit) {
        const { data, error, response } = await cms.POST("/cms/v1/problems", { body: createBodyOf(values) });
        if (!data) {
          fail(error, response);
          return;
        }
        const created = data.data;
        await revalidatePublic({
          problem: { platform: created.platform, externalId: created.externalId },
          tags: true,
        });
        router.push(`/cms/problems/${created.id}`);
        return;
      }

      if (!problem || !update || Object.keys(update).length === 0) return;
      const { data, error, response } = await cms.PATCH("/cms/v1/problems/{id}", {
        params: { path: { id: problem.id } },
        body: update,
      });
      if (!data) {
        fail(error, response);
        return;
      }
      const saved = data.data;
      await revalidatePublic({ problem: { platform: saved.platform, externalId: saved.externalId } });
      setProblem(saved);
      setValues(valuesOf(saved));
      setFeedback({ kind: "saved" });
    } catch (e) {
      console.error("[cms] problem save failed", e);
      setFeedback({ kind: "error", message: cmsErrorMessage(), details: [] });
    } finally {
      setSaving(false);
    }
  }

  if (feedback.kind === "not_found") return <NotFound />;

  const platformInfo = PLATFORMS.find((p) => p.value === values.platform) ?? PLATFORMS[0];

  return (
    <form onSubmit={submit} className="space-y-6">
      {isEdit && problem && (
        <Card title="문제 정보">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-gray-500">플랫폼</dt>
              <dd>{PLATFORMS.find((p) => p.value === problem.platform)?.label ?? problem.platform}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-gray-500">식별자</dt>
              <dd className="font-mono">{problem.externalId}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-gray-500">원문</dt>
              <dd className="min-w-0 truncate">
                <a href={problem.url} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">
                  {problem.url}
                </a>
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-gray-500">풀이 기록</dt>
              <dd>{problem.attemptCount.toLocaleString("ko-KR")}건</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-gray-500">생성</dt>
              <dd>{formatDate(problem.createdAt)}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-gray-500">수정</dt>
              <dd>{formatDate(problem.updatedAt)}</dd>
            </div>
          </dl>
        </Card>
      )}

      <Card title="기본 정보">
        <div className="space-y-4">
          {!isEdit && (
            <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
              <Field label="플랫폼">
                <select
                  className={inputCls}
                  value={values.platform}
                  onChange={(e) => set("platform", e.target.value as CmsPlatform)}
                  disabled={saving}
                >
                  {PLATFORMS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="플랫폼 식별자" hint="원문 링크는 이 값으로 만들어져요. 등록 후에는 바꿀 수 없어요.">
                <input
                  className={inputCls}
                  value={values.externalId}
                  onChange={(e) => set("externalId", e.target.value)}
                  placeholder={platformInfo.placeholder}
                  required
                  disabled={saving}
                />
              </Field>
            </div>
          )}

          <Field label="제목">
            <input
              className={inputCls}
              value={values.title}
              onChange={(e) => set("title", e.target.value)}
              required
              disabled={saving}
            />
          </Field>

          <Field
            label="온도 (0~100°)"
            hint="높을수록 어려워요. 플랫폼 난이도가 아니라 원문을 보고 우리가 정해요. 체감 투표를 보고 나중에 조정할 수 있어요."
          >
            <div className="flex items-center gap-3">
              <Thermometer t={values.temperature} size={32} />
              <input
                type="range"
                className="flex-1 accent-indigo-600"
                min={TEMP_MIN}
                max={TEMP_MAX}
                step={1}
                value={values.temperature}
                onChange={(e) => set("temperature", Number(e.target.value))}
                disabled={saving}
                aria-label="온도 슬라이더"
              />
              <input
                type="number"
                inputMode="numeric"
                className={`${inputCls} !w-20 tabular-nums`}
                min={TEMP_MIN}
                max={TEMP_MAX}
                step={1}
                value={values.temperature}
                onChange={(e) => set("temperature", Math.min(TEMP_MAX, Math.max(TEMP_MIN, Math.round(Number(e.target.value) || 0))))}
                required
                disabled={saving}
              />
              <span className="w-20 text-sm text-gray-600">
                {formatTemp(values.temperature)} {bandInfo(values.temperature).name}
              </span>
            </div>
          </Field>
        </div>
      </Card>

      <Card title="태그">
        {allTags === null ? (
          <p className="text-sm text-gray-400">{tagsError ? cmsErrorMessage() : "태그를 불러오는 중…"}</p>
        ) : allTags.length === 0 ? (
          <p className="text-sm text-gray-400">
            태그가 없어요.{" "}
            <Link href="/cms/tags" className="text-indigo-600 hover:underline">
              태그 관리
            </Link>
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {allTags.map((t) => {
              const on = values.tags.includes(t.slug);
              return (
                <label
                  key={t.id}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${
                    on ? "border-indigo-300 bg-indigo-50 text-indigo-700" : "border-gray-200 text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={on}
                    onChange={() => toggleTag(t.slug)}
                    disabled={saving}
                  />
                  {t.name}
                  <span className="text-gray-400">{t.slug}</span>
                </label>
              );
            })}
          </div>
        )}
      </Card>

      <Card title="요약·제한">
        <div className="space-y-4">
          <Field
            label="요약"
            hint="무엇이 주어지고 무엇을 구하는지 2~4문장으로 우리 말로 써요. 풀이 방법·힌트는 넣지 않고, 원문을 복사·번역하지 마세요. 비우면 지워져요."
          >
            <textarea
              className={`${inputCls} min-h-32`}
              value={values.summary}
              onChange={(e) => set("summary", e.target.value)}
              disabled={saving}
            />
          </Field>
          <Field label="제한" hint="원문의 입력 제한을 한 줄에 하나씩, 숫자는 그대로 (예: 1 ≤ n ≤ 10^4). 비우면 지워져요.">
            <textarea
              className={`${inputCls} min-h-24 font-mono`}
              value={values.constraints}
              onChange={(e) => set("constraints", e.target.value)}
              disabled={saving}
            />
          </Field>
        </div>
      </Card>

      {feedback.kind === "error" && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <p>{feedback.message}</p>
          {feedback.details.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-xs">
              {feedback.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving || (isEdit && !dirty)}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "저장 중…" : isEdit ? "저장" : "등록"}
        </button>
        <Link href="/cms/problems" className="text-sm text-gray-500 hover:text-gray-700">
          목록으로
        </Link>
        {feedback.kind === "saved" && !dirty && (
          <span role="status" className="text-sm text-green-600">
            저장됨
          </span>
        )}
        {isEdit && dirty && !saving && <span className="text-xs text-gray-400">저장하지 않은 변경이 있어요</span>}
      </div>
    </form>
  );
}

type EditorState =
  | { status: "loading" }
  | { status: "not_found" }
  | { status: "error"; message: string }
  | { status: "ok"; problem: CmsProblemDetail };

/** 수정 화면: 관리자 세션 쿠키가 필요하므로 브라우저에서 문제를 읽은 뒤 폼을 보여준다. */
export function CmsProblemEditor({ id }: { id: string }) {
  const [state, setState] = useState<EditorState>({ status: "loading" });

  useEffect(() => {
    let alive = true;
    cms
      .GET("/cms/v1/problems/{id}", { params: { path: { id } } })
      .then(({ data, error, response }) => {
        if (!alive) return;
        if (data) {
          setState({ status: "ok", problem: data.data });
          return;
        }
        const e = cmsErrorOf(error, response);
        // 잘못된 id 형식(400)도 없는 문제로 본다.
        if (e.status === 404 || e.status === 400) setState({ status: "not_found" });
        else {
          console.error("[cms] GET /cms/v1/problems/{id} failed", e.status, e.code);
          setState({ status: "error", message: cmsErrorMessage(e.code) });
        }
      })
      .catch((e) => {
        console.error("[cms] GET /cms/v1/problems/{id} failed", e);
        if (alive) setState({ status: "error", message: cmsErrorMessage() });
      });
    return () => {
      alive = false;
    };
  }, [id]);

  if (state.status === "loading") {
    return <div className="py-12 text-center text-sm text-gray-400">문제를 불러오는 중…</div>;
  }
  if (state.status === "not_found") return <NotFound />;
  if (state.status === "error") {
    return (
      <Card>
        <p role="alert" className="text-sm text-red-700">
          {state.message}
        </p>
      </Card>
    );
  }
  return <CmsProblemForm key={state.problem.id} mode="edit" initial={state.problem} />;
}
