import { execFile } from 'child_process';
import crypto from 'crypto';
import os from 'os';
import { promises as fs } from 'fs';
import path from 'path';
import { promisify } from 'util';
import { env } from '../config/env';
import { VideoConfigurationService } from './videoConfiguration.service';

const run = promisify(execFile);

// Дэлгэцэд харагдах хамгийн том өргөн (2x нягтралтай утас, компьютер). Өргөнийг хаягаар сонгуулахгүй:
// гаднаас хязгааргүй олон хувилбар үүсгүүлж CPU, диск дүүргэх боломжгүй.
const WIDTHS = { posters: 480, backdrops: 1280 } as const;
const QUALITY = 70;
const MAX_PARALLEL = 2;
const RESIZE_TIMEOUT_MS = 20_000;
const VARIANT_SOURCE = /^(posters|backdrops)\/[\w-]+\.(?:jpg|png|webp)$/;

const variantFile = (file: string) => `variants/${file}.webp`;

// FFmpeg процесс зэрэг олноор асаж API, тоглуулалтыг удаашруулахгүй: шинэ сервер дээрх эхний хуудас 50 зураг зэрэг асууна.
let running = 0;
const waiting: (() => void)[] = [];
async function limited<T>(task: () => Promise<T>) {
  if (running >= MAX_PARALLEL) await new Promise<void>((resolve) => waiting.push(resolve));
  else running++;
  try {
    return await task();
  } finally {
    // Ээлжээ дараагийнхад шууд шилжүүлнэ: running хэвээр үлдэнэ.
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

async function resize(source: string, target: string, width: number) {
  await fs.mkdir(path.dirname(target), { recursive: true });
  const temp = `${target}.${crypto.randomUUID()}.tmp`;
  try {
    // zevbackv2 нь API процесст хуучин sharp-ийг ачаалдаг. Хоёр дахь libvips нэг процесст мөргөлддөг тул сервер дээр байгаа FFmpeg-ийг ашиглана.
    const encoding = run(env.FFMPEG_PATH, [
      '-v', 'error', '-y', '-protocol_whitelist', 'file', '-i', source,
      '-vf', `scale='min(${width},iw)':-2:flags=lanczos`, '-frames:v', '1', '-c:v', 'libwebp', '-quality', String(QUALITY), '-f', 'webp', temp,
    ], { timeout: RESIZE_TIMEOUT_MS });
    try { if (encoding.child.pid) os.setPriority(encoding.child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* процесс дууссан эсвэл эрхгүй */ }
    await encoding;
    await fs.rename(temp, target);
  } finally {
    await fs.rm(temp, { force: true });
  }
}

const exists = (file: string) => fs.access(file).then(() => true, () => false);
const inFlight = new Map<string, Promise<void>>();

export const ImageVariantService = {
  // Жижигрүүлсэн зургийн хаяг. Манай үүсгэсэн постер, арын зураг биш бол байхгүй.
  url(media?: string) {
    const file = media?.startsWith('/media/') ? media.slice('/media/'.length) : '';
    return VARIANT_SOURCE.test(file) ? `/api/images/${file}` : undefined;
  },

  // Анх хандахад үүсгэж дискэнд хадгална: өмнө байршуулсан зургуудад тусдаа migration хэрэггүй.
  // resized: false бол жижигрүүлж чадаагүй тул эх зургийг өгнө.
  async resolve(file: string): Promise<{ root: string; file: string; resized: boolean } | null> {
    const folder = VARIANT_SOURCE.exec(file)?.[1] as keyof typeof WIDTHS | undefined;
    if (!folder) return null;
    const { storageRoot: root } = await VideoConfigurationService.get();
    const variant = variantFile(file);
    const target = path.join(root, variant);
    if (await exists(target)) return { root, file: variant, resized: true };
    const source = path.join(root, file);
    if (!(await exists(source))) return null;
    let work = inFlight.get(target);
    if (!work) {
      work = limited(() => resize(source, target, WIDTHS[folder])).finally(() => inFlight.delete(target));
      inFlight.set(target, work);
    }
    try {
      await work;
      return { root, file: variant, resized: true };
    } catch (err) {
      console.error(`[image] жижигрүүлж чадсангүй ${file}:`, (err as Error).message.slice(0, 500));
      return { root, file, resized: false };
    }
  },

  remove: (root: string, file: string) => fs.rm(path.join(root, variantFile(file)), { force: true }),
};
