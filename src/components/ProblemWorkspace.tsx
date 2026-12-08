"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import AiAnalysisPanel from "@/components/AiAnalysisPanel";
import AnalysisView from "@/components/AnalysisView";
import { Card, PlatformBadge, TempBadge } from "@/components/ui";
import MemoEditor from "@/components/MemoEditor";
import { EDITOR_SIZES, useDefaultLang, useEditorSize } from "@/lib/prefs";
import { DraftGoneError, useCurrentAttempt, useProblemAttempts, type Draft, type SolveRecord } from "@/lib/api/attempts";
import type { TemperatureVoteValue } from "@/lib/api/problems";
import { useSession } from "@/lib/auth/client";
import { problemHref } from "@/lib/slug";
import { analyze, fmtTime, LANGS, type Analysis, type Lang } from "@/lib/solution";
import type { Problem } from "@/lib/types";

/** 시작 시각(ms)으로부터 경과한 초. 이벤트 핸들러/타이머에서만 호출한다. */
const since = (t: number) => Math.floor((Date.now() - t) / 1000);

type Phase = "idle" | "solving" | "done" | "gaveup";

/** 자동 저장 상태. gone = 다른 곳에서 이미 끝냈거나 지운 시도라 더 저장하지 않는다. */
type AutoSave = "idle" | "saving" | "saved" | "failed" | "gone";

/** 입력이 멈춘 뒤 저장까지 기다리는 시간 / 경과 시간을 갱신하려고 주기적으로 저장하는 간격 */
const SAVE_DEBOUNCE_MS = 2000;
const SAVE_INTERVAL_MS = 30000;
const NEED_CODE = "풀이 코드를 입력해 주세요";

