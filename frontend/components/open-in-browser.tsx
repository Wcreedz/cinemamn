'use client';
import { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useUserAgentFlag } from '@/hooks/use-user-agent-flag';
import { isAndroidUserAgent, isInAppBrowserUserAgent } from '@/lib/bank-deeplink';

const STORAGE_KEY = 'mf_open_in_browser_closed';

function wasClosed() {
  try { return sessionStorage.getItem(STORAGE_KEY) === '1'; } catch { return false; }
}

// Android-ийн intent: package заагаагүй тул утасны үндсэн хөтөч (Chrome, Edge, Samsung Internet) нээгдэнэ.
function openInBrowser() {
  const { host, pathname, search, protocol } = window.location;
  window.location.href = `intent://${host}${pathname}${search}#Intent;scheme=${protocol.replace(':', '')};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`;
}

// Messenger, Facebook, Instagram-ийн доторх хөтчид л харагдана. iPhone-д гадны хөтөч нээх албан ёсны холбоос байхгүй тул заавар өгнө.
export function OpenInBrowser() {
  const inApp = useUserAgentFlag(isInAppBrowserUserAgent);
  const isAndroid = useUserAgentFlag(isAndroidUserAgent);
  const [closed, setClosed] = useState(wasClosed);
  if (!inApp || closed) return null;

  const close = () => {
    setClosed(true);
    try { sessionStorage.setItem(STORAGE_KEY, '1'); } catch { /* зөвхөн энэ удаад хаагдана */ }
  };
  return (
    <aside aria-label="Хөтчөөр нээх" className="flex items-center gap-2 border-b bg-card py-2 pl-4 pr-2 text-sm">
      <p className="min-w-0 flex-1">
        {isAndroid ? 'Илүү тухтай үзэхийн тулд хөтчөөр нээнэ үү.' : 'Илүү тухтай үзэхийн тулд ••• цэснээс хөтчөөр нээхийг сонгоно уу.'}
      </p>
      {isAndroid && <Button type="button" size="sm" className="shrink-0" onClick={openInBrowser}>Хөтчөөр нээх</Button>}
      <Button type="button" variant="ghost" size="icon" className="shrink-0" aria-label="Хаах" onClick={close}><X /></Button>
    </aside>
  );
}
