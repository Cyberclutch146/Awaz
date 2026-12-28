// The painted hill with a few words under it: the calm screens before recording and before practice.
import type { ReactNode } from 'react';
import { HillStill, Screen, Text, TopBar } from '../../ui';

type Props = { bar?: string; onBack?: () => void; title: string; body: string; footer: ReactNode; children?: ReactNode };

export function Intro({ bar, onBack, title, body, footer, children }: Props) {
  return (
    <Screen top={<TopBar title={bar} onBack={onBack} />} footer={footer}>
      <HillStill short />
      <Text role="headline" weight={700} accessibilityRole="header">
        {title}
      </Text>
      <Text>{body}</Text>
      {children}
    </Screen>
  );
}
