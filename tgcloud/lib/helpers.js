import { api, db, kv } from 'sdk';
import { eq } from 'sdk/db';
import { users } from '../schema.js';
import { ADMIN_IDS, CHANNEL } from './config.js';

export function isAdmin(tgId) { return ADMIN_IDS.includes(Number(tgId)); }

export async function ensureUser(tgId, user) {
  let u = await db.select().from(users).where(eq(users.tgId, tgId)).get();
  if (!u) {
    await db.insert(users).values({
      tgId,
      name: user?.first_name ?? null,
      username: user?.username ?? null,
    }).run();
    u = await db.select().from(users).where(eq(users.tgId, tgId)).get();
  }
  return u;
}

export async function getUser(tgId) {
  return db.select().from(users).where(eq(users.tgId, tgId)).get();
}

export async function isMember(tgId) {
  try {
    const m = await api.getChatMember({ chat_id: CHANNEL, user_id: tgId });
    return ['member', 'administrator', 'creator'].includes(m.status);
  } catch {
    return false;
  }
}

// Asosiy menyu — inline keyboard
export function mainKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '💰 Omonat qo\'yish', callback_data: 'dep' },
        { text: '🛒 Xarid', callback_data: 'shop' },
      ],
      [
        { text: '💎 Balansim', callback_data: 'bal' },
        { text: '📊 Tarix', callback_data: 'hist' },
      ],
    ],
  };
}

// Adminlarga so'rov xabari + tasdiqlash tugmalari
export async function notifyAdmins(orderId, text) {
  let sent = 0;
  for (const id of ADMIN_IDS) {
    try {
      await api.sendMessage({
        chat_id: id,
        text,
        reply_markup: {
          inline_keyboard: [[
            { text: "✅ BERILDI", callback_data: `adm_ok_${orderId}` },
            { text: "❌ RAD", callback_data: `adm_no_${orderId}` },
          ]],
        },
      });
      sent++;
    } catch { /* admin botni bloklagan bo'lishi mumkin */ }
  }
  return sent;
}

export async function setFlow(tgId, flow) {
  if (flow) await kv.set(`flow:${tgId}`, flow);
  else await kv.delete(`flow:${tgId}`);
}
export async function getFlow(tgId) {
  return kv.get(`flow:${tgId}`);
}
