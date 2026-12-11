import { authed, type Opts, postJson } from './http';

export interface LessonSummary {
  id: number;
  title: string;
  creditReward: number;
  questionCount: number;
  credited: boolean;
}

export interface Question {
  id: number;
  question: string;
  options: string[];
}

export interface LessonDetail {
  id: number;
  title: string;
  body: string;
  creditReward: number;
  credited: boolean;
  questions: Question[]; // зөв хариултгүй
}

export interface AttemptResult {
  scorePercent: number;
  passed: boolean;
  creditsAwarded: number;
}

export function getLessons(baseUrl: string, token: string, { fetchFn = fetch }: Opts = {}) {
  return authed<LessonSummary[]>(fetchFn, `${baseUrl}/lessons`, token);
}

export function getLesson(baseUrl: string, token: string, id: number, { fetchFn = fetch }: Opts = {}) {
  return authed<LessonDetail>(fetchFn, `${baseUrl}/lessons/${id}`, token);
}

export function submitAttempt(
  baseUrl: string,
  token: string,
  id: number,
  answers: number[],
  { fetchFn = fetch }: Opts = {},
) {
  return authed<AttemptResult>(fetchFn, `${baseUrl}/lessons/${id}/attempts`, token, postJson({ answers }));
}
