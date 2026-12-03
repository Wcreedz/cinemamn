import { connectDb, disconnectDb } from './config/db';
import { env } from './config/env';
import { createApp } from './app';

// Nginx upstream холболтыг 60 секунд дахин ашигладаг. Node-ийн анхны 5 секунд нь түүнээс түрүүлж хааж, ачаалалтай үед санамсаргүй 502 үүсгэнэ.
const KEEP_ALIVE_MS = 65_000;
const SHUTDOWN_LIMIT_MS = 10_000; // ecosystem.config.cjs-ийн kill_timeout-оос бага байна.

async function main() {
  await connectDb();
  const server = createApp().listen(env.PORT, () => console.info(`MongolFlix API: ${env.PORT} порт дээр ажиллаж байна`));
  server.keepAliveTimeout = KEEP_ALIVE_MS;
  server.headersTimeout = KEEP_ALIVE_MS + 1_000;

  // Шинэчлэлтийн үед эхэлсэн хүсэлтийг (төлбөр шалгах, видеоны хэсэг) тасалдуулахгүй дуусгана.
  let stopping = false;
  const shutdown = () => {
    if (stopping) return;
    stopping = true;
    setTimeout(() => process.exit(1), SHUTDOWN_LIMIT_MS).unref();
    server.close(() => { void disconnectDb().finally(() => process.exit(0)); });
    server.closeIdleConnections();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
