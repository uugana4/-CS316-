import { createApp } from './app';

const PORT = Number(process.env.PORT ?? 4000);

createApp().listen(PORT, '0.0.0.0', () => {
  console.log(`Урам API http://localhost:${PORT} дээр ажиллаж байна`);
});
