import { getCredits } from '../src/api/credits';
import { finishSession, startSession } from '../src/api/steps';

const BASE = 'http://api';
const fakeFetch = (status: number, body: unknown) =>
  jest.fn(async (_url: string, _init?: RequestInit) => ({
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  }));
const offline = () =>
  jest.fn(async (_url: string, _init?: RequestInit) => {
    throw new TypeError('Network request failed');
  });
const asFetch = (f: unknown) => f as typeof fetch;
const initOf = (f: jest.Mock) => f.mock.calls[0][1] as RequestInit & { headers: Record<string, string> };

const SUMMARY = { balance: 7, today: { earned: 9, remaining: 41, stepCredits: 4, stepRemaining: 6 } };

describe('getCredits (US-04)', () => {
  it('токентой GET /me/credits → өгөгдөл', async () => {
    const f = fakeFetch(200, SUMMARY);
    expect(await getCredits(BASE, 'tok', { fetchFn: asFetch(f) })).toEqual({ ok: true, data: SUMMARY });
    expect(f.mock.calls[0][0]).toBe('http://api/me/credits');
    expect(initOf(f).headers.Authorization).toBe('Bearer tok');
  });

  it('401 → unauthorized', async () => {
    const f = fakeFetch(401, { error: 'unauthorized', message: 'Нэвтэрнэ үү' });
    expect(await getCredits(BASE, 'tok', { fetchFn: asFetch(f) })).toEqual({
      ok: false,
      unauthorized: true,
      message: 'Нэвтэрнэ үү',
    });
  });

  it('сүлжээгүй → unauthorized биш, холболтын мессеж', async () => {
    expect(await getCredits(BASE, 'tok', { fetchFn: asFetch(offline()) })).toEqual({
      ok: false,
      unauthorized: false,
      message: 'Сервертэй холбогдож чадсангүй',
    });
  });
});

describe('алхалтын сесс (US-03)', () => {
  it('startSession: POST /steps/sessions → id', async () => {
    const f = fakeFetch(201, { id: 5, startedAt: '2026-12-11T02:00:00.000Z' });
    expect(await startSession(BASE, 'tok', { fetchFn: asFetch(f) })).toEqual({
      ok: true,
      data: { id: 5, startedAt: '2026-12-11T02:00:00.000Z' },
    });
    expect(f.mock.calls[0][0]).toBe('http://api/steps/sessions');
    expect(initOf(f).method).toBe('POST');
    expect(initOf(f).headers.Authorization).toBe('Bearer tok');
  });

  it('finishSession: алхмын тоог JSON-оор илгээнэ', async () => {
    const f = fakeFetch(200, { status: 'COMPLETED', creditsAwarded: 1 });
    expect(await finishSession(BASE, 'tok', 5, 1234, { fetchFn: asFetch(f) })).toEqual({
      ok: true,
      data: { status: 'COMPLETED', creditsAwarded: 1 },
    });
    expect(f.mock.calls[0][0]).toBe('http://api/steps/sessions/5/finish');
    expect(initOf(f).method).toBe('POST');
    expect(initOf(f).headers['Content-Type']).toBe('application/json');
    expect(initOf(f).headers.Authorization).toBe('Bearer tok');
    expect(JSON.parse(initOf(f).body as string)).toEqual({ steps: 1234 });
  });

  it('REJECTED нь алдаа биш — шалтгаантай үр дүн', async () => {
    const body = { status: 'REJECTED', creditsAwarded: 0, reason: 'TOO_FAST', message: 'Хэт хурдан' };
    const f = fakeFetch(200, body);
    expect(await finishSession(BASE, 'tok', 5, 99999, { fetchFn: asFetch(f) })).toEqual({ ok: true, data: body });
  });

  it('409 → серверийн мессеж', async () => {
    const f = fakeFetch(409, { error: 'already_finished', message: 'Сесс аль хэдийн дууссан' });
    expect(await finishSession(BASE, 'tok', 5, 10, { fetchFn: asFetch(f) })).toEqual({
      ok: false,
      unauthorized: false,
      message: 'Сесс аль хэдийн дууссан',
    });
  });
});
