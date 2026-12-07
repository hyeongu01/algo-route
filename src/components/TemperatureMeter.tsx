import { TEMP_BANDS, TEMP_GRADIENT, bandInfo, formatTemp } from "@/lib/temperature";
import Thermometer from "./Thermometer";

const pos = (v: number) => `${Math.min(100, Math.max(0, v))}%`;

/** 내 온도를 숫자 + 구간 이름 + 0~100° 게이지로 보여준다 (20° 눈금) */
export default function TemperatureMeter({ avg, recent, recentN }: { avg: number; recent: number; recentN: number }) {
  const diff = recent - avg;
  return (
    <div className="mb-4">
      <div className="flex items-end gap-2">
        <Thermometer t={avg} size={36} />
        <span className="text-3xl font-bold tabular-nums">{formatTemp(avg)}</span>
        <span className="text-lg font-semibold">{bandInfo(avg).name}</span>
        <span className="text-xs text-gray-400">내 평균 온도</span>
      </div>
      <div className="mt-0.5 text-xs text-gray-500">
        최근 {recentN}문제 <b className="tabular-nums text-gray-700">{formatTemp(recent)}</b> · {bandInfo(recent).name}
        {Math.abs(diff) >= 0.5 && (
          <span className={diff > 0 ? "ml-1 text-red-500" : "ml-1 text-sky-500"}>
            {diff > 0 ? "▲" : "▼"} {Math.abs(diff).toFixed(0)}°
          </span>
        )}
      </div>

      <div className="relative mt-3 pb-8">
        <div className="h-2 rounded-full" style={{ background: TEMP_GRADIENT }} />
        <div className="absolute top-[-4px] h-4 w-0.5 -translate-x-1/2 rounded bg-gray-900" style={{ left: pos(avg) }} title={`내 평균 ${formatTemp(avg)}`} />
        <div className="absolute top-3 -translate-x-1/2 text-[10px] leading-none text-gray-500" style={{ left: pos(recent) }} title={`최근 ${formatTemp(recent)}`}>
          ▲
        </div>
        {[0, ...TEMP_BANDS.map((b) => b.max + 1)].map((t) => (
          <div key={t} className="absolute top-[26px] -translate-x-1/2 text-center text-[10px] leading-tight text-gray-400" style={{ left: pos(Math.min(t, 100)) }}>
            {Math.min(t, 100)}°
          </div>
        ))}
      </div>
    </div>
  );
}
