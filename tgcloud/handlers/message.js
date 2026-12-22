import { api } from 'sdk';
import { ensureUser, isMember, getFlow, setFlow, mainKeyboard } from '../lib/helpers.js';
import { handlePayment } from '../lib/payment.js';
import { CHANNEL_URL } from '../lib/config.js';

const WELCOME =
  '🏦 *Lola Bank*\n\n' +
  'Stars\'ingizni omonat qo\'ying, Premium/sovg\'a/olmos sotib oling.\n\n' +
  '1. Kanalga a\'zo bo\'ling\n' +
  '2. *Tekshirish* bosing\n' +
  '3. Bot ishga tushadi';

function joinKeyboard() {
  return {
    inline_keyboard: [
      [{ text: "📢 Kanalga a'zo bo'lish", url: CHANNEL_URL }],
      [{ text: '✅ Tekshirish', callback_data: 'check' }],
    ],
  };
}

async function sendMenu(chatId) {
  await api.sendMessage({
    chat_id: chatId,
    text: '🏦 *Lola Bank* — asosiy menyu',
    parse_mode: 'Markdown',
    reply_markup: mainKeyboard(),
  });
}

export default async function (message) {
  const chatId = message.chat.id;
  const tgId = message.from?.id;
  if (!tgId) return;

  const text = String(message.text ?? '').trim();

  // Yulduz to'lovi muvaffaqiyatli — successful_payment message ichida keladi
  if (message.successful_payment) {
    await handlePayment(message);
    return;
  }

  // /start — a'zolik tekshiruvi
  if (text.startsWith('/start')) {
    await ensureUser(tgId, message.from);
    if (!(await isMember(tgId))) {
      await api.sendMessage({ chat_id: chatId, text: WELCOME, parse_mode: 'Markdown', reply_markup: joinKeyboard() });
      return;
    }
    await sendMenu(chatId);
    return;
  }

  // Omonat summasi kutilmoqda — foydalanuvchi raqam yuborgan bo'lishi kerak
  const flow = await getFlow(tgId);
  if (flow?.step === 'dep_amount') {
    const amount = Number(text);
    if (!Number.isInteger(amount) || amount < 1 || amount > 100000) {
      await api.sendMessage({ chat_id: chatId, text: '⚠️ To\'g\'ri Stars summa kiriting (1–100000).' });
      return;
    }
    const term = flow.term;
    await setFlow(tgId, null);
    // Invoice — payload: dep:<muddat>:< summa>
    await api.sendInvoice({
      chat_id: chatId,
      title: `Omonat — ${term} oy`,
      description: `${amount} ⭐ ${term} oylik omonatga qo'yiladi. Muddat pishiğinde yechib olasiz.`,
      payload: `dep:${term}:${amount}`,
      currency: 'XTR',
      prices: [{ label: `${amount} Stars omonat`, amount }],
    });
    return;
  }

  // Boshqa matnlar — menyuni eslatish
  if (text.startsWith('/')) return; // noma'lum buyruqlar
  await api.sendMessage({ chat_id: chatId, text: 'Menyu uchun /start yozing.' });
}
