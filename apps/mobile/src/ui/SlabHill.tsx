// The voice hill at rest, pressed into the SOS slab. Still, and in the slab's own darker red.
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

const line = (i: number, w: number, h: number) => {
  const flat = h * (0.95 - i * 0.075);
  let d = '';
  for (let p = 0; p <= 24; p++) {
    const x = p / 24;
    const rise = h * 0.2 * (1 - 0.1 * i) * Math.sin(Math.PI * x) ** 2 * (0.7 + 0.3 * Math.sin(2 * Math.PI * (1.5 * x + i * 0.37)));
    d += `${p ? 'L' : 'M'}${(x * w).toFixed(1)} ${(flat - rise).toFixed(1)}`;
  }
  return d;
};

export function SlabHill() {
  const { colors } = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => setSize(e.nativeEvent.layout)}
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
    >
      {size.width > 0 && (
        <Svg width={size.width} height={size.height}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Path key={i} d={line(i, size.width, size.height)} fill="none" stroke={colors.sosEdge} strokeWidth={2.5} strokeOpacity={0.9 - i * 0.14} />
          ))}
        </Svg>
      )}
    </View>
  );
}
