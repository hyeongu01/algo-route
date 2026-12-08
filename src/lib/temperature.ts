/**
 * 서비스 독자 난이도: 온도 0~100°. 높을수록 어렵다. 관리자가 정하고 체감 투표로 조정한다.
 * 화면은 숫자(72°)와 작은 온도계로 보여주고, 묶어서 볼 때는 20° 단위 구간(1~5)을 쓴다.
 */

/** 0~100 정수 */
export type Temperature = number;
/** 20° 단위 구간. 1: 0~19° … 5: 80~100° */
export type TempBand = 1 | 2 | 3 | 4 | 5;

export const TEMP_MIN = 0;
export const TEMP_MAX = 100;
/** 한 단계 조정 폭 (백엔드 TEMPERATURE_STEP 과 같다) */
export const TEMP_STEP = 10;
/** 이 온도부터 온도계에서 연기가 난다 */
export const SMOKE_FROM = 80;

export interface TempBandInfo {
  band: TempBand;
  name: string;
  /** 이 구간의 최소·최대 온도 (포함) */
  min: Temperature;
  max: Temperature;
  /** 칩(배지) 색 */
  chip: string;
}

/** 구간별 랭킹 점수. 서버 랭킹 점수 규칙과 같으며 안내 문구 전용이다 (계산은 서버가 한다). */
export const BAND_POINTS: Record<TempBand, number> = { 1: 1, 2: 2, 3: 3, 4: 5, 5: 6 };

export const TEMP_BANDS: TempBandInfo[] = [
  { band: 1, name: "차가움", min: 0, max: 19, chip: "bg-sky-100 text-sky-800" },
  { band: 2, name: "미지근", min: 20, max: 39, chip: "bg-teal-100 text-teal-800" },
  { band: 3, name: "따뜻", min: 40, max: 59, chip: "bg-amber-100 text-amber-800" },
  { band: 4, name: "뜨거움", min: 60, max: 79, chip: "bg-orange-100 text-orange-800" },
  { band: 5, name: "펄펄", min: 80, max: 100, chip: "bg-red-100 text-red-800" },
];

export const clampTemp = (t: number): Temperature => Math.min(TEMP_MAX, Math.max(TEMP_MIN, Math.round(t)));

export const bandOf = (t: number): TempBand => (Math.min(5, Math.floor(clampTemp(t) / 20) + 1) as TempBand);

export const bandInfo = (t: number): TempBandInfo => TEMP_BANDS[bandOf(t) - 1];

/** 구간별 0으로 채운 카운터 */
export const emptyBandCounts = (): Record<TempBand, number> => ({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });

/** 온도계 색: 파랑(0°) → 호박색(50°) → 빨강(100°) */
const STOPS: [number, [number, number, number]][] = [
  [0, [59, 130, 246]],
  [50, [245, 158, 11]],
  [100, [220, 38, 38]],
];

export function tempColor(t: number): string {
  const v = Math.min(TEMP_MAX, Math.max(TEMP_MIN, t));
  const i = v <= STOPS[1][0] ? 0 : 1;
  const [a, ca] = STOPS[i];
  const [b, cb] = STOPS[i + 1];
  const k = (v - a) / (b - a);
  const c = ca.map((x, j) => Math.round(x + (cb[j] - x) * k));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

/** 0~100 그라데이션 (막대 게이지 배경) */
export const TEMP_GRADIENT = `linear-gradient(to right, ${STOPS.map(([p, c]) => `rgb(${c.join(", ")}) ${p}%`).join(", ")})`;

/** "72°" */
export const formatTemp = (t: number) => `${Math.round(t)}°`;
