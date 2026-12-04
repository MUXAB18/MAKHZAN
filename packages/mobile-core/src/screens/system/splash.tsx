import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { AppText, haptic } from '../../components/ui';
import { theme } from '../../theme';

/* eslint-disable @typescript-eslint/no-require-imports */
const MARK_BASE = require('../../../assets/splash/mark-base.png') as number;
const MARK_SWEEP = require('../../../assets/splash/mark-sweep.png') as number;
const MARK_EARS = require('../../../assets/splash/mark-ears.png') as number;
const A_LEAF = require('../../../assets/splash/a-leaf.png') as number;
const LETTERS = [
  require('../../../assets/splash/letter-0.png'),
  require('../../../assets/splash/letter-1-hole.png'),
  require('../../../assets/splash/letter-2.png'),
  require('../../../assets/splash/letter-3.png'),
  require('../../../assets/splash/letter-4.png'),
  require('../../../assets/splash/letter-5.png'),
  require('../../../assets/splash/letter-6.png'),
] as number[];
/* eslint-enable @typescript-eslint/no-require-imports */

// Geometry of the logo artwork in source pixels (origin = top-left of the logo block).
const SRC_W = 994;
const SRC_H = 740;
const MARK_BOX = { x: 153, y: 0, w: 767, h: 515 };
const WORD_Y = 559;
const WORD_H = 181;
const LETTER_BOX = [
  { x: 0, w: 199 },
  { x: 202, w: 145 },
  { x: 352, w: 137 },
  { x: 487, w: 130 },
  { x: 617, w: 121 },
  { x: 735, w: 127 },
  { x: 866, w: 129 },
];
// Wheat ears pivot where the stalk meets the swoosh; the leaf pivots at its tip, inside the "a".
const EARS_PIVOT = { x: 640, y: 205 };
const LEAF_BOX = { x: 50, y: 85, w: 64, h: 66 };
const GRAINS = [
  { x: 0.18, delay: 0, size: 6 },
  { x: 0.34, delay: 500, size: 4 },
  { x: 0.52, delay: 1100, size: 5 },
  { x: 0.7, delay: 300, size: 4 },
  { x: 0.86, delay: 800, size: 6 },
];
const TAGLINE = ["Pakistan's", 'harvest,', 'shipped', 'worldwide'];
const IVORY = '#FEFDF9';
const ease = Easing.out(Easing.cubic);

function loop(v: Animated.Value, duration: number) {
  return Animated.loop(
    Animated.sequence([
      Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]),
  );
}

/**
 * Launch sequence on brand ivory, every layer on the native driver:
 * soft blobs breathe behind -> the mark twists and springs in, a shine sweeps across it ->
 * "Makhzan" rises letter by letter -> a gold line and the tagline land -> the logo lifts and
 * dissolves into the app. About 2.5 seconds end to end.
 */
