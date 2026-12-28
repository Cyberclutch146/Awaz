import { space } from '@awaz/shared';
import { View } from 'react-native';
import { Button } from './Button';
import { Row } from './Group';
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

/** A row of a Group: what it is on the left, how it is going under it. */
export function StatusRow({ icon, name, status, statusIcon, tone, action }: Props) {
  return (
    <Row>
      <View
        accessible
        accessibilityLabel={`${name}, ${status}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space[12] }}
      >
        <Icon name={icon} />
        <View style={{ flex: 1, gap: space[4] }}>
          <Text weight={600}>{name}</Text>
          <Text role="body" weight={600} tone={tone}>
            {status}
          </Text>
        </View>
        <Icon name={statusIcon} tone={tone} />
      </View>
      {action && <Button variant="neutral" label={action.label} onPress={action.onPress} />}
    </Row>
  );
}
