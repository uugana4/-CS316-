# Лаб 5: US-01 Бүртгүүлэх — хэрэгжүүлэх төлөвлөгөө

> Steps use checkbox (`- [ ]`) syntax for tracking. Implement task-by-task with the test-driven-development skill.

**Goal:** Хэрэглэгч утаснаасаа и-мэйл, нууц үг, нэрээ оруулж бүртгүүлдэг болох (US-01), бүх давхарга нь тесттэй, feature branch → PR → review → merge урсгалаар `main`-д орох.

**Architecture:** API: `POST /auth/register` (Express) → `registerUser()` (баталгаажуулалт + scrypt hash) → Prisma → PostgreSQL. `createApp({ prisma })` нь хамаарлаа гаднаас авна: тест `uram_test`, сервер `uram_dev` ашиглана. Апп: `register()` клиент функц (fetchHealth-ийн загвараар, throw хийхгүй) + бүртгэлийн дэлгэц.

**Tech Stack:** Express 5, Prisma 7 (`@prisma/adapter-pg`), Jest + supertest (integration), Node `crypto.scrypt` (шинэ сан нэмэхгүй), Expo.

**Spec:** [`docs/backlog.md`](../backlog.md) US-01, дизайн баримтын M1, [`docs/definition-of-done.md`](../definition-of-done.md), Лаб 5 PDF.

## Global Constraints

- US-01 хүлээн авах шалгуур: зөв и-мэйл + 8+ тэмдэгттэй нууц үг → `USER` дүртэй, 0 кредиттэй бүртгэл; бүртгэлтэй и-мэйл → «Энэ и-мэйл бүртгэлтэй байна»; буруу и-мэйл, 8-аас богино нууц үг хүлээн авахгүй; нууц үг hash хэлбэрээр.
- Нууц үгийн hash формат: `scrypt$<salt hex>$<hash hex>` (seed-тэй ижил).
- Хариунд `passwordHash` хэзээ ч буцахгүй.
- Алдааны хариу: `{ error: <код>, message: <монгол> }`; кодууд `validation_error` (400), `email_taken` (409).
- Тест зөвхөн `uram_test`-д; `TEST_DATABASE_URL` нь `_test`-ээр төгсөхгүй бол тест эхлэхгүй.

## Review Focus

1. И-мэйлийн том жижиг үсэг, зай: `" Bat@Uram.MN "` ба `"bat@uram.mn"` нэг хүн → хадгалахдаа `trim().toLowerCase()`, давхардлыг барина (Task 3).
2. Хоёр хүсэлт зэрэг ирж ижил и-мэйлээр бүртгүүлэх → DB-ийн `@unique` алдааг (P2002) 409 болгоно, 500 биш (Task 3).
3. Body огт байхгүй / JSON биш → 400, апп унахгүй (Task 3).
4. Нууц үг яг 8 тэмдэгт → зөвшөөрнө (хил) (Task 3).
5. Сүлжээгүй үед апп бүртгэх товч дарахад унахгүй, монгол мессеж харуулна (Task 4).

---

### Task 1: Тестийн өгөгдлийн сангийн суурь

**Files:**
- Create: `apps/api/test/helpers/db.ts`, `apps/api/test/db.spec.ts`
- Modify: `apps/api/.env`, `apps/api/.env.example` (`TEST_DATABASE_URL`)

**Interfaces:**
- Produces: `testPrisma(): PrismaClient` (`TEST_DATABASE_URL`-аар, `_test` шалгалттай), `resetDb(prisma): Promise<void>` (бүх хүснэгтийг TRUNCATE … RESTART IDENTITY CASCADE).

- [ ] Тест `db.spec.ts`: `resetDb` дараа `prisma.user.count()` → `0`. УЛААН (`Cannot find module './helpers/db'`) → туслах функц → НОГООН.
- [ ] Prisma-гийн үүсгэсэн client Jest-д ачаалагдаж байгааг энэ тест батална (эрсдэл: `.js` өргөтгөлтэй import).
- [ ] Commit.

