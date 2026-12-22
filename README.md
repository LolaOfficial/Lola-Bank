# Lola Bank — Telegram Serverless bot

Stars omonat + Premium/sovg'a/olmos xarid bot'i. Telegram Serverless (tgcloud) da ishlaydi — server kerak emas.

## Tuzilma

- `tgcloud/handlers/message.js` — /start, kanal a'zoligi, omonat summasi, successful_payment
- `tgcloud/handlers/callback_query.js` — menyu, omonat muddatlari, balans, xarid katalogi, admin BERILDI/RAD
- `tgcloud/handlers/pre_checkout_query.js` — to'lov tasdig'i
- `tgcloud/lib/` — config (admin ID, kanal), shop (narxlar), helpers, payment
- `tgcloud/tasks/` — maturity (pishgan omonat), orderRemind (admin eslatma)
- `tgcloud/schema.js` — users, deposits, orders

## Ishga tushirish

1. @BotFather → @lolabankbot → **Serverless** yoqing → **CLI Access** token oling
2. `tgcloud/lib/config.js` → `ADMIN_IDS` ga o'z Telegram ID'ingizni yozing (@userinfobot)
3. `tgcloud/lib/config.js` → `CHANNEL = '@lolabank'` (kanal username'ingiz)
4. `tgcloud/lib/shop.js` → narxlarni o'zingiznikiga o'zgartiring
5. `npm install` (tgcloud CLI)
6. `npx tgcloud login` → tokenni kiriting
7. `npx tgcloud push` → kod deploy
8. `npx tgcloud migrate` → DB jadvallarni yaratadi

## Biznes qoidalar

- Omonat: 1/3/6/12 oy, muddat pishiğinde `refundStarPayment` bilan qaytariladi
- Premium/sovg'a: admin qo'lda beradi → chatda BERILDI/RAD
- Olmos: Bank'ning o'z valyutasi — to'lovdan keyin avtomatik qo'shiladi
- Barcha Stars to'lovlari bot egasi balansiga tushadi
