import type { FC } from 'react';
import { useTranslation } from 'react-i18next';

import { iconOf } from './kinds';

/** A kind's icon on its colour */
export const KindIcon: FC<{ category: string }> = ({ category }) => {
  const Icon = iconOf(category);
  return (
    <span className={`notice-icon notice-icon--${category}`} aria-hidden="true">
      <Icon />
    </span>
  );
};

/** The language of the page, and a kind's name in it; a kind this page doesn't know yet is a "Notice" */
export const useNoticeWords = () => {
  const { t, i18n } = useTranslation();
  return {
    lang: i18n.language === 'ar' ? ('ar' as const) : ('en' as const),
    kindName: (category: string) =>
      t(`NOTIFICATIONS.KIND.${category}`, {
        defaultValue: t('NOTIFICATIONS.KIND.other'),
      }),
  };
};
