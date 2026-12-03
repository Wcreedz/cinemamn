import { cache } from 'react';

const API_URL = process.env.API_INTERNAL_URL ?? 'http://localhost:4100';
export const REVALIDATE_SECONDS = 60;
const TIMEOUT_MS = 8_000;

// Нийтийн өгөгдлийг сервер талд татаж хуудасны хамт кэшлэнэ. Амжилтгүй бол алдаа шиднэ: дуудагч юу хийхээ шийднэ.
export const fetchPublic = cache(async <T>(path: string): Promise<T> => {
  const res = await fetch(`${API_URL}${path}`, { next: { revalidate: REVALIDATE_SECONDS }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return (await res.json()) as T;
}) as <T>(path: string) => Promise<T>;
