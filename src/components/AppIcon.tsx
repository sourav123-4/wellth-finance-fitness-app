import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';
import { LUCIDE_ICONS, type IconNode, type IconTag } from './icons/lucideIcons';

/** Every name AppIcon can draw. Unknown names still render (as a small dot) so data-driven icons never crash. */
export type IconName = keyof typeof LUCIDE_ICONS | 'flame';

interface AppIconProps {
  name: IconName | string;
  size?: number;
  color?: string;
}

const ELEMENTS: Record<IconTag, React.ComponentType<any>> = {
  path: Path,
  circle: Circle,
  rect: Rect,
  line: Line,
  polyline: Polyline,
  polygon: Polygon,
  ellipse: Ellipse,
};

const ICONS: Record<string, IconNode | undefined> = LUCIDE_ICONS;

/** Small icons get a slightly heavier line so they stay as readable as the larger ones. */
const strokeFor = (size: number) => (size <= 14 ? 2.5 : size <= 18 ? 2.25 : 2);

export const AppIcon = React.memo(function AppIcon({ name, size = 20, color = '#ffffff' }: AppIconProps) {
  if (name === 'flame') {
    // Filled flame with a lighter core: used for calories and streaks, where a solid shape reads better than a line.
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          d="M12 2.5c.6 3.2 2.6 5 4.4 6.9C18 11 19 12.8 19 15a7 7 0 0 1-14 0c0-2.6 1.4-4.6 3-6 .2 1.6 1 2.8 2.2 3.4C9.7 9 10.6 5.4 12 2.5z"
          fill={color}
        />
        <Path d="M12 13c1.3 1.2 2.5 2.3 2.5 4a2.5 2.5 0 0 1-5 0c0-1.5 1.1-2.7 2.5-4z" fill="#ffffff" opacity={0.55} />
      </Svg>
    );
  }

  const node = ICONS[name];
  if (!node) {
    const dot = size * 0.5;
    return (
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: color }} />
      </View>
    );
  }

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      color={color}
      fill="none"
      stroke={color}
      strokeWidth={strokeFor(size)}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {node.map(([tag, attrs], index) => React.createElement(ELEMENTS[tag], { key: index, ...attrs }))}
    </Svg>
  );
});
