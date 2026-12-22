import { api, db } from 'sdk';
import { eq, and } from 'sdk/db';
import { deposits, orders } from '../schema.js';
import { ensureUser, isAdmin, isMember, setFlow, mainKeyboard, notifyAdmins, getUser } from '../lib/helpers.js';
import { TERMS } from '../lib/config.js';
import { PREMIUM_PLANS, OLMOS_PACKS, GIFTS, premiumPlan, olmosPack, giftItem } from '../lib/shop.js';

function kb(rows) { return { inline_keyboard: rows }; }

function termsKeyboard() {
  return kb([
    TERMS.map((t) => ({ text: `${t} oy`, callback_data: `dep_term_${t}` })),
    [{ text: '⬅️ Orqaga', callback_data: 'menu' }],
  ]);
}

function shopKeyboard() {
  return kb([
    [
      { text: '⭐ Premium', callback_data: 'shop_prem' },
      { text: '🎁 Sovg\'alar', callback_data: 'shop_gift' },
      { text: '💎 Olmos', callback_data: 'shop_olmos' },
    ],
    [{ text: '⬅️ Orqaga', callback_data: 'menu' }],
  ]);
}

function listKeyboard(items, prefix, back) {
  const rows = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2).map((it) => ({ text: it.label, callback_data: `${prefix}${it.id}` })));
  }
  rows.push([{ text: '⬅️ Orqaga', callback_data: back }]);
  return kb(rows);
}

async function sendInvoiceFor(chatId, { title, description, payload, label, amount }) {
  await api.sendInvoice({
    chat_id: chatId,
    title,
    description,
    payload,
    currency: 'XTR',
    prices: [{ label, amount }],
  });
}

