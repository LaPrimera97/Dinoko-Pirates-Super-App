import * as FileSystem from 'expo-file-system/legacy';
import { apiFetch, refreshAccessToken, API_BASE_URL, ApiError } from './client';
import type { MerchOrder, ShippingRate } from './merch';

export type AdminVariant = { id: string; label: string; stock: number };

export type AdminProduct = {
  id: string;
  name: string;
  description: string | null;
  price_cents: number;
  image_url: string | null;
  is_active: boolean;
  variants: AdminVariant[];
};

export type AdminMerchOrder = MerchOrder & { customer_username: string | null };

export type ProductInput = {
  name: string;
  description: string | null;
  price_cents: number;
  image_url: string | null;
  variants: { label: string; stock: number }[];
};

export type ProductPatch = {
  name?: string;
  description?: string | null;
  price_cents?: number;
  image_url?: string | null;
  is_active?: boolean;
};

export type RateInput = { method: 'paxi' | 'postnet'; label: string; price_cents: number };
export type RatePatch = { label?: string; price_cents?: number; is_active?: boolean };

export async function getAdminProducts(token: string): Promise<AdminProduct[]> {
  return apiFetch<AdminProduct[]>('/admin/merch/products', { token });
}

export async function createProduct(token: string, input: ProductInput): Promise<AdminProduct> {
  return apiFetch<AdminProduct>('/admin/merch/products', { method: 'POST', token, body: input });
}

export async function updateProduct(token: string, id: string, patch: ProductPatch): Promise<AdminProduct> {
  return apiFetch<AdminProduct>(`/admin/merch/products/${id}`, { method: 'PATCH', token, body: patch });
}

export async function addVariant(
  token: string,
  productId: string,
  input: { label: string; stock: number }
): Promise<AdminProduct> {
  return apiFetch<AdminProduct>(`/admin/merch/products/${productId}/variants`, {
    method: 'POST',
    token,
    body: input,
  });
}

export async function updateVariant(
  token: string,
  variantId: string,
  patch: { label?: string; stock?: number }
): Promise<AdminVariant> {
  return apiFetch<AdminVariant>(`/admin/merch/variants/${variantId}`, { method: 'PATCH', token, body: patch });
}

export type ProductImageFile = { uri: string; name: string; mimeType: string };

export async function uploadProductImage(
  token: string,
  productId: string,
  image: ProductImageFile
): Promise<AdminProduct> {
  const doUpload = (accessToken: string) =>
    FileSystem.uploadAsync(`${API_BASE_URL}/admin/merch/products/${productId}/image`, image.uri, {
      httpMethod: 'PUT',
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: 'file',
      mimeType: image.mimeType,
      headers: { Authorization: `Bearer ${accessToken}` },
    });

  let result = await doUpload(token);
  if (result.status === 401) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      result = await doUpload(newToken);
    }
  }

  let data: any = null;
  try {
    data = result.body ? JSON.parse(result.body) : null;
  } catch {
    data = null;
  }

  if (result.status < 200 || result.status >= 300) {
    const message =
      typeof data?.detail === 'string'
        ? data.detail
        : result.status === 413
        ? 'That photo is too large to upload.'
        : result.status === 429
        ? 'Too many attempts. Please wait a moment and try again.'
        : 'Could not upload the photo. Please try again.';
    throw new ApiError(message, result.status);
  }

  if (!data?.id) {
    throw new ApiError('Unexpected response from the server. Please try again.', result.status);
  }
  return data as AdminProduct;
}

export async function removeProductImage(token: string, productId: string): Promise<AdminProduct> {
  return apiFetch<AdminProduct>(`/admin/merch/products/${productId}/image`, { method: 'DELETE', token });
}

export async function getAdminShippingRates(token: string): Promise<ShippingRate[]> {
  return apiFetch<ShippingRate[]>('/admin/merch/shipping-rates', { token });
}

export async function createShippingRate(token: string, input: RateInput): Promise<ShippingRate> {
  return apiFetch<ShippingRate>('/admin/merch/shipping-rates', { method: 'POST', token, body: input });
}

export async function updateShippingRate(token: string, id: string, patch: RatePatch): Promise<ShippingRate> {
  return apiFetch<ShippingRate>(`/admin/merch/shipping-rates/${id}`, { method: 'PATCH', token, body: patch });
}

export async function getAdminOrders(token: string, status?: string): Promise<AdminMerchOrder[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiFetch<AdminMerchOrder[]>(`/admin/merch/orders${query}`, { token });
}

export async function updateOrderStatus(
  token: string,
  orderId: string,
  status: 'packed' | 'shipped' | 'delivered',
  trackingNumber?: string | null
): Promise<AdminMerchOrder> {
  const body: { status: string; tracking_number?: string | null } = { status };
  if (trackingNumber !== undefined) body.tracking_number = trackingNumber;
  return apiFetch<AdminMerchOrder>(`/admin/merch/orders/${orderId}`, { method: 'PATCH', token, body });
}

export async function refundOrder(token: string, orderId: string): Promise<AdminMerchOrder> {
  return apiFetch<AdminMerchOrder>(`/admin/merch/orders/${orderId}/refund`, { method: 'POST', token });
}
