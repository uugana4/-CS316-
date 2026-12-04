# Урам — эрүүл чөлөөт цагийн кредит апп

Залуучууд, оюутнууд алхаж, шинэ зүйл сурч, клубын арга хэмжээнд оролцож кредит цуглуулаад, хамтрагч дэлгүүрт хөнгөлөлт авдаг гар утасны апп.
CS316 «Програм хангамж хөгжүүлэлтийн процесс» хичээлийн бие даалтын төсөл.

## Багийн гишүүд

- А. Ууганбаяр (B242270014) — Product Owner, Scrum Master, Хөгжүүлэгч

## Төслийн зорилго

Энэ төслөөр Scrum аргачлалыг дагаж, кредитээр урамшуулдаг гар утасны апп хөгжүүлнэ.

## Scrum үүрэг

Төслийг нэг хүн хийдэг тул Product Owner, Scrum Master, хөгжүүлэгчийн үүргийг нэг хүн гүйцэтгэнэ. Code review-г Claude хийнэ.

## Технологи

- Гар утасны апп: Expo (React Native), TypeScript
- Backend: Node.js, Express, TypeScript
- Өгөгдлийн сан: PostgreSQL, Prisma
- Тест: Jest, Supertest
- CI: GitHub Actions

## Хавтасны бүтэц

- apps/mobile — Expo апп
- apps/api — Express API
- docs/ — дизайн баримт, төлөвлөгөө

## Ажиллуулах

- API: `cd apps/api && npm install && npm test && npm run dev`
- Апп: `cd apps/mobile && npx expo start`

## Ажлын урсгал

1. `main`-ээс `feature/<нэр>` салбар үүсгэнэ.
2. Эхлээд тест, дараа нь код бичнэ.
3. Pull Request нээж, CI ногоон болсны дараа merge хийнэ.
