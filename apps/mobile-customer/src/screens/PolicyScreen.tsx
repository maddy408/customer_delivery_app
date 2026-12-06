import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { fetchPage } from '../api/catalog';
import { getApiErrorMessage } from '../api/client';
import { ErrorBanner, LoadingView } from '../components/common';
import { colors } from '../config/theme';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Policy'>;
type PolicyRoute = RouteProp<RootStackParamList, 'Policy'>;

export function PolicyScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<PolicyRoute>();
  const [content, setContent] = useState<{ title: string; content: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    navigation.setOptions({ title: params.title ?? 'Policy' });
    setLoading(true);
    fetchPage(params.slug)
      .then(page => setContent(page))
      .catch(err => setError(getApiErrorMessage(err, 'This page could not be found.')))
      .finally(() => setLoading(false));
  }, [navigation, params.slug, params.title]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <LoadingView />
      </SafeAreaView>
    );
  }

  if (!content) {
    return (
      <SafeAreaView style={styles.safe}>
        <ErrorBanner message={error ?? 'Page not found.'} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>{content.title}</Text>
        <Text style={styles.body}>{content.content}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: 20 },
  title: { fontSize: 20, fontWeight: '800', color: colors.text, marginBottom: 16 },
  body: { fontSize: 13, color: colors.textMuted, lineHeight: 21 },
});
