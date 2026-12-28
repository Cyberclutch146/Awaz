import { useState } from 'react';
import { useApp, type Medical } from '../../src/state/AppState';
import { Step, useStep } from '../../src/screens/setup/Step';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Button, Field } from '../../src/ui';

const fields: (keyof Medical)[] = ['conditions', 'medicines', 'allergies', 'blood', 'doctor', 'notes'];

export default function MedicalCard() {
  const { t } = useLocale();
  const { medical, setMedical } = useApp();
  const { editing, next } = useStep('/medical');
  const [draft, setDraft] = useState(medical);
  const save = () => {
    setMedical(draft);
    next();
  };
  return (
    <Step
      path="/medical"
      title={t('medical.title')}
      hint={t('medical.hint')}
      action={{ label: t('action.save'), onPress: save }}
      second={editing ? undefined : <Button variant="neutral" label={t('setup.skip')} onPress={next} />}
    >
      {fields.map((key) => (
        <Field
          key={key}
          label={t(`medical.${key}`)}
          value={draft[key]}
          onChangeText={(value) => setDraft({ ...draft, [key]: value })}
          multiline={key !== 'blood' && key !== 'doctor'}
        />
      ))}
    </Step>
  );
}
