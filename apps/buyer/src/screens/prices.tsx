import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, LayoutAnimation, Pressable, ScrollView, Text, View } from 'react-native';
import { AppText, Button, Chip, Icon, Surface, haptic, theme } from '@makhzan/mobile-core';
import { BackButton } from '../components/BackButton';
import { LineChart } from '../components/LineChart';
import { Page } from '../components/Page';
import { Segments } from '../components/Segments';
import { COMMODITIES, changeOf, dayLabel, series, statsOf, type Commodity, type PriceCategory, type Range } from '../data/prices';
import { money } from '../data/sample';
import { useT } from '../state/i18n';
import { useCurrency } from '../state/prefs';

const DISPLAY = theme.fonts.display;
const TABULAR = { fontVariant: ['tabular-nums' as const] };
const UP = theme.colors.leaf;
const DOWN = theme.colors.danger;

/** Catalogue product a commodity maps to, for the quote button. */
const PRODUCT_FOR: Record<string, string> = {
  'basmati-1121': 'rice-1121',
  sindhri: 'mango-sindhri',
  chilli: 'chilli-whole',
  kinnow: 'kinnow',
};

const smooth = () => LayoutAnimation.configureNext(LayoutAnimation.create(260, 'easeInEaseOut', 'opacity'));

export function ChangePill({ value, compact }: { value: number; compact?: boolean }) {
  const up = value >= 0;
  const flat = Math.abs(value) < 0.3;
  const tone = flat ? theme.colors.textMuted : up ? UP : DOWN;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: compact ? 8 : 10, height: compact ? 22 : 26, borderRadius: 13, backgroundColor: flat ? '#ECEBE2' : up ? '#E4F0E8' : theme.colors.dangerSoft }}>
      <Text style={{ fontSize: compact ? 9 : 10, color: tone }}>{flat ? '■' : up ? '▲' : '▼'}</Text>
      <AppText variant="caption" style={{ color: tone, fontWeight: '800', fontSize: compact ? 11 : 12, ...TABULAR }}>
        {Math.abs(value).toFixed(1)}%
      </AppText>
    </View>
  );
}

function LiveDot() {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <View style={{ width: 12, height: 12, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: UP, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.8] }) }] }} />
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: UP }} />
    </View>
  );
}

/** Three-way split bar of rising / steady / falling commodities. */
function MoodBar({ up, flat, down }: { up: number; flat: number; down: number }) {
  const [g] = useState(() => new Animated.Value(0));
  useEffect(() => {
    g.setValue(0);
    Animated.timing(g, { toValue: 1, duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [g, up, flat, down]);
  const seg = (n: number, color: string) => (
    <Animated.View style={{ flexGrow: g.interpolate({ inputRange: [0, 1], outputRange: [0.001, Math.max(n, 0.001)] }), flexBasis: 0, backgroundColor: color, borderRadius: 5 }} />
  );
  return <View style={{ flexDirection: 'row', height: 10, gap: 4 }}>{seg(up, '#7FD6A0')}{seg(flat, '#B9C7BE')}{seg(down, '#F29D8F')}</View>;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, padding: 12, borderRadius: 18, backgroundColor: '#F6F4EC', gap: 2 }}>
      <AppText variant="caption" muted style={{ fontWeight: '700' }}>{label}</AppText>
      <AppText style={{ fontFamily: DISPLAY, fontSize: 18, lineHeight: 24, ...TABULAR }}>{value}</AppText>
    </View>
  );
}

