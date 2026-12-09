import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/Feather';
import { fetchPage } from '../api/catalog';
import { getApiErrorMessage } from '../api/client';
import { ErrorBanner, LoadingView } from '../components/common';
import { colors } from '../config/theme';
import { formatDate } from '../utils/formatters';
import type { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Policy'>;
type PolicyRoute = RouteProp<RootStackParamList, 'Policy'>;

const POLICY_TABS = [
  { slug: 'privacy-policy', title: 'Privacy Policy', icon: 'shield' },
  { slug: 'refund-policy', title: 'Refund Policy', icon: 'rotate-ccw' },
  { slug: 'terms-and-conditions', title: 'Terms & Conditions', icon: 'file-text' },
];

function policyIcon(slug: string): string {
  const s = slug.toLowerCase();
  if (s.includes('privacy')) return 'shield';
  if (s.includes('refund') || s.includes('return')) return 'rotate-ccw';
  if (s.includes('ship')) return 'truck';
  return 'file-text';
}

function cleanHtml(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

type Block =
  | { type: 'heading'; text: string }
  | { type: 'bullet'; text: string }
  | { type: 'paragraph'; text: string };

function parsePolicyBlocks(raw: string): Block[] {
  const text = cleanHtml(raw).replace(/\r\n/g, '\n');
  const lines = text.split('\n');
  const blocks: Block[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.startsWith('• ') || line.startsWith('- ') || line.startsWith('* ')) {
      blocks.push({ type: 'bullet', text: line.slice(2).trim() });
      continue;
    }

    const prevBlank = i === 0 || lines[i - 1].trim() === '';
    const nextLine = i + 1 < lines.length ? lines[i + 1].trim() : '';
    const looksLikeHeading =
      prevBlank &&
      line.length <= 52 &&
      !/[.!?]$/.test(line) &&
      nextLine.length > 0;

    if (looksLikeHeading) {
      blocks.push({ type: 'heading', text: line });
    } else {
      blocks.push({ type: 'paragraph', text: line });
    }
  }

  return blocks;
}

export function PolicyScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { params } = useRoute<PolicyRoute>();
  const [content, setContent] = useState<{ title: string; content: string; updated_at?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    navigation.setOptions({ title: params.title ?? 'Policy' });
    setLoading(true);
    setError(null);
    fetchPage(params.slug)
      .then(page => setContent(page))
      .catch(err => setError(getApiErrorMessage(err, 'This page could not be found.')))
      .finally(() => setLoading(false));
  }, [navigation, params.slug, params.title]);

  const blocks = useMemo(() => (content ? parsePolicyBlocks(content.content) : []), [content]);
  const iconName = policyIcon(params.slug);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['left', 'right', 'bottom']}>
        <LoadingView />
      </SafeAreaView>
    );
  }

  if (!content) {
    return (
      <SafeAreaView style={styles.safe} edges={['left', 'right', 'bottom']}>
        <View style={styles.errorWrap}>
          <ErrorBanner message={error ?? 'Page not found.'} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right', 'bottom']}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(28, insets.bottom + 16) }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <View style={styles.heroIconWrap}>
            <Icon name={iconName} size={24} color={colors.primary} />
          </View>
          <View style={styles.heroTextWrap}>
            <Text style={styles.title}>{content.title}</Text>
            {content.updated_at ? (
              <View style={styles.updatedPill}>
                <Icon name="clock" size={11} color={colors.primaryDark} />
                <Text style={styles.updatedText}>Updated {formatDate(content.updated_at)}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.contentCard}>
          {blocks.map((block, idx) => {
            if (block.type === 'heading') {
              return (
                <View key={idx} style={[styles.headingRow, idx === 0 && styles.headingRowFirst]}>
                  <View style={styles.headingAccent} />
                  <Text style={styles.headingText}>{block.text}</Text>
                </View>
              );
            }
            if (block.type === 'bullet') {
              return (
                <View key={idx} style={styles.bulletRow}>
                  <View style={styles.bulletDot} />
                  <Text style={styles.body}>{block.text}</Text>
                </View>
              );
            }
            return (
              <Text key={idx} style={styles.body}>
                {block.text}
              </Text>
            );
          })}
        </View>

        <View style={styles.switchCard}>
          <Text style={styles.switchTitle}>Other Policies</Text>
          <View style={styles.switchRow}>
            {POLICY_TABS.filter(t => t.slug !== params.slug).map(tab => (
              <Pressable
                key={tab.slug}
                style={styles.switchPill}
                onPress={() => navigation.replace('Policy', { slug: tab.slug, title: tab.title })}
              >
                <Icon name={tab.icon} size={13} color={colors.primary} />
                <Text style={styles.switchPillText}>{tab.title}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F6F4FA' },
  errorWrap: { padding: 16 },
  scroll: { padding: 14 },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#F3EEFA',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5DCF6',
  },
  heroIconWrap: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E5DCF6',
  },
  heroTextWrap: { flex: 1 },
  title: { fontSize: 20, fontWeight: '900', color: '#1E1B4B' },
  updatedPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
    marginTop: 6,
  },
  updatedText: { fontSize: 11, fontWeight: '700', color: colors.primaryDark },
  contentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 12,
  },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 6 },
  headingRowFirst: { marginTop: 2 },
  headingAccent: { width: 3.5, height: 16, borderRadius: 2, backgroundColor: colors.primary },
  headingText: { flex: 1, fontSize: 15, fontWeight: '800', color: '#1E1B4B' },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 8, paddingLeft: 4 },
  bulletDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginTop: 8 },
  body: { flex: 1, fontSize: 13.5, color: '#334155', lineHeight: 21, marginBottom: 8 },
  switchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  switchTitle: { fontSize: 13, fontWeight: '800', color: '#1E1B4B', marginBottom: 10 },
  switchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  switchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primaryTint,
    borderWidth: 1,
    borderColor: colors.primarySubtle,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  switchPillText: { fontSize: 12, fontWeight: '700', color: colors.primary },
});
