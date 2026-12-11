# Coding Convention (кодын дүрэм)

«Урам» төслийн бүх TypeScript код дараах дүрмийг дагана. Форматыг **Prettier**, кодын чанарыг **ESLint** автоматаар шалгана: `npm run lint` болон `npm run format:check` алдаагүй байх нь [Definition of Done](definition-of-done.md)-ийн нэг шалгуур.

## Нэршил

| Юу | Хэв маяг | Жишээ |
| --- | --- | --- |
| Хувьсагч, функц | camelCase, үйл үгээр эхэлсэн функц | `calcStepCredits`, `todayTotals` |
| Төрөл, interface, React компонент | PascalCase | `Economy`, `RegisterScreen` |
| Тогтмол утга | UPPER_SNAKE_CASE | `MIN_PASSWORD`, `DEFAULT_ECONOMY` |
| Файл (код) | жижиг үсэг, нэг үгтэй эсвэл camelCase | `password.ts`, `register.ts` |
| Файл (React компонент) | PascalCase | `RegisterScreen.tsx` |
| DB хүснэгт, багана | snake_case (`@map`), кодонд camelCase | `password_hash` ↔ `passwordHash` |
| Boolean | `is/has/can` эсвэл үйл үгийн гүйцэд | `passed`, `alreadyCredited` |

## Бүтэц

- Нэг файл — нэг үүрэг. Бизнесийн дүрэм (`src/credits/`) нь HTTP, DB-ээс хамааралгүй цэвэр функц.
- Хамаарлыг гаднаас дамжуулна (`createApp({ prisma })`, `fetchFn`) — тестэд хуурамчаар солих боломжтой.
- `any` ашиглахгүй; гаднаас ирсэн өгөгдлийг `unknown`-оор аваад шалгана.
- Тест: API `test/**/*.spec.ts`, апп `test/**/*.test.ts`; `src`-ийн бүтцийг давтана.

## Алдаа

- API-ийн алдааны хариу: `{ error: '<snake_case код>', message: '<монгол мессеж>' }`.
- Хэрэглэгчид харагдах бүх мессеж монгол хэлээр.
- Аппын сүлжээний функцууд (`fetchHealth`, `register` …) хэзээ ч throw хийхгүй, `{ ok: false, message }` буцаана.
- DB-ийн давхардлын алдааг (P2002) тохирох HTTP код (409) болгоно, 500 биш.

## Аюулгүй байдал

- SQL-ийг зөвхөн Prisma эсвэл tagged template (`$queryRaw\`...\``)-аар; хэрэглэгчийн утгыг мөрөнд залгахгүй.
- Нууц үг зөвхөн hash (`scrypt`), харьцуулалт `timingSafeEqual`. Хариунд `passwordHash` буцахгүй.
- `.env` git-д орохгүй; жишээг `.env.example`-д.

## Тайлбар (comment)

- «Юу» биш «яагаад»-ыг монголоор бичнэ: `// Эхлээд хайхгүй, шууд үүсгэнэ: зэрэг ирсэн хүсэлтийг DB-ийн @unique барина.`

## Git

- Салбар: `feature/us-XX-богино-нэр`, `fix/...`, `docs/...`, `chore/...`.
- Commit: `US-XX: юу хийсэн` эсвэл `docs:`, `chore:` угтвартай, монголоор.
- `main`-д зөвхөн PR-ээр (загвар: `.github/pull_request_template.md`), squash merge.

## Формат (Prettier)

Хашилт `'...'`, мөрийн урт 120, төгсгөлийн таслал, 2 зайн догол — `.prettierrc`-д.
