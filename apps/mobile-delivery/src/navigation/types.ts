import type { NavigatorScreenParams } from '@react-navigation/native';

export type DeliveriesStackParamList = {
  DeliveriesList: undefined;
  DeliveryDetail: { id: number };
};

export type MainTabParamList = {
  Dashboard: undefined;
  Deliveries: NavigatorScreenParams<DeliveriesStackParamList>;
  CodSummary: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Login: undefined;
  Main: NavigatorScreenParams<MainTabParamList>;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
