"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Card, TempBadge, PlatformBadge, Stat } from "@/components/ui";
import { DifficultyPie, MonthlyBar, TopicRadar } from "@/components/Charts";
import TagLevelList from "@/components/TagLevelList";
import MyPlatforms from "@/components/MyPlatforms";
import TemperatureMeter from "@/components/TemperatureMeter";
import { useMyStats, useMyTagLevels, useRecentSolved, type MyStats } from "@/lib/api/my-records";
import { useSession } from "@/lib/auth/client";
import { TEMP_BANDS, tempColor } from "@/lib/temperature";

const WEEKS = 26;
const DAY_MS = 86400000;

const shade = (c: number) =>
  c < 0 ? "bg-transparent" : c === 0 ? "bg-gray-100" : c === 1 ? "bg-indigo-300" : c === 2 ? "bg-indigo-500" : "bg-indigo-700";

/** `YYYY-MM-DD` ↔ UTC 자정 epoch (시간대 영향 없음) */
const dayNum = (d: string) => Date.parse(`${d}T00:00:00Z`);
const dayStr = (n: number) => new Date(n).toISOString().slice(0, 10);

/** today 가 있는 주의 토요일을 끝 열로 하는 26×7 격자. today 이후 칸은 -1. */
function buildHeatmap(today: string, daily: MyStats["daily"]) {
  const counts = new Map(daily.map((d) => [d.date, d.count]));
  const t = dayNum(today);
  const end = t + (6 - new Date(t).getUTCDay()) * DAY_MS;
  const cols: { date: string; count: number }[][] = [];
  for (let w = WEEKS - 1; w >= 0; w--) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const n = end - (w * 7 + (6 - d)) * DAY_MS;
      const date = dayStr(n);
      col.push({ date, count: n > t ? -1 : (counts.get(date) ?? 0) });
    }
    cols.push(col);
  }
  return cols;
}

function Message({ children }: { children: React.ReactNode }) {
  return <Card><p className="text-sm text-gray-500">{children}</p></Card>;
}

export default function MyDashboard() {
  const session = useSession();
  if (session.status === "loading") return <Message>불러오는 중…</Message>;
  if (session.status === "anonymous") {
    return (
      <Card>
        <p className="text-sm text-gray-600">로그인하면 푼 문제·점수·연속 일수를 볼 수 있어요</p>
        <Link href="/login" className="mt-3 inline-block rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          로그인
        </Link>
      </Card>
    );
  }
  return <Dashboard name={session.user.name} picture={session.user.picture} />;
}

function Dashboard({ name, picture }: { name: string; picture: string | null }) {
  const { status, stats, reload } = useMyStats();
  if (status === "loading") return <Message>불러오는 중…</Message>;
  if (status === "error" || !stats) {
    return (
      <Card>
        <div className="flex items-center gap-3 text-sm text-gray-500">
          통계를 불러오지 못했어요
          <button onClick={reload} className="rounded-md border border-gray-300 bg-white px-3 py-1 text-gray-700 hover:bg-gray-50">
            다시 시도
          </button>
        </div>
      </Card>
    );
  }
  return <Content name={name} picture={picture} s={stats} />;
}

