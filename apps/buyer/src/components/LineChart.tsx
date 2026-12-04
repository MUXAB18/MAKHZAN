import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { haptic } from '@makhzan/mobile-core';

const APath = Animated.createAnimatedComponent(Path);

interface Pt {
  x: number;
  y: number;
}

/** Smooth curve through the points (Catmull-Rom converted to cubic Béziers). */
function curve(pts: Pt[]): string {
  if (pts.length < 2) return '';
  let d = `M${pts[0]!.x} ${pts[0]!.y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

interface Props {
  data: number[];
  width: number;
  height: number;
  color: string;
  /** Drag across the chart to read single points. */
  interactive?: boolean;
  /** Gradient under the line. */
  area?: boolean;
  strokeWidth?: number;
  /** Colour of the crosshair and marker (defaults to `color`). */
  marker?: string;
  onScrub?: (index: number | null) => void;
  /** Delay before the line draws in, ms. */
  delay?: number;
}

/** Self-drawing line chart. The line animates in whenever `data` changes. */
export function LineChart({ data, width, height, color, interactive, area = true, strokeWidth = 2.5, marker, onScrub, delay = 0 }: Props) {
  const pad = interactive ? 10 : 3;
  const [idx, setIdx] = useState<number | null>(null);
  const [draw] = useState(() => new Animated.Value(0));
  const lastIdx = useRef<number | null>(null);

  const { line, fill, length, pts } = useMemo(() => {
    const lo = Math.min(...data);
    const hi = Math.max(...data);
    const span = hi - lo || 1;
    const pts: Pt[] = data.map((v, i) => ({
      x: pad + (i / (data.length - 1)) * (width - pad * 2),
      y: pad + (1 - (v - lo) / span) * (height - pad * 2),
    }));
    const line = curve(pts);
    const fill = `${line} L${pts[pts.length - 1]!.x} ${height} L${pts[0]!.x} ${height} Z`;
    let length = 0;
    for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
    return { line, fill, length: length * 1.08 + 4, pts };
  }, [data, width, height, pad]);

  const [appear] = useState(() => new Animated.Value(0));
  useEffect(() => {
    appear.setValue(0);
    Animated.timing(appear, { toValue: 1, duration: 450, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    // The self-drawing stroke is JS-driven, so only the one big chart pays for it.
    if (interactive) {
      draw.setValue(0);
      Animated.timing(draw, { toValue: 1, duration: 800, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    } else draw.setValue(1);
  }, [data, draw, appear, delay, interactive]);

  const pick = (x: number) => {
    const i = Math.max(0, Math.min(data.length - 1, Math.round(((x - pad) / (width - pad * 2)) * (data.length - 1))));
    if (i !== lastIdx.current) {
      lastIdx.current = i;
      haptic.select();
      setIdx(i);
      onScrub?.(i);
    }
  };
  const release = () => {
    lastIdx.current = null;
    setIdx(null);
    onScrub?.(null);
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !!interactive,
        onMoveShouldSetPanResponder: () => !!interactive,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => pick(e.nativeEvent.locationX),
        onPanResponderMove: (e) => pick(e.nativeEvent.locationX),
        onPanResponderRelease: release,
        onPanResponderTerminate: release,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [interactive, data, width],
  );

  const gid = useMemo(() => `g${Math.round(Math.random() * 1e6)}`, []);
  const dash = draw.interpolate({ inputRange: [0, 1], outputRange: [length, 0] });
  const fade = draw.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0, 1] });
  const dot = marker ?? color;
  const cur = idx !== null ? pts[idx]! : pts[pts.length - 1]!;

  return (
    <Animated.View style={{ width, height, opacity: appear, transform: [{ translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [4, 0] }) }] }} {...(interactive ? pan.panHandlers : {})}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={0.28} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {area ? <APath d={fill} fill={`url(#${gid})`} opacity={fade} /> : null}
        <APath d={line} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={[length, length]} strokeDashoffset={dash} />
        {idx !== null ? <Line x1={cur.x} x2={cur.x} y1={0} y2={height} stroke={dot} strokeOpacity={0.35} strokeWidth={1.5} strokeDasharray={[4, 4]} /> : null}
        {interactive || idx !== null ? (
          <>
            <Circle cx={cur.x} cy={cur.y} r={idx !== null ? 9 : 6} fill={dot} fillOpacity={0.22} />
            <Circle cx={cur.x} cy={cur.y} r={idx !== null ? 5 : 3.5} fill={dot} stroke="#fff" strokeWidth={2} />
          </>
        ) : null}
      </Svg>
    </Animated.View>
  );
}
