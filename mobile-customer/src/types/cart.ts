export interface CartItem {
  id: number;
  cart_item_id: number;
  variant_id: number;
  product_id: number;
  name: string;
  sku: string | null;
  brand: string | null;
  image: string | null;
  quantity: number;
  price: string | number;
  mrp: string | number;
  line_total: string | number;
  available: number;
  purchasable: boolean;
}

export interface Cart {
  items: CartItem[];
  subtotal: string;
  item_count: number;
}

export interface WishlistItem {
  wishlist_id: number;
  product_id: number;
  created_at: string;
  name: string;
  slug: string;
  product_code: string | null;
  is_active: number;
  brand_name: string | null;
  primary_image: string | null;
  min_price: string | number | null;
  max_price: string | number | null;
  mrp: string | number | null;
}

export interface WishlistResponse {
  items: WishlistItem[];
  product_ids: number[];
}