### Task 2: Нууц үгийн hash (`src/auth/password.ts`)

**Interfaces:**
- Produces: `hashPassword(plain: string): string`, `verifyPassword(plain: string, stored: string): boolean`

- [ ] Тестүүд: hash нь `scrypt$` гэж эхэлнэ, нууц үгийг агуулахгүй; ижил нууц үгийн хоёр hash ялгаатай (salt); `verifyPassword` зөв → true, буруу → false; формат эвдэрсэн `stored` → false (throw биш).
- [ ] УЛААН → код (`crypto.scryptSync`, `timingSafeEqual`) → НОГООН.
- [ ] Refactor: `prisma/seed.ts`-ийн `devHash`-ийг `hashPassword`-аар солих.
- [ ] Commit.

### Task 3: `POST /auth/register` (integration)

**Files:**
- Create: `apps/api/src/auth/register.ts`, `apps/api/test/auth/register.spec.ts`
- Modify: `apps/api/src/app.ts` (`createApp(deps?: { prisma?: PrismaClient })`), `apps/api/src/server.ts`

**Interfaces:**
- Consumes: `testPrisma`, `resetDb` (Task 1), `hashPassword`, `verifyPassword` (Task 2).
- Produces: `POST /auth/register` body `{ email, password, displayName }` → `201 { id, email, displayName, role }`.

- [ ] Тестүүд (supertest + `uram_test`, тест бүрийн өмнө `resetDb`): амжилттай → 201, `role: 'USER'`, хариунд `passwordHash` алга, DB-д hash `verifyPassword`-аар таарна; давхар и-мэйл → 409 `email_taken`; `" Bat@Uram.MN "` дараа нь `bat@uram.mn` → 409; буруу и-мэйл → 400; 7 тэмдэгт → 400, 8 → 201; хоосон нэр → 400; body байхгүй → 400; шинэ хэрэглэгчийн кредитийн гүйлгээ 0.
- [ ] УЛААН → код → НОГООН. `health.spec.ts` (DB-гүй `createApp()`) ногоон хэвээр.
- [ ] `curl`-ээр `uram_dev` дээр гараар туршина.
- [ ] Commit.

### Task 4: Апп — бүртгэлийн дэлгэц

**Files:**
- Create: `apps/mobile/src/api/auth.ts`, `apps/mobile/test/auth.test.ts`, `apps/mobile/src/screens/RegisterScreen.tsx`
- Modify: `apps/mobile/App.tsx`

**Interfaces:**
- Produces: `register(baseUrl, input: { email; password; displayName }, opts?: { fetchFn?; timeoutMs? }): Promise<{ ok: true; user } | { ok: false; message: string }>` — хэзээ ч throw хийхгүй.

- [ ] Тестүүд: 201 → `{ ok: true, user }`; 409 → серверийн монгол `message`; сүлжээний алдаа → «Сервертэй холбогдож чадсангүй»; `/auth/register` руу POST, JSON body.
- [ ] УЛААН → код → НОГООН.
- [ ] Дэлгэц: 3 талбар, «Бүртгүүлэх» товч, алдааг улаанаар, амжилтыг ногооноор; утсан дээр гараар туршина (зураг).
- [ ] Commit.

### Task 5: Stand-up, PR, review, merge, тайлан

- [ ] `docs/labs/lab5/standup.md` — ажлын өдөр бүрийн 3 асуулт.
- [ ] `git push -u origin feature/us-01-register`, `gh pr create` (US-01 issue-г `Closes #1`).
- [ ] Review: PR-ийн diff-ийг шалгаж, сэтгэгдэл PR дээр; засвар → push.
- [ ] Бүх тест ногоон (CI Лаб 8-д нэмэгдэнэ; одоо `npm test`-ийг гараар) → `gh pr merge --squash`.
- [ ] Самбарт US-01 → Done; `docs/labs/lab5/README.md`.
