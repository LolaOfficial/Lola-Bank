import { table, integer, text } from 'sdk/db';
import { sql } from 'sdk/db';

// Foydalanuvchilar — depositStars: bankdagi omonat Stars balansi, olmos: ichki valyuta
export const users = table('users', {
  id:           integer('id').primaryKey({ autoIncrement: true }),
  tgId:         integer('tg_id').unique(),
  name:         text('name'),
  username:     text('username'),
  depositStars: integer('deposit_stars').notNull().default(0),
  olmos:        integer('olmos').notNull().default(0),
  isAdmin:      integer('is_admin', { mode: 'boolean' }).notNull().default(false),
  created:      integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

// Omonatlar — har bir qo'yilgan summa alohida yoziladi (chargeId — refund uchun)
export const deposits = table('deposits', {
  id:         integer('id').primaryKey({ autoIncrement: true }),
  userId:     integer('user_id').notNull(),
  amount:     integer('amount').notNull(),        // Stars
  termMonths: integer('term_months').notNull(),   // 1/3/6/12
  chargeId:   text('charge_id'),                  // telegram_payment_charge_id — refund uchun
  startTs:    integer('start_ts').notNull(),      // unix seconds
  endTs:      integer('end_ts').notNull(),        // unix seconds — muddat pishiği
  status:     text('status').notNull().default('active'), // active | matured | withdrawn
  created:    integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

// Xarid so'rovlar — premium/sovg'a admin tasdiqlaydi, olmos avtomatik
export const orders = table('orders', {
  id:         integer('id').primaryKey({ autoIncrement: true }),
  userId:     integer('user_id').notNull(),
  kind:       text('kind').notNull(),             // premium | gift | olmos
  item:       text('item').notNull(),             // '1','3','6','12' oy | sovg'a id | olmos paketi id
  label:      text('label'),                      // ko'rinadigan nom
  stars:      integer('stars').notNull(),         // to'langan Stars
  chargeId:   text('charge_id'),
  status:     text('status').notNull().default('pending'), // pending | done | rejected
  ts:         integer('ts').notNull(),
  resolvedTs: integer('resolved_ts'),
  created:    integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});
