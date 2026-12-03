import type { Request, Response } from 'express';
import { ImageVariantService } from '../services/imageVariant.service';
import { notFound } from '../utils/errors';

// Файлын нэр UUID тул агуулга нь хэзээ ч өөрчлөгдөхгүй: хөтөч, CDN хоёулаа удаан хадгална.
const RESIZED = 'public, max-age=31536000, s-maxage=31536000, immutable';
// Эх зураг руу шилжсэн нь түр саатал байж болно: удалгүй дахин оролдоно.
const ORIGINAL = 'public, max-age=300, s-maxage=300';

export async function variant(req: Request, res: Response) {
  const found = await ImageVariantService.resolve(`${req.params.folder}/${req.params.file}`);
  if (!found) throw notFound('Зураг олдсонгүй.');
  await new Promise<void>((resolve, reject) => {
    res.sendFile(found.file, { root: found.root, dotfiles: 'deny', cacheControl: false, headers: { 'Cache-Control': found.resized ? RESIZED : ORIGINAL } }, (err) => {
      // Үзэгч хуудсаа хаасан бол серверийн алдаа биш.
      if (!err || res.headersSent || req.destroyed) resolve();
      else reject(err);
    });
  });
}
