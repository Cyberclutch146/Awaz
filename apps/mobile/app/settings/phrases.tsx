// Answers the person typed themselves, and may record in their own voice (D60).
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { dropPhrase, TAKES } from '../../src/speech/voice';
import { MAX_OWN, useApp, type OwnPhrase } from '../../src/state/AppState';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Button, Field, Group, RowButton, Screen, Sheet, Text, TopBar } from '../../src/ui';

export default function OwnPhrases() {
  const router = useRouter();
  const { t } = useLocale();
  const { own, setOwn, removeOwn, enrolment, consent } = useApp();
  const [draft, setDraft] = useState<OwnPhrase | null>(null);
  const [checked, setChecked] = useState(false);
  const exists = !!draft && own.some((p) => p.id === draft.id);
  const full = own.length >= MAX_OWN;

  const open = (phrase?: OwnPhrase) => {
    setChecked(false);
    setDraft(phrase ?? { id: `own_${Date.now()}`, text: '' });
  };
  /** Gives back the phrase as it was kept, or nothing when there is no text in it. */
  const save = () => {
    const text = draft?.text.replace(/\s+/g, ' ').trim();
    setChecked(true);
    if (!draft || !text) {
      AccessibilityInfo.announceForAccessibility(t('own.error'));
      return null;
    }
    const phrase = { id: draft.id, text };
    // Other words need another recording, or the old one would send something the person did not say.
    if (own.some((p) => p.id === phrase.id && p.text !== text)) dropPhrase(phrase.id);
    setOwn(exists ? own.map((p) => (p.id === phrase.id ? phrase : p)) : [...own, phrase]);
    setDraft(null);
    return phrase;
  };
  const record = () => {
    const phrase = save();
    if (phrase) router.push(consent.voice ? { pathname: '/enroll/record', params: { phrase: phrase.id } } : '/consent?edit=1');
  };
  const status = (id: OwnPhrase['id']) => {
    const kept = enrolment[id];
    if (!kept?.takes) return t('enroll.notStarted');
    return kept.weak ? t('enroll.weak') : kept.takes >= TAKES ? t('enroll.done') : t('enroll.takes', { n: kept.takes, total: TAKES });
  };

  return (
    <Screen
      top={<TopBar title={t('own.title')} />}
      footer={full ? <Text>{t('own.full', { max: MAX_OWN })}</Text> : <Button icon="plus" label={t('own.add')} onPress={() => open()} />}
    >
      <Text>{t('own.body')}</Text>
      {own.length > 0 && (
        <Group>
          {own.map((p) => (
            <RowButton key={p.id} icon="message-text-outline" label={p.text} detail={status(p.id)} detailIcon="microphone-outline" onPress={() => open(p)} />
          ))}
        </Group>
      )}
      <Sheet visible={!!draft} onClose={() => setDraft(null)} title={t(exists ? 'own.edit' : 'own.add')}>
        {draft && (
          <>
            <Field
              label={t('own.text')}
              helper={t('own.example')}
              value={draft.text}
              maxLength={80}
              onChangeText={(text) => setDraft({ ...draft, text })}
              error={checked && !draft.text.trim() ? t('own.error') : undefined}
            />
            <Button label={t('action.save')} onPress={save} />
            <Button variant="neutral" icon="microphone" label={t('own.record')} onPress={record} />
            {exists && (
              <Button
                variant="neutral"
                icon="close"
                label={t('contacts.remove')}
                onPress={() => {
                  removeOwn(draft.id);
                  setDraft(null);
                }}
              />
            )}
            <Button variant="neutral" label={t('action.cancel')} onPress={() => setDraft(null)} />
          </>
        )}
      </Sheet>
    </Screen>
  );
}
