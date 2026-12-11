import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { AppErrorBoundary } from '../src/AppErrorBoundary';
import { register } from '../src/api/auth';
import { getCredits } from '../src/api/credits';

const TIMEOUT = 'Сервер хариу өгөхгүй байна. Дахин оролдоно уу.';
const asFetch = (f: unknown) => f as typeof fetch;

// Хариу хэзээ ч ирэхгүй сервер: зөвхөн AbortSignal-аар зогсоно
const hanging = () =>
  jest.fn(
    (_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      }),
  );

describe('хүсэлтийн timeout (#20)', () => {
  it('register: хариу ирэхгүй бол timeout мессеж', async () => {
    const input = { email: 'a@uram.mn', password: '12345678', displayName: 'А' };
    expect(await register('http://api', input, { fetchFn: asFetch(hanging()), timeoutMs: 20 })).toEqual({
      ok: false,
      message: TIMEOUT,
    });
  });

  it('getCredits: timeout нь unauthorized биш (токен устгахгүй)', async () => {
    expect(await getCredits('http://api', 'tok', { fetchFn: asFetch(hanging()), timeoutMs: 20 })).toEqual({
      ok: false,
      unauthorized: false,
      message: TIMEOUT,
    });
  });

  it('хариу цагтаа ирвэл хэвийн', async () => {
    const f = jest.fn(async (_url: string, _init?: RequestInit) => ({
      status: 200,
      ok: true,
      json: async () => ({ balance: 1 }),
    }));
    expect(await getCredits('http://api', 'tok', { fetchFn: asFetch(f), timeoutMs: 1000 })).toEqual({
      ok: true,
      data: { balance: 1 },
    });
    expect(f.mock.calls[0][1]?.signal).toBeDefined();
  });
});

// Дэлгэц зурах үед унадаг компонент; reset хийхэд хэвийн болно
let shouldCrash = true;
function Bomb() {
  if (shouldCrash) throw new Error('Cannot read properties of undefined (reading balance)');
  return <Text>Хэвийн</Text>;
}

describe('AppErrorBoundary', () => {
  beforeEach(() => {
    shouldCrash = true;
    jest.spyOn(console, 'error').mockImplementation(() => undefined); // React-ийн хүлээгдсэн алдааны лог
  });
  afterEach(() => jest.restoreAllMocks());

  it('дэлгэц унавал ойлгомжтой мессеж, дотоод алдааг харуулахгүй', async () => {
    await render(
      <AppErrorBoundary>
        <Bomb />
      </AppErrorBoundary>,
    );
    expect(screen.getByText('Уучлаарай, алдаа гарлаа')).toBeTruthy();
    expect(screen.queryByText(/Cannot read properties/)).toBeNull();
  });

  it('«Дахин оролдох» дарахад onReset дуудагдаж, дэлгэц сэргэнэ', async () => {
    const onReset = jest.fn(() => {
      shouldCrash = false;
    });
    await render(
      <AppErrorBoundary onReset={onReset}>
        <Bomb />
      </AppErrorBoundary>,
    );
    await fireEvent.press(screen.getByText('Дахин оролдох'));
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Хэвийн')).toBeTruthy();
  });
});
