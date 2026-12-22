// Har 6 soatda — 12 soatdan eski kutilayotgan so'rovlarni admin'larga eslatadi
import { api, db } from 'sdk';
import { eq, and, lt } from 'sdk/db';
import { orders } from '../schema.js';
import { ADMIN_IDS } from '../lib/config.js';

const STALE_SEC = 12 * 3600;

export default async function () {
  const now = Math.floor(Date.now() / 1000);
  const stale = await db.select().from(orders)
    .where(and(eq(orders.status, 'pending'), lt(orders.ts, now - STALE_SEC)))
    .all();
  if (!stale.length) return;

  const lines = stale.slice(0, 20).map((o) => `• #${o.id} ${o.label ?? o.item} — ${o.stars} ⭐ (user ${o.userId})`);
  const text = `⏰ *Kutilayotgan so'rovlar:*\n\n${lines.join('\n')}\n\nJami: ${stale.length} ta`;
  for (const id of ADMIN_IDS) {
    try { await api.sendMessage({ chat_id: id, text, parse_mode: 'Markdown' }); } catch { /* ignore */ }
  }
}
