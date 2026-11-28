import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/common/Button';

/** Toggles English <-> Urdu. The document `dir` flips to RTL for Urdu (see i18n/index.ts). */
export function LanguageToggle() {
  const { t, i18n } = useTranslation();
  const next = i18n.language === 'ur' ? 'en' : 'ur';
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`${t('language.toggle')}: ${t(`language.${next}`)}`}
      title={t(`language.${next}`)}
      onClick={() => {
        void i18n.changeLanguage(next);
      }}
    >
      <Languages aria-hidden />
    </Button>
  );
}
