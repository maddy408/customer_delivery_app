import { api } from './client';
import type { Banner, Category, Coupon, HomeSection, ProductDetail, ProductListResponse, ProductSummary, SortOption, Subcategory } from '../types/product';

export interface ProductQueryParams {
  page?: number;
  limit?: number;
  section?: string;
  offer_id?: number;
  category_id?: number;
  category_slug?: string;
  subcategory_id?: number;
  brand_id?: string;
  sort?: SortOption;
  search?: string;
  min_price?: number;
  max_price?: number;
  rating_min?: number;
  discount_min?: number;
  in_stock?: 0 | 1;
  new_arrival?: 0 | 1;
  include_facets?: 0 | 1;
}

export async function fetchProducts(params: ProductQueryParams): Promise<ProductListResponse> {
  const res = await api.get<ProductListResponse>('/products', {
    params: { channel: 'ecommerce', is_active: 1, limit: 30, ...params },
  });
  return res.data;
}

export async function fetchProductDetail(idOrSlug: string | number): Promise<ProductDetail> {
  const res = await api.get<{ product: ProductDetail }>(`/products/${idOrSlug}`);
  return res.data.product;
}

export async function logProductView(productId: number, sessionId: string): Promise<void> {
  await api.post(`/products/${productId}/view`, { session_id: sessionId }).catch(() => {});
}

export async function fetchRecentlyViewed(ids: number[], limit = 10): Promise<ProductDetail[] | { items: unknown[] }> {
  const res = await api.get('/products/recently-viewed', { params: { ids: ids.join(','), limit } });
  return res.data;
}

export async function fetchRecentlyViewedBySession(sessionId?: string, limit = 12): Promise<ProductSummary[]> {
  const res = await api.get<{ items?: ProductSummary[]; data?: ProductSummary[] }>('/products/recently-viewed', {
    params: { limit, ...(sessionId ? { session_id: sessionId } : {}) },
  });
  return res.data.items ?? res.data.data ?? [];
}

export async function submitReview(
  productId: number,
  input: { rating: number; title?: string; comment: string; customer_name: string; customer_email: string },
) {
  const res = await api.post(`/products/${productId}/reviews`, input);
  return res.data;
}

export async function markReviewHelpful(reviewId: number): Promise<{ helpful_count: number }> {
  const res = await api.post(`/reviews/${reviewId}/helpful`);
  return res.data;
}

export async function notifyStockAlert(
  productId: number,
  input: { variant_id?: number | null; email?: string; phone?: string },
): Promise<void> {
  await api.post(`/products/${productId}/notify-stock`, input);
}

export async function fetchCategories(): Promise<Category[]> {
  const res = await api.get<{ categories: Category[] }>('/categories');
  return res.data.categories;
}

export async function fetchSubcategories(): Promise<Subcategory[]> {
  const res = await api.get<{ subcategories: Subcategory[] }>('/subcategories');
  return res.data.subcategories;
}

export async function fetchBanners(position: string): Promise<Banner[]> {
  const res = await api.get<{ banners: Banner[] }>('/banners', { params: { position, is_active: 1 } });
  return (res.data.banners ?? []).filter(b => b.is_active === 1);
}

export async function fetchHomeSections(): Promise<HomeSection[]> {
  const res = await api.get<{ sections: HomeSection[] } | HomeSection[]>('/home-sections');
  return Array.isArray(res.data) ? res.data : res.data.sections ?? [];
}

export async function fetchAvailableCoupons(): Promise<Coupon[]> {
  const res = await api.get<{ coupons: Coupon[] }>('/coupons/available');
  return res.data.coupons;
}

export async function fetchStoreSettings() {
  const res = await api.get('/settings/store');
  return res.data.settings;
}

export async function fetchDeliverySettings() {
  const res = await api.get('/settings/delivery');
  return res.data.delivery_settings;
}

export async function fetchPincodeServiceability(pincode: string, productId?: number) {
  const res = await api.get('/delivery/check-pincode', { params: { pincode, product_id: productId } });
  return res.data;
}

export async function fetchPage(slug: string): Promise<{ title: string; content: string; updated_at: string }> {
  const res = await api.get<{ page: { title: string; content: string; updated_at: string } }>(`/pages/${slug}`);
  return res.data.page;
}

const productImageCache: Record<number, string> = {};

/** Fetch and cache primary_image paths for a list of product IDs (used by Orders & Order Detail). */
export async function fetchProductImagesMap(productIds: number[]): Promise<Record<number, string>> {
  const uniqueIds = Array.from(new Set(productIds.filter(id => Number.isFinite(id) && id > 0)));
  const missing = uniqueIds.filter(id => productImageCache[id] === undefined);

  await Promise.all(
    missing.map(async id => {
      try {
        const detail = await fetchProductDetail(id);
        const img = detail.primary_image || detail.images?.[0]?.image_path || '';
        productImageCache[id] = img;
      } catch {
        productImageCache[id] = '';
      }
    }),
  );

  const out: Record<number, string> = {};
  for (const id of uniqueIds) {
    if (productImageCache[id]) out[id] = productImageCache[id];
  }
  return out;
}
