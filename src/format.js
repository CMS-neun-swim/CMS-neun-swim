const ZONE = 'Asia/Jakarta';

export const money = (n) => `Rp${Number(n).toLocaleString('id-ID')}`;

export function dateTime(value) {
  if (!value) return '-';
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('id-ID', {
      timeZone: ZONE, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    })
      .formatToParts(new Date(value))
      .map((x) => [x.type, x.value])
  );
  return `${p.day} ${p.month} ${p.year} ${p.hour}:${p.minute} WIB`;
}

export const decorate = (r) => ({
  ...r,
  feeText: money(r.feeAmount),
  createdText: dateTime(r.createdAt),
  deadlineText: dateTime(r.paymentDeadline),
  paidText: dateTime(r.paidAt),
});
