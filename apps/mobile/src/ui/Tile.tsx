import { edge, hasPicture, radius, size as sizes, space, type PhraseId } from '@awaz/shared';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Pictogram } from './Pictogram';
import { Text } from './Text';
import { Touchable } from './Touchable';

type Props = {
  label: string;
  /** Either one of Awaz's own pictures or an icon. */
  picture?: PhraseId;
  icon?: IconName;
  onPress: () => void;
  size?: 'grid' | 'reply';
  selected?: boolean;
};

/** Grows to share its row; the label wraps and is never cut. */
export function Tile({ label, picture, icon, onPress, size = 'grid', selected }: Props) {
  const { colors } = useTheme();
  return (
    <Touchable
      label={label}
      onPress={onPress}
      selected={selected}
      grow
      radius={radius.card}
      edge={{ depth: edge.key, color: selected ? colors.text : colors.border }}
      surface={{
        minHeight: size === 'grid' ? sizes.gridTile : sizes.replyTile,
        paddingVertical: space[8],
        paddingHorizontal: space[4],
        gap: space[4],
        backgroundColor: selected ? colors.lamp : colors.surface,
        // Always 2 wide, so selecting does not shift the layout.
        borderWidth: 2,
        borderColor: selected ? colors.text : colors.border,
      }}
    >
      {picture && hasPicture(picture) ? (
        <Pictogram name={picture} size={size === 'grid' ? 52 : 40} on={selected ? 'lamp' : 'surface'} />
      ) : (
        icon && <Icon name={icon} size={40} tone={selected ? 'onLamp' : 'primary'} />
      )}
      <Text role="body" weight={600} align="center" maxFontSizeMultiplier={1.75} tone={selected ? 'onLamp' : 'primary'}>
        {label}
      </Text>
      {selected && (
        <View style={{ position: 'absolute', top: space[4], right: space[4] }}>
          <Icon name="check-circle" tone="onLamp" />
        </View>
      )}
    </Touchable>
  );
}
