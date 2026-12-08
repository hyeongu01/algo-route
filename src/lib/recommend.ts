import { TEMP_STEP, clampTemp, formatTemp } from "./temperature";
import type { SolveRecord } from "./records";
import type { Platform, Problem, Recommendation } from "./types";

export type RecMode = "review" | "weak" | "new" | "retry" | "adapt" | "spaced";

export const MODES: { v: RecMode; label: string; icon: string; short: string; how: string; empty: string; chip: string }[] = [
  {
    v: "review",
    label: "복습",
    icon: "🔁",
    short: "오래 안 푼 주제를 다시",
    how: "푼 적 있는 주제 중 마지막 풀이가 가장 오래된 주제부터, 그 주제에서 평소 풀던 온도와 비슷한 안 푼 문제를 고릅니다.",
    empty: "복습할 주제가 없어요. 문제를 몇 개 더 풀면 추천할 수 있어요.",
    chip: "bg-sky-100 text-sky-700",
  },
  {
    v: "weak",
    label: "약점 보강",
    icon: "🩹",
    short: "숙련도·풀이 수가 낮은 주제",
    how: "푼 적 있는 주제 중 숙련도(로그인 시) 또는 풀이 수가 낮은 주제부터, 그 주제의 안 푼 문제를 고릅니다.",
    empty: "보강할 주제가 없어요.",
    chip: "bg-rose-100 text-rose-700",
  },
  {
    v: "new",
    label: "새로운 개념",
    icon: "🌱",
    short: "처음 만나는 주제",
    how: "한 번도 풀지 않은 키워드의 문제를, 평소 온도보다 10° 낮은 것부터 고릅니다.",
    empty: "아직 안 푼 새로운 주제가 없어요. 대단해요!",
    chip: "bg-emerald-100 text-emerald-700",
  },
  {
    v: "retry",
    label: "재도전",
    icon: "💪",
    short: "못 푼 문제 다시",
    how: "'못 풀겠어요'로 기록한 문제를 최근 순으로 보여줍니다. 막혔던 지점이 있으면 함께 표시해요.",
    empty: "못 푼 문제가 없어요. 풀이 중 '못 풀겠어요'를 누르면 여기에 나타납니다.",
    chip: "bg-violet-100 text-violet-700",
  },
  {
    v: "adapt",
    label: "온도 적응",
    icon: "🌡️",
    short: "내 실력에 맞춰 온도 조절",
    how: "최근 풀이 5개의 성공률과 권장 시간 대비 속도를 보고, 목표 온도를 10° 올리거나 내리거나 유지해서 그 온도에 가까운 안 푼 문제를 고릅니다.",
    empty: "목표 온도에 맞는 안 푼 문제가 없어요.",
    chip: "bg-orange-100 text-orange-700",
  },
  {
    v: "spaced",
    label: "간격 복습",
    icon: "⏳",
    short: "푼 문제를 다시 풀어보기",
    how: "푼 지 7일 이상 지난 문제를 다시 풀 후보로 올립니다. 여러 번 시도해서 푼 문제를 먼저, 그다음 오래된 순입니다.",
    empty: "다시 풀 시기가 된 문제가 아직 없어요 (푼 지 7일 이상).",
    chip: "bg-teal-100 text-teal-700",
  },
];

const MAX = 6;

/** 추천 계산에 필요한 바깥 값. today 는 KST `YYYY-MM-DD`, tags 는 카탈로그의 태그 slug 전체. */
export interface RecContext {
  today: string;
  tags: string[];
  tagName: (slug: string) => string;
  /** 태그별 숙련도(0~100). 로그인 + 숙련도 로드 성공 시에만 채워진다. */
  levels?: Record<string, number>;
  /** 로그인: 서버 전체 숙련도 (stats.level.value) */
  overall?: number;
  /** 비로그인: 이 브라우저의 온보딩 시작 온도 */
  onboarding?: number | null;
}

