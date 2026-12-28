import { locales, mayContact, type Locale } from '@awaz/shared';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { MAX_CONTACTS, useApp, type Contact } from '../../src/state/AppState';
import { Step } from '../../src/screens/setup/Step';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Button, Choice, Field, Group, HillStill, RowButton, Sheet, Text } from '../../src/ui';

export default function Contacts() {
  const { t, locale } = useLocale();
  const { contacts, setContacts } = useApp();
  const [draft, setDraft] = useState<Contact | null>(null);
  const [checked, setChecked] = useState(false);
  const exists = !!draft && contacts.some((c) => c.id === draft.id);

  const open = (contact?: Contact) => {
    setChecked(false);
    setDraft(contact ?? { id: `c${Date.now()}`, name: '', relation: '', phone: '', language: locale });
  };
  const nameError = draft?.name.trim() ? undefined : t('profile.nameError');
  // Found out now, and not in an emergency.
  const phoneError = draft && mayContact(draft.phone, 'anyone') ? undefined : t('contacts.phoneError');

  const save = () => {
    setChecked(true);
    const first = nameError ?? phoneError;
    if (!draft || first) return first && AccessibilityInfo.announceForAccessibility(first);
    const contact = { ...draft, name: draft.name.trim() };
    setContacts(exists ? contacts.map((c) => (c.id === contact.id ? contact : c)) : [...contacts, contact]);
    setDraft(null);
  };

  return (
    <Step
      path="/contacts"
      title={t('contacts.title')}
      hint={t('contacts.hint', { max: MAX_CONTACTS })}
      action={{ disabled: !contacts.length }}
      second={
        contacts.length < MAX_CONTACTS ? (
          <Button variant="neutral" icon="account-plus" label={t('contacts.add')} onPress={() => open()} />
        ) : undefined
      }
    >
      {contacts.length ? (
        <Group>
          {contacts.map((c) => (
            <RowButton
              key={c.id}
              icon="account"
              label={c.name}
              detail={[c.relation, c.phone, locales[c.language].nativeName].filter(Boolean).join(' · ')}
              accessibilityLabel={t('contacts.edit', { name: c.name })}
              onPress={() => open(c)}
            />
          ))}
        </Group>
      ) : (
        <>
          <HillStill short />
          <Text>{t('contacts.empty')}</Text>
        </>
      )}

      <Sheet
        visible={!!draft}
        onClose={() => setDraft(null)}
        title={exists ? t('contacts.edit', { name: contacts.find((c) => c.id === draft?.id)?.name ?? '' }) : t('contacts.add')}
      >
        {draft && (
          <>
            <Field
              label={t('profile.name')}
              value={draft.name}
              onChangeText={(name) => setDraft({ ...draft, name })}
              error={checked ? nameError : undefined}
            />
            <Field
              label={t('contacts.phone')}
              value={draft.phone}
              onChangeText={(phone) => setDraft({ ...draft, phone })}
              error={checked ? phoneError : undefined}
              keyboardType="phone-pad"
            />
            <Field label={t('contacts.relation')} value={draft.relation} onChangeText={(relation) => setDraft({ ...draft, relation })} />
            <Choice<Locale>
              label={t('contacts.language')}
              options={(Object.keys(locales) as Locale[]).map((value) => ({ value, label: locales[value].nativeName }))}
              value={draft.language}
              onChange={(language) => setDraft({ ...draft, language })}
            />
            <Button label={t('action.save')} onPress={save} />
            {exists && (
              <Button
                variant="neutral"
                icon="account-remove"
                label={t('contacts.remove')}
                onPress={() => {
                  setContacts(contacts.filter((c) => c.id !== draft.id));
                  setDraft(null);
                }}
              />
            )}
            <Button variant="neutral" label={t('action.cancel')} onPress={() => setDraft(null)} />
          </>
        )}
      </Sheet>
    </Step>
  );
}
