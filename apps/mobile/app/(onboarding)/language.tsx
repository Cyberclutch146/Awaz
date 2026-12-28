import { locales, type Locale } from '@awaz/shared';
import { Step } from '../../src/screens/setup/Step';
import { useLocale } from '../../src/theme/LocaleProvider';
import { Choice } from '../../src/ui';

export default function Language() {
  const { t, locale, setLocale } = useLocale();
  const options = (Object.keys(locales) as Locale[]).map((value) => ({ value, label: locales[value].nativeName }));
  // Choosing one switches the whole app at once, this screen included.
  return (
    <Step path="/language" title={t('language.title')}>
      <Choice options={options} value={locale} onChange={setLocale} />
    </Step>
  );
}
