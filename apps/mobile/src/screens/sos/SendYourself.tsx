import { space } from '@awaz/shared';
import { useState } from 'react';
import { View } from 'react-native';
import { sendByHand } from '../../lib/sms';
import { useApp, useNumberName, type Reached } from '../../state/AppState';
import { useLocale } from '../../theme/LocaleProvider';
import { Button, Sheet, Text } from '../../ui';
import { PracticeStrip } from './Flow';
import { MessageSign } from './Message';

type Letter = Reached & { text: string };

/** One button for each person, which opens the phone's own messages. `onSent` is called when it really went. */
export function HandLetters({ letters, onSent }: { letters: Letter[]; onSent: (letter: Letter) => void }) {
  const { t } = useLocale();
  const { settings } = useApp();
  const number = useNumberName();
  const [asking, setAsking] = useState<Letter | null>(null);

  const open = async (letter: Letter) => {
    const result = await sendByHand(letter.to, letter.name, settings.region, letter.text).catch(() => 'cancelled' as const);
    if (result === 'sent') onSent(letter);
    // Android does not say, so the person does.
    if (result === 'unknown') setAsking(letter);
  };

  if (asking) {
    return (
      <View style={{ gap: space[12] }}>
        <Text weight={700} accessibilityLiveRegion="polite">
          {t('sending.didYou')}
        </Text>
        <View style={{ flexDirection: 'row', gap: space[12] }}>
          <Button
            grow
            label={t('reply.yes')}
            onPress={() => {
              onSent(asking);
              setAsking(null);
            }}
          />
          <Button grow variant="neutral" label={t('reply.no')} onPress={() => setAsking(null)} />
        </View>
      </View>
    );
  }
  return letters.map((letter) => (
    <Button
      key={letter.to}
      icon="message-text-outline"
      label={t('sending.yourselfTo', { name: letter.name ?? number })}
      onPress={() => open(letter)}
    />
  ));
}

export function SendYourself({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useLocale();
  const { machine, unsent, sentByHand } = useApp();
  const letters = visible ? unsent().map(({ to, name, first }) => ({ to, name, text: first })) : [];
  return (
    <Sheet visible={visible} onClose={onClose} title={t('sending.sendYourself')} top={<PracticeStrip />}>
      <Text>{t(letters.length ? 'sending.yourselfBody' : 'sending.yourselfNote')}</Text>
      <HandLetters letters={letters} onSent={sentByHand} />
      {machine.report && <MessageSign report={machine.report} pictured={false} />}
      <Button variant="neutral" label={t('action.close')} onPress={onClose} />
    </Sheet>
  );
}
