'use client';
import { useSyncExternalStore } from 'react';

const noopSubscribe = () => () => undefined;
// Сервер дээр UA мэдэгдэхгүй тул false; клиент дээр бодит утга (hydration зөрөхгүй).
export function useUserAgentFlag(test: (ua: string) => boolean) {
  return useSyncExternalStore(noopSubscribe, () => test(navigator.userAgent), () => false);
}
