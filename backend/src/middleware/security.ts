import type { NextFunction, Request, Response } from 'express';
import { isIP } from 'net';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { env } from '../config/env';
import { SettingsService } from '../services/settings.service';
import { AppError, forbidden } from '../utils/errors';

// `$`-ээр эхэлсэн эсвэл `.` агуулсан түлхүүрийг устгаж NoSQL injection-оос сэргийлнэ.
export function stripOperators<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripOperators) as T;
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('$') || k.includes('.') || k === '__proto__' || k === 'constructor') continue;
      clean[k] = stripOperators(v);
    }
    return clean as T;
  }
  return value;
}
export function sanitizeBody(req: Request, _res: Response, next: NextFunction) {
  if (req.body) req.body = stripOperators(req.body);
  next();
}

// CSRF хамгаалалт: cookie нь SameSite=Lax, нэмээд төлөв өөрчлөх хүсэлтийн Origin-г allowlist-тэй тулгана.
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);
export function originCheck(req: Request, _res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  if (SAFE.has(req.method) || !origin || env.corsOrigins.includes(origin)) return next();
  throw forbidden('Энэ эх сурвалжаас хүсэлт илгээх боломжгүй.');
}

// Том киноны хэсгүүд минутанд олон ирнэ. Эрхийг requireAdmin шалгана.
const VIDEO_CHUNK_PATH = /^\/admin\/movies\/[^/]+\/upload\/[^/]+\/chunks\//;
const isVideoChunk = (req: Request) => VIDEO_CHUNK_PATH.test(req.path);

// Vercel-ээр ирсэн бүх хэрэглэгч Vercel-ийн цөөн IP-тэй харагддаг (req.ip) тул зөвхөн түүгээр тоолбол ачаалалтай үед бүгд хамтдаа хаагдана.
// Vercel үзэгчийн IP-г X-Forwarded-For-д бичиж, Nginx ард нь Vercel-ийн IP-г залгадаг.
// VPS рүү шууд хандсан хүн энэ утгыг зохиож чадна: тиймээс зөвхөн тоолох түлхүүрт хэрэглэж, req.ip бүрийн нийт хязгаарыг (PROXY_FACTOR) давхар барина.
export function rateLimitKey(req: Request) {
  const peer = ipKeyGenerator(req.ip ?? '');
  if (!env.TRUST_PROXY) return peer;
  const chain = String(req.headers['x-forwarded-for'] ?? '').split(',').map((s) => s.trim());
  const visitor = chain[chain.length - env.TRUST_PROXY - 1];
  return visitor && isIP(visitor) ? `${peer}|${ipKeyGenerator(visitor)}` : peer;
}
const PROXY_FACTOR = 20;
const API_WINDOW_MS = 60_000;
const AUTH_WINDOW_MS = 10 * 60_000;
const limitedMessage = (message: string) => ({ error: { code: 'RATE_LIMITED', message } });
const TOO_MANY_REQUESTS = limitedMessage('Хэт олон хүсэлт илгээлээ. Түр хүлээнэ үү.');
const TOO_MANY_ATTEMPTS = limitedMessage('Хэт олон оролдлого хийлээ. Түр хүлээнэ үү.');

export const apiProxyLimiter = rateLimit({ windowMs: API_WINDOW_MS, limit: env.RATE_LIMIT_MAX * PROXY_FACTOR, standardHeaders: false, legacyHeaders: false, skip: isVideoChunk, message: TOO_MANY_REQUESTS });
export const apiLimiter = rateLimit({ windowMs: API_WINDOW_MS, limit: env.RATE_LIMIT_MAX, keyGenerator: rateLimitKey, standardHeaders: true, legacyHeaders: false, skip: isVideoChunk, message: TOO_MANY_REQUESTS });
export const authLimiter = [
  rateLimit({ windowMs: AUTH_WINDOW_MS, limit: env.AUTH_RATE_LIMIT_MAX * PROXY_FACTOR, standardHeaders: false, legacyHeaders: false, message: TOO_MANY_ATTEMPTS }),
  rateLimit({ windowMs: AUTH_WINDOW_MS, limit: env.AUTH_RATE_LIMIT_MAX, keyGenerator: rateLimitKey, standardHeaders: true, legacyHeaders: false, message: TOO_MANY_ATTEMPTS }),
];

// Энэ middleware /api дээр холбогдсон тул req.path-д /api угтвар байхгүй.
const MAINTENANCE_EXEMPT = [/^\/health/, /^\/settings\/public/, /^\/auth\//, /^\/admin\//, /^\/qpaycallback\//];
export async function maintenanceGate(req: Request, _res: Response, next: NextFunction) {
  if (MAINTENANCE_EXEMPT.some((r) => r.test(req.path))) return next();
  const { maintenanceMode } = await SettingsService.get('general');
  if (maintenanceMode) throw new AppError(503, 'MAINTENANCE', 'Сайт засвартай байна. Удахгүй эргэн ирнэ.');
  next();
}
