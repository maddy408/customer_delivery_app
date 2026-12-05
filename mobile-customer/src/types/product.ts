export interface ProductSummary {
  id: number;
  name: string;
  short_name: string | null;
  slug: string;
  product_code: string | null;
  is_active: number;
  is_ecommerce_enabled: number;
  is_featured: number;
  is_trending: number;
  is_deal: number;
  show_discount: number;
  short_description: string | null;
  brand_id: number | null;
  brand_name: string | null;
  category_id: number | null;
  category_ids: number[];
  primary_image: string | null;
  min_price: string | number | null;
  max_price: string | number | null;
  mrp: string | number | null;
  variant_count: number;
  total_stock: number;
  avg_rating: number | null;
  review_count: number;
}

export interface VariantAttributeValue {
  attribute_id: number;
  attribute_name: string;
  value_id: number;
  value: string;
  color_hex: string | null;
}

export interface ProductVariant {
  id: number;
  product_id: number;
  sku: string;
  barcode: string | null;
  mrp: string;
  retail_price: string;
  wholesale_price: string | null;
  customer_price: string | null;
  is_default: number;
  status: string;
  on_hand: number | string;
  reserved: number | string;
  available: number | string;
  low_stock_threshold: number | null;
  attribute_values: VariantAttributeValue[];
  images: Array<{ id: number; image_path: string; is_primary: number }>;
  size_label?: string | null;
  color_name?: string | null;
  design_name?: string | null;
}

export interface ProductReview {
  id: number;
  rating: number;
  title: string | null;
  comment: string;
  customer_name: string;
  helpful_count: number;
  created_at: string;
}

export interface ProductDetail extends ProductSummary {
  bullet_points: string[];
  images: Array<{ id: number; image_path: string; is_primary: number }>;
  specifications: Array<{ name: string; value: string }>;
  categories: Array<{ id: number; name: string; slug: string; is_primary: number }>;
  subcategories: Array<{ id: number; name: string; slug: string }>;
  variants: ProductVariant[];
  reviews: ProductReview[];
  review_summary: {
    total_reviews: number;
    average_rating: number;
    rating_breakdown: Record<string, number>;
  };
}

export interface ProductListResponse {
  items: ProductSummary[];
  total: number;
  page: number;
  limit: number;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  image_path?: string | null;
}

export interface Subcategory {
  id: number;
  name: string;
  slug: string;
  category_ids: number[];
}

export interface Banner {
  id: number;
  position: string;
  image_path: string;
  link_url: string | null;
  is_active: number;
}

export interface HomeSection {
  id: number;
  type: string;
  section_key: string;
  item_limit: number;
  title: string;
  is_active: number;
}

export interface Coupon {
  id: number;
  code: string;
  name: string;
  description: string | null;
  discount_type: 'PERCENTAGE' | 'PERCENT' | 'FLAT';
  discount_value: string | number;
  min_order_amount?: string | number;
  max_discount_amount?: string | number | null;
}

export type SortOption = 'newest' | 'price_asc' | 'price_desc' | 'discount' | 'name_asc';
