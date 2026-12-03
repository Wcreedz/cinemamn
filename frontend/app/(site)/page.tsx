import { PHASE_PRODUCTION_BUILD } from 'next/constants';
import type { Category, MovieSummary, Paginated } from '@mongolflix/shared';
import { Catalog, type CatalogInitial } from '@/components/catalog';
import { CATEGORIES_PATH, FIRST_MOVIES_PATH } from '@/lib/catalog';
import { fetchPublic } from '@/lib/server-api';

async function firstPage(): Promise<CatalogInitial | null> {
  try {
    const [movies, categories] = await Promise.all([fetchPublic<Paginated<MovieSummary>>(FIRST_MOVIES_PATH), fetchPublic<{ items: Category[] }>(CATEGORIES_PATH)]);
    return { movies, categories };
  } catch (err) {
    // Ажиллаж байгаа сайт дээр алдаа шидвэл Next өмнөх бүтэн хуудсаа хадгална. Build, хөгжүүлэлтийн үед API асаагүй байж болно: хөтөч өөрөө татна.
    if (process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD) throw err;
    return null;
  }
}

export default async function HomePage() {
  return <Catalog initial={await firstPage()} />;
}
