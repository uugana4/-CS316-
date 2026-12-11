# Урам — эрүүл чөлөөт цагийн кредит апп

[![CI](https://github.com/uugana4/-CS316-/actions/workflows/ci.yml/badge.svg)](https://github.com/uugana4/-CS316-/actions/workflows/ci.yml)

Залуучууд алхах, богино хичээл үзэх, клубын арга хэмжээнд оролцохдоо кредит цуглуулж, түншлэгч дэлгүүрт зарцуулдаг гар утасны апп.

CS316 «Програм хангамж хөгжүүлэлтийн процесс» хичээлийн төсөл.

## Багийн гишүүд

- А. Ууганбаяр (B242270014) — Product Owner, Scrum Master, Хөгжүүлэгч

## Төслийн зорилго

Энэ төслөөр Scrum аргачлалыг дагаж, кредитээр урамшуулдаг гар утасны апп хөгжүүлнэ.

## Scrum үүрэг

Төслийг ганцаараа гүйцэтгэдэг тул Product Owner, Scrum Master, Development Team гурван үүргийг нэг хүн хариуцна. Ажил бүр [Definition of Done](docs/definition-of-done.md)-ийг хангасан үед л дууссанд тооцогдоно; өөрчлөлт бүр Pull Request-ээр, code review хийгдэж байж `main`-д орно.

## Технологи

| Хэсэг | Технологи |
| --- | --- |
| Гар утасны апп | Expo SDK 58 (React Native), TypeScript |
| API | Node.js 24 LTS, Express 5, TypeScript |
| Өгөгдлийн сан | PostgreSQL 17, Prisma 7 |
| Тест | Jest 30 (ts-jest, supertest, jest-expo) |
| Төсөл удирдлага | GitHub Projects («Урам Backlog») |

## Хавтасны бүтэц

```
uram/
├── apps/
│   ├── api/                 Express сервер
│   │   ├── prisma/          схем, migration, seed
│   │   ├── src/             код (auth/, credits/, app.ts, server.ts)
│   │   └── test/            Jest тест (unit + integration)
│   └── mobile/              Expo апп (App.tsx, src/api, src/screens, test/)
├── docs/
│   ├── labs/                лаб бүрийн тайлан ба дэлгэцийн зураг
│   ├── plans/               хэрэгжүүлэх төлөвлөгөөнүүд
│   ├── backlog.md           Product Backlog (15 user story, story point)
│   └── definition-of-done.md
├── scripts/                 GitHub backlog, sprint тохируулах скриптүүд
└── .nvmrc                   Node 24
```

## Ажиллуулах (macOS)

Шаардлага: [nvm](https://github.com/nvm-sh/nvm), Homebrew, утсан дээр Expo Go.

**1. Орчин**

```bash
nvm install && nvm use                 # .nvmrc-ийн дагуу Node 24
brew install postgresql@17
brew services start postgresql@17
createdb uram_dev && createdb uram_test
```

**2. API**

```bash
cd apps/api
npm ci
cp .env.example .env                   # USER-ийг өөрийн macOS хэрэглэгчийн нэрээр солих
npm run db:generate                    # Prisma client (git-д хадгалагддаггүй)
npx prisma migrate deploy              # uram_dev-д хүснэгтүүд
npm run db:seed                        # туршилтын өгөгдөл
npm run dev                            # http://localhost:4000
```

Тест ажиллуулах (`uram_test`-ийг нэг удаа бэлдэнэ):

```bash
DATABASE_URL="$(grep TEST_DATABASE_URL .env | cut -d'"' -f2)" npx prisma migrate deploy
npm test && npm run typecheck
```

**3. Апп**

```bash
cd apps/mobile
npm ci
npm run dev                            # Mac-ийн IP-г .env-д бичээд Expo-г асаана
```

Утас, Mac хоёр нэг Wi-Fi-д байх ёстой. QR кодыг Expo Go-оор уншуулна (Expo бүртгэлээр нэвтэрсэн байх).

Туршилтын бүртгэлүүд (seed, зөвхөн хөгжүүлэлтэд): `admin@uram.mn`, `bat@uram.mn`, `club@uram.mn`, `store@uram.mn` — нууц үг `Uram1234!`.

## Ажлын урсгал

1. Самбараас story сонгож **In Progress** болгоно.
2. `git checkout -b feature/us-XX-...` — бүх ажил салбар дээр.
3. TDD: тест эхэлж (улаан) → код (ногоон) → рефактор; `npm run lint`, `npm run format:check`, `npm run typecheck` алдаагүй.
4. `gh pr create` — тайлбарт `Closes #XX`.
5. Code review → засвар → бүх тест ногоон → `gh pr merge --squash`.

## Баримт

- Лабын тайлангууд: [docs/labs](docs/labs/README.md)
- Product Backlog: [docs/backlog.md](docs/backlog.md)
- Definition of Done: [docs/definition-of-done.md](docs/definition-of-done.md)

## CI ба branch protection (Лаб 8)

PR болон `main` руу push хийх бүрт [GitHub Actions](.github/workflows/ci.yml) автоматаар ажиллана:

| Шалгалт | Агуулга |
|---|---|
| API | Postgres 17 дээр migrate → lint → format → typecheck → тест + coverage |
| Апп | lint → format → `tsc` → тест |
| Audit | `npm audit --omit=dev --audit-level=high` (API, апп) |

Аль нэг нь унавал GitHub Secrets-д хадгалсан хаяг руу и-мэйл илгээнэ. `main` нь хамгаалагдсан: гурван шалгалт ногоон болохоос нааш админ ч merge хийж чадахгүй. Тиймээс бүх өөрчлөлт PR-аар орно:

```bash
git checkout -b feature/...      # ажил
git push -u origin feature/...
gh pr create --base main
gh pr checks --watch && gh pr merge --squash --delete-branch
```