/** 저장 시각(ms) → "방금" / "3분 전" 같은 상대 시간 */
function ago(t: number, now: number): string {
  const sec = Math.max(0, Math.floor((now - t) / 1000));
  if (sec < 60) return "방금";
  if (sec < 3600) return `${Math.floor(sec / 60)}분 전`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}시간 전`;
  return `${Math.floor(sec / 86400)}일 전`;
}

/** 저장 시각 표시 (초 단위까지) */
function agoSec(t: number, now: number): string {
  const sec = Math.max(0, Math.floor((now - t) / 1000));
  if (sec < 5) return "방금";
  if (sec < 60) return `${sec}초 전`;
  return ago(t, now);
}

const errMsg = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

const BLOCKERS = ["문제 이해", "접근법이 안 떠오름", "구현", "시간 초과/효율", "엣지 케이스"];

const VOTES = [
  { v: "easier", label: "덜 뜨거워요" },
  { v: "fit", label: "딱 좋아요" },
  { v: "harder", label: "더 뜨거워요" },
] as const;

function CodePanel({
  lang,
  onLang,
  value,
  onChange,
  sizePx,
  readOnly = false,
  className = "",
}: {
  lang: Lang;
  onLang: (l: Lang) => void;
  value: string;
  onChange: (v: string) => void;
  sizePx: number;
  readOnly?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <div className="mb-2 flex shrink-0 items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-500">풀이 (코드 붙여넣기)</h2>
        <select
          value={lang}
          onChange={(e) => onLang(e.target.value as Lang)}
          disabled={readOnly}
          aria-label="사용 언어"
          className="rounded-md border border-gray-300 px-2 py-1 text-xs text-gray-700 disabled:bg-gray-50"
        >
          {LANGS.map((l) => (
            <option key={l.v} value={l.v}>
              {l.label}
            </option>
          ))}
        </select>
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        readOnly={readOnly}
        spellCheck={false}
        placeholder="완성한 코드를 여기에 붙여넣으세요."
        style={{ fontSize: sizePx }}
        className="min-h-0 w-full flex-1 resize-none rounded-md border border-gray-200 bg-gray-50 p-4 font-mono leading-relaxed focus:border-indigo-400 focus:outline-none"
      />
    </div>
  );
}

export default function ProblemWorkspace({ problem, related }: { problem: Problem; related: Problem[] }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [paused, setPaused] = useState(false);
  const [memo, setMemo] = useState("");
  const [result, setResult] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [savedRecord, setSavedRecord] = useState<SolveRecord | null>(null);
  const defaultLang = useDefaultLang();
  const [chosenLang, setLang] = useState<Lang | null>(null);
  const lang = chosenLang ?? defaultLang;
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [blocker, setBlocker] = useState<string | null>(null);
  /** 시작·끝내기·버리기 요청 중 */
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  /** 포기한 시도를 기록했는지. 서버는 끝낸 뒤 수정할 수 없어 막힌 지점을 고른 뒤 한 번만 기록한다. */
  const [failedSaved, setFailedSaved] = useState(false);
  const { attempts, myVote, vote: saveVote } = useProblemAttempts(problem);
  const current = useCurrentAttempt(problem);
  const draft = current.status === "ready" ? current.draft : null;
  /** 이번 완료가 이 문제의 첫 통과인지. 체감 온도는 처음 풀었을 때만 묻는다. */
  const [firstSolve, setFirstSolve] = useState(false);
  const session = useSession();
  const authed = session.status === "authenticated";
  // 낙관적 표시: 클릭한 값을 먼저 보여주고, 실패하면 되돌린다 (null = 서버 값 사용)
  const [pendingVote, setPendingVote] = useState<TemperatureVoteValue | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);
  const vote = pendingVote ?? myVote;
  const castVote = (v: TemperatureVoteValue) => {
    setPendingVote(v);
    setVoteError(null);
    saveVote(v).then(
      () => setPendingVote(null),
      (e: unknown) => {
        setPendingVote(null);
        setVoteError(e instanceof Error ? e.message : "저장하지 못했어요");
      },
    );
  };
  const startedAt = useRef(0);
  const base = useRef(0);
  /** 타이머가 돌고 있는지 (일시정지·풀이 중 아님이면 false) */
  const running = useRef(false);
  const sizeId = useEditorSize();
  const size = EDITOR_SIZES.find((x) => x.id === sizeId)!;

  // ── 자동 저장 ──
  const [autoSave, setAutoSave] = useState<AutoSave>("idle");
  const [savedAt, setSavedAt] = useState(0);
  /** 저장하지 않은 입력이 있는지 (디바운스 대기 중이거나 저장 실패) */
  const [dirty, setDirty] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  /** 저장할 최신 입력값 (타이머·이벤트에서 읽는다) */
  const latest = useRef<{ memo: string; code: string; lang: Lang }>({ memo: "", code: "", lang: defaultLang });
  /** 입력할 때마다 올린다. 저장이 끝났을 때 그 사이 입력이 없었는지 확인한다. */
  const version = useRef(0);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflightSave = useRef<Promise<void> | null>(null);
  const saveAgain = useRef(false);
  /** 끝냈거나 버렸거나 다른 곳에서 끝난 시도 → 더 저장하지 않는다 */
  const stopped = useRef(true);

  useEffect(() => {
    if (phase !== "solving" || paused) return;
    startedAt.current = Date.now();
    running.current = true;
    const t = setInterval(() => setSeconds(base.current + since(startedAt.current)), 1000);
    return () => {
      clearInterval(t);
      base.current += since(startedAt.current);
      running.current = false;
    };
  }, [phase, paused]);

  /** 지금까지의 경과 초 (이벤트 핸들러/타이머에서만 호출) */
  const elapsed = () => base.current + (running.current ? since(startedAt.current) : 0);

  const clearDebounce = () => {
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = null;
  };

  /** 진행 중 시도에 지금 입력값과 경과 시간을 저장한다. 저장 중이면 끝난 뒤 한 번 더 저장한다. */
  const flush = async (): Promise<void> => {
    clearDebounce();
    if (stopped.current) return;
    if (inflightSave.current) {
      saveAgain.current = true;
      return inflightSave.current;
    }
    const v = version.current;
    const { memo: m, code, lang: l } = latest.current;
    setAutoSave("saving");
    const p = current
      .save({ lang: l, code, memo: m, seconds: elapsed() })
      .then(
        () => {
          if (stopped.current) return;
          setAutoSave("saved");
          setSavedAt(Date.now());
          setNow(Date.now());
          if (version.current === v) setDirty(false);
        },
        (e: unknown) => {
          if (stopped.current) return;
          if (e instanceof DraftGoneError) {
            stopped.current = true;
            clearDebounce();
            setDirty(false);
            setAutoSave("gone");
            setSaveError(e.message);
            return;
          }
          console.error("[workspace] autosave failed", e);
          setAutoSave("failed");
        },
      )
      .finally(() => {
        inflightSave.current = null;
        if (saveAgain.current) {
          saveAgain.current = false;
          void flush();
        }
      });
    inflightSave.current = p;
    return p;
  };

  /** 메모·코드·언어 입력. 2초 동안 입력이 없으면 저장한다. */
  const edit = (patch: Partial<{ memo: string; code: string; lang: Lang }>) => {
    Object.assign(latest.current, patch);
    if (patch.memo !== undefined) setMemo(patch.memo);
    if (patch.code !== undefined) setResult(patch.code);
    if (patch.lang !== undefined) setLang(patch.lang);
    if (stopped.current) return;
    version.current++;
    setDirty(true);
    clearDebounce();
    debounce.current = setTimeout(() => void flush(), SAVE_DEBOUNCE_MS);
  };

  const onTick = useEffectEvent(() => {
    setNow(Date.now());
    // 30초마다 경과 시간을 갱신한다 (일시정지 중이고 바뀐 입력이 없으면 저장할 것이 없다)
    if (running.current || dirty) void flush();
  });
  const onHidden = useEffectEvent(() => {
    if (document.visibilityState === "hidden") void flush();
  });
  useEffect(() => {
    if (phase !== "solving") return;
    const t = setInterval(() => onTick(), SAVE_INTERVAL_MS);
    const h = () => onHidden();
    document.addEventListener("visibilitychange", h);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", h);
    };
  }, [phase]);
  // 화면을 떠나면 대기 중인 디바운스를 정리한다
  useEffect(
    () => () => {
      if (debounce.current) clearTimeout(debounce.current);
    },
    [],
  );

  // 풀이 중에는 '자동 저장됨 · N초 전' 표시를 1초마다 갱신한다
  useEffect(() => {
    if (phase !== "solving") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [phase]);

  // 저장하지 않은 입력이 있을 때(디바운스 대기 중·저장 실패) 새로고침/이탈 시 경고
  const unsaved = phase === "solving" && dirty;
  useEffect(() => {
    if (!unsaved) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [unsaved]);

  useEffect(() => {
    if (phase !== "solving") return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [phase]);

  // 이어서 풀기 버튼의 '마지막 저장 …' 표시를 갱신한다
  const hasDraft = !!draft;
  useEffect(() => {
    if (phase !== "idle" || !hasDraft) return;
    const t = setInterval(() => setNow(Date.now()), SAVE_INTERVAL_MS);
    return () => clearInterval(t);
  }, [phase, hasDraft]);

  /** 진행 중 시도로 풀이 화면을 연다. 이어서 풀 때는 일시정지 상태로 시작한다. */
  const begin = (d: Draft, startPaused: boolean) => {
    latest.current = { memo: d.memo, code: d.code, lang: d.lang ?? defaultLang };
    version.current = 0;
    stopped.current = false;
    saveAgain.current = false;
    clearDebounce();
    setMemo(d.memo);
    setResult(d.code);
    setLang(d.lang);
    base.current = d.seconds;
    setSeconds(d.seconds);
    setPaused(startPaused);
    setDirty(false);
    setAutoSave("saved");
    setSavedAt(Date.parse(d.savedAt) || Date.now());
    setNow(Date.now());
    setConfirmQuit(false);
    setConfirmRestart(false);
    setBlocker(null);
    setFailedSaved(false);
    setSaveError(null);
    setPhase("solving");
  };
  /** 시작·버리기 요청을 감싼다. 실패하면 메시지를 보여준다. */
  const run = async (task: () => Promise<void>) => {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await task();
    } catch (e) {
      setSaveError(errMsg(e, "시작하지 못했어요"));
    } finally {
      setSaving(false);
    }
  };
  const start = () =>
    run(async () => {
      const d = await current.start();
      // 다른 곳에서 이미 시작한 시도가 있으면 그것을 이어서 푼다
      begin(d, d.seconds > 0 || !!d.code || !!d.memo);
    });
  const resume = () => {
    if (draft) begin(draft, true);
  };
  const restart = () =>
    run(async () => {
      setConfirmRestart(false);
      await current.discard();
      begin(await current.start(), false);
    });
  /** 다른 곳에서 끝났거나 지운 시도 → 처음 화면으로 돌아가 최신 상태를 보여준다 */
  const reload = () => {
    stopped.current = true;
    clearDebounce();
    setDirty(false);
    setAutoSave("idle");
    setSaveError(null);
    setConfirmQuit(false);
    setPhase("idle");
  };
  /** 진행 중 시도를 완료 기록으로 남긴다. 실패하면 메시지를 보여주고 null (입력값은 그대로 둔다). */
  const persist = async (status: "solved" | "failed", total: number, b?: string): Promise<SolveRecord | null> => {
    if (!result.trim()) {
      setSaveError(NEED_CODE);
      return null;
    }
    const wasStopped = stopped.current;
    stopped.current = true;
    clearDebounce();
    setSaving(true);
    setSaveError(null);
    try {
      const r = await current.finish({ status, lang, code: result, memo, seconds: total, blocker: b });
      setDirty(false);
      return r;
    } catch (e) {
      if (e instanceof DraftGoneError) setAutoSave("gone");
      else stopped.current = wasStopped;
      setSaveError(errMsg(e, "저장하지 못했어요"));
      return null;
    } finally {
      setSaving(false);
    }
  };
  const finish = async () => {
    if (saving) return;
    const total = elapsed();
    const solvedBefore = attempts.some((r) => r.status === "solved");
    const saved = await persist("solved", total);
    if (!saved) return;
    const a = saved.analysis ?? analyze(result, total, problem.temperature, problem.tags, lang);
    setSavedRecord(saved);
    setFirstSolve(!solvedBefore);
    setSeconds(total);
    setAnalysis(a);
    setPhase("done");
  };
  const persistFailed = async (b?: string) => {
    if ((await persist("failed", seconds, b)) !== null) setFailedSaved(true);
  };
  const quit = () => {
    if (!result.trim()) {
      setSaveError(NEED_CODE);
      return;
    }
    setSaveError(null);
    setConfirmQuit(true);
  };
  const giveUp = () => {
    const total = elapsed();
    setSeconds(total);
    setConfirmQuit(false);
    setSaveError(null);
    setFailedSaved(false);
    setBlocker(null);
    // 막힌 지점을 고르기 전에 떠나도 이어서 풀 수 있게 지금까지를 저장해 둔다.
    // 끝내기는 막힌 지점을 고른 뒤 한 번만 한다 (끝낸 시도는 고칠 수 없음).
    // 저장 중인 요청이 있으면 그 뒤에 지금 입력값으로 한 번 더 저장한다 (flush 는 멈춘 뒤 다시 저장하지 않음).
    if (!stopped.current) {
      const pending = inflightSave.current;
      const { memo: m, code, lang: l } = latest.current;
      stopped.current = true;
      clearDebounce();
      saveAgain.current = false;
      void Promise.resolve(pending)
        .then(() => current.save({ lang: l, code, memo: m, seconds: total }))
        .catch((e: unknown) => console.error("[workspace] save before give-up failed", e));
    }
    setPhase("gaveup");
  };
  const togglePause = () => {
    // 일시정지할 때 지금까지의 경과 시간을 저장한다
    if (!paused) void flush();
    setPaused((p) => !p);
  };

  // 풀이 중에는 다른 화면을 모두 가리고 메모장과 풀이장만 크게 보여준다.
  if (phase === "solving") {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-gray-50">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-gray-200 bg-white px-4 py-2">
          <span className="max-w-[40vw] truncate text-sm font-semibold">{problem.title}</span>
          <TempBadge t={problem.temperature} />
          <div className="flex items-center gap-1.5 rounded-md bg-slate-900 px-2 py-1 font-mono text-xs text-white">
            <span>⏱ {fmtTime(seconds)}</span>
            <button onClick={togglePause} className="text-slate-300 hover:text-white" aria-label={paused ? "타이머 재개" : "타이머 일시정지"}>
              {paused ? "▶" : "⏸"}
            </button>
          </div>
          {problem.url && (
            <a href={problem.url} target="_blank" rel="noreferrer" className="text-xs text-gray-500 hover:text-indigo-600">
              문제 링크 ↗
            </a>
          )}

          <div className="ml-auto flex flex-wrap items-center gap-2">
            {autoSave === "gone" ? (
              <span role="alert" className="flex items-center gap-2 text-xs text-rose-600">
                {saveError}
                <button onClick={reload} className="rounded-md bg-rose-50 px-2 py-1 font-medium hover:bg-rose-100">
                  다시 불러오기
                </button>
              </span>
            ) : saveError ? (
              <span role="alert" className="text-xs text-rose-600">
                {saveError === NEED_CODE ? saveError : `저장하지 못했어요: ${saveError}`}
              </span>
            ) : (
              !result.trim() && <span className="text-xs text-gray-400">풀이를 입력하면 &lsquo;다 풀었어요&rsquo;가 켜져요</span>
            )}
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1.5 text-xs text-gray-500" aria-live="polite">
                {autoSave === "saving" && (
                  <>
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
                    저장 중…
                  </>
                )}
                {autoSave === "saved" &&
                  (dirty ? (
                    <>
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                      수정됨 · 마지막 저장 {agoSec(savedAt, now)}
                    </>
                  ) : (
                    <>
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      자동 저장됨 · {agoSec(savedAt, now)}
                    </>
                  ))}
                {autoSave === "failed" && (
                  <button onClick={() => void flush()} className="flex items-center gap-1.5 text-rose-600 underline hover:text-rose-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    저장 실패 · 다시 시도
                  </button>
                )}
              </span>
              <button
                onClick={() => void flush()}
                disabled={saving || autoSave === "saving" || autoSave === "gone"}
                className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                임시저장
              </button>
            </div>
            {confirmQuit ? (
              <span className="flex items-center gap-2 text-sm text-gray-600">
                포기하고 &lsquo;못 푼 문제&rsquo;로 기록할까요?
                <button onClick={giveUp} className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700">
                  네, 기록할게요
                </button>
                <button onClick={() => setConfirmQuit(false)} className="rounded-md bg-gray-100 px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-200">
                  계속 풀기
                </button>
              </span>
            ) : (
              <button
                onClick={quit}
                disabled={saving || autoSave === "gone"}
                className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                못 풀겠어요
              </button>
            )}
            <button
              onClick={() => void finish()}
              disabled={!result.trim() || saving || autoSave === "gone"}
              className="rounded-md bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              {saving ? "저장 중…" : "다 풀었어요"}
            </button>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 grid-rows-2 gap-3 p-3 md:grid-cols-2 md:grid-rows-1">
          <section className="flex min-h-0 flex-col rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <MemoEditor value={memo} onChange={(v) => edit({ memo: v })} sizePx={size.memoPx} className="flex-1" />
          </section>
          <section className="flex min-h-0 flex-col rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <CodePanel lang={lang} onLang={(l) => edit({ lang: l })} value={result} onChange={(v) => edit({ code: v })} sizePx={size.codePx} className="flex-1" />
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <PlatformBadge p={problem.platform} />
            <TempBadge t={problem.temperature} />
          </div>
          <h1 className="text-2xl font-bold">{problem.title}</h1>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex gap-2">
            {problem.url && (
              <a
                href={problem.url}
                target="_blank"
                rel="noreferrer"
                className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                문제 링크 열기 ↗
              </a>
            )}
            {phase === "idle" &&
              (draft ? (
                <>
                  <button
                    onClick={() => setConfirmRestart(true)}
                    disabled={saving}
                    className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    처음부터
                  </button>
                  <button
                    onClick={resume}
                    disabled={saving}
                    className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                  >
                    이어서 풀기 <span className="font-normal text-indigo-100">(경과 {fmtTime(draft.seconds)} · 마지막 저장 {ago(Date.parse(draft.savedAt), now)})</span>
                  </button>
                </>
              ) : (
                <button
                  onClick={() => void start()}
                  disabled={saving || current.status === "loading"}
                  className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                >
                  {saving ? "시작하는 중…" : "문제 풀기"}
                </button>
              ))}
          </div>
          {phase === "idle" && confirmRestart && (
            <span className="flex items-center gap-2 text-sm text-gray-600">
              저장된 메모와 코드를 지우고 처음부터 풀까요?
              <button
                onClick={() => void restart()}
                disabled={saving}
                className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                네, 처음부터
              </button>
              <button onClick={() => setConfirmRestart(false)} className="rounded-md bg-gray-100 px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-200">
                취소
              </button>
            </span>
          )}
          {phase === "idle" && saveError && (
            <span role="alert" className="text-xs text-rose-600">
              {saveError}
            </span>
          )}
        </div>
      </div>

      {phase === "idle" && (
        <Card>
          <p className="text-sm text-gray-500">
            문제 링크에서 문제를 확인한 뒤 <b>문제 풀기</b>을 누르면 타이머가 켜지고, 화면이 메모장과 풀이장만 크게 보이는 집중 모드로 바뀝니다.
            권장 풀이 시간은 이 온도 기준 약 {analyze("", 0, problem.temperature, []).expectedMin}분입니다.
          </p>
        </Card>
      )}

      {phase !== "idle" && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <MemoEditor value={memo} onChange={setMemo} sizePx={size.memoPx} readOnly className="h-[28rem]" />
          </Card>
          <Card>
            <CodePanel lang={lang} onLang={setLang} value={result} onChange={setResult} sizePx={size.codePx} readOnly className="h-[28rem]" />
          </Card>
        </div>
      )}

      {phase === "done" && analysis && (
        <Card title="풀이 분석">
          <AnalysisView analysis={analysis} />
          {savedRecord && <AiAnalysisPanel record={savedRecord} />}

          {firstSolve && (
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-4 text-sm text-gray-500">
              이 문제, 체감 온도는 어땠나요? (<TempBadge t={problem.temperature} /> 기준)
              {authed ? (
                <>
                  {VOTES.map((o) => (
                    <button
                      key={o.v}
                      onClick={() => castVote(o.v)}
                      
                      className={`rounded px-3 py-1 text-xs disabled:opacity-50 ${vote === o.v ? "bg-orange-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                    >
                      {o.label}
                    </button>
                  ))}
                  {vote && !voteError && <span className="text-xs text-emerald-600">의견을 남겼어요</span>}
                  {voteError && <span className="text-xs text-red-500">{voteError}</span>}
                </>
              ) : (
                <span className="text-xs text-gray-400">로그인하면 체감 온도를 남길 수 있어요</span>
              )}
            </div>
          )}
        </Card>
      )}
      {phase === "gaveup" && (
        <Card title="못 풀었어요 — 괜찮아요, 기록해둘게요">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-3">
              <div>
                <div className="text-xs text-gray-500">투자한 시간</div>
                <div className="text-2xl font-bold">{fmtTime(seconds)}</div>
                <div className="mt-1 text-xs text-gray-400">이 문제는 &lsquo;못 푼 문제&rsquo;로 분류됩니다. 메모와 작성하던 코드와 함께 &lsquo;내 풀이&rsquo;에 저장돼요{authed ? "" : " (로그인하지 않아 이 브라우저에만)"}. 시도마다 내역에 쌓여요. 기록하기 전에 떠나면 나중에 이어서 풀 수 있어요.</div>
              </div>
              <div>
                <div className="mb-1 text-sm text-gray-600">어디서 막혔나요?</div>
                <div className="flex flex-wrap gap-1.5">
                  {BLOCKERS.map((b) => (
                    <button
                      key={b}
                      disabled={saving || failedSaved || autoSave === "gone"}
                      // 기록 전: 고르기만 한다 (다시 누르면 해제)
                      onClick={() => setBlocker((cur) => (cur === b ? null : b))}
                      className={`rounded-full px-3 py-1 text-xs disabled:cursor-not-allowed ${blocker === b ? "bg-rose-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:hover:bg-gray-100"}`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
                {!failedSaved && autoSave !== "gone" && (
                  <button
                    onClick={() => void persistFailed(blocker ?? undefined)}
                    disabled={saving}
                    className="mt-3 rounded-md bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                  >
                    {saving ? "저장 중…" : blocker ? "못 푼 문제로 기록하기" : "막힌 지점 없이 기록하기"}
                  </button>
                )}
                {saveError && (
                  <div role="alert" className="mt-1 text-xs text-rose-600">
                    {autoSave === "gone" ? (
                      <>
                        {saveError}{" "}
                        <button onClick={reload} className="font-medium underline hover:text-rose-700">
                          다시 불러오기
                        </button>
                      </>
                    ) : (
                      <>저장하지 못했어요: {saveError}</>
                    )}
                  </div>
                )}
                {failedSaved && (
                  <div className="mt-1 text-xs text-emerald-600">{blocker ? `‘${blocker}’ 기록됨` : "기록됨"} — 이후 추천에 반영됩니다</div>
                )}
              </div>
            </div>
            <div>
              <div className="mb-1 text-sm text-gray-600">먼저 워밍업해볼 만한 문제</div>
              {related.length ? (
                <ul className="space-y-2">
                  {related.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center gap-2 text-sm">
                      <TempBadge t={r.temperature} />
                      <Link href={problemHref(r.id)} className="font-medium hover:text-indigo-600 hover:underline">
                        {r.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-400">비슷한 키워드의 덜 뜨거운 문제가 아직 없어요.</p>
              )}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
