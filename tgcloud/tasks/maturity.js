// Har kuni ishga tushadi — muddatı yetgan omonatlarni 'matured' qiladi va userga xabar beradi
import { api, db } from 'sdk';
import { eq, and, lte } from 'sdk/db';
import { deposits, users } from '../schema.js';

export default async function () {
  const now = Math.floor(Date.now() / 1000);
  const ripe = await db.select().from(deposits)
    .where(and(eq(deposits.status, 'active'), lte(deposits.endTs, now)))
    .all();

  for (const d of ripe) {
    await db.update(deposits).set({ status: 'matured' }).where(eq(deposits.id, d.id)).run();
    const u = await db.select().from(users).where(eq(users.id, d.userId)).get();
    if (!u?.tgId) continue;
    try {
      await api.sendMessage({
        chat_id: u.tgId,
        text: `⏰ *Omonatingiz pishdi!*\n\n💰 ${d.amount} ⭐ — ${d.termMonths} oy\n\nBalansingizdan *Yecha olish* tugmasini bosing.`,
        parse_mode: 'Markdown',
      });
    } catch { /* user botni bloklagan */ }
  }
  if (ripe.length) console.log('maturity:', ripe.length, 'omonat pishdi');
}
