import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'child_process';
import { promises as fs, readFileSync } from 'fs';
import path from 'path';
import type { Request } from 'express';
import { Types } from 'mongoose';
import { env } from '../src/config/env';
import { rateLimitKey } from '../src/middleware/security';
import { Payment, Subscription } from '../src/models';
import { api, login, makeMovie, resetDb, startDb, stopDb } from './helpers';

const DAY = 86_400_000;
const onDisk = (file: string) => path.join(env.VIDEO_DEFAULT_ROOT, file);
const exists = (file: string) => fs.access(onDisk(file)).then(() => true, () => false);

async function makePoster(name: string) {
  await fs.mkdir(onDisk('posters'), { recursive: true });
  execFileSync(env.FFMPEG_PATH, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=800x1200', '-frames:v', '1', '-q:v', '2', onDisk(`posters/${name}`)]);
  return `/media/posters/${name}`;
}

describe('Хурд: зураг, кэш, query', () => {
  beforeAll(startDb);
  afterAll(async () => { await fs.rm(env.VIDEO_DEFAULT_ROOT, { recursive: true, force: true }); await stopDb(); });
  beforeEach(resetDb);

  it('өмнө байршуулсан постер жижигэрч, удаан кэшлэгдэж, кинотой хамт устана', async () => {
    const poster = await makePoster('old-one.jpg');
    const m = await makeMovie({ poster });
    const { posterThumb } = (await api().get('/api/movies')).body.items[0];
    expect(posterThumb).toBe('/api/images/posters/old-one.jpg');
    // Зэрэг хүсэлтүүд нэг л удаа боловсруулж, бүгд бүтэн файл авна.
    const replies = await Promise.all(Array.from({ length: 8 }, () => api().get(posterThumb)));
    for (const res of replies) {
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('image/webp');
      expect(res.headers['cache-control']).toContain('immutable');
      expect(res.body.length).toBe(replies[0].body.length);
    }
    expect(replies[0].body.length).toBeLessThan((await fs.stat(onDisk('posters/old-one.jpg'))).size / 2);
    expect(await fs.readdir(onDisk('variants/posters'))).toEqual(['old-one.jpg.webp']);

    const { agent } = await login('admin');
    await agent.delete(`/api/admin/movies/${m._id}`);
    expect(await exists('variants/posters/old-one.jpg.webp')).toBe(false);
    expect((await api().get(posterThumb)).status).toBe(404);
  });

  it('эвдэрсэн зураг эхээрээ гарч, удаан кэшлэгдэхгүй', async () => {
    await fs.mkdir(onDisk('posters'), { recursive: true });
    await fs.writeFile(onDisk('posters/broken.png'), 'зураг биш');
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await api().get('/api/images/posters/broken.png');
    log.mockRestore();
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).not.toContain('immutable');
  });

  it('зургийн хаягаар өөр файлд хүрэхгүй', async () => {
    await fs.mkdir(onDisk('originals'), { recursive: true });
    await fs.writeFile(onDisk('originals/secret.jpg'), 'x');
    for (const url of ['/api/images/originals/secret.jpg', '/api/images/posters/..%2Foriginals%2Fsecret.jpg', '/api/images/posters/no.jpg', '/api/images/posters/a.mp4']) {
      const res = await api().get(url);
      expect(res.status).toBe(404);
      expect(res.headers['cache-control'] ?? '').not.toContain('max-age');
    }
  });

  it('зөвхөн нийтийн амжилттай хариуг CDN хадгална', async () => {
    await makeMovie();
    for (const url of ['/api/movies', '/api/categories', '/api/settings/public']) expect((await api().get(url)).headers['cdn-cache-control']).toContain('max-age=30');
    expect((await api().get('/api/movies/no-such-movie')).headers['cdn-cache-control']).toBeUndefined();
    const { agent } = await login();
    for (const url of ['/api/auth/me', '/api/subscriptions/me', '/api/watch-history']) expect((await agent.get(url)).headers['cdn-cache-control']).toBeUndefined();
  });

  it('хязгаарлалт: Vercel-ийн ард байгаа хэрэглэгчид тус тусдаа, шууд хандалт IP-ээрээ тоологдоно', () => {
    const key = (xff?: string) => rateLimitKey({ ip: '76.76.21.9', headers: { 'x-forwarded-for': xff } } as unknown as Request);
    const before = env.TRUST_PROXY;
    try {
      env.TRUST_PROXY = 1;
      expect(key('202.1.1.1, 76.76.21.9')).not.toBe(key('202.1.1.2, 76.76.21.9'));
      expect(key('76.76.21.9')).toBe('76.76.21.9');
      expect(key('evil, 76.76.21.9')).toBe('76.76.21.9');
      env.TRUST_PROXY = 0;
      expect(key('202.1.1.1, 76.76.21.9')).toBe('76.76.21.9');
    } finally {
      env.TRUST_PROXY = before;
    }
  });

  it('минут тутмын ажил, админы жагсаалт бүх түүхийг уншихгүй', async () => {
    const now = Date.now();
    const N = 1000;
    const id = () => new Types.ObjectId();
    await Subscription.collection.insertMany(Array.from({ length: N }, (_, i) => ({ userId: id(), seq: 1, status: i < 5 ? 'active' : 'expired', startedAt: new Date(now - 60 * DAY), expiresAt: new Date(now - i * 60_000 - 1), createdAt: new Date(now - i * 60_000), paymentId: id() })) as never);
    await Payment.collection.insertMany(Array.from({ length: N }, (_, i) => ({ userId: id(), orderNumber: `MF${i}`, status: 'paid', paidAt: new Date(now - i * 60_000), createdAt: new Date(now - i * 60_000), subscriptionId: id(), amount: 1 })) as never);
    const docs = async (cursor: { explain(v: 'executionStats'): Promise<any> }) => (await cursor.explain('executionStats')).executionStats.totalDocsExamined;

    expect(await docs(Subscription.collection.find({ status: 'active', expiresAt: { $lte: new Date(now) } }))).toBe(5);
    expect(await docs(Payment.collection.find({ status: 'paid', subscriptionId: { $exists: false }, paidAt: { $gte: new Date(now - 30 * DAY) } }).limit(100))).toBe(0);
    expect(await docs(Payment.collection.find({}).sort({ createdAt: -1 }).limit(10))).toBe(10);
    expect(await docs(Subscription.collection.find({}).sort({ createdAt: -1 }).limit(20))).toBe(20);
  });

  it('Nginx: тоглуулах эрхийн кэшийн түлхүүрт сегментийн нэр ороогүй', () => {
    const conf = readFileSync(path.resolve(__dirname, '../../infrastructure/nginx/mongolflix.conf'), 'utf8');
    const key = /proxy_cache_key "([^"]+)"/.exec(conf)![1];
    expect(key).toContain('$hlstoken');
    expect(key).toContain('$movie');
    expect(key).not.toMatch(/uri|hlsfile/);
  });
});