/** Opened card body: interactive chart, a readout that follows the finger, stats and a quote button. */
function Expanded({ c, data, range, onQuote }: { c: Commodity; data: number[]; range: Range; onQuote: () => void }) {
  const t = useT();
  const [w, setW] = useState(0);
  const [idx, setIdx] = useState<number | null>(null);
  const stats = useMemo(() => statsOf(data), [data]);
  const change = changeOf(c, range);
  const color = change >= 0 ? UP : DOWN;
  const shown = idx !== null ? data[idx]! : c.price;

  return (
    <View style={{ gap: 14, paddingTop: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <AppText style={{ fontFamily: DISPLAY, fontSize: 34, lineHeight: 40, color: theme.colors.primary, ...TABULAR }}>{money(shown)}</AppText>
          <AppText variant="caption" muted>{idx !== null ? dayLabel(idx, range) : `${t('pb.perMt')} · ${t('pb.updated')}`}</AppText>
        </View>
        <ChangePill value={change} />
      </View>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 ? <LineChart data={data} width={w} height={170} color={color} interactive onScrub={setIdx} /> : <View style={{ height: 170 }} />}
      </View>
      <AppText variant="caption" muted center>{t('pb.drag')}</AppText>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat label={t('pb.high')} value={money(stats.high)} />
        <Stat label={t('pb.low')} value={money(stats.low)} />
        <Stat label={t('pb.avg')} value={money(stats.avg)} />
      </View>
      <Button title={t('pb.request')} onPress={onQuote} />
    </View>
  );
}

function CommodityCard({ c, data, range, open, onToggle, onQuote, index }: { c: Commodity; data: number[]; range: Range; open: boolean; onToggle: () => void; onQuote: () => void; index: number }) {
  const change = changeOf(c, range);
  const color = change >= 0 ? UP : DOWN;
  return (
    <Surface style={{ padding: 14, gap: 4 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${c.label}, ${money(c.price)} per tonne`}
        onPress={() => {
          haptic.select();
          smooth();
          onToggle();
        }}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.75 : 1 })}
      >
        <View style={{ width: 50, height: 50, borderRadius: 16, backgroundColor: c.tint, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 26 }}>{c.emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <AppText style={{ fontFamily: DISPLAY, fontSize: 17, lineHeight: 22 }} numberOfLines={1}>{c.label}</AppText>
          <AppText variant="caption" muted numberOfLines={1}>{c.grade}</AppText>
        </View>
        {!open ? <LineChart data={data} width={64} height={34} color={color} area={false} strokeWidth={2} delay={150 + index * 70} /> : null}
        <View style={{ alignItems: 'flex-end', gap: 4, minWidth: 78 }}>
          <AppText style={{ fontFamily: DISPLAY, fontSize: 18, lineHeight: 22, ...TABULAR }}>{money(c.price)}</AppText>
          <ChangePill value={change} compact />
        </View>
      </Pressable>
      {open ? <Expanded c={c} data={data} range={range} onQuote={onQuote} /> : null}
    </Surface>
  );
}

export default function PricesScreen() {
  const currency = useCurrency();
  const t = useT();
  const router = useRouter();
  const [range, setRange] = useState<Range>(7);
  const [cat, setCat] = useState<'All' | PriceCategory>('All');
  const [open, setOpen] = useState<string | null>('basmati-1121');

  const data = useMemo(() => Object.fromEntries(COMMODITIES.map((c) => [c.id, series(c, range)])) as Record<string, number[]>, [range]);
  const list = COMMODITIES.filter((c) => cat === 'All' || c.category === cat);

  const mood = useMemo(() => {
    let up = 0, flat = 0, down = 0;
    for (const c of COMMODITIES) {
      const v = changeOf(c, range);
      if (Math.abs(v) < 0.3) flat++;
      else if (v > 0) up++;
      else down++;
    }
    return { up, flat, down };
  }, [range]);
  const best = useMemo(() => [...COMMODITIES].sort((a, b) => changeOf(b, range) - changeOf(a, range))[0]!, [range]);

  const quote = (c: Commodity) => {
    const id = PRODUCT_FOR[c.id];
    if (id) router.push({ pathname: '/request-quote' as never, params: { id } });
    else router.push('/explore' as never);
  };

  const cats: ('All' | PriceCategory)[] = ['All', 'Rice', 'Fruit', 'Spices', 'Citrus'];

  return (
    <Page bottomSpace={48}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <BackButton />
        <View style={{ flex: 1 }}>
          <AppText accessibilityRole="header" style={{ fontFamily: DISPLAY, fontSize: 30, lineHeight: 36 }}>{t('pb.title')}</AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <LiveDot />
            <AppText variant="caption" muted numberOfLines={1} style={{ flex: 1 }}>{t('pb.updated')}</AppText>
          </View>
        </View>
      </View>

      <Segments
        value={String(range) as '7' | '30' | '90'}
        onChange={(v) => {
          smooth();
          setRange(Number(v) as Range);
        }}
        tabs={[
          { id: '7', label: t('pb.d7') },
          { id: '30', label: t('pb.d30') },
          { id: '90', label: t('pb.d90') },
        ]}
      />

      <Surface dark style={{ padding: 20, gap: 14, overflow: 'hidden', borderRadius: 30 }}>
        <View style={{ position: 'absolute', right: -50, top: -60, width: 200, height: 200, borderRadius: 100, backgroundColor: theme.colors.primaryRaised }} />
        <AppText variant="caption" style={{ color: theme.colors.accent, fontWeight: '800', letterSpacing: 1.4 }}>{t('pb.mood').toUpperCase()}</AppText>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
          <Text style={{ fontFamily: DISPLAY, fontSize: 56, lineHeight: 60, color: '#fff', ...TABULAR }}>{mood.up}</Text>
          <AppText style={{ fontFamily: DISPLAY, fontSize: 18, lineHeight: 22, color: theme.colors.onDark, paddingBottom: 8, flex: 1 }}>
            / {COMMODITIES.length} {t('pb.up').toLowerCase()}
          </AppText>
          <View style={{ alignItems: 'flex-end', paddingBottom: 6 }}>
            <AppText variant="caption" style={{ color: theme.colors.onDark }} numberOfLines={1}>{best.emoji} {best.label}</AppText>
            <AppText variant="caption" style={{ color: '#7FD6A0', fontWeight: '800' }}>▲ {changeOf(best, range).toFixed(1)}%</AppText>
          </View>
        </View>
        <MoodBar up={mood.up} flat={mood.flat} down={mood.down} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {[
            [t('pb.up'), mood.up, '#7FD6A0'],
            [t('pb.flat'), mood.flat, '#B9C7BE'],
            [t('pb.down'), mood.down, '#F29D8F'],
          ].map(([label, n, dot]) => (
            <View key={String(label)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: String(dot) }} />
              <AppText variant="caption" style={{ color: theme.colors.onDark }}>{String(label)} · {String(n)}</AppText>
            </View>
          ))}
        </View>
      </Surface>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
        {cats.map((c) => (
          <Chip key={c} label={c === 'All' ? t('pb.all') : t(`crop.${c}` as 'crop.Rice')} tone="green" selected={cat === c} onPress={() => { smooth(); setCat(c); }} />
        ))}
      </ScrollView>

      {list.length === 0 ? (
        <AppText muted center>{t('pb.empty')}</AppText>
      ) : (
        list.map((c, i) => (
          <CommodityCard
            key={c.id}
            c={c}
            data={data[c.id]!}
            range={range}
            index={i}
            open={open === c.id}
            onToggle={() => setOpen(open === c.id ? null : c.id)}
            onQuote={() => quote(c)}
          />
        ))
      )}

      <AppText variant="caption" muted center>{t('pb.note', { c: currency })}</AppText>
    </Page>
  );
}
