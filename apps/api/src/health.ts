export interface HealthResponse {
  status: 'ok';
  service: 'uram-api';
  time: string;
}

/** Сервер ажиллаж байгааг илтгэх хариу. Цагийг тестэд тарьж өгөх боломжтой. */
export function getHealth(now: Date = new Date()): HealthResponse {
  return { status: 'ok', service: 'uram-api', time: now.toISOString() };
}
