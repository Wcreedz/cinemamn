import mongoose from 'mongoose';
import { env } from './env';

mongoose.set('strictQuery', true);

export async function connectDb(uri = env.MONGODB_URI) {
  await mongoose.connect(uri, {
    // API, worker тус бүр нэг процесс. Анхны 100 нь бусад апптай хуваалцсан нэг MongoDB-д хэт их; 50 зэрэг query хангалттай.
    maxPoolSize: 50,
    // Ачаалал гэнэт нэмэгдэхэд холболт нээхийг хүлээхгүй.
    minPoolSize: 5,
    maxIdleTimeMS: 5 * 60_000,
    // Бааз унасан үед хэрэглэгчийг 30 секунд хүлээлгэхгүй, алдааг шууд мэдэгдэнэ.
    serverSelectionTimeoutMS: 5_000,
    waitQueueTimeoutMS: 10_000,
  });
  return mongoose.connection;
}

export async function disconnectDb() {
  await mongoose.disconnect();
}
