// To'lov muvaffaqiyatli — payload bo'yicha: omonat | premium | sovg'a | olmos
import { api, db } from 'sdk';
import { eq } from 'sdk/db';
import { users, deposits, orders } from '../schema.js';
import { getUser, notifyAdmins } from './helpers.js';
import { TERMS, MONTH_SEC } from './config.js';
import { premiumPlan, olmosPack, giftItem } from './shop.js';

export async function handlePayment(message) {
  const sp = message.successful_payment;
  if (!sp) return false;
  const tgId = message.from?.id;
  const chatId = message.chat?.id;
  if (!tgId) return true;

  const payload = String(sp.invoice_payload ?? '');
  const chargeId = sp.telegram_payment_charge_id ?? null;
  const now = Math.floor(Date.now() / 1000);
  const u = await getUser(tgId);
  if (!u) return true;

  // ===== Omonat: dep:<muddat>:< summa> =====
  if (payload.startsWith('dep:')) {
    const [, termStr, amountStr] = payload.split(':');
    const term = Number(termStr);
    const amount = Number(amountStr);
    if (!TERMS.includes(term) || !Number.isInteger(amount) || amount < 1) return true;

    await db.insert(deposits).values({
      userId: u.id, amount, termMonths: term, chargeId,
      startTs: now, endTs: now + term * MONTH_SEC, status: 'active',
    }).run();
    await db.update(users).set({ depositStars: (u.depositStars ?? 0) + amount }).where(eq(users.id, u.id)).run();
    await api.sendMessage({
      chat_id: chatId ?? tgId,
      text: `✅ *Omonat qabul qilindi!*\n\n💰 ${amount} ⭐ — ${term} oy\n⏰ Pishishi: ${new Date((now + term * MONTH_SEC) * 1000).toLocaleDateString('uz-UZ')}\n\nBalans: *${(u.depositStars ?? 0) + amount} ⭐*`,
      parse_mode: 'Markdown',
    });
    return true;
  }

  // ===== Olmos: olmos:<paket> — avtomatik credited =====
  if (payload.startsWith('olmos:')) {
    const pack = olmosPack(payload.slice(6));
    if (!pack) return true;
    const newBal = (u.olmos ?? 0) + pack.olmos;
    await db.update(users).set({ olmos: newBal }).where(eq(users.id, u.id)).run();
    await db.insert(orders).values({
      userId: u.id, kind: 'olmos', item: pack.id, label: pack.label,
      stars: pack.stars, chargeId, status: 'done', ts: now, resolvedTs: now,
    }).run();
    await api.sendMessage({
      chat_id: chatId ?? tgId,
      text: `✅ *${pack.label}* sotib olindingiz!\n\n🪙 Balans: *${newBal} Olmos*`,
      parse_mode: 'Markdown',
    });
    return true;
  }

  // ===== Premium: prem:<oy> — admin tasdiqlaydi =====
  if (payload.startsWith('prem:')) {
    const plan = premiumPlan(payload.slice(5));
    if (!plan) return true;
    const [row] = await db.insert(orders).values({
      userId: u.id, kind: 'premium', item: plan.id, label: plan.label,
      stars: plan.stars, chargeId, status: 'pending', ts: now,
    }).returning().run();
    const orderId = row?.id;
    const delivered = await notifyAdmins(orderId,
      `⭐ *Premium so'rovi — Lola Bank*\n\n` +
      `👤 ${u.name ?? 'user'}${u.username ? ` (@${u.username})` : ''} — TG ${tgId}\n` +
      `🎁 ${plan.label}\n` +
      `💰 To'langan: ${plan.stars} ⭐\n` +
      `🆔 So'rov #${orderId}\n\n` +
      `Premiumni userga bering, so'ng *BERILDI* bosing.`);
    if (!delivered) {
      await api.sendMessage({ chat_id: chatId ?? tgId, text: "⚠️ Admin yetib bo'lmadi — so'rov qabul qilinmadi. Qayta urinib ko'ring." });
      return true;
    }
    await api.sendMessage({ chat_id: chatId ?? tgId, text: `⏳ *${plan.label}* so'rovingiz qabul qilindi — admin tasdiqlashi kutilmoqda.`, parse_mode: 'Markdown' });
    return true;
  }

  // ===== Sovg'a: gift:<id> — admin tasdiqlaydi =====
  if (payload.startsWith('gift:')) {
    const gift = giftItem(payload.slice(5));
    if (!gift) return true;
    const [row] = await db.insert(orders).values({
      userId: u.id, kind: 'gift', item: gift.id, label: gift.label,
      stars: gift.stars, chargeId, status: 'pending', ts: now,
    }).returning().run();
    const orderId = row?.id;
    const delivered = await notifyAdmins(orderId,
      `🎁 *Sovg'a so'rovi — Lola Bank*\n\n` +
      `👤 ${u.name ?? 'user'}${u.username ? ` (@${u.username})` : ''} — TG ${tgId}\n` +
      `🎁 ${gift.label}\n` +
      `💰 To'langan: ${gift.stars} ⭐\n` +
      `🆔 So'rov #${orderId}\n\n` +
      `Sovg'ani userga bering, so'ng *BERILDI* bosing.`);
    if (!delivered) {
      await api.sendMessage({ chat_id: chatId ?? tgId, text: "⚠️ Admin yetib bo'lmadi — so'rov qabul qilinmadi. Qayta urinib ko'ring." });
      return true;
    }
    await api.sendMessage({ chat_id: chatId ?? tgId, text: `⏳ *${gift.label}* so'rovingiz qabul qilindi — admin tasdiqlashi kutilmoqda.`, parse_mode: 'Markdown' });
  }
  return true;
}
