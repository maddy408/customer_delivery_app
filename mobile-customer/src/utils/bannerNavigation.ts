import { Linking } from 'react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import type { Banner } from '../types/product';

type Nav = NativeStackNavigationProp<RootStackParamList>;

/**
 * Resolves a banner's admin-configured target (target_link, target_type, target_id, target_url)
 * into a native navigation action or external URL, matching apps/storefront's banner routing.
 */
export function resolveBannerDestination(banner?: Banner | null): string | null {
  if (!banner) return null;
  const targetType = banner.target_type || 'NONE';
  if (targetType === 'NONE' && !banner.target_url && !banner.target_link && !banner.link_url) {
    return banner.cta_text ? '/products' : null;
  }
  if (banner.target_link) return banner.target_link;
  if (targetType === 'EXTERNAL_URL' && banner.target_url) return banner.target_url;
  if (banner.target_url) return banner.target_url;
  if (banner.link_url) return banner.link_url;
  if (targetType === 'CATEGORY' && banner.target_id) return `/products?category_id=${banner.target_id}`;
  if (targetType === 'PRODUCT' && banner.target_id) return `/products/${banner.target_id}`;
  if (targetType === 'SUBCATEGORY' && banner.target_id) return `/products?subcategory_id=${banner.target_id}`;
  if (targetType === 'BRAND' && banner.target_id) return `/products?brand_id=${banner.target_id}`;
  return '/products';
}

export function navigateToBannerDestination(navigation: Nav, banner?: Banner | null): void {
  const dest = resolveBannerDestination(banner);
  if (!dest) return;

  if (/^https?:\/\//i.test(dest)) {
    Linking.openURL(dest).catch(() => {});
    return;
  }

  const [pathPart, queryPart = ''] = dest.split('?');
  const params = new URLSearchParams(queryPart);

  const productMatch = pathPart.match(/^\/products\/(\d+)/);
  if (productMatch) {
    navigation.navigate('ProductDetail', { id: Number(productMatch[1]) });
    return;
  }

  const categorySlugMatch = pathPart.match(/^\/category\/([^/]+)/);
  if (categorySlugMatch) {
    navigation.navigate('Main', {
      screen: 'Shop',
      params: { categorySlug: decodeURIComponent(categorySlugMatch[1]) },
    });
    return;
  }

  const categoryId = params.get('category_id');
  const subcategoryId = params.get('subcategory_id');
  const brandId = params.get('brand_id');
  const section = params.get('section');
  const search = params.get('search');
  const categorySlug = params.get('category_slug');

  navigation.navigate('Main', {
    screen: 'Shop',
    params: {
      categoryId: categoryId ? Number(categoryId) : undefined,
      categorySlug: categorySlug || undefined,
      subcategoryId: subcategoryId ? Number(subcategoryId) : undefined,
      brandId: brandId || undefined,
      section: section || undefined,
      search: search || undefined,
    },
  });
}
