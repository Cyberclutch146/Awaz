import { radius, size as sizes, space } from '@awaz/shared';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { Touchable } from './Touchable';

type Props = {
  label: string;
  icon: IconName;
  onPress: () => void;
  size?: 'grid' | 'reply';
  selected?: boolean;
};

/** Grows to share its row; the label wraps and is never cut. */
export function Tile({ label, icon, onPress, size = 'grid', selected }: Props) {
  const { colors } = useTheme();
  return (
    <Touchable
      label={label}
      onPress={onPress}
      selected={selected}
      grow
      radius={radius.card}
      surface={{
        minHeight: size === 'grid' ? sizes.gridTile : sizes.replyTile,
        padding: space[8],
        gap: space[8],
        backgroundColor: colors.raised,
        // Always 2 wide, so selecting does not shift the layout.
        borderWidth: 2,
        borderColor: selected ? colors.text : colors.hairline,
      }}
    >
      <Icon name={icon} size={40} />
      <Text role="body" weight={500} align="center">
        {label}
      </Text>
      {selected && (
        <View style={{ position: 'absolute', top: space[4], right: space[4] }}>
          <Icon name="check-circle" tone="ok" />
        </View>
      )}
    </Touchable>
  );
}
