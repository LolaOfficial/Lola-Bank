// Xarid katalogi — narxlar Stars (XTR). Kerak bo'lsa o'zgartiring.

// Premium tariflari: oy → Stars narxi
export const PREMIUM_PLANS = [
  { id: '1',  months: 1,  stars: 100,  label: '1 oylik Premium' },
  { id: '3',  months: 3,  stars: 250,  label: '3 oylik Premium' },
  { id: '6',  months: 6,  stars: 450,  label: '6 oylik Premium' },
  { id: '12', months: 12, stars: 800,  label: '12 oylik Premium' },
];

// Olmos paketlari — to'lovdan keyin avtomatik credited (admin shart emas)
export const OLMOS_PACKS = [
  { id: 'o100',  olmos: 100,  stars: 50,  label: '100 Olmos' },
  { id: 'o500',  olmos: 500,  stars: 200, label: '500 Olmos' },
  { id: 'o1500', olmos: 1500, stars: 500, label: '1500 Olmos' },
];

// Sovg'alar — admin qo'lda yuboradi (Telegram sovg'asi nomi bilan)
// TODO: haqiqiy sovg'a ro'yxatini shu yerga kiriting
export const GIFTS = [
  { id: 'g1', name: 'Rose',       stars: 100, label: '🌹 Rose sovg\'asi' },
  { id: 'g2', name: 'Heart',      stars: 150, label: '❤️ Heart sovg\'asi' },
  { id: 'g3', name: 'Cake',       stars: 300, label: '🎂 Cake sovg\'asi' },
  { id: 'g4', name: 'Diamond',    stars: 500, label: '💎 Diamond sovg\'asi' },
];

export function premiumPlan(id) { return PREMIUM_PLANS.find((p) => p.id === String(id)) || null; }
export function olmosPack(id)   { return OLMOS_PACKS.find((p) => p.id === String(id)) || null; }
export function giftItem(id)    { return GIFTS.find((g) => g.id === String(id)) || null; }
