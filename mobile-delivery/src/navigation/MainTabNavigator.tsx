import React from 'react';
import { View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Feather';
import { DashboardScreen } from '../screens/DashboardScreen';
import { DeliveriesStackNavigator } from './DeliveriesStackNavigator';
import { CodSummaryScreen } from '../screens/CodSummaryScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { colors } from '../config/theme';
import type { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();

const ICONS: Record<keyof MainTabParamList, string> = {
  Dashboard: 'home',
  Deliveries: 'package',
  CodSummary: 'credit-card',
  Profile: 'user',
};

export function MainTabNavigator() {
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.navy,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginTop: 2 },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 62 + Math.max(insets.bottom, 6),
          paddingBottom: Math.max(insets.bottom, 6),
          paddingTop: 6,
        },
        tabBarIcon: ({ focused, color }) => (
          <View
            style={{
              backgroundColor: focused ? colors.primaryLight : 'transparent',
              paddingHorizontal: 14,
              paddingVertical: 4,
              borderRadius: 999,
            }}
          >
            <Icon name={ICONS[route.name]} size={19} color={color} />
          </View>
        ),
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Deliveries" component={DeliveriesStackNavigator} options={{ title: 'Deliveries' }} />
      <Tab.Screen name="CodSummary" component={CodSummaryScreen} options={{ title: 'COD' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
