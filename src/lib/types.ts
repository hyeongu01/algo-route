export type Platform = "leetcode" | "programmers";
import type { Temperature } from "./temperature";

export type Status = "solved" | "failed" | "unsolved";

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

export interface Candidate {
  id: string;
  platform: Platform;
  title: string;
  url: string;
  tags: string[];
  temperature: Temperature;
}

/** 추천 1건: 대상 문제와 그 이유 */
export interface Recommendation {
  problem: Problem;
  reason: string;
}

export interface RankUser {
  name: string;
  solved: number;
  score: number;
  weekly: number;
  streak: number;
  platforms: Platform[];
  me?: boolean;
}

/** 푼 사람들의 체감 온도 투표 (지금 온도 대비). */
export interface TemperatureFeedback {
  easier: number; // 덜 뜨거웠어요
  fit: number; // 딱 맞아요
  harder: number; // 더 뜨거웠어요
}

/** 문제별 질문/답변 게시판 */
export interface BoardAnswer {
  id: string;
  questionId: string;
  author: string;
  body: string;
  at: string; // ISO
  spoiler: boolean; // 풀이 내용 포함 여부 (가려서 보여줌)
}

export interface BoardQuestion {
  id: string;
  problemId: string;
  author: string;
  title: string;
  body: string;
  at: string;
  spoiler: boolean;
  /** 채택된 답변 id (데모 글용; 내가 쓴 글은 저장소의 accepted 맵에 기록) */
  accepted?: string;
}
