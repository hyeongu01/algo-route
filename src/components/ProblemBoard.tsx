"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Card } from "@/components/ui";
import {
  acceptAnswer,
  BoardError,
  createAnswer,
  createQuestion,
  deleteAnswer,
  deleteQuestion,
  fetchQuestion,
  formatBoardDate,
  updateAnswer,
  updateQuestion,
  useProblemQuestions,
  type Answer,
  type QuestionDetail,
} from "@/lib/api/board";
import { loginHref } from "@/lib/auth/redirect";
import { useSession } from "@/lib/auth/client";
import type { DateResponse } from "@/lib/api/types";
import type { Problem } from "@/lib/types";

const DELETED = "삭제된 글입니다";

function Deleted() {
  return <p className="text-sm italic text-gray-400">{DELETED}</p>;
}

function DateLabel({ at, editedAt }: { at: DateResponse; editedAt: DateResponse | null }) {
  return (
    <span>
      {formatBoardDate(at)}
      {editedAt && " (수정됨)"}
    </span>
  );
}

/** 풀이 스포일러가 있는 글은 눌러서 볼 때까지 가린다. */
function Body({ text, spoiler }: { text: string; spoiler: boolean }) {
  const [shown, setShown] = useState(false);
  if (spoiler && !shown) {
    return (
      <button onClick={() => setShown(true)} className="w-full rounded-md border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-left text-xs text-amber-700 hover:bg-amber-100">
        ⚠️ 풀이 내용이 포함된 글이에요. 직접 풀어본 뒤에 보는 걸 추천해요. (눌러서 보기)
      </button>
    );
  }
  return <p className="whitespace-pre-wrap text-sm text-gray-700">{text}</p>;
}

interface ComposerValue {
  title: string;
  body: string;
  spoiler: boolean;
}