export default async function (query, ctx) {
  const data = String(query.data ?? '');
  const chatId = query.message?.chat?.id;
  const tgId = query.from?.id;
  if (!chatId || !tgId) return;

  await api.answerCallbackQuery({ callback_query_id: query.id });

  // Kanalga a'zolik tekshiruvi
  if (data === 'check') {
    if (await isMember(tgId)) {
      await ensureUser(tgId, query.from);
      await api.sendMessage({ chat_id: chatId, text: '✅ A\'zoligingiz tasdiqlandi!', parse_mode: 'Markdown' });
      await api.sendMessage({ chat_id: chatId, text: '🏦 *Lola Bank* — asosiy menyu', parse_mode: 'Markdown', reply_markup: mainKeyboard() });
      try { await api.deleteMessage({ chat_id: chatId, message_id: query.message.message_id }); } catch { /* ignore */ }
    } else {
      await api.answerCallbackQuery({ callback_query_id: query.id, text: "Siz hali kanalga a'zo bo'lmagansiz.", show_alert: true });
    }
    return;
  }

  // ===== Admin: xarid so'rovini tasdiqlash/rad etish =====
  if (data.startsWith('adm_ok_') || data.startsWith('adm_no_')) {
    if (!isAdmin(tgId)) return;
    const id = Number(data.slice(data.indexOf('_') + 1));
    const order = await db.select().from(orders).where(eq(orders.id, id)).get();
    if (!order || order.status !== 'pending') {
      await api.sendMessage({ chat_id: chatId, text: `ℹ️ So'rov #${id} allaqachon ko'rib chiqilgan.` });
      return;
    }
    const ok = data.startsWith('adm_ok_');
    const now = Math.floor(Date.now() / 1000);
    await db.update(orders).set({ status: ok ? 'done' : 'rejected', resolvedTs: now }).where(eq(orders.id, id)).run();

    const u = await getUser(order.userId);
    if (u?.tgId) {
      const txt = ok
        ? `✅ *${order.label ?? order.item}* xaridingiz tasdiqlandi! Rahmat. 🏦`
        : `❌ *${order.label ?? order.item}* so'rovingiz rad etildi. Qaytarilgan Stars hisobi tez orada ko'rinadi.`;
      try { await api.sendMessage({ chat_id: u.tgId, text: txt, parse_mode: 'Markdown' }); } catch { /* ignore */ }
    }
    await api.sendMessage({ chat_id: chatId, text: `${ok ? '✅' : '❌'} So'rov #${id} ${ok ? 'tasdiqlandi' : 'rad etildi'}${u ? ` — user: ${u.name ?? u.tgId}` : ''}.` });
    try { await api.editMessageReplyMarkup({ chat_id: chatId, message_id: query.message.message_id, reply_markup: { inline_keyboard: [] } }); } catch { /* ignore */ }
    return;
  }

  // ===== Foydalanuvchi menyulari =====
  if (data === 'menu') {
    await api.sendMessage({ chat_id: chatId, text: '🏦 *Lola Bank* — asosiy menyu', parse_mode: 'Markdown', reply_markup: mainKeyboard() });
    return;
  }

  if (data === 'dep') {
    await api.sendMessage({ chat_id: chatId, text: '💰 *Omonat qo\'yish*\n\nMuddatni tanlang:', parse_mode: 'Markdown', reply_markup: termsKeyboard() });
    return;
  }

  if (data.startsWith('dep_term_')) {
    const term = Number(data.slice(8));
    if (!TERMS.includes(term)) return;
    await setFlow(tgId, { step: 'dep_amount', term });
    await api.sendMessage({
      chat_id: chatId,
      text: `💰 *${term} oylik omonat*\n\nQo'yadigan Stars summangizni yuboring (raqam):`,
      parse_mode: 'Markdown',
      reply_markup: kb([[{ text: '❌ Bekor qilish', callback_data: 'menu' }]]),
    });
    return;
  }

  if (data === 'bal') {
    const u = await getUser(tgId);
    if (!u) return;
    const now = Math.floor(Date.now() / 1000);
    const active = await db.select().from(deposits)
      .where(and(eq(deposits.userId, u.id), eq(deposits.status, 'active'))).all();
    const matured = await db.select().from(deposits)
      .where(and(eq(deposits.userId, u.id), eq(deposits.status, 'matured'))).all();
    const maturedSum = matured.reduce((s, d) => s + d.amount, 0);
    const lines = [
      '💎 *Balansim*',
      '',
      `💰 Omonat: *${u.depositStars} ⭐*`,
      `🪙 Olmos: *${u.olmos}*`,
    ];
    if (active.length) {
      lines.push('', 'Faol omonatlar:');
      for (const d of active) {
        const left = Math.max(0, d.endTs - now);
        const days = Math.ceil(left / 86400);
        lines.push(`• ${d.amount} ⭐ — ${d.termMonths} oy (${days} kun qoldi)`);
      }
    }
    if (maturedSum > 0) lines.push('', `⏰ Pishgan omonat: *${maturedSum} ⭐* — yechib olish mumkin`);
    const rows = [[{ text: maturedSum > 0 ? '💸 Yecha olish' : '📜 Tarix', callback_data: maturedSum > 0 ? 'wd' : 'hist' }], [{ text: '⬅️ Orqaga', callback_data: 'menu' }]];
    await api.sendMessage({ chat_id: chatId, text: lines.join('\n'), parse_mode: 'Markdown', reply_markup: kb(rows) });
    return;
  }

  if (data === 'wd') {
    const u = await getUser(tgId);
    if (!u) return;
    const matured = await db.select().from(deposits)
      .where(and(eq(deposits.userId, u.id), eq(deposits.status, 'matured'))).all();
    if (!matured.length) {
      await api.sendMessage({ chat_id: chatId, text: 'Pishgan omonat yo\'q.' });
      return;
    }
    let refunded = 0;
    const errors = [];
    for (const d of matured) {
      try {
        if (d.chargeId) {
          await api.refundStarPayment({ user_id: tgId, telegram_payment_charge_id: d.chargeId });
        }
        await db.update(deposits).set({ status: 'withdrawn' }).where(eq(deposits.id, d.id)).run();
        refunded += d.amount;
      } catch (e) {
        errors.push(e?.description ?? 'xato');
      }
    }
    if (refunded > 0) {
      await db.update(users).set({ depositStars: Math.max(0, (u.depositStars ?? 0) - refunded) }).where(eq(users.id, u.id)).run();
      await api.sendMessage({ chat_id: chatId, text: `✅ *${refunded} ⭐* omonatingiz qaytarildi!`, parse_mode: 'Markdown' });
    }
    if (errors.length) {
      await api.sendMessage({ chat_id: chatId, text: `⚠️ ${errors.length} ta to'lovni qaytarib bo'lmadi — admin bilan bog'laning.` });
    }
    return;
  }

  if (data === 'hist') {
    const u = await getUser(tgId);
    if (!u) return;
    const list = await db.select().from(deposits)
      .where(eq(deposits.userId, u.id))
      .orderBy(deposits.id) // oxirgi yozuvlar — limit bilan
      .all();
    const recent = list.slice(-10).reverse();
    const lines = ['📜 *So\'nggi omonatlar:*', ''];
    if (!recent.length) lines.push('Hali omonat yo\'q.');
    for (const d of recent) {
      const icon = d.status === 'active' ? '🟢' : d.status === 'matured' ? '🟡' : '⚪';
      lines.push(`${icon} ${d.amount} ⭐ — ${d.termMonths} oy (${d.status})`);
    }
    await api.sendMessage({ chat_id: chatId, text: lines.join('\n'), parse_mode: 'Markdown', reply_markup: kb([[{ text: '⬅️ Orqaga', callback_data: 'menu' }]]) });
    return;
  }

  // ===== Xarid =====
  if (data === 'shop') {
    await api.sendMessage({ chat_id: chatId, text: '🛒 *Xarid* — nimani olmoqchisiz?', parse_mode: 'Markdown', reply_markup: shopKeyboard() });
    return;
  }

  if (data === 'shop_prem') {
    await api.sendMessage({ chat_id: chatId, text: '⭐ *Premium tariflari:*', parse_mode: 'Markdown', reply_markup: listKeyboard(PREMIUM_PLANS, 'buy_prem_', 'shop') });
    return;
  }

  if (data === 'shop_olmos') {
    await api.sendMessage({ chat_id: chatId, text: '💎 *Olmos paketlari:*', parse_mode: 'Markdown', reply_markup: listKeyboard(OLMOS_PACKS, 'buy_olmos_', 'shop') });
    return;
  }

  if (data === 'shop_gift') {
    await api.sendMessage({ chat_id: chatId, text: '🎁 *Sovg\'alar:*', parse_mode: 'Markdown', reply_markup: listKeyboard(GIFTS, 'buy_gift_', 'shop') });
    return;
  }

  if (data.startsWith('buy_prem_')) {
    const plan = premiumPlan(data.slice(9));
    if (!plan) return;
    await sendInvoiceFor(chatId, {
      title: plan.label,
      description: `${plan.months} oylik Telegram Premium — to'lovdan keyin admin tasdiqlaydi.`,
      payload: `prem:${plan.id}`,
      label: plan.label,
      amount: plan.stars,
    });
    return;
  }

  if (data.startsWith('buy_olmos_')) {
    const pack = olmosPack(data.slice(10));
    if (!pack) return;
    await sendInvoiceFor(chatId, {
      title: pack.label,
      description: `${pack.olmos} Olmos — to'lovdan keyin balansingizga qo'shiladi.`,
      payload: `olmos:${pack.id}`,
      label: pack.label,
      amount: pack.stars,
    });
    return;
  }

  if (data.startsWith('buy_gift_')) {
    const gift = giftItem(data.slice(9));
    if (!gift) return;
    await sendInvoiceFor(chatId, {
      title: gift.label,
      description: `${gift.name} sovg'asi — to'lovdan keyin admin yuboradi.`,
      payload: `gift:${gift.id}`,
      label: gift.label,
      amount: gift.stars,
    });
    return;
  }
}
