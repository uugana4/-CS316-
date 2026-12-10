# Лаб 4: Definition of Done ба кредитийн дүрмийн цөм (TDD) — хэрэгжүүлэх төлөвлөгөө

> Steps use checkbox (`- [ ]`) syntax for tracking. Implement task-by-task with the test-driven-development skill.

**Goal:** Багийн DoD-г баримтжуулж, кредитийн дүрмүүдийг (алхмын кредит, өдрийн хязгаар, сессийн хурдны шалгалт, сорилын оноо, хичээлийн кредит) цэвэр функц хэлбэрээр TDD-ээр бичих.

**Architecture:** Дүрмүүд нь өгөгдлийн сан, HTTP-ээс хамааралгүй цэвэр функцууд (`apps/api/src/credits/`). Тохиргоог `Economy` объектоор дамжуулна; анхдагч утга нь seed-ийн `economy_settings`-тэй ижил. Sprint 1-ийн story-ууд (US-03, US-07) эдгээрийг API давхаргаас дуудна (Лаб 5).

**Tech Stack:** TypeScript 5.9, Jest 30 + ts-jest (аль хэдийн суусан), Node 24.

**Spec:** Дизайн баримт «Урам» (https://claude.ai/artifact/Vtwrpk8Q5ewxgK6NvtTRM3), [`docs/backlog.md`](../backlog.md) US-03, US-07-ийн хүлээн авах шалгуур, Лаб 4 PDF.

## Global Constraints

- 1000 алхам = 1 кредит, алхмаас өдөрт дээд тал нь 10 кредит.
- Минутад 200-аас их алхам, эсвэл нэг сесст 30 000-аас их алхам → кредит олгохгүй, сэжигтэй.
- Сорил 5 асуулт; 80% ба түүнээс дээш (5-аас 4) → тэнцсэн; хичээл 5 кредит; нэг хичээлээр нэг удаа; өдөрт дээд тал нь 3 хичээл.
- Нийт өдрийн хязгаар 50 кредит (бүх эх сурвалж нийлээд).
- Алдааны мессеж монгол хэлээр.
- Шинэ сан суулгахгүй.

## Review Focus

1. Яг 999 / 1000 / 1999 алхам — хил дээрх утга (Task 2: `999 алхам → 0`, `1999 алхам → 1`).
2. Өнөөдөр аль хэдийн хязгаараас ихийг авсан (жишээ нь гараар засвар хийсэн, 12) → сөрөг биш 0 (Task 2).
3. Сессийн хугацаа 0 эсвэл сөрөг → хурдны шалгалт TOO_FAST (0-д хуваахгүй) (Task 3).
4. Оноо яг 80% (5-аас 4) → тэнцэнэ (Task 4).
5. Хариултын тоо асуултын тоотой таарахгүй → алдаа шиднэ (Task 4).

---

### Task 1: Definition of Done

**Files:**
- Create: `docs/definition-of-done.md`

- [ ] **Step 1:** DoD-г 7–9 шалгах мөртэй (`- [ ]`) бичих: код бичигдсэн; бүх нэгжийн тест давсан (`npm test`); шинэ функц бүр тестээр эхэлсэн (TDD); `npm run typecheck` алдаагүй; хүлээн авах шалгуур бүр тесттэй; code review хийгдсэн; нууц мэдээлэл (`.env`) commit-д ороогүй; монгол алдааны мессеж; GitHub самбарт Done руу шилжсэн.
- [ ] **Step 2:** `npx jest --version` → `30.x` (Jest суусныг батлах).
- [ ] **Step 3:** Commit `Лаб 4: Definition of Done`.

### Task 2: `calcStepCredits` — алхмын кредит (лабын «sum» жишээний оронд, 4 TDD давталт)

**Files:**
- Create: `apps/api/src/credits/economy.ts`, `apps/api/src/credits/steps.ts`
- Test: `apps/api/test/credits/steps.spec.ts`

**Interfaces:**
- Produces: `interface Economy { stepsPerCredit; stepDailyMaxCredits; maxStepsPerMinute; maxStepsPerSession; lessonCredit; lessonDailyMax; quizPassPercent; dailyTotalMaxCredits }` (бүгд `number`), `DEFAULT_ECONOMY: Economy` (Global Constraints-ийн утгууд).
- Produces: `interface TodayTotals { stepCredits: number; lessonsCredited: number; totalCredits: number }`
- Produces: `calcStepCredits(steps: number, today: TodayTotals, eco?: Economy): number`

Давталт бүр: тест нэмэх → `npm test` УЛААН → хамгийн бага код → НОГООН.

- [ ] **Давталт 1:** `5000 алхам → 5`, `999 → 0`, `1999 → 1` (өнөөдөр 0).
- [ ] **Давталт 2:** өдрийн алхмын хязгаар: `today.stepCredits = 8`, 5000 алхам → `2`; `today.stepCredits = 12` → `0`.
- [ ] **Давталт 3:** нийт хязгаар: `today.totalCredits = 48`, 5000 алхам → `2`.
- [ ] **Давталт 4 (шинэ шаардлага):** `-1`, `1.5`, `NaN` → `toThrow('Алхмын тоо сөрөг бус бүхэл тоо байх ёстой')`.
- [ ] **Refactor:** хязгаарыг тооцох `remaining(limit, used)` (0-оос бага бол 0) туслах функц гаргах; тест ногоон хэвээр.
- [ ] **Commit:** `Лаб 4: алхмын кредит (TDD)`.

### Task 3: `checkStepSession` — луйврын хурдны шалгалт

**Files:**
- Modify: `apps/api/src/credits/steps.ts`
- Test: `apps/api/test/credits/steps.spec.ts`

**Interfaces:**
- Produces: `type SessionCheck = { ok: true } | { ok: false; reason: 'TOO_FAST' | 'TOO_MANY_STEPS' }`
- Produces: `checkStepSession(steps: number, durationMs: number, eco?: Economy): SessionCheck`

- [ ] **Тестүүд:** 10 мин, 2000 алхам → `{ ok: true }`; 1 мин, 200 алхам → ok; 1 мин, 201 → `TOO_FAST`; 300 мин, 30001 → `TOO_MANY_STEPS`; хугацаа `0`, 10 алхам → `TOO_FAST`; хугацаа `0`, 0 алхам → ok.
- [ ] УЛААН → код → НОГООН.
- [ ] **Commit:** `Лаб 4: алхалтын сессийн хурдны шалгалт (TDD)`.

### Task 4: `scoreQuiz`, `calcLessonCredits` — сорил, хичээлийн кредит

**Files:**
- Create: `apps/api/src/credits/lessons.ts`
- Test: `apps/api/test/credits/lessons.spec.ts`

**Interfaces:**
- Consumes: `Economy`, `DEFAULT_ECONOMY`, `TodayTotals` (Task 2).
- Produces: `scoreQuiz(answers: number[], correct: number[], eco?: Economy): { scorePercent: number; passed: boolean }`
- Produces: `calcLessonCredits(passed: boolean, alreadyCredited: boolean, today: TodayTotals, eco?: Economy): number`

- [ ] **scoreQuiz тестүүд:** 5/5 → `{100, true}`; 4/5 → `{80, true}`; 3/5 → `{60, false}`; урт таарахгүй → `toThrow('Хариултын тоо асуултын тоотой таарахгүй байна')`.
- [ ] **calcLessonCredits тестүүд:** тэнцсэн, анх удаа → `5`; тэнцээгүй → `0`; өмнө нь авсан → `0`; `lessonsCredited = 3` → `0`; `totalCredits = 48` → `2`.
- [ ] УЛААН → код → НОГООН.
- [ ] **Commit:** `Лаб 4: сорилын оноо, хичээлийн кредит (TDD)`.

### Task 5: Шалгалт, review, тайлан

- [ ] `npm test`, `npm run typecheck` — бүгд ногоон; гаралтыг тайланд.
- [ ] Code review (requesting-code-review): `src/credits/` ба тестүүд.
- [ ] `docs/labs/lab4/README.md` + зураг (RED, GREEN), `docs/labs/README.md`-д Лаб 4.
- [ ] GitHub самбар: US-03, US-07 нь «In Progress» (дүрмийн цөм бэлэн, API/апп Лаб 5–6-д).
- [ ] Commit, push.
