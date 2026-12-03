import type { Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from './errors';

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) {
    const details = r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    // Монгол тайлбартай эхний алдааг харуулж, хэрэглэгч юуг засахаа мэднэ.
    const message = details.find((d) => /[а-яөү]/i.test(d.message))?.message ?? 'Оруулсан мэдээлэл буруу байна.';
    throw new AppError(400, 'VALIDATION_ERROR', message, details);
  }
  return r.data;
}

export const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'ID буруу байна');

// Вэбийн хуудасны хамгийн том сонголт (frontend/hooks/use-pagination.ts). Бүх жагсаалт энэ нэг хязгаарыг ашиглана.
export const MAX_PAGE_LIMIT = 150;

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_LIMIT).default(20),
  sort: z.string().regex(/^-?[a-zA-Z]+$/).optional(),
});

export function sortFrom(sort: string | undefined, allowed: string[], fallback: string): Record<string, 1 | -1> {
  const key = sort && allowed.includes(sort.replace(/^-/, '')) ? sort : fallback;
  return key.startsWith('-') ? { [key.slice(1)]: -1 } : { [key]: 1 };
}

export function paged<T>(items: T[], total: number, page: number, limit: number) {
  return { items, total, page, limit, pages: Math.ceil(total / limit) };
}

// Хэрэглэгчээс хамаарахгүй нийтийн хариу: CDN богино хугацаанд хадгалж, VPS рүү дахин дахин хандахгүй.
// Зөвхөн амжилттай хариунд тавина: алдаа кэшлэгдэхгүй. Хөтөч өөрөө хадгалахгүй.
export function sendPublic(res: Response, body: unknown) {
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  res.setHeader('CDN-Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
  res.json(body);
}

export const clientIp = (req: Request) => req.ip ?? '';
export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
