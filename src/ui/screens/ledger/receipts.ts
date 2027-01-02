// 0 is a signed receipt, not a missing order. Two identical curios on
// different receipts still get two entries.
export interface Receipt {
  name: string;
  kind: 'Furniture' | 'Curio';
  at: number;
}

export function deliveryPages(receipts: Receipt[], now: number) {
  const pending = receipts.filter(r => r.at > now).sort((a, b) => a.at - b.at);
  const completed = receipts.filter(r => r.at <= now).sort((a, b) => b.at - a.at || a.name.localeCompare(b.name));
  return { pending, completed };
}

export function receiptStamp(at: number, now: number) {
  if (at === 0) return 'Collected';
  const seconds = Math.ceil((at - now) / 1000);
  if (seconds <= 0) return 'At home';
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
