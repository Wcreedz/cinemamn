// Шууд шилжүүлэг хүлээн авах данс. Энэ шилжүүлэг QPay-ээр дамжихгүй тул автоматаар баталгаажихгүй.
const ACCOUNT = { bank: 'Хаан банк', holder: 'Б.Буяндэлгэр', iban: '85000500 5990229208' } as const;

export function BankAccount() {
  return (
    <div className="flex w-full items-center gap-4 rounded-md bg-muted p-4">
      <img src="/khanbank.png" alt={ACCOUNT.bank} className="size-12 shrink-0" />
      <div className="min-w-0">
        <p className="font-semibold">{ACCOUNT.holder}</p>
        <p className="text-sm text-muted-foreground">IBAN</p>
        <p className="select-all font-semibold tabular-nums">{ACCOUNT.iban}</p>
      </div>
    </div>
  );
}
