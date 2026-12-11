// Туршилтын өгөгдөл. Зөвхөн *_dev, *_test өгөгдлийн санд ажиллана.
// Ажиллуулах: npx prisma db seed
import { randomBytes } from 'node:crypto';
import { hashPassword } from '../src/auth/password';
import { createPrisma } from '../src/db';

const url = process.env.DATABASE_URL ?? '';
if (!/_(dev|test)(\?|$)/.test(url)) {
  throw new Error(`Seed зөвхөн *_dev/*_test санд ажиллана. Одоогийн хаяг: ${url}`);
}

const prisma = createPrisma(url);

// Дизайн баримтын кредитийн дүрмүүд
const ECONOMY: Record<string, number> = {
  STEPS_PER_CREDIT: 1000,
  STEP_DAILY_MAX_CREDITS: 10,
  MAX_STEPS_PER_MINUTE: 200,
  MAX_STEPS_PER_SESSION: 30000,
  LESSON_CREDIT: 5,
  LESSON_DAILY_MAX: 3,
  QUIZ_PASS_PERCENT: 80,
  EVENT_CREDIT_MIN: 10,
  EVENT_CREDIT_MAX: 40,
  EVENT_DAILY_MAX: 2,
  DAILY_TOTAL_MAX_CREDITS: 50,
  LOGIN_MAX_FAILURES: 5,
  LOGIN_LOCK_MINUTES: 15,
  QR_ROTATE_SECONDS: 30,
  CHECKIN_RADIUS_METERS: 300,
  REDEMPTION_CODE_TTL_MINUTES: 10,
};

async function main() {
  // Бүх хүснэгтийг цэвэрлээд дугаарлалтыг 1-ээс эхлүүлнэ (seed-ийг дахин ажиллуулж болно)
  await prisma.$executeRawUnsafe(`
    TRUNCATE credit_transactions, fraud_flags, redemptions, offers, event_registrations,
      events, lesson_attempts, login_attempts, quiz_questions, lessons, step_sessions, stores, clubs,
      users, economy_settings RESTART IDENTITY CASCADE`);

  await prisma.economySetting.createMany({
    data: Object.entries(ECONOMY).map(([key, value]) => ({ key, value })),
  });

  const pw = hashPassword('Uram1234!');
  await prisma.user.create({ data: { email: 'admin@uram.mn', passwordHash: pw, displayName: 'Админ', role: 'ADMIN' } });
  await prisma.user.create({ data: { email: 'bat@uram.mn', passwordHash: pw, displayName: 'Бат', role: 'USER' } });

  const clubOwner = await prisma.user.create({
    data: { email: 'club@uram.mn', passwordHash: pw, displayName: 'Алхалтын клуб', role: 'CLUB' },
  });
  const club = await prisma.club.create({
    data: { ownerId: clubOwner.id, name: 'Залуучуудын алхалтын клуб', status: 'APPROVED' },
  });

  const storeOwner = await prisma.user.create({
    data: { email: 'store@uram.mn', passwordHash: pw, displayName: 'Номын дэлгүүр', role: 'STORE' },
  });
  const store = await prisma.store.create({
    data: { ownerId: storeOwner.id, name: 'Оюутны номын дэлгүүр', address: 'Улаанбаатар, СБД', status: 'APPROVED' },
  });

  await prisma.lesson.create({
    data: {
      title: 'Өдөр тутмын хөдөлгөөн',
      body:
        'Удаан суух нь эрүүл мэндэд сөрөг. Цаг тутам 5 минут босч алхах, шатаар явах, ' +
        'богино зайд алхаж очих зэрэг энгийн дадал өдрийн хөдөлгөөнийг нэмэгдүүлнэ.',
      creditReward: ECONOMY.LESSON_CREDIT,
      published: true,
      questions: {
        create: [
          {
            question: 'Удаан суухын оронд цаг тутам юу хийхийг зөвлөсөн бэ?',
            options: ['Унтах', '5 минут алхах', 'Хоол идэх'],
            correctIndex: 1,
          },
          {
            question: 'Аль нь өдрийн хөдөлгөөнийг нэмэгдүүлэх дадал вэ?',
            options: ['Шатаар явах', 'Лифт хүлээх', 'Такси дуудах'],
            correctIndex: 0,
          },
          {
            question: 'Богино зайд хэрхэн очихыг зөвлөсөн бэ?',
            options: ['Машинаар', 'Алхаж', 'Автобусаар'],
            correctIndex: 1,
          },
          {
            question: 'Хичээлд удаан суухыг юу гэж үзсэн бэ?',
            options: ['Ашигтай', 'Сөрөг', 'Хамаагүй'],
            correctIndex: 1,
          },
          {
            question: 'Хичээлд дурдсан босч алхах хугацаа?',
            options: ['5 минут', '1 цаг', '30 секунд'],
            correctIndex: 0,
          },
        ],
      },
    },
  });

  await prisma.lesson.create({
    data: {
      title: 'Дэлгэцийн цагаа хянах',
      body:
        'Утасныхаа дэлгэцийн цагийг тохиргооноос харж болно. Унтахын өмнө утсаа хойш тавих, ' +
        'мэдэгдлийг хязгаарлах нь анхаарлаа төвлөрүүлэхэд тусална.',
      creditReward: ECONOMY.LESSON_CREDIT,
      published: true,
      questions: {
        create: [
          {
            question: 'Дэлгэцийн цагийг хаанаас харж болох вэ?',
            options: ['Утасны тохиргооноос', 'Хуанлиас', 'Тооны машинаас'],
            correctIndex: 0,
          },
          {
            question: 'Унтахын өмнө утсаа яахыг зөвлөсөн бэ?',
            options: ['Хойш тавих', 'Цэнэглэх', 'Дуугаа чангалах'],
            correctIndex: 0,
          },
          {
            question: 'Анхаарал төвлөрүүлэхэд юу тусалдаг гэж бичсэн бэ?',
            options: ['Мэдэгдэл нэмэх', 'Мэдэгдлийг хязгаарлах', 'Олон апп нээх'],
            correctIndex: 1,
          },
          { question: 'Хичээлийн гол сэдэв юу вэ?', options: ['Хоол', 'Дэлгэцийн цаг', 'Спорт'], correctIndex: 1 },
          {
            question: 'Мэдэгдлийг хязгаарлах нь юунд тусалдаг вэ?',
            options: ['Анхаарал төвлөрүүлэхэд', 'Цэнэг хурдан дуусахад', 'Дуу чангарахад'],
            correctIndex: 0,
          },
        ],
      },
    },
  });

  const day = 24 * 60 * 60 * 1000;
  const start = new Date(Date.now() + 7 * day);
  await prisma.event.create({
    data: {
      clubId: club.id,
      title: 'Зайсан руу өглөөний алхалт',
      startsAt: start,
      endsAt: new Date(start.getTime() + 2 * 60 * 60 * 1000),
      lat: 47.8864,
      lng: 106.9057,
      capacity: 30,
      creditReward: 20,
      qrSecret: randomBytes(32).toString('hex'),
    },
  });

  await prisma.offer.create({
    data: {
      storeId: store.id,
      title: 'Номын 15% хөнгөлөлт',
      creditCost: 30,
      quantityLeft: 20,
      validUntil: new Date(Date.now() + 30 * day),
    },
  });

  const counts = {
    users: await prisma.user.count(),
    lessons: await prisma.lesson.count(),
    questions: await prisma.quizQuestion.count(),
    events: await prisma.event.count(),
    offers: await prisma.offer.count(),
    settings: await prisma.economySetting.count(),
  };
  console.log('Seed дууслаа:', counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
