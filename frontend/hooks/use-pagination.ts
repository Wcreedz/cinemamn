'use client';
import { useState } from 'react';
import { DEFAULT_PAGE_SIZE } from '@/lib/catalog';

// Киноны торын баганын тоонд (MOVIE_GRID) хуваагддаг байх ёстой, эс бөгөөс сүүлийн мөр дутуу харагдана.
// Хамгийн их утга нь backend-ийн MAX_PAGE_LIMIT-ээс хэтрэхгүй.
export const PAGE_SIZES = [50, 100, 150];
const STORAGE_KEY = 'mf_page_size';

// Сонгосон хэмжээ бүх жагсаалтад хамаарна. localStorage хаалттай хөтөчид зүгээр л санахгүй.
function storedPageSize() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    return PAGE_SIZES.includes(saved) ? saved : DEFAULT_PAGE_SIZE;
  } catch {
    return DEFAULT_PAGE_SIZE;
  }
}

export function usePagination() {
  const [page, setPage] = useState(1);
  const [limit, setLimitState] = useState(storedPageSize);
  // Хэмжээ өөрчлөгдөхөд хуучин хуудасны дугаар байхгүй хуудас руу заах тул эхэнд буцна.
  const setLimit = (next: number) => {
    setLimitState(next);
    setPage(1);
    try { localStorage.setItem(STORAGE_KEY, String(next)); } catch { /* зөвхөн энэ удаад хүчинтэй */ }
  };
  return { page, limit, setPage, setLimit, query: `page=${page}&limit=${limit}` };
}

export type Pager = Pick<ReturnType<typeof usePagination>, 'setPage' | 'setLimit'>;
