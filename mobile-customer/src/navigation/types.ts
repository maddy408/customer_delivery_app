import type { NavigatorScreenParams } from '@react-navigation/native';

export type MainTabParamList = {
  Home: undefined;
  Shop:
    | {
        categoryId?: number;
        categorySlug?: string;
        subcategoryId?: number;
        brandId?: string;
        search?: string;
        section?: string;
        wishlist?: boolean;
      }
    | undefined;
  Orders: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Main: NavigatorScreenParams<MainTabParamList>;
  Login: { redirectTo?: keyof RootStackParamList } | undefined;
  Register: undefined;
  ProductDetail: { id: number };
  Wishlist: undefined;
  Cart: undefined;
  Checkout: undefined;
  PaymentSuccess: { orderId: number };
  PaymentFailed: { orderId: number; reason?: string };
  OrderDetail: { id: number };
  AddressForm: { addressId?: number };
  Policy: { slug: string; title?: string };
  Notifications: undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