function Content({ name, picture, s }: { name: string; picture: string | null; s: MyStats }) {
  const recent = useRecentSolved(6);
  const tagLevels = useMyTagLevels();
  const heat = useMemo(() => buildHeatmap(s.today, s.daily), [s.today, s.daily]);

  const radar = s.topics.filter((t) => t.solved > 0).map((t) => ({ tag: t.tag.name, solved: t.solved }));
  const untouched = s.topics.filter((t) => t.solved === 0).map((t) => t.tag.name);
  const today = dayNum(s.today);
  const stale = s.topics
    .flatMap((t) => (t.lastSolvedAt ? [{ tag: t.tag.name, idle: Math.floor((today - dayNum(dayStr(t.lastSolvedAt.utc + 9 * 3600_000))) / DAY_MS) }] : []))
    .filter((t) => t.idle > 45)
    .sort((a, b) => b.idle - a.idle)
    .slice(0, 5);
  const pie = TEMP_BANDS.map((b) => ({
    name: `${b.min}~${b.max}° ${b.name}`,
    value: s.byBand[b.band],
    fill: tempColor((b.min + b.max) / 2),
  })).filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center gap-4">
          {picture ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={picture} alt="" className="h-16 w-16 rounded-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-100 text-2xl font-bold text-indigo-600">
              {name.slice(0, 1)}
            </div>
          )}
          <div>
            <div className="text-lg font-semibold">{name}</div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <MyPlatforms />
            </div>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Link href="/my" className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
              내 풀이 보기
            </Link>
            <Link href="/settings" className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
              설정
            </Link>
          </div>
        </div>
      </Card>

      <h2 className="pt-2 text-lg font-bold">내 성취</h2>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="푼 문제" value={s.solved} sub={`LeetCode ${s.byPlatform.leetcode} · 프로그래머스 ${s.byPlatform.programmers}`} />
        <Stat label="점수" value={s.score} sub="온도 0~19° · 20~39° · 40~59° · 60~79° · 80°+ = 1·2·3·5·6점" />
        <Stat label="현재 연속" value={`${s.streak}일`} sub="오늘(또는 어제)까지" />
        <Stat label="활동 일수" value={s.activeDays} />
        {s.inProgress > 0 && <Stat label="시도중" value={s.inProgress} />}
      </div>

      <Card title="활동 (최근 26주)">
        <div className="flex gap-1 overflow-x-auto">
          {heat.map((col, i) => (
            <div key={i} className="flex flex-col gap-1">
              {col.map((c) => (
                <div key={c.date} title={`${c.date} · ${Math.max(c.count, 0)}문제`} className={`h-3 w-3 rounded-sm ${shade(c.count)}`} />
              ))}
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card title="월별 풀이" className="md:col-span-2">
          <MonthlyBar data={s.monthly} />
        </Card>
        <Card title="온도 분포">
          {s.temperature && <TemperatureMeter {...s.temperature} />}
          <DifficultyPie data={pie} />
        </Card>
      </div>

      <Card title="태그별 숙련도">
        <p className="mb-3 text-xs text-gray-500">최근 풀이일수록 크게 반영돼요. 오래 안 풀면 시작 온도 쪽으로 내려가요.</p>
        {tagLevels.status === "loading" ? (
          <p className="text-sm text-gray-500">불러오는 중…</p>
        ) : tagLevels.status === "ready" && tagLevels.levels ? (
          <TagLevelList levels={tagLevels.levels} today={s.today} />
        ) : (
          <div className="flex items-center gap-3 text-sm text-gray-500">
            숙련도를 불러오지 못했어요
            <button onClick={tagLevels.reload} className="rounded-md border border-gray-300 bg-white px-3 py-1 text-gray-700 hover:bg-gray-50">
              다시 시도
            </button>
          </div>
        )}
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="주제별 풀이 수">
          <TopicRadar data={radar} />
        </Card>
        <div className="space-y-4">
          <Card title="오래 안 푼 주제 (45일+)">
            <ul className="space-y-1 text-sm">
              {stale.map((t) => (
                <li key={t.tag} className="flex justify-between">
                  <span>{t.tag}</span>
                  <span className="text-gray-400">{t.idle}일 전</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="아직 시도하지 않은 주제">
            <div className="flex flex-wrap gap-1.5">
              {untouched.map((t) => (
                <span key={t} className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">{t}</span>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Card title="최근 푼 문제">
        {recent.status === "error" ? (
          <p className="text-sm text-gray-500">
            불러오지 못했어요{" "}
            <button onClick={recent.reload} className="underline">다시 시도</button>
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {recent.problems.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2 text-sm">
                <PlatformBadge p={p.platform} />
                <span className="flex-1">{p.title}</span>
                <TempBadge t={p.temperature} />
                <span className="w-24 text-right text-gray-400">{p.firstDate}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
