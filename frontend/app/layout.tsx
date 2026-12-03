import type { Metadata, Viewport } from 'next';
import type { PublicSettings } from '@mongolflix/shared';
import { Providers } from '@/components/providers';
import { fetchPublic } from '@/lib/server-api';
import './globals.css';

// API унтарсан үед хуудас нээгдсээр байна: хөтөч тохиргоог өөрөө дахин татна.
const publicSettings = () => fetchPublic<PublicSettings>('/api/settings/public').catch(() => null);

// Брэнд админ тохиргооноос ирнэ. API унтарсан үед л энгийн нэр харагдана.
export async function generateMetadata(): Promise<Metadata> {
  const s = await publicSettings();
  if (!s) return { title: 'MongolFlix' };
  return {
    title: { default: s.general.siteName, template: `%s | ${s.general.siteName}` },
    description: s.general.description,
    icons: s.general.favicon ? { icon: s.general.favicon } : undefined,
  };
}

export const viewport: Viewport = { themeColor: '#08090D', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn">
      <body className="min-h-dvh"><Providers initialSettings={await publicSettings()}>{children}</Providers></body>
    </html>
  );
}
