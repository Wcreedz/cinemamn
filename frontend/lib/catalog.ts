// Серверийн болон хөтчийн код хоёулаа ашиглах тул 'use client'-гүй.
export const DEFAULT_PAGE_SIZE = 50;

// Нүүр хуудасны анхны төлөв: сервер үүнийг урьдчилж татдаг тул хөтчийн хүсэлттэй яг ижил байх ёстой.
export const moviesPath = (query: string, sort = 'new', category = '') => `/api/movies?${query}&sort=${sort}${category ? `&category=${category}` : ''}`;
export const FIRST_MOVIES_PATH = moviesPath(`page=1&limit=${DEFAULT_PAGE_SIZE}`);
export const CATEGORIES_PATH = '/api/categories';
