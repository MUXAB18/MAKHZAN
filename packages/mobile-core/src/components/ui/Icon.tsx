import Svg, { Path } from 'react-native-svg';
import { GLYPHS, type Glyph, type IconName } from './icon-glyphs';

export type { IconName };

/**
 * Linear icon (1.5 stroke, round caps, soft secondary strokes). `filled` is the active state:
 * the main shape fills solid and the secondary strokes turn white. Decorative: hidden from
 * screen readers.
 */
export function Icon({
  name,
  size = 22,
  color,
  filled = false,
}: {
  name: IconName;
  size?: number;
  color: string;
  filled?: boolean;
}) {
  const glyph: Glyph = GLYPHS[name];
  const base = size < 18 ? 2 : 1.5;
  // Solid bodies first, so inner details always draw on top of them.
  const paths = [...glyph.paths].sort((a, b) => Number(!!b.f) - Number(!!a.f));
  const solidBody = glyph.paths.some((p) => p.f && (p.fo ?? 1) === 1);
  return (
    <Svg
      accessible={false}
      importantForAccessibility="no"
      width={size}
      height={size}
      viewBox={glyph.vb ?? '0 0 24 24'}
      fill="none"
    >
      {paths.map((p, i) => {
        const solid = filled && p.f;
        const white = filled && p.i && solidBody;
        return (
          <Path
            key={i}
            d={p.d}
            fill={solid ? color : 'none'}
            fillOpacity={solid ? (p.fo ?? 1) : undefined}
            stroke={white ? '#fff' : color}
            strokeOpacity={p.o && !filled ? 0.4 : 1}
            strokeWidth={p.w ?? base}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      })}
    </Svg>
  );
}