export function AnimatedSplash({ onDone }: { onDone: () => void }) {
  const { width } = useWindowDimensions();
  const sc = Math.min(width * 0.78, 330) / SRC_W;
  const W = SRC_W * sc;
  const H = SRC_H * sc;

  const [blobs] = useState(() => [new Animated.Value(0), new Animated.Value(0)]);
  const [intro] = useState(() => new Animated.Value(0));
  const [mark] = useState(() => new Animated.Value(0));
  const [shine] = useState(() => new Animated.Value(0));
  const [sweep] = useState(() => new Animated.Value(0));
  const [ears] = useState(() => new Animated.Value(0));
  const [sway] = useState(() => new Animated.Value(0));
  const [leaf] = useState(() => new Animated.Value(0));
  const [leafSway] = useState(() => new Animated.Value(0));
  const [letters] = useState(() => LETTERS.map(() => new Animated.Value(0)));
  const [line] = useState(() => new Animated.Value(0));
  const [words] = useState(() => TAGLINE.map(() => new Animated.Value(0)));
  const [out] = useState(() => new Animated.Value(0));
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const drift = [...blobs.map((b, i) => loop(b, 2600 + i * 700)), loop(sway, 900), loop(leafSway, 750)];
    drift.forEach((d) => d.start());
    const timers: ReturnType<typeof setTimeout>[] = [];

    Animated.sequence([
      Animated.timing(intro, { toValue: 1, duration: 200, easing: ease, useNativeDriver: true }),
      Animated.parallel([
        Animated.spring(mark, { toValue: 1, stiffness: 190, damping: 13, mass: 0.8, useNativeDriver: true }),
        // The gold swoosh draws across, then the wheat ears spring up and start to sway.
        Animated.sequence([
          Animated.delay(300),
          Animated.timing(sweep, { toValue: 1, duration: 520, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
          Animated.spring(ears, { toValue: 1, stiffness: 170, damping: 9, mass: 0.7, useNativeDriver: true }),
        ]),
        // The leaf in the "a" unfurls once the letter has landed.
        Animated.sequence([
          Animated.delay(620),
          Animated.spring(leaf, { toValue: 1, stiffness: 190, damping: 8, mass: 0.7, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.delay(220),
          Animated.timing(shine, { toValue: 1, duration: 450, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.delay(260),
          Animated.stagger(
            45,
            letters.map((l) => Animated.spring(l, { toValue: 1, stiffness: 280, damping: 15, mass: 0.7, useNativeDriver: true })),
          ),
        ]),
        Animated.sequence([
          Animated.delay(620),
          Animated.parallel([
            Animated.timing(line, { toValue: 1, duration: 280, easing: ease, useNativeDriver: true }),
            Animated.stagger(
              60,
              words.map((w) => Animated.timing(w, { toValue: 1, duration: 260, easing: ease, useNativeDriver: true })),
            ),
          ]),
        ]),
      ]),
      Animated.delay(320),
      Animated.timing(out, { toValue: 1, duration: 320, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
    ]).start(({ finished }) => finished && done.current());

    timers.push(setTimeout(() => haptic.land(), 260));
    timers.push(setTimeout(() => haptic.success(), 1100));
    return () => {
      drift.forEach((d) => d.stop());
      timers.forEach(clearTimeout);
    };
  }, [blobs, intro, mark, shine, sweep, ears, sway, leaf, leafSway, letters, line, words, out]);

  const m = MARK_BOX;
  const markStyle = useMemo(() => ({ position: 'absolute' as const, left: m.x * sc, top: 0, width: m.w * sc, height: m.h * sc, overflow: 'hidden' as const }), [m, sc]);

  return (
    <Animated.View
      style={[
        styles.root,
        { opacity: out.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) },
      ]}
    >
      <StatusBar style="dark" />
      {blobs.map((b, i) => (
        <Animated.View
          key={i}
          pointerEvents="none"
          style={[
            styles.blob,
            i === 0
              ? { top: -90, right: -110, backgroundColor: 'rgba(31,122,58,0.10)' }
              : { bottom: -110, left: -120, backgroundColor: 'rgba(224,176,74,0.16)' },
            {
              opacity: intro,
              transform: [
                { scale: Animated.multiply(intro, b.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] })) },
                { translateY: b.interpolate({ inputRange: [0, 1], outputRange: [0, i === 0 ? 24 : -24] }) },
              ],
            },
          ]}
        />
      ))}

      <Animated.View
        style={{
          width: W,
          height: H,
          transform: [
            { scale: out.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
            { translateY: out.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) },
          ],
        }}
      >
        {/* The mark: twists in on a spring, then a shine passes over it. */}
        <Animated.View
          style={[
            markStyle,
            {
              opacity: mark.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
              transform: [
                { scale: mark.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) },
                { rotate: mark.interpolate({ inputRange: [0, 1], outputRange: ['-14deg', '0deg'] }) },
              ],
            },
          ]}
        >
          <Image source={MARK_BASE} style={{ width: m.w * sc, height: m.h * sc }} />
          {/* Swoosh: a window sweeps left to right (container and image slide in opposite directions). */}
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: m.w * sc,
              height: m.h * sc,
              overflow: 'hidden',
              transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-m.w * sc, 0] }) }],
            }}
          >
            <Animated.Image
              source={MARK_SWEEP}
              style={{ width: m.w * sc, height: m.h * sc, transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [m.w * sc, 0] }) }] }}
            />
          </Animated.View>
          {/* Wheat ears: spring up from the stalk, then sway in the breeze. */}
          <Animated.Image
            source={MARK_EARS}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: m.w * sc,
              height: m.h * sc,
              opacity: ears.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
              transform: [
                { translateX: (EARS_PIVOT.x - m.w / 2) * sc },
                { translateY: (EARS_PIVOT.y - m.h / 2) * sc },
                { scale: ears.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) },
                { rotate: sway.interpolate({ inputRange: [0, 1], outputRange: ['-3.5deg', '3.5deg'] }) },
                { translateX: -(EARS_PIVOT.x - m.w / 2) * sc },
                { translateY: -(EARS_PIVOT.y - m.h / 2) * sc },
              ],
            }}
          />
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: -20,
              bottom: -20,
              width: 70 * sc * 3,
              backgroundColor: 'rgba(255,255,255,0.4)',
              transform: [
                { translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-120 * sc * 3, m.w * sc + 40] }) },
                { rotate: '18deg' },
              ],
            }}
          />
        </Animated.View>

        {/* The name: each letter rises and settles in turn. */}
        {LETTERS.map((src, i) => {
          const box = LETTER_BOX[i]!;
          const v = letters[i]!;
          return (
            <Animated.Image
              key={i}
              source={src}
              style={{
                position: 'absolute',
                left: box.x * sc,
                top: WORD_Y * sc,
                width: box.w * sc,
                height: WORD_H * sc,
                opacity: v.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 1, 1] }),
                transform: [
                  { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [46 * sc * 3, 0] }) },
                  { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) },
                ],
              }}
            />
          );
        })}

        {/* The leaf in the "a": unfurls from its tip with a little overshoot, then rustles. */}
        <Animated.Image
          source={A_LEAF}
          style={{
            position: 'absolute',
            left: (LETTER_BOX[1]!.x + LEAF_BOX.x) * sc,
            top: (WORD_Y + LEAF_BOX.y) * sc,
            width: LEAF_BOX.w * sc,
            height: LEAF_BOX.h * sc,
            opacity: leaf.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] }),
            transform: [
              { translateX: -LEAF_BOX.w * sc * 0.3 },
              { translateY: LEAF_BOX.h * sc * 0.45 },
              { scale: leaf.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) },
              { rotate: Animated.add(leaf.interpolate({ inputRange: [0, 1], outputRange: [-0.6, 0] }), leafSway.interpolate({ inputRange: [0, 1], outputRange: [-0.07, 0.07] })).interpolate({ inputRange: [-1, 1], outputRange: ['-57deg', '57deg'] }) },
              { translateX: LEAF_BOX.w * sc * 0.3 },
              { translateY: -LEAF_BOX.h * sc * 0.45 },
            ],
          }}
        />
      </Animated.View>

      {/* A few grains of gold drift upward behind the logo. */}
      {GRAINS.map((g, i) => (
        <Grain key={i} {...g} width={width} intro={intro} />
      ))}

      <Animated.View style={[styles.line, { opacity: line, transform: [{ scaleX: line }] }]} />

      <View style={styles.tagRow}>
        {TAGLINE.map((w, i) => (
          <Animated.View key={w} style={{ opacity: words[i]!, transform: [{ translateY: words[i]!.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
            <AppText style={styles.tag}>{w}</AppText>
          </Animated.View>
        ))}
      </View>
    </Animated.View>
  );
}

function Grain({ x, delay, size, width, intro }: { x: number; delay: number; size: number; width: number; intro: Animated.Value }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.loop(Animated.timing(v, { toValue: 1, duration: 2600, delay, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    run.start();
    return () => run.stop();
  }, [v, delay]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        bottom: 90,
        left: x * width,
        width: size,
        height: size * 1.6,
        borderRadius: size,
        backgroundColor: theme.colors.accent,
        opacity: Animated.multiply(intro, v.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 0.8, 0.5, 0] })),
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -260] }) }, { rotate: '25deg' }],
      }}
    />
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: IVORY, alignItems: 'center', justifyContent: 'center', gap: 22, overflow: 'hidden' },
  blob: { position: 'absolute', width: 340, height: 340, borderRadius: 170 },
  line: { width: 76, height: 4, borderRadius: 2, backgroundColor: theme.colors.accent },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingHorizontal: 40 },
  tag: { color: theme.colors.textMuted, fontSize: 15, letterSpacing: 0.4, fontWeight: '600' },
});