const dayMs = (d: string) => Date.parse(`${d}T00:00:00Z`);
const ageFrom = (today: string) => (d: string) => Math.round((dayMs(today) - dayMs(d)) / 86400000);

/** 카탈로그에 이 앱에서 남긴 기록(상태/날짜)을 덮어씌운 현재 상태 */
export function effective(catalog: Problem[], records: Record<string, SolveRecord>): Problem[] {
  return catalog.map((p) => {
    const r = records[p.id];
    if (!r) return p;
    const day = r.at.slice(0, 10);
    return { ...p, status: r.status, lastDate: day, firstDate: p.firstDate || day, attempts: Math.max(p.attempts, 1) };
  });
}

function topics(list: Problem[], ctx: RecContext) {
  const age = ageFrom(ctx.today);
  return ctx.tags.map((tag) => {
    const solved = list.filter((p) => p.status === "solved" && p.tags.includes(tag));
    const last = solved.map((p) => p.lastDate).sort().at(-1) ?? null;
    return {
      tag,
      solved: solved.length,
      idle: last ? age(last) : null,
      avgTemperature: solved.length ? solved.reduce((a, p) => a + p.temperature, 0) / solved.length : null,
    };
  });
}

function nearest(pool: Problem[], tag: string, target: number, used: Set<string>): Problem | undefined {
  return pool
    .filter((p) => p.tags.includes(tag) && !used.has(p.id))
    .sort((a, b) => Math.abs(a.temperature - target) - Math.abs(b.temperature - target) || a.title.localeCompare(b.title))[0];
}

