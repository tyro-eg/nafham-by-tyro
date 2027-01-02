import { FC } from 'react';
import { useTranslation } from 'react-i18next';

import type { FamilyChild } from '../../hooks/useFamily';
import { trialCardContent } from './trial-card-content';
import type { ChildTrial } from './use-trial-cards';

import './trial-cards.styles.scss';

interface TrialCardsProps {
  rows: ChildTrial[];
  /** Opens a page as that child */
  onOpen: (child: FamilyChild, path: string) => void;
}

/**
 * Top of the parent's home, one card for each child with no course yet: book
 * the free trial, then follow it until it has been held and they can carry on
 * with that tutor or another (31 Dec 2026).
 */
const TrialCards: FC<TrialCardsProps> = ({ rows, onOpen }) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  if (rows.length === 0) return null;

  return (
    <ul className="fam-trials" aria-label={t('FAMILY.TRIAL.LABEL')}>
      {rows.map(({ child, state }) => {
        const shown = trialCardContent(state, { child, t, locale, onOpen });
        return (
          <li
            key={child.id}
            className={`fam-trial fam-trial--${shown.tone}`}
            data-testid={`trial-card-${child.id}`}
          >
            <span className="fam-trial__emoji" aria-hidden="true">
              {shown.emoji}
            </span>
            <div className="fam-trial__text">
              <span className="fam-trial__tag">{shown.tag}</span>
              <h2 className="fam-trial__title" dir="auto">
                {shown.title}
              </h2>
              {shown.note && (
                <p className="fam-trial__note" dir="auto">
                  {shown.note}
                </p>
              )}
              <p>{shown.text}</p>
            </div>
            <div className="fam-trial__actions">{shown.actions}</div>
          </li>
        );
      })}
    </ul>
  );
};

export default TrialCards;
