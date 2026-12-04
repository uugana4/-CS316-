import request from 'supertest';
import { createApp } from '../src/app';
import { getHealth } from '../src/health';

describe('GET /health', () => {
  it('getHealth нь status ok буцаана', () => {
    expect(getHealth(new Date('2026-12-04T00:00:00Z'))).toEqual({
      status: 'ok',
      service: 'uram-api',
      time: '2026-12-04T00:00:00.000Z',
    });
  });

  it('GET /health → 200, JSON хариу', async () => {
    const res = await request(createApp()).get('/health');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/json/);
    expect(res.body.status).toBe('ok');
  });

  it('тодорхойгүй зам → 404 JSON', async () => {
    const res = await request(createApp()).get('/abc');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'not_found', message: 'Хуудас олдсонгүй' });
  });
});