/** platforms: 추천 대상 플랫폼. 풀이 통계(복습/약점 판단)는 전체 기록을 쓰고, 추천되는 문제만 거른다. */
export function recommendBy(mode: RecMode, list: Problem[], records: Record<string, SolveRecord>, platforms: Platform[], ctx: RecContext): Recommendation[] {
  const ok = (p: Problem) => platforms.includes(p.platform);
  const pool = list.filter((p) => p.status === "unsolved" && ok(p));
  const age = ageFrom(ctx.today);
  const stats = topics(list, ctx);
  const solvedList = list.filter((p) => p.status === "solved");
  // 로그인: 서버 숙련도. 비로그인: 풀이 평균 → 온보딩 온도 → 30 중 처음 있는 값
  const solvedAvg = solvedList.length ? solvedList.reduce((a, p) => a + p.temperature, 0) / solvedList.length : null;
  const overall = ctx.overall ?? solvedAvg ?? ctx.onboarding ?? 30;
  const used = new Set<string>();
  const out: Recommendation[] = [];
  const add = (problem: Problem | undefined, reason: string) => {
    if (problem && !used.has(problem.id) && out.length < MAX) {
      used.add(problem.id);
      out.push({ problem, reason });
    }
  };

  if (mode === "review") {
    stats
      .filter((t) => t.solved > 0 && t.idle !== null)
      .sort((a, b) => b.idle! - a.idle! || a.solved - b.solved)
      .forEach((t) => {
        const lv = ctx.levels?.[t.tag];
        const target = ctx.levels ? (lv ?? t.avgTemperature ?? overall) : (t.avgTemperature ?? overall);
        const extra = ctx.levels && lv !== undefined ? ` · 숙련도 ${formatTemp(lv)}` : "";
        add(nearest(pool, t.tag, target, used), `${ctx.tagName(t.tag)} 마지막 풀이가 ${t.idle}일 전 · 같은 패턴 복습${extra}`);
      });
  }

  if (mode === "weak") {
    const levels = ctx.levels;
    const weakList = stats.filter((t) => t.solved > 0);
    if (levels) {
      weakList
        .sort((a, b) => (levels[a.tag] ?? 100) - (levels[b.tag] ?? 100) || a.solved - b.solved)
        .forEach((t) => {
          const lv = levels[t.tag];
          add(
            nearest(pool, t.tag, lv ?? t.avgTemperature ?? overall, used),
            lv !== undefined ? `${ctx.tagName(t.tag)} 숙련도 ${formatTemp(lv)} · 풀이 ${t.solved}개` : `${ctx.tagName(t.tag)} 풀이 ${t.solved}개로 적은 편`,
          );
        });
    } else {
      weakList
        .sort((a, b) => a.solved - b.solved || (b.idle ?? 0) - (a.idle ?? 0))
        .forEach((t) => add(nearest(pool, t.tag, t.avgTemperature ?? overall, used), `${ctx.tagName(t.tag)} 풀이 ${t.solved}개로 적은 편`));
    }
  }

  if (mode === "new") {
    const target = clampTemp(overall - TEMP_STEP);
    stats
      .filter((t) => t.solved === 0)
      .forEach((t) => add(nearest(pool, t.tag, ctx.levels?.[t.tag] !== undefined ? clampTemp(ctx.levels[t.tag] - TEMP_STEP) : target, used), `아직 풀어보지 않은 주제: ${ctx.tagName(t.tag)}`));
  }

  if (mode === "retry") {
    list
      .filter((p) => p.status === "failed" && ok(p))
      .sort((a, b) => b.lastDate.localeCompare(a.lastDate))
      .forEach((p) => {
        const blocker = records[p.id]?.blocker;
        add(p, blocker ? `${p.lastDate}에 막힘 · 막혔던 지점: ${blocker}` : `${p.lastDate}에 풀지 못했어요`);
      });
  }

  if (mode === "adapt") {
    const tempOf = new Map(list.map((p) => [p.id, p.temperature]));
    const recent = Object.values(records)
      .filter((r) => tempOf.has(r.problemId))
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 5);
    const measured = recent.length
      ? recent.reduce((a, r) => a + tempOf.get(r.problemId)!, 0) / recent.length
      : solvedList.length
        ? [...solvedList].sort((a, b) => b.lastDate.localeCompare(a.lastDate)).slice(0, 5).reduce((a, p) => a + p.temperature, 0) / Math.min(5, solvedList.length)
        : null;
    const base = ctx.overall ?? measured ?? ctx.onboarding ?? 30;
    let step = 0;
    let why = "기록이 적어 최근 풀던 온도를 유지해요";
    if (recent.length >= 3) {
      const ok = recent.filter((r) => r.status === "solved");
      const slow = ok.filter((r) => r.analysis?.pace === "slow").length;
      const rate = ok.length / recent.length;
      const slowRatio = ok.length ? slow / ok.length : 0;
      const stat = `최근 ${recent.length}번 중 ${ok.length}번 성공`;
      if (rate >= 0.8 && slowRatio <= 0.34) {
        step = TEMP_STEP;
        why = `${stat}, 속도도 충분 → ${TEMP_STEP}° 올려요`;
      }
      else if (rate <= 0.5 || slowRatio >= 0.67) {
        step = -TEMP_STEP;
        why = `${stat}${slowRatio >= 0.67 ? ", 시간이 오래 걸림" : ""} → ${TEMP_STEP}° 낮춰요`;
      }
      else why = `${stat} → 같은 온도를 유지해요`;
    }
    const target = clampTemp(base + step);
    const solvedByTag = (p: Problem) => p.tags.reduce((a, t) => a + (stats.find((s) => s.tag === t)?.solved ?? 0), 0);
    [...pool]
      .sort((a, b) => Math.abs(a.temperature - target) - Math.abs(b.temperature - target) || solvedByTag(a) - solvedByTag(b) || a.title.localeCompare(b.title))
      .forEach((p) => add(p, `목표 ${formatTemp(target)} · ${why}`));
  }

  if (mode === "spaced") {
    solvedList
      .filter((p) => ok(p) && age(p.lastDate) >= 7)
      .sort((a, b) => b.attempts - a.attempts || b.lastDate.localeCompare(a.lastDate) * -1)
      .forEach((p) => add(p, `${age(p.lastDate)}일 전에 풀었어요${p.attempts > 1 ? ` · ${p.attempts}번 만에 풀어서 한 번 더` : ""}`));
  }

  return out;
}
