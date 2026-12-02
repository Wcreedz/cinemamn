'use client';
import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';

// Шууд шилжүүлэг хүлээн авах данс. Энэ шилжүүлэг QPay-ээр дамжихгүй тул автоматаар баталгаажихгүй.
const ACCOUNT = { bank: 'Хаан банк', holder: 'Б.Буяндэлгэр', iban: '85000500 5990229208' } as const;

export function BankAccount() {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);
  useEffect(() => {
    if (!result) return;
    const t = setTimeout(() => setResult(null), 2000);
    return () => clearTimeout(t);
  }, [result]);

  const copy = async () => {
    try {
      // Банкны аппын талбарт шууд буулгахын тулд зайгүй хуулна.
      await navigator.clipboard.writeText(ACCOUNT.iban.replace(/\s/g, ''));
      setResult('copied');
    } catch {
      // Зарим апп доторх хөтөч хуулахыг хориглодог: дугаарыг гараар сонгож хуулна.
      setResult('failed');
    }
  };

  return (
    // Утсан дээр зай, үсгийг багасгаж IBAN, дугаарыг нэг мөрөнд багтаана (360px-ээс дээш өргөнд).
    <div className="flex w-full items-center gap-2 rounded-md bg-muted p-3 sm:gap-3 sm:p-4">
      <img src="/khanbank.png" alt={ACCOUNT.bank} className="size-10 shrink-0 sm:size-12" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{ACCOUNT.holder}</p>
        <p className="flex flex-wrap items-baseline gap-x-1.5 sm:gap-x-2">
          <span className="text-xs text-muted-foreground sm:text-sm">IBAN</span>
          <span className="select-all whitespace-nowrap text-sm font-semibold sm:text-base tabular-nums">{ACCOUNT.iban}</span>
        </p>
        <p role="status" className="text-xs text-muted-foreground empty:hidden">
          {result === 'copied' ? 'Хуулагдлаа' : result === 'failed' ? 'Хуулж чадсангүй. Дугаар дээр дарж сонгоод хуулна уу.' : null}
        </p>
      </div>
      <button type="button" aria-label="Данс хуулах" title="Данс хуулах" onClick={() => void copy()} className="-mx-2 flex size-10 shrink-0 sm:mx-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
        {result === 'copied' ? <Check className="size-5 text-success" /> : <Copy className="size-5" />}
      </button>
    </div>
  );
}
