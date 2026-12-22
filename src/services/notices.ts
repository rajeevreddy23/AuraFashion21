/** What happened on this account, for the bell and the notifications page. */
import { useMemo } from 'react';
import { boutiqueNotices, noticesFor } from '@/smart/orders';
import { useApp } from '@/store/useApp';
import { useShop } from '@/store/useShop';
import { useCustomOrders } from './customOrders';

export function useNotices() {
  const role = useApp((s) => s.role);
  const txns = useApp((s) => s.txns);
  const tryOnAt = useApp((s) => (s.tryOn.resultUri ? s.tryOn.resultAt : undefined));
  const custom = useCustomOrders((s) => s.list);
  const bought = useCustomOrders((s) => s.bought);
  const plan = useShop((s) => s.plan);
  const readAt = useShop((s) => s.readAt);
  const items = useMemo(() => (role === 'boutique' ? boutiqueNotices(custom) : noticesFor({ custom, bought, txns, tryOnAt, plan })), [role, custom, bought, txns, tryOnAt, plan]);
  return { items, readAt, unread: items.filter((n) => n.at > readAt).length };
}
