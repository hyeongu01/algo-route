import { SMOKE_FROM, TEMP_MAX, TEMP_MIN, formatTemp, tempColor } from "@/lib/temperature";

/**
 * 작은 온도계. 수은 높이와 색이 온도(0~100°)를 따라 파랑 → 빨강으로 바뀌고,
 * SMOKE_FROM(80°) 이상이면 위로 연기가 피어오른다 (움직임 줄이기 설정이면 멈춘 연기).
 * size: 높이(px). 너비는 높이의 절반 정도.
 */
export default function Thermometer({ t, size = 20, className = "" }: { t: number; size?: number; className?: string }) {
  const v = Math.min(TEMP_MAX, Math.max(TEMP_MIN, t));
  const color = tempColor(v);
  const smoke = v >= SMOKE_FROM;
  // viewBox 12x28: 관(x 4~8, y 2~19) + 구(중심 6,22 반지름 4.5)
  const tubeTop = 3;
  const tubeBottom = 20;
  const level = tubeBottom - ((tubeBottom - tubeTop) * v) / TEMP_MAX;
  return (
    <span
      className={`relative inline-block shrink-0 align-middle ${className}`}
      style={{ width: size * 0.5, height: size }}
      role="img"
      aria-label={`온도 ${formatTemp(v)}`}
    >
      {smoke && (
        <span className="thermo-smoke" aria-hidden style={{ fontSize: size }}>
          <i />
          <i />
          <i />
        </span>
      )}
      <svg viewBox="0 0 12 28" width={size * 0.5} height={size} aria-hidden className="block">
        <rect x="3.5" y="1.5" width="5" height="20" rx="2.5" className="fill-white stroke-gray-300" strokeWidth="1" />
        <circle cx="6" cy="22.5" r="4.5" className="fill-white stroke-gray-300" strokeWidth="1" />
        <rect x="5" y={level} width="2" height={tubeBottom + 2 - level} rx="1" fill={color} />
        <circle cx="6" cy="22.5" r="3.2" fill={color} />
      </svg>
    </span>
  );
}
