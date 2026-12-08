import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as notificationsApi from '../api/notifications';
import { useAuth } from '../store/AuthContext';
import { EmptyState, ErrorBanner, LoadingView } from '../components/common';
import { getApiErrorMessage } from '../api/client';
import { colors } from '../config/theme';
import { formatDateTime } from '../utils/formatters';
import type { RootStackParamList } from '../navigation/types';
import type { NotificationItem } from '../api/notifications';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Notifications'>;

export function NotificationsScreen() {
  const navigation = useNavigation<Nav>();
  const { isLoggedIn } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    isRefresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const res = await notificationsApi.fetchNotifications();
      setItems(res.items);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load notifications.'));
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (isLoggedIn) load();
      else setLoading(false);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isLoggedIn]),
  );

  async function handlePress(item: NotificationItem) {
    if (!item.is_read) {
      setItems(prev => prev.map(n => (n.id === item.id ? { ...n, is_read: true } : n)));
      await notificationsApi.markNotificationRead(item.id).catch(() => {});
    }
    if (item.reference_type === 'ORDER' && item.reference_id) {
      navigation.navigate('OrderDetail', { id: item.reference_id });
    }
  }

  async function handleMarkAllRead() {
    setItems(prev => prev.map(n => ({ ...n, is_read: true })));
    await notificationsApi.markAllNotificationsRead().catch(() => {});
  }

  if (!isLoggedIn) {
    return (
      <SafeAreaView style={styles.safe}>
        <EmptyState title="Log in to see notifications" subtitle="Order updates and alerts will appear here." />
        <Pressable style={styles.loginBtn} onPress={() => navigation.navigate('Login', { redirectTo: 'Notifications' })}>
          <Text style={styles.loginBtnText}>Log In</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingView />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {error ? <ErrorBanner message={error} /> : null}
      {items.some(n => !n.is_read) && (
        <Text style={styles.markAllRead} onPress={handleMarkAllRead}>
          Mark all as read
        </Text>
      )}
      <FlatList
        data={items}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={items.length === 0 ? styles.emptyContainer : styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[colors.primary]} />}
        renderItem={({ item }) => (
          <Pressable style={[styles.card, !item.is_read && styles.cardUnread]} onPress={() => handlePress(item)}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              {!item.is_read && <View style={styles.unreadDot} />}
            </View>
            <Text style={styles.cardBody}>{item.body}</Text>
            <Text style={styles.cardDate}>{formatDateTime(item.created_at)}</Text>
          </Pressable>
        )}
        ListEmptyComponent={<EmptyState title="No notifications yet" />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  markAllRead: { textAlign: 'right', fontSize: 12, fontWeight: '700', color: colors.primary, paddingHorizontal: 16, paddingTop: 12 },
  list: { padding: 16 },
  emptyContainer: { flexGrow: 1 },
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  cardUnread: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 13, fontWeight: '700', color: colors.text, flex: 1 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginLeft: 8 },
  cardBody: { fontSize: 12, color: colors.textMuted, marginTop: 4 },
  cardDate: { fontSize: 11, color: colors.textMuted, marginTop: 6 },
  loginBtn: { marginHorizontal: 24, marginBottom: 40, backgroundColor: colors.primary, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  loginBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
