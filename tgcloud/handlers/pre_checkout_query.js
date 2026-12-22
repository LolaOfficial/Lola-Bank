// To'lov tasdiqlash — handler PreCheckoutQuery obyektini oladi
import { api } from 'sdk';

export default async function (query) {
  await api.answerPreCheckoutQuery({ pre_checkout_query_id: query.id, ok: true });
}
