import { apiFetch } from './client';

export type ShopVariant = { id: string; label: string; in_stock: boolean };

export type ShopProduct = {
  id: string;
  name: string;
  description: string | null;
  price_cents: number;
  image_url: string | null;
  variants: ShopVariant[];
};

export type ShippingRate = {
  id: string;
  method: string;
  label: string;
  price_cents: number;
  is_active: boolean;
};

export type MerchOrderItem = {
  product_name: string;
  variant_label: string;
  unit_price_cents: number;
  quantity: number;
};

export type MerchOrder = {
  id: string;
  reference: string;
  short_ref: string;
  status: string;
  subtotal_cents: number;
  shipping_cents: number;
  total_cents: number;
  delivery_method: string;
  shipping_label: string;
  recipient_name: string;
  recipient_phone: string;
  delivery_area: string;
  collection_point: string;
  tracking_number: string | null;
  created_at: string;
  paid_at: string | null;
  items: MerchOrderItem[];
};

export type OrderInput = {
  items: { variant_id: string; quantity: number }[];
  shipping_rate_id: string;
  recipient_name: string;
  recipient_phone: string;
  delivery_area: string;
  collection_point: string;
};

const STATUS_LABELS: Record<string, string> = {
  pending_payment: 'Awaiting payment',
  paid: 'Paid',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  expired: 'Expired',
  needs_refund: 'Refund on its way',
  refund_pending: 'Refund on its way',
  refund_failed: 'Refund delayed',
  refunded: 'Refunded',
};

export function statusLabel(status: string): string {
  const known = STATUS_LABELS[status.toLowerCase()];
  if (known) return known;
  const spaced = status.replace(/_/g, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function isOrderPaid(status: string): boolean {
  return !['pending_payment', 'expired', 'cancelled'].includes(status.toLowerCase());
}

export async function getProducts(): Promise<ShopProduct[]> {
  return apiFetch<ShopProduct[]>('/merch/products');
}

export async function getShippingRates(): Promise<ShippingRate[]> {
  const rates = await apiFetch<ShippingRate[]>('/merch/shipping-rates');
  return rates.filter((r) => r.is_active);
}

export async function createOrder(
  token: string,
  input: OrderInput
): Promise<{ order: MerchOrder; payment_url: string }> {
  return apiFetch<{ order: MerchOrder; payment_url: string }>('/merch/orders', {
    method: 'POST',
    token,
    body: input,
  });
}

export async function getMyOrders(token: string): Promise<MerchOrder[]> {
  return apiFetch<MerchOrder[]>('/merch/orders', { token });
}

export async function verifyOrderPayment(token: string, orderId: string): Promise<MerchOrder> {
  return apiFetch<MerchOrder>(`/merch/orders/${orderId}/verify-payment`, { method: 'POST', token });
}
