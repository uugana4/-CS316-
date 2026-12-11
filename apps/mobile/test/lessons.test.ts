import { getLesson, getLessons, submitAttempt } from '../src/api/lessons';
import { describeAttempt } from '../src/quiz';

const ok = (body: unknown, status = 200) =>
  jest.fn(async (_url: string, _init?: RequestInit) => ({ status, ok: true, json: async () => body }));
const asFetch = (f: unknown) => f as typeof fetch;
const initOf = (f: jest.Mock) => f.mock.calls[0][1] as RequestInit & { headers: Record<string, string> };

describe('хичээлийн клиент (US-06/07)', () => {
  it('getLessons: GET /lessons', async () => {
    const f = ok([]);
    expect(await getLessons('http://api', 'tok', { fetchFn: asFetch(f) })).toEqual({ ok: true, data: [] });
    expect(f.mock.calls[0][0]).toBe('http://api/lessons');
    expect(initOf(f).headers.Authorization).toBe('Bearer tok');
  });

  it('getLesson: GET /lessons/:id', async () => {
    const f = ok({ id: 3 });
    await getLesson('http://api', 'tok', 3, { fetchFn: asFetch(f) });
    expect(f.mock.calls[0][0]).toBe('http://api/lessons/3');
  });

  it('submitAttempt: хариултуудыг JSON-оор POST', async () => {
    const f = ok({ scorePercent: 80, passed: true, creditsAwarded: 5 }, 201);
    expect(await submitAttempt('http://api', 'tok', 3, [0, 1, 2], { fetchFn: asFetch(f) })).toEqual({
      ok: true,
      data: { scorePercent: 80, passed: true, creditsAwarded: 5 },
    });
    expect(f.mock.calls[0][0]).toBe('http://api/lessons/3/attempts');
    expect(initOf(f).method).toBe('POST');
    expect(initOf(f).headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(initOf(f).body as string)).toEqual({ answers: [0, 1, 2] });
  });
});

describe('describeAttempt — тестийн үр дүнгийн текст', () => {
  it('тэнцээгүй', () => {
    expect(describeAttempt({ scorePercent: 60, passed: false, creditsAwarded: 0 }, false)).toBe(
      'Тэнцсэнгүй (60%). Хичээлээ дахин уншаад оролдоорой.',
    );
  });

  it('тэнцэж кредит авсан', () => {
    expect(describeAttempt({ scorePercent: 80, passed: true, creditsAwarded: 5 }, false)).toBe(
      'Тэнцлээ! 80% · +5 кредит',
    );
  });

  it('тэнцсэн, өмнө нь кредит авсан', () => {
    expect(describeAttempt({ scorePercent: 100, passed: true, creditsAwarded: 0 }, true)).toBe(
      'Тэнцлээ! 100% · Энэ хичээлээр кредит аль хэдийн авсан',
    );
  });

  it('тэнцсэн, өдрийн хязгаар дүүрсэн', () => {
    expect(describeAttempt({ scorePercent: 100, passed: true, creditsAwarded: 0 }, false)).toBe(
      'Тэнцлээ! 100% · Өнөөдрийн хязгаар дүүрсэн тул кредит нэмэгдсэнгүй',
    );
  });
});