function Composer({
  placeholder,
  submit,
  rows = 3,
  titled = false,
  initial,
  submitLabel = "등록",
  onCancel,
}: {
  placeholder: string;
  /** 실패하면 BoardError 를 throw 한다 (입력값은 유지, 문구는 작성 칸 아래에 보인다). */
  submit: (v: ComposerValue) => Promise<void>;
  rows?: number;
  titled?: boolean;
  initial?: Partial<ComposerValue>;
  submitLabel?: string;
  onCancel?: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [spoiler, setSpoiler] = useState(initial?.spoiler ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = body.trim().length > 0 && (!titled || title.trim().length > 0);

  async function onSubmit() {
    setBusy(true);
    setError(null);
    try {
      await submit({ title: title.trim(), body, spoiler });
      if (!initial) {
        setTitle("");
        setBody("");
        setSpoiler(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "잠시 후 다시 시도해주세요");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {titled && (
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={100}
          placeholder="질문 제목"
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-400 focus:outline-none"
        />
      )}
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={rows}
        maxLength={10000}
        placeholder={placeholder}
        className="w-full resize-y rounded-md border border-gray-300 p-3 text-sm focus:border-indigo-400 focus:outline-none"
      />
      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-xs text-gray-500">
          <input type="checkbox" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} />
          풀이 내용(스포일러)이 포함돼 있어요
        </label>
        <span className="flex gap-2">
          {onCancel && (
            <button onClick={onCancel} disabled={busy} className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50">
              취소
            </button>
          )}
          <button
            disabled={!ready || busy}
            onClick={onSubmit}
            className="rounded-md bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300"
          >
            {busy ? "…" : submitLabel}
          </button>
        </span>
      </div>
      {error && <p className="whitespace-pre-line text-xs text-rose-600">{error}</p>}
    </div>
  );
}

export default function ProblemBoard({ problem }: { problem: Problem }) {
  const session = useSession();
  const pathname = usePathname();
  const { items, total, loading, error, hasMore, loadMore, reload } = useProblemQuestions(problem.id);
  const [asking, setAsking] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, QuestionDetail>>({});
  const [detailError, setDetailError] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const canWrite = session.status === "authenticated";

  async function loadDetail(id: string) {
    try {
      const d = await fetchQuestion(id);
      setDetails((prev) => ({ ...prev, [id]: d }));
      setDetailError((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== id)));
    } catch (e) {
      setDetailError((prev) => ({ ...prev, [id]: e instanceof Error ? e.message : "질문을 불러오지 못했어요" }));
    }
  }

  /** 상세·목록을 다시 불러온다. */
  async function refresh(questionId?: string) {
    await Promise.all([reload(), questionId ? loadDetail(questionId) : undefined]);
  }

  /** 404·409 면 목록과 상세를 다시 불러온 뒤 에러를 그대로 던진다. */
  async function guard(questionId: string | undefined, fn: () => Promise<void>) {
    try {
      await fn();
    } catch (e) {
      if (e instanceof BoardError && (e.status === 404 || e.status === 409)) void refresh(questionId);
      throw e;
    }
  }

  /** Composer 밖의 버튼(삭제·채택)용: 에러는 목록 위에 보여준다. */
  async function act(questionId: string, fn: () => Promise<void>) {
    setPending(true);
    setActionError(null);
    try {
      await guard(questionId, fn);
      await refresh(questionId);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "잠시 후 다시 시도해주세요");
    } finally {
      setPending(false);
    }
  }

  function toggle(id: string) {
    const next = open === id ? null : id;
    setOpen(next);
    setEditing(null);
    if (next && !details[next]) void loadDetail(next);
  }

  const loginNotice = (
    <p className="rounded-lg bg-gray-50 p-3 text-center text-xs text-gray-500">
      {session.status === "loading" ? (
        "로그인 상태를 확인하는 중이에요…"
      ) : (
        <>
          로그인하면 질문·답변을 쓸 수 있어요.{" "}
          <Link href={loginHref(pathname)} className="font-medium text-indigo-600 hover:underline">
            로그인
          </Link>
        </>
      )}
    </p>
  );

  function renderAnswer(q: QuestionDetail, a: Answer) {
    const best = q.acceptedAnswerId === a.id || a.accepted;
    const isEditing = editing === a.id;
    return (
      <li key={a.id} className={`rounded-lg border p-3 ${best ? "border-emerald-300 bg-emerald-50" : "border-gray-200 bg-white"}`}>
        <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
          {a.deleted ? (
            <span>{formatBoardDate(a.createdAt)}</span>
          ) : (
            <>
              <b className="text-gray-700">{a.author?.name}</b>
              <DateLabel at={a.createdAt} editedAt={a.editedAt} />
            </>
          )}
          {best && <span className="rounded bg-emerald-600 px-1.5 py-0.5 font-medium text-white">채택된 답변</span>}
          {!a.deleted && (
            <span className="ml-auto flex gap-2">
              {q.mine && (
                <button disabled={pending} onClick={() => act(q.id, () => acceptAnswer(q.id, best ? null : a.id))} className="hover:text-emerald-700 disabled:opacity-50">
                  {best ? "채택 취소" : "채택"}
                </button>
              )}
              {a.mine && (
                <>
                  <button disabled={pending} onClick={() => setEditing(isEditing ? null : a.id)} className="hover:text-indigo-600 disabled:opacity-50">
                    수정
                  </button>
                  <button
                    disabled={pending}
                    onClick={() => {
                      if (window.confirm("이 답변을 삭제할까요?")) void act(q.id, () => deleteAnswer(a.id));
                    }}
                    className="hover:text-rose-600 disabled:opacity-50"
                  >
                    삭제
                  </button>
                </>
              )}
            </span>
          )}
        </div>
        {a.deleted ? (
          <Deleted />
        ) : isEditing ? (
          <Composer
            rows={3}
            placeholder="답변을 입력하세요."
            initial={{ body: a.body, spoiler: a.spoiler }}
            submitLabel="저장"
            onCancel={() => setEditing(null)}
            submit={async ({ body, spoiler }) => {
              await guard(q.id, async () => {
                await updateAnswer(a.id, { body, spoiler });
              });
              setEditing(null);
              await refresh(q.id);
            }}
          />
        ) : (
          <Body text={a.body} spoiler={a.spoiler} />
        )}
      </li>
    );
  }

  function renderDetail(listItem: { id: string }) {
    const q = details[listItem.id];
    if (!q) {
      return detailError[listItem.id] ? (
        <div className="pb-4 pl-5 text-sm text-gray-500">
          {detailError[listItem.id]}{" "}
          <button onClick={() => loadDetail(listItem.id)} className="text-indigo-600 hover:underline">
            다시 시도
          </button>
        </div>
      ) : (
        <div className="pb-4 pl-5 text-sm text-gray-400">불러오는 중…</div>
      );
    }
    const isEditing = editing === q.id;
    return (
      <div className="space-y-4 pb-4 pl-5">
        <div className="space-y-2">
          {q.deleted ? (
            <Deleted />
          ) : isEditing ? (
            <Composer
              titled
              rows={4}
              placeholder="질문 내용을 입력하세요."
              initial={{ title: q.title, body: q.body, spoiler: q.spoiler }}
              submitLabel="저장"
              onCancel={() => setEditing(null)}
              submit={async ({ title, body, spoiler }) => {
                await guard(q.id, async () => {
                  await updateQuestion(q.id, { title, body, spoiler });
                });
                setEditing(null);
                await refresh(q.id);
              }}
            />
          ) : (
            <>
              <Body text={q.body} spoiler={q.spoiler} />
              {q.mine && (
                <div className="flex gap-3 text-xs text-gray-400">
                  <button disabled={pending} onClick={() => setEditing(q.id)} className="hover:text-indigo-600 disabled:opacity-50">
                    질문 수정
                  </button>
                  <button
                    disabled={pending}
                    onClick={() => {
                      if (window.confirm("이 질문을 삭제할까요? 달린 답변은 남아요.")) void act(q.id, () => deleteQuestion(q.id));
                    }}
                    className="hover:text-rose-600 disabled:opacity-50"
                  >
                    질문 삭제
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {q.answers.length > 0 && <ul className="space-y-2">{q.answers.map((a) => renderAnswer(q, a))}</ul>}

        {!q.deleted &&
          (canWrite ? (
            <div className="rounded-lg bg-gray-50 p-3">
              <div className="mb-2 text-xs text-gray-500">{session.user.name}(으)로 답변하기</div>
              <Composer
                rows={3}
                placeholder="답변을 입력하세요."
                submit={async ({ body, spoiler }) => {
                  await guard(q.id, async () => {
                    await createAnswer(q.id, { body, spoiler });
                  });
                  await refresh(q.id);
                }}
              />
            </div>
          ) : (
            loginNotice
          ))}
      </div>
    );
  }

  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-sm font-semibold text-gray-500">질문 &amp; 답변 {total > 0 && `(${total})`}</h2>
        {canWrite && (
          <button onClick={() => setAsking((a) => !a)} className="ml-auto rounded-md border border-gray-300 bg-white px-3 py-1 text-sm text-gray-700 hover:bg-gray-50">
            {asking ? "닫기" : "✏️ 질문하기"}
          </button>
        )}
      </div>

      {!canWrite && <div className="mb-4">{loginNotice}</div>}

      {asking && canWrite && (
        <div className="mb-4 rounded-lg bg-gray-50 p-3">
          <Composer
            titled
            rows={4}
            placeholder="막힌 부분이나 궁금한 점을 적어주세요. 풀이 코드를 붙여도 좋아요."
            submit={async ({ title, body, spoiler }) => {
              await createQuestion(problem.id, { title, body, spoiler });
              setAsking(false);
              await reload();
            }}
          />
        </div>
      )}

      {actionError && <p className="mb-3 whitespace-pre-line rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-600">{actionError}</p>}

      {error && items.length === 0 ? (
        <div className="py-6 text-center text-sm text-gray-500">
          질문을 불러오지 못했어요{" "}
          <button onClick={reload} className="text-indigo-600 hover:underline">
            다시 시도
          </button>
        </div>
      ) : loading && items.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-400">불러오는 중…</p>
      ) : items.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-400">아직 질문이 없어요. 첫 질문을 남겨보세요!</p>
      ) : (
        <>
          <ul className="divide-y divide-gray-100">
            {items.map((q) => {
              const isOpen = open === q.id;
              return (
                <li key={q.id}>
                  <button onClick={() => toggle(q.id)} aria-expanded={isOpen} className="flex w-full flex-wrap items-center gap-2 py-3 text-left">
                    <span className={`text-xs text-gray-400 transition ${isOpen ? "rotate-90" : ""}`}>▸</span>
                    {q.deleted ? <span className="text-sm italic text-gray-400">{DELETED}</span> : <span className="font-medium">{q.title}</span>}
                    {q.acceptedAnswerId !== null && <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-medium text-emerald-700">✓ 해결됨</span>}
                    <span className="ml-auto flex items-center gap-2 text-xs text-gray-400">
                      <span>{q.deleted ? formatBoardDate(q.createdAt) : `${q.author?.name} · ${formatBoardDate(q.createdAt)}${q.editedAt ? " (수정됨)" : ""}`}</span>
                      <span className={`rounded-full px-2 py-0.5 ${q.answerCount ? "bg-indigo-50 text-indigo-600" : "bg-gray-100 text-gray-400"}`}>답변 {q.answerCount}</span>
                    </span>
                  </button>
                  {isOpen && renderDetail(q)}
                </li>
              );
            })}
          </ul>
          {error && (
            <p className="mt-2 text-center text-xs text-rose-600">
              {error}{" "}
              <button onClick={loadMore} className="text-indigo-600 hover:underline">
                다시 시도
              </button>
            </p>
          )}
          {hasMore && !error && (
            <div className="mt-3 text-center">
              <button disabled={loading} onClick={loadMore} className="rounded-md border border-gray-300 bg-white px-4 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                {loading ? "불러오는 중…" : "더 보기"}
              </button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
