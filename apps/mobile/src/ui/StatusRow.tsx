import { size, space } from '@awaz/shared';
import { View } from 'react-native';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text, type Tone } from './Text';

type Props = {
  icon: IconName;
  name: string;
  status: string;
  statusIcon: IconName;
  tone: Tone;
  action?: { label: string; onPress: () => void };
};

export function StatusRow({ icon, name, status, statusIcon, tone, action }: Props) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[12], minHeight: size.action }}>
      <View
        accessible
        accessibilityLabel={`${name}, ${status}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space[12], flexGrow: 1, flexShrink: 1 }}
      >
        <Icon name={icon} />
        <View style={{ flexShrink: 1, gap: space[4] }}>
          <Text>{name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[8] }}>
            <Icon name={statusIcon} tone={tone} />
            <Text role="body" weight={500} tone={tone}>
              {status}
            </Text>
          </View>
        </View>
      </View>
      {action && <Button variant="neutral" hug label={action.label} onPress={action.onPress} />}
    </View>
  );
}
