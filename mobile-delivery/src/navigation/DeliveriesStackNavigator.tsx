import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { DeliveriesListScreen } from '../screens/DeliveriesListScreen';
import { DeliveryDetailScreen } from '../screens/DeliveryDetailScreen';
import { colors } from '../config/theme';
import type { DeliveriesStackParamList } from './types';

const Stack = createNativeStackNavigator<DeliveriesStackParamList>();

export function DeliveriesStackNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.navy },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '800', fontSize: 17 },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="DeliveriesList" component={DeliveriesListScreen} options={{ title: 'My Deliveries' }} />
      <Stack.Screen name="DeliveryDetail" component={DeliveryDetailScreen} options={{ title: 'Delivery Details' }} />
    </Stack.Navigator>
  );
}
