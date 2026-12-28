import { locales, type Locale } from '@awaz/shared';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useApp, type Sex } from '../../src/state/AppState';
import { Step, useStep } from '../../src/screens/setup/Step';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Choice, Field } from '../../src/ui';

export default function Profile() {
  const { t } = useLocale();
  const { person, setPerson } = useApp();
  const { next } = useStep('/profile');
  const [draft, setDraft] = useState(person);
  const [checked, setChecked] = useState(false);

  const age = Number(draft.age);
  const errors = {
    name: draft.name.trim() ? undefined : t('profile.nameError'),
    age: Number.isInteger(age) && age > 0 && age < 130 ? undefined : t('profile.ageError'),
    address: draft.address.trim() ? undefined : t('profile.addressError'),
  };

  const save = () => {
    const first = errors.name ?? errors.age ?? errors.address;
    setChecked(true);
    if (first) return AccessibilityInfo.announceForAccessibility(first);
    setPerson(draft);
    next();
  };
  const shown = (key: keyof typeof errors) => (checked ? errors[key] : undefined);

  return (
    <Step path="/profile" title={t('profile.title')} action={{ onPress: save }}>
      <Field
        label={t('profile.name')}
        helper={t('profile.nameHelp')}
        value={draft.name}
        onChangeText={(name) => setDraft({ ...draft, name })}
        error={shown('name')}
        autoComplete="name"
      />
      <Field
        label={t('profile.age')}
        value={draft.age}
        onChangeText={(value) => setDraft({ ...draft, age: value })}
        error={shown('age')}
        keyboardType="number-pad"
        maxLength={3}
      />
      <Field
        label={t('profile.address')}
        helper={t('profile.addressHelp')}
        value={draft.address}
        onChangeText={(address) => setDraft({ ...draft, address })}
        error={shown('address')}
        autoComplete="street-address"
        multiline
      />
      <Choice<Sex>
        label={t('profile.sex')}
        options={(['female', 'male', 'other', 'noSay'] as const).map((value) => ({ value, label: t(`profile.${value}`) }))}
        value={draft.sex}
        onChange={(sex) => setDraft({ ...draft, sex })}
      />
      <Choice<Locale>
        label={t('profile.languages')}
        options={(Object.keys(locales) as Locale[]).map((value) => ({ value, label: locales[value].nativeName }))}
        value={draft.languages}
        onChange={(l) =>
          setDraft({
            ...draft,
            languages: draft.languages.includes(l) ? draft.languages.filter((x) => x !== l) : [...draft.languages, l],
          })
        }
      />
    </Step>
  );
}
