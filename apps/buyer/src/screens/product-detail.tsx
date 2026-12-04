import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppText,
  Avatar,
  Chip,
  FadeInUp,
  FloatingBar,
  Icon,
  ProductArt,
  Surface,
  StateView,
  theme,
  useStartConversation, PressableScale } from '@makhzan/mobile-core';
import { BackButton } from '../components/BackButton';
import { SaveButton } from '../components/SaveButton';
import { money, useProductById, useProducts, type Product } from '../data/sample';
import { useCurrency } from '../state/prefs';

const HERO = 360;

function Detail({ p, others }: { p: Product; others: Product[] }) {
  useCurrency();
  const startChat = useStartConversation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [scrollY] = useState(() => new Animated.Value(0));

  const message = () =>
    startChat.mutate(p.supplierId, {
      onSuccess: (c) => router.push({ pathname: '/messages' as never, params: { c: c.id } }),
    });
  const specs = [
    { icon: 'box' as const, k: 'Minimum order', v: `${p.moq} MT` },
    { icon: 'time' as const, k: 'Lead time', v: p.leadTime },
    { icon: 'pin' as const, k: 'Origin', v: p.origin },
    { icon: 'doc' as const, k: 'Packaging', v: p.packaging },
  ];
  const similar = others.filter((x) => x.id !== p.id).slice(0, 3);

  const heroY = scrollY.interpolate({ inputRange: [-200, 0, HERO], outputRange: [-100, 0, HERO * 0.45], extrapolate: 'clamp' });
  const heroScale = scrollY.interpolate({ inputRange: [-200, 0], outputRange: [1.6, 1], extrapolate: 'clamp' });
  const barOpacity = scrollY.interpolate({ inputRange: [HERO - 170, HERO - 100], outputRange: [0, 1], extrapolate: 'clamp' });

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      {/* Parallax hero */}
      <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: HERO, transform: [{ translateY: heroY }, { scale: heroScale }] }}>
        <ProductArt kind={p.kind} />
      </Animated.View>

      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        contentContainerStyle={{ paddingTop: HERO - 36, paddingBottom: 150 }}
      >
        <View style={{ borderTopLeftRadius: 34, borderTopRightRadius: 34, backgroundColor: theme.colors.background, padding: 20, gap: 16 }}>
          <View style={{ alignSelf: 'center', width: 44, height: 4, borderRadius: 2, backgroundColor: '#D9DDD3' }} />

          <FadeInUp>
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Chip label={p.category} tone="gold" />
                <Chip label={p.verified ? 'Verified supplier' : 'Available now'} tone="green" />
              </View>
              <AppText accessibilityRole="header" style={{ fontFamily: theme.fonts.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.5 }}>{p.name}</AppText>
            </View>
          </FadeInUp>

          <FadeInUp index={1}>
            <Surface dark style={{ padding: 20, gap: 2, overflow: 'hidden', borderRadius: 30 }}>
              <View style={{ position: 'absolute', right: -40, top: -50, width: 190, height: 190, borderRadius: 95, backgroundColor: theme.colors.primaryRaised }} />
              <AppText variant="caption" style={{ color: '#A9C9B8', fontWeight: '700', letterSpacing: 1.2 }}>INDICATIVE PRICE</AppText>
              <AppText style={{ fontFamily: theme.fonts.display, fontSize: 40, lineHeight: 46, color: '#fff' }}>
                {money(p.priceFrom)}–{money(p.priceTo)}
              </AppText>
              <AppText variant="caption" style={{ color: theme.colors.onDark }}>per metric ton · final price in your quotation</AppText>
            </Surface>
          </FadeInUp>

          <FadeInUp index={2}>
            <Surface onPress={message} accessibilityLabel={`Open chat with ${p.supplier}`} style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Avatar initials={p.initials} size={52} />
                <View style={{ flex: 1 }}>
                  <AppText variant="label" style={{ fontSize: 16 }}>{p.supplier}</AppText>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Icon name="shield" size={14} filled color={theme.colors.leaf} />
                    <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '600' }}>{p.verified ? 'Verified · ' : ''}{p.city}, Pakistan</AppText>
                  </View>
                </View>
                <Icon name="next" size={22} color={theme.colors.textMuted} />
              </View>
            </Surface>
          </FadeInUp>

          <FadeInUp index={3}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {specs.map((s) => (
                <View key={s.k} style={{ width: '48%', flexGrow: 1, padding: 14, borderRadius: 24, backgroundColor: '#fff', gap: 8 }}>
                  <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={s.icon} size={19} color={theme.colors.primary} />
                  </View>
                  <View>
                    <AppText variant="caption" muted>{s.k}</AppText>
                    <AppText variant="label" style={{ fontSize: 16 }}>{s.v}</AppText>
                  </View>
                </View>
              ))}
            </View>
          </FadeInUp>

          <FadeInUp index={5}>
            <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, marginBottom: 8 }} accessibilityRole="header">About this product</AppText>
            <AppText muted>
              {p.description || `${p.name} from ${p.origin}, packed in ${p.packaging}.`}
            </AppText>
          </FadeInUp>

          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22 }} accessibilityRole="header">You may also like</AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 12, paddingBottom: 8 }}>
            {similar.map((s) => (
              <Surface key={s.id} onPress={() => router.replace(`/product/${s.id}` as never)} accessibilityLabel={s.name} style={{ width: 170, padding: 8 }}>
                <View style={{ height: 110, borderRadius: 20, overflow: 'hidden' }}>
                  <ProductArt kind={s.kind} />
                </View>
                <View style={{ padding: 6 }}>
                  <AppText variant="label" numberOfLines={1}>{s.name.split(',')[0]}</AppText>
                  <AppText style={{ fontFamily: theme.fonts.display, fontSize: 18, color: theme.colors.primary }}>{money(s.priceFrom)}</AppText>
                </View>
              </Surface>
            ))}
          </ScrollView>
        </View>
      </Animated.ScrollView>

      {/* Top bar: fades in a solid backdrop and the title once the hero scrolls away */}
      <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: theme.colors.background, opacity: barOpacity }} />
        <BackButton glass />
        <Animated.View style={{ flex: 1, opacity: barOpacity }}>
          <AppText variant="label" numberOfLines={1} center>{p.name.split(',')[0]}</AppText>
        </Animated.View>
        <View style={{ width: 92, height: 46 }}>
          <PressableScale accessibilityRole="button" accessibilityLabel="Share product" style={{ position: 'absolute', left: 0, top: 0, width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="share" size={20} color={theme.colors.primary} />
          </PressableScale>
          <SaveButton style={{ top: 0, right: 0 }} />
        </View>
      </View>

      <FloatingBar>
        <View style={{ paddingLeft: 12 }}>
          <AppText variant="caption" muted>From</AppText>
          <AppText style={{ fontFamily: theme.fonts.display, fontSize: 22, lineHeight: 26, color: theme.colors.primary }}>{money(p.priceFrom)}</AppText>
        </View>
        <PressableScale accessibilityRole="button" accessibilityLabel="Message supplier" onPress={message} style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="chat" size={24} color={theme.colors.primary} />
        </PressableScale>
        <PressableScale accessibilityRole="button" onPress={() => router.push({ pathname: '/request-quote' as never, params: { id: p.id } })} style={{ flex: 1, height: 56, borderRadius: 28, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}>
          <AppText style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Request quote</AppText>
          <Icon name="next" size={20} color="#fff" />
        </PressableScale>
      </FloatingBar>
    </View>
  );
}

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const found = useProductById(id);
  const all = useProducts();
  if (found.data) return <Detail p={found.data} others={all.data} />;
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background, justifyContent: 'center' }}>
      <StateView
        icon="search"
        title={found.isError ? 'Product not available' : 'Loading product'}
        message={found.isError ? 'It may have been removed or is no longer listed.' : 'Fetching the latest details.'}
      />
    </View>
  );
}
