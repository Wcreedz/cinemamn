'use client';
import { Suspense, useState, type ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { Category, MovieSummary, Paginated } from '@mongolflix/shared';
import { MovieGrid, MovieGridSkeleton } from '@/components/movie-card';
import { useApp } from '@/components/providers';
import { Select } from '@/components/ui/input';
import { EmptyState, ErrorState } from '@/components/ui/misc';
import { Pagination } from '@/components/ui/pagination';
import { useApi } from '@/hooks/use-api';
import { usePagination } from '@/hooks/use-pagination';
import { CATEGORIES_PATH, FIRST_MOVIES_PATH, moviesPath } from '@/lib/catalog';

export interface CatalogInitial { movies: Paginated<MovieSummary>; categories: { items: Category[] } }

function CatalogFrame({ categories, category = '', sort = 'new', onCategory, onSort, children }: {
  categories?: Category[]; category?: string; sort?: string; onCategory?: (slug: string) => void; onSort?: (sort: string) => void; children: ReactNode;
}) {
  const banner = useApp().settings?.general.banner;
  return (
    <>
      {/* Дэлгэцийн өргөнөөр сунах зурвас: гүйлгэх мөрийн өргөн нэмэгдэхийг layout-ын overflow-x-clip хаана. */}
      <div className="-mt-4 mb-5 border-b bg-linear-to-r from-transparent via-primary/20 to-transparent mx-[calc(50%-50vw)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-3 px-4 py-2">
          <div className="flex min-w-0 flex-1 items-center gap-4 lg:gap-6">
            <h1 className="shrink-0 border-l-4 border-primary pl-3 text-xl font-bold">Кино</h1>
            {/* screen: зургийн хар дэвсгэр зурвасын өнгөнд уусаж, зөвхөн бичиг нь үлдэнэ. Бараан дэвсгэр дээр бусад зураг бараг өөрчлөгдөхгүй. */}
            {banner && <img src={banner} alt="Баннер" className="h-auto max-h-14 w-auto min-w-0 max-w-full object-contain mix-blend-screen" />}
          </div>
          {/* Өргөнийг сонголтын текстээс бус байрлалаас тогтооно: нарийн дэлгэцэд тэнцүү хоёр багана, өргөн дэлгэцэд тогтмол өргөн. */}
          <div className="flex w-full gap-3 lg:w-auto">
            <Select aria-label="Ангилал" className="flex-1 lg:w-44 lg:flex-none" value={category} onChange={(e) => onCategory?.(e.target.value)}>
              <option value="">Бүх ангилал</option>
              {categories?.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
            </Select>
            <Select aria-label="Эрэмбэ" className="flex-1 lg:w-44 lg:flex-none" value={sort} onChange={(e) => onSort?.(e.target.value)}>
              <option value="new">Шинэ нь эхэндээ</option>
              <option value="popular">Түгээмэл</option>
              <option value="title">Нэрээр</option>
            </Select>
          </div>
        </div>
      </div>
      {children}
    </>
  );
}

function LiveCatalog({ initial }: { initial: CatalogInitial | null }) {
  const category = useSearchParams().get('category') ?? '';
  const router = useRouter();
  const [sort, setSort] = useState('new');
  const pager = usePagination();
  const { setPage } = pager;
  const cats = useApi(CATEGORIES_PATH, initial && { path: CATEGORIES_PATH, data: initial.categories });
  const { data, error, loading, reload } = useApi(moviesPath(pager.query, sort, category), initial && { path: FIRST_MOVIES_PATH, data: initial.movies });
  return (
    <CatalogFrame
      categories={cats.data?.items} category={category} sort={sort}
      onCategory={(slug) => { setPage(1); router.push(slug ? `/?category=${slug}` : '/'); }}
      onSort={(next) => { setPage(1); setSort(next); }}
    >
      {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <MovieGridSkeleton /> : !data?.items.length ? <EmptyState title="Кино олдсонгүй" /> : (
        <>
          <MovieGrid movies={data.items} />
          <Pagination paging={data} pager={pager} className="mt-6" />
        </>
      )}
    </CatalogFrame>
  );
}

// Хаягийн query-г зөвхөн хөтөч мэднэ: JavaScript ачаалагдах хүртэл урьдчилж татсан эхний хуудас HTML дотор шууд харагдана.
export function Catalog({ initial }: { initial: CatalogInitial | null }) {
  const fallback = (
    <CatalogFrame categories={initial?.categories.items}>
      {initial?.movies.items.length ? <MovieGrid movies={initial.movies.items} /> : <MovieGridSkeleton />}
    </CatalogFrame>
  );
  return <Suspense fallback={fallback}><LiveCatalog initial={initial} /></Suspense>;
}
