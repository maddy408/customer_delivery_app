import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as catalogApi from '../api/catalog';
import { getApiErrorMessage, resolveImageUrl } from '../api/client';
import { useAuth } from '../store/AuthContext';
import { useCart } from '../store/CartContext';
import { useWishlist } from '../store/WishlistContext';
import { getOrCreateSessionId } from '../utils/storage';
import Icon from 'react-native-vector-icons/Feather';
import { AppButton, ErrorBanner, LoadingView, QuantityStepper, StarRating } from '../components/common';
import { NavySilkHeader } from '../components/NavySilkHeader';
import { colors } from '../config/theme';
import { calcDiscountPercent, formatCurrency, formatDateTime, variantLabel } from '../utils/formatters';
import type { RootStackParamList } from '../navigation/types';
import type { ProductDetail, ProductVariant } from '../types/product';

type Nav = NativeStackNavigationProp<RootStackParamList, 'ProductDetail'>;
type DetailRoute = RouteProp<RootStackParamList, 'ProductDetail'>;

export function ProductDetailScreen() {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<DetailRoute>();
  const { width } = useWindowDimensions();
  const { isLoggedIn, customer } = useAuth();
  const { addItem } = useCart();
  const { isWishlisted, toggle } = useWishlist();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeVariantId, setActiveVariantId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [policyExpanded, setPolicyExpanded] = useState(false);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState(false);

  const [pincode, setPincode] = useState('');
  const [pincodeChecking, setPincodeChecking] = useState(false);
  const [pincodeResult, setPincodeResult] = useState<{ serviceable?: boolean; message?: string; estimated_days?: number; delivery_charge?: number } | null>(null);
  const [helpfulIds, setHelpfulIds] = useState<Record<number, number>>({});
  const [notifyContact, setNotifyContact] = useState('');
  const [notifySubmitting, setNotifySubmitting] = useState(false);
  const [notifyDone, setNotifyDone] = useState(false);
  const [notifyErr, setNotifyErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await catalogApi.fetchProductDetail(params.id);
      setProduct(data);
      setActiveVariantId(data.variants.find(v => v.is_default)?.id ?? data.variants[0]?.id ?? null);
      const sessionId = await getOrCreateSessionId();
      catalogApi.logProductView(data.id, sessionId);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load this product.'));
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useFocusEffect(
    useCallback(() => {
      load();
      setQuantity(1);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [params.id]),
  );

  const activeVariant: ProductVariant | undefined = useMemo(
    () => product?.variants.find(v => v.id === activeVariantId),
    [product, activeVariantId],
  );

  async function handleCheckPincode() {
    if (!product || !/^\d{6}$/.test(pincode.trim())) {
      setPincodeResult({ serviceable: false, message: 'Enter a valid 6-digit pincode.' });
      return;
    }
    setPincodeChecking(true);
    try {
      const res = await catalogApi.fetchPincodeServiceability(pincode.trim(), product.id);
      setPincodeResult(res);
    } catch (err) {
      setPincodeResult({ serviceable: false, message: getApiErrorMessage(err, 'Could not check pincode.') });
    } finally {
      setPincodeChecking(false);
    }
  }

  async function handleHelpful(reviewId: number) {
    try {
      const res = await catalogApi.markReviewHelpful(reviewId);
      setHelpfulIds(prev => ({ ...prev, [reviewId]: res.helpful_count }));
    } catch {
      // ignore
    }
  }

  async function handleNotifyStock() {
    if (!product) return;
    const trimmed = notifyContact.trim();
    const isEmail = trimmed.includes('@');
    const email = isEmail ? trimmed : customer?.email ?? undefined;
    const phone = !isEmail && trimmed ? trimmed : customer?.phone ?? undefined;
    if (!email && !phone) {
      setNotifyErr('Enter your phone number or email to get notified.');
      return;
    }
    setNotifyErr(null);
    setNotifySubmitting(true);
    try {
      await catalogApi.notifyStockAlert(product.id, {
        variant_id: activeVariant?.id ?? undefined,
        email,
        phone,
      });
      setNotifyDone(true);
    } catch (err) {
      setNotifyErr(getApiErrorMessage(err, 'Could not set stock alert right now.'));
    } finally {
      setNotifySubmitting(false);
    }
  }

  async function handleAddToCart() {
    if (!activeVariant || !product) return;
    setAddError(null);
    setAddingToCart(true);
    try {
      await addItem(activeVariant.id, product.id, quantity);
    } catch (err) {
      setAddError(getApiErrorMessage(err, 'Could not add to cart.'));
    } finally {
      setAddingToCart(false);
    }
  }

  async function handleBuyNow() {
    if (!activeVariant || !product) return;
    setAddError(null);
    setAddingToCart(true);
    try {
      await addItem(activeVariant.id, product.id, quantity);
      navigation.navigate('Checkout');
    } catch (err) {
      setAddError(getApiErrorMessage(err, 'Could not proceed to checkout.'));
    } finally {
      setAddingToCart(false);
    }
  }

  async function handleSubmitReview() {
    if (!product) return;
    if (!isLoggedIn) {
      navigation.navigate('Login');
      return;
    }
    if (!reviewComment.trim()) {
      setReviewError('Please write a short review.');
      return;
    }
    setReviewError(null);
    setReviewSubmitting(true);
    try {
      await catalogApi.submitReview(product.id, {
        rating: reviewRating,
        comment: reviewComment.trim(),
        customer_name: customer?.name ?? 'Customer',
        customer_email: customer?.email ?? '',
      });
      setReviewSuccess(true);
      setReviewComment('');
      load();
    } catch (err) {
      setReviewError(getApiErrorMessage(err, 'Could not submit your review.'));
    } finally {
      setReviewSubmitting(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.safe}>
        <NavySilkHeader slim onBack={() => navigation.goBack()} title="Product Details" />
        <LoadingView />
      </View>
    );
  }

  if (!product) {
    return (
      <View style={styles.safe}>
        <NavySilkHeader slim onBack={() => navigation.goBack()} title="Product Details" />
        <ErrorBanner message={error ?? 'Product not found.'} />
      </View>
    );
  }

  const retailPrice = Number(activeVariant?.retail_price ?? product.min_price ?? 0);
  const mrp = Number(activeVariant?.mrp ?? product.mrp ?? retailPrice);
  const discount = product.show_discount ? calcDiscountPercent(mrp, retailPrice) : 0;
  const stock = Number(activeVariant?.available ?? 0);
  const isOutOfStock = product.variants.length === 0 || stock <= 0;
  const images = (activeVariant?.images.length ? activeVariant.images : product.images).map(img => img.image_path);
  const wishlisted = isWishlisted(product.id);

  return (
    <View style={styles.safe}>
      <NavySilkHeader
        slim
        onBack={() => navigation.goBack()}
        title={product.name}
        rightContent={
          <Pressable onPress={() => toggle(product.id)} hitSlop={8} style={styles.headerHeartBtn}>
            <Icon name="heart" size={18} color={wishlisted ? colors.gold : '#FFFFFF'} />
          </Pressable>
        }
      />
      <ScrollView>
        <FlatList
          data={images}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(uri, idx) => `${uri}-${idx}`}
          renderItem={({ item }) => (
            <View style={[styles.heroImgBox, { width, height: Math.min(width * 0.82, 320) }]}>
              <Image source={{ uri: resolveImageUrl(item) }} style={styles.heroImg} resizeMode="contain" />
            </View>
          )}
          ListEmptyComponent={<View style={[{ width, height: 280 }, styles.imagePlaceholder]} />}
        />

        <View style={styles.content}>
          <View style={styles.titleRow}>
            <Text style={styles.name}>{product.name}</Text>
            <Pressable onPress={() => toggle(product.id)} hitSlop={10}>
              <Text style={styles.wishlistIcon}>{wishlisted ? '♥' : '♡'}</Text>
            </Pressable>
          </View>
          {product.brand_name ? <Text style={styles.brand}>{product.brand_name}</Text> : null}

          {product.review_count > 0 && (
            <View style={styles.ratingRow}>
              <StarRating rating={product.avg_rating ?? 0} />
              <Text style={styles.ratingText}>
                {product.avg_rating?.toFixed(1)} ({product.review_count} reviews)
              </Text>
            </View>
          )}

          <View style={styles.priceRow}>
            <Text style={styles.price}>{formatCurrency(retailPrice)}</Text>
            {mrp > retailPrice ? <Text style={styles.mrp}>{formatCurrency(mrp)}</Text> : null}
            {discount > 0 ? (
              <View style={styles.discountPill}>
                <Text style={styles.discount}>{discount}% OFF</Text>
              </View>
            ) : null}
          </View>

          {product.variants.length > 1 && (
            <View style={styles.variantSection}>
              <Text style={styles.sectionLabel}>Select Option</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {product.variants.map(variant => (
                  <Pressable
                    key={variant.id}
                    style={[styles.variantChip, activeVariantId === variant.id && styles.variantChipActive]}
                    onPress={() => setActiveVariantId(variant.id)}
                  >
                    <Text style={[styles.variantChipText, activeVariantId === variant.id && styles.variantChipTextActive]}>
                      {variantLabel(variant)}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}

          {addError ? <ErrorBanner message={addError} /> : null}

          <View style={styles.actionRow}>
            <QuantityStepper value={quantity} onChange={setQuantity} max={Math.max(1, stock)} />
            <AppButton
              label={isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
              variant="gold"
              onPress={handleAddToCart}
              disabled={isOutOfStock}
              loading={addingToCart}
              style={styles.addToCartFlex}
            />
          </View>

          {!isOutOfStock ? (
            <AppButton
              label="Buy Now"
              variant="navy"
              onPress={handleBuyNow}
              disabled={addingToCart}
              style={styles.buyNowBtn}
            />
          ) : null}

          <View style={styles.trustGrid}>
            <View style={styles.trustCard}>
              <Icon name="feather" size={16} color={colors.success} />
              <Text style={styles.trustLabel}>Fresh &{'\n'}Natural</Text>
            </View>
            <View style={styles.trustCard}>
              <Icon name="shield" size={16} color={colors.primary} />
              <Text style={styles.trustLabel}>Quality{'\n'}Checked</Text>
            </View>
            <View style={styles.trustCard}>
              <Icon name="award" size={16} color={colors.goldDark} />
              <Text style={styles.trustLabel}>Best{'\n'}Quality</Text>
            </View>
          </View>

          {isOutOfStock ? (
            <View style={styles.notifyBox}>
              <Text style={styles.sectionLabel}>Notify Me When Back in Stock</Text>
              {notifyDone ? (
                <Text style={styles.notifyOk}>You're subscribed! We'll notify you as soon as this item is restocked.</Text>
              ) : (
                <>
                  {!customer?.email && !customer?.phone ? (
                    <TextInput
                      style={styles.pincodeInput}
                      placeholder="Phone number or email"
                      placeholderTextColor={colors.textMuted}
                      value={notifyContact}
                      onChangeText={setNotifyContact}
                    />
                  ) : null}
                  {notifyErr ? <ErrorBanner message={notifyErr} /> : null}
                  <AppButton
                    label="Notify Me"
                    variant="outline"
                    loading={notifySubmitting}
                    onPress={handleNotifyStock}
                    style={{ marginTop: 8 }}
                  />
                </>
              )}
            </View>
          ) : null}

          <View style={styles.pincodeBox}>
            <Text style={styles.sectionLabel}>Check Delivery Availability</Text>
            <View style={styles.pincodeRow}>
              <TextInput
                style={styles.pincodeInput}
                placeholder="Enter 6-digit pincode"
                placeholderTextColor={colors.textMuted}
                value={pincode}
                onChangeText={setPincode}
                keyboardType="number-pad"
                maxLength={6}
              />
              <AppButton label="Check" variant="outline" loading={pincodeChecking} onPress={handleCheckPincode} style={styles.pincodeBtn} />
            </View>
            {pincodeResult ? (
              <Text style={[styles.pincodeMsg, pincodeResult.serviceable ? styles.pincodeOk : styles.pincodeErr]}>
                {pincodeResult.message ||
                  (pincodeResult.serviceable
                    ? `Deliverable${pincodeResult.estimated_days ? ` in ${pincodeResult.estimated_days} days` : ''}`
                    : 'Not serviceable at this pincode')}
              </Text>
            ) : null}
          </View>

          {product.short_description ? (
            <View style={styles.block}>
              <Text style={styles.sectionLabel}>Description</Text>
              <Text style={styles.description}>{product.short_description}</Text>
            </View>
          ) : null}

          {product.bullet_points?.length > 0 && (
            <View style={styles.block}>
              {product.bullet_points.map((point, idx) => (
                <Text key={idx} style={styles.bullet}>
                  • {point}
                </Text>
              ))}
            </View>
          )}

          {product.specifications?.length > 0 && (
            <View style={styles.block}>
              <Text style={styles.sectionLabel}>Specifications</Text>
              <View style={styles.specBox}>
                {product.specifications.map((spec, idx) => (
                  <View key={idx} style={[styles.specRow, idx < product.specifications.length - 1 && styles.specBorder]}>
                    <Text style={styles.specName}>{spec.name}</Text>
                    <Text style={styles.specVal}>{spec.value}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          <PolicySummary expanded={policyExpanded} onToggle={() => setPolicyExpanded(prev => !prev)} onReadFull={slug => navigation.navigate('Policy', { slug })} />

          <View style={styles.block}>
            <Text style={styles.sectionLabel}>Reviews ({product.reviews.length})</Text>
            {product.reviews.length === 0 ? (
              <Text style={styles.noReviews}>No reviews yet. Be the first to review this product.</Text>
            ) : (
              product.reviews.map(review => (
                <View key={review.id} style={styles.reviewCard}>
                  <View style={styles.reviewHeader}>
                    <Text style={styles.reviewAuthor}>{review.customer_name}</Text>
                    <StarRating rating={review.rating} size={12} />
                  </View>
                  {review.title ? <Text style={styles.reviewTitle}>{review.title}</Text> : null}
                  <Text style={styles.reviewComment}>{review.comment}</Text>
                  <View style={styles.reviewFooter}>
                    <Text style={styles.reviewDate}>{formatDateTime(review.created_at)}</Text>
                    <Pressable onPress={() => handleHelpful(review.id)}>
                      <Text style={styles.helpfulBtn}>
                        👍 Helpful ({helpfulIds[review.id] ?? review.helpful_count ?? 0})
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}

            <View style={styles.reviewForm}>
              <Text style={styles.sectionLabel}>Write a Review</Text>
              {reviewError ? <ErrorBanner message={reviewError} /> : null}
              {reviewSuccess ? <Text style={styles.reviewSuccessText}>Thanks for your review!</Text> : null}
              <View style={styles.ratingPicker}>
                {[1, 2, 3, 4, 5].map(n => (
                  <Text key={n} onPress={() => setReviewRating(n)} style={styles.ratingStar}>
                    {n <= reviewRating ? '★' : '☆'}
                  </Text>
                ))}
              </View>
              <TextInput
                style={styles.reviewInput}
                placeholder={isLoggedIn ? 'Share your experience…' : 'Log in to write a review'}
                placeholderTextColor={colors.textMuted}
                value={reviewComment}
                onChangeText={setReviewComment}
                editable={isLoggedIn}
                multiline
              />
              <AppButton
                label={isLoggedIn ? 'Submit Review' : 'Log In to Review'}
                variant="outline"
                onPress={handleSubmitReview}
                loading={reviewSubmitting}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function PolicySummary({
  expanded,
  onToggle,
  onReadFull,
}: {
  expanded: boolean;
  onToggle: () => void;
  onReadFull: (slug: string) => void;
}) {
  return (
    <View style={styles.policyBox}>
      <Text style={styles.policyTitle}>Return & Refund Policy</Text>
      <Text style={styles.policyText} numberOfLines={expanded ? undefined : 2}>
        Items can be returned within the eligible window if unused and in original packaging. Refunds are processed
        to the original payment method after inspection.
      </Text>
      <Text style={styles.policyReadMore} onPress={onToggle}>
        {expanded ? 'Show less' : 'Read more'}
      </Text>
      {expanded && (
        <View style={styles.policyLinks}>
          <Text style={styles.policyLink} onPress={() => onReadFull('return-policy')}>
            Full Return Policy
          </Text>
          <Text style={styles.policyLink} onPress={() => onReadFull('refund-policy')}>
            Full Refund Policy
          </Text>
          <Text style={styles.policyLink} onPress={() => onReadFull('privacy-policy')}>
            Privacy Policy
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  headerHeartBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  heroImgBox: { backgroundColor: '#FFFFFF', padding: 14, alignItems: 'center', justifyContent: 'center' },
  heroImg: { width: '100%', height: '100%' },
  imagePlaceholder: { backgroundColor: colors.lightBlueCard },
  content: { padding: 16 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  name: { flex: 1, fontSize: 19, fontWeight: '800', color: colors.text },
  wishlistIcon: { fontSize: 24, color: colors.primary, marginLeft: 10 },
  brand: { fontSize: 13, color: colors.textMuted, marginTop: 4 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  ratingText: { fontSize: 12, color: colors.textMuted },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  price: { fontSize: 24, fontWeight: '800', color: colors.navy },
  mrp: { fontSize: 15, color: colors.textMuted, textDecorationLine: 'line-through' },
  discountPill: { backgroundColor: colors.gold, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  discount: { fontSize: 12, fontWeight: '800', color: colors.navy },
  variantSection: { marginTop: 18 },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 8 },
  variantChip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: colors.border, marginRight: 8, backgroundColor: colors.surface },
  variantChipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  variantChipText: { fontSize: 13, fontWeight: '600', color: colors.text },
  variantChipTextActive: { color: '#fff' },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 },
  addToCartFlex: { flex: 1 },
  buyNowBtn: { marginTop: 10 },
  trustGrid: {
    flexDirection: 'row',
    marginTop: 16,
    backgroundColor: colors.lightBlueCard,
    borderWidth: 1,
    borderColor: colors.lightBlueBorder,
    borderRadius: 14,
    paddingVertical: 12,
  },
  trustCard: { flex: 1, alignItems: 'center', gap: 5 },
  trustLabel: { fontSize: 11, fontWeight: '700', color: colors.navy, textAlign: 'center', lineHeight: 14 },
  block: { marginTop: 24 },
  description: { fontSize: 13, color: colors.textMuted, lineHeight: 20 },
  bullet: { fontSize: 13, color: colors.textMuted, marginBottom: 4 },
  policyBox: { marginTop: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14 },
  policyTitle: { fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 6 },
  policyText: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },
  policyReadMore: { fontSize: 12, fontWeight: '700', color: colors.primary, marginTop: 6 },
  policyLinks: { marginTop: 10, gap: 6 },
  policyLink: { fontSize: 12, color: colors.primary, textDecorationLine: 'underline' },
  noReviews: { fontSize: 13, color: colors.textMuted },
  reviewCard: { borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 12 },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewAuthor: { fontSize: 13, fontWeight: '700', color: colors.text },
  reviewTitle: { fontSize: 13, fontWeight: '600', color: colors.text, marginTop: 4 },
  reviewComment: { fontSize: 13, color: colors.textMuted, marginTop: 4 },
  reviewDate: { fontSize: 11, color: colors.textMuted, marginTop: 4 },
  reviewForm: { marginTop: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14 },
  reviewSuccessText: { fontSize: 12, color: colors.success, fontWeight: '700', marginBottom: 8 },
  ratingPicker: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  ratingStar: { fontSize: 22, color: '#f59e0b' },
  reviewInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, fontSize: 13, color: colors.text, minHeight: 70, textAlignVertical: 'top', marginBottom: 10 },
  pincodeBox: { marginTop: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14 },
  pincodeRow: { flexDirection: 'row', gap: 10 },
  pincodeInput: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, fontSize: 13, color: colors.text, backgroundColor: colors.primarySubtle },
  pincodeBtn: { paddingHorizontal: 16 },
  pincodeMsg: { marginTop: 8, fontSize: 12, fontWeight: '600' },
  pincodeOk: { color: colors.success },
  pincodeErr: { color: colors.danger },
  specBox: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: 'hidden' },
  specRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 12, gap: 12 },
  specBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  specName: { fontSize: 12, color: colors.textMuted, flex: 1 },
  specVal: { fontSize: 12, fontWeight: '700', color: colors.text, flex: 1, textAlign: 'right' },
  reviewFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  helpfulBtn: { fontSize: 11, fontWeight: '700', color: colors.primary },
  notifyBox: { marginTop: 14, backgroundColor: colors.primaryTint, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14 },
  notifyOk: { fontSize: 12, fontWeight: '700', color: colors.success },
});
