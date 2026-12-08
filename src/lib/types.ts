export type Platform = "leetcode" | "programmers";
import type { Temperature } from "./temperature";

export type Status = "solved" | "in_progress" | "failed" | "unsolved";

export interface Problem {
  id: string;
  platform: Platform;
  title: string;
  url: string | null;
  tags: string[];
  /** 온도 0~100° (lib/temperature.ts) */
  temperature: Temperature;
  status: Status;
  attempts: number;
  firstDate: string;
  lastDate: string;
}

/** 추천 1건: 대상 문제와 그 이유 */
export interface Recommendation {
  problem: Problem;
  reason: string;
}
