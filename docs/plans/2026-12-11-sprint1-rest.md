# Sprint 1-ийн үлдсэн story-ууд — хэрэгжүүлэх төлөвлөгөө

> Steps use checkbox (`- [ ]`) syntax for tracking. Implement task-by-task with the test-driven-development skill.

**Goal:** Sprint зорилгыг биелүүлэх: «Хэрэглэгч бүртгүүлж нэвтрээд, алхалт болон хичээл-сорилоор кредит цуглуулж, үлдэгдэл, түүхээ харж чаддаг болно.» (US-03, US-04, US-05, US-06, US-07 + issue #21, #22)

**Architecture:** Кредитийн бүх өөрчлөлт `credit_transactions`-д мөр нэмнэ (засахгүй). Нэг «кредит олгох» сервис (`src/credits/ledger.ts`) өдрийн дүнг Улаанбаатарын цагаар бодож, Лаб 4-ийн цэвэр дүрмүүдийг дуудаж, хэрэглэгч тус бүрийн түгжээтэй (`pg_advisory_xact_lock`) транзакц дотор мөр нэмнэ. Тохиргоо `economy_settings`-ээс уншигдана. Апп алхмыг утасны алхам тоологчоос (`expo-sensors` Pedometer) авна; сессийн **хугацааг сервер өөрөө** хэмжинэ (апп хуурч чадахгүй).

**Tech Stack:** Express 5, Prisma 7, Jest + supertest (`uram_test`), Expo SDK 58 (`expo-sensors`).

**Spec:** [`docs/backlog.md`](../backlog.md) US-03–US-07, дизайн баримт M2, M3, M8, issue #21, #22, [`docs/definition-of-done.md`](../definition-of-done.md).

## Global Constraints

- 1000 алхам = 1 кредит, алхмаас өдөрт ≤ 10; минутад ≤ 200 алхам, сесст ≤ 30 000; сорил ≥ 80% → 5 кредит, хичээл бүрт нэг удаа, өдөрт ≤ 3 хичээл; нийт өдөрт ≤ 50 (Лаб 4-ийн функцууд).
- «Өнөөдөр» = Улаанбаатарын 00:00-аас (UTC+8, зуны цагийн шилжилтгүй).
- Хүлээн авах шалгуургүй, сэжигтэй сесс → кредит 0, `fraud_flags`-д мөр, сессийн төлөв `REJECTED`.
- Бүх route `requireAuth`-аар хамгаалагдана; хэрэглэгч зөвхөн өөрийн өгөгдлийг харна.
- PR бүр загвартай, 5 өнцгийн review, merge нь шалгалтуудтай гинжилсэн.

## Review Focus

1. Нэг сессийг хоёр удаа «дуусгах» → хоёр дахь нь 409, кредит давхар олгогдохгүй (PR E).
2. Хоёр сессийг зэрэг дуусгаж өдрийн 10-ын хязгаарыг давах → түгжээ тул нийлбэр ≤ 10 (PR D/E).
3. Өөр хэрэглэгчийн сессийг дуусгах оролдлого → 404 (PR E).
4. Улаанбаатарын 23:59 ба 00:01-ийн гүйлгээ өөр өдөрт тооцогдоно (PR D).
5. Сорилын хариулт буруу урттай, эсвэл хэвлэгдээгүй хичээл → 400/404, апп унахгүй (PR H).

---

### PR D: Кредитийн дансны цөм (issue #21, #22)

**Files:** `apps/api/src/credits/economy.ts` (нэмэлт), `src/credits/day.ts`, `src/credits/ledger.ts`; тест `test/credits/day.spec.ts`, `test/credits/economy.spec.ts`, `test/credits/ledger.spec.ts`

**Interfaces:**
- `economyFromRows(rows: { key: string; value: number }[]): Economy` — дутуу түлхүүрт `DEFAULT_ECONOMY`
- `loadEconomy(prisma): Promise<Economy>`
- `startOfUbDay(now: Date): Date`
- `getTodayTotals(db, userId, now): Promise<TodayTotals>` — `stepCredits` (STEP_SESSION нийлбэр), `lessonsCredited` (LESSON_ATTEMPT тоо), `totalCredits` (олсон кредит, эерэг)
- `getBalance(db, userId): Promise<number>` — бүх `amount`-ийн нийлбэр
- `withUserLock(prisma, userId, fn)` — `$transaction` + `pg_advisory_xact_lock(userId)`

- [ ] Тестүүд: `economyFromRows` (бүх түлхүүр / дутуу / мэдэгдэхгүй түлхүүр үл тооно); `startOfUbDay` (UTC 15:59 → өмнөх өдөр, 16:00 → тухайн өдөр); `getTodayTotals` (өчигдрийн UB 23:59 гүйлгээ тооцогдохгүй, өнөөдрийн 00:01 тооцогдоно; REDEMPTION хасах дүн нийт олсонд орохгүй); `getBalance`.
- [ ] УЛААН → код → НОГООН → commit → PR → review → merge.

### PR E: US-03 алхалтын сесс — API

**Files:** `src/steps/routes.ts`; тест `test/steps/sessions.spec.ts`

**Interfaces:**
- `POST /steps/sessions` → 201 `{ id, startedAt }` (идэвхтэй сесс байвал түүнийгээ буцаана, 200)
- `POST /steps/sessions/:id/finish` body `{ steps }` → 200 `{ status, creditsAwarded, reason? }`; давхар → 409; өөрийнх биш → 404

- [ ] Тестүүд: хэвийн (20 мин, 5000 алхам → 5 кредит, гүйлгээ 1, сесс COMPLETED); хурдан (1 мин, 5000 → REJECTED, кредит 0, fraud_flags 1); өдөрт 8 авсан → 2; давхар дуусгах → 409; өөр хэрэглэгч → 404; токенгүй → 401; буруу алхам (−1) → 400; хугацааг тест хуурамч цагаар (`now()` тарилга) хэмжинэ.
- [ ] Зэрэг хоёр сесс дуусгах тест: нийлбэр ≤ 10.

### PR F: US-03, US-04 — апп (нүүр дэлгэц, алхалт)

**Files:** API: `GET /me/credits` → `{ balance, today: { earned, remaining, stepCredits, stepRemaining } }` (US-04, тест). Апп: `src/api/credits.ts`, `src/api/steps.ts` (тест), `src/screens/HomeScreen.tsx`, `src/screens/WalkScreen.tsx`.

- [ ] Нүүр: үлдэгдэл, өнөөдрийн цуглуулсан / үлдсэн (50), «Алхалт эхлүүлэх».
- [ ] Алхалт: Pedometer зөвшөөрөл; «Эхлүүлэх» → `POST /steps/sessions`; явцын алхам; «Дуусгах» → алхмын тоо илгээж үр дүн харуулна; татгалзсан бол шалтгаан монголоор.
- [ ] Утсан дээр гараар туршина (зураг).

### PR G: US-05 гүйлгээний түүх

- [ ] `GET /me/transactions` (шинэ нь эхэндээ, 50 хүртэл) + апп дэлгэц; хоосон үед «Одоогоор гүйлгээ алга».

### PR H: US-06, US-07 хичээл, сорил

- [ ] `GET /lessons` (хэвлэгдсэн, хэрэглэгч кредит авсан эсэх), `GET /lessons/:id` (асуулт, зөв хариултгүй), `POST /lessons/:id/attempts` `{ answers }` → `{ scorePercent, passed, creditsAwarded }` (Лаб 4-ийн `scoreQuiz`, `calcLessonCredits`, ledger).
- [ ] Апп: хичээлийн жагсаалт, унших, сорил өгөх.

### Sprint 1 Review ба Retrospective

- [ ] Sprint зорилгын 4 алхмыг утсан дээр эхнээс нь дуустал үзүүлэх (бичлэг/зураг), бодит хурд (velocity) тооцох, retrospective (сайн / сайжруулах / дараагийн sprint-д хийх).
