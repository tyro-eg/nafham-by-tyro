import { FC } from 'react';
import { useTranslation } from 'react-i18next';

import type { PackageFreeze } from '../../hooks/useFreezes';
import { formatInstant } from '../../lib/format-instant';
import { useAppSelector } from '../../redux/store';
import { selectCurrentUser } from '../../redux/user/user.selectors';
import { pauseResult } from './pause-result';

import './pause-status.styles.scss';

/** What came back after a pause (pauseResult), in words */
const PauseResult: FC<{ pause: PackageFreeze }> = ({ pause }) => {
  const { t, i18n } = useTranslation();
  // What to do about it is the family's
  const isTutor = useAppSelector(selectCurrentUser)?.type === 'Tutor';
  const locale = `${i18n.language}-u-nu-latn`;

  return (
    <>
      {pauseResult(pause).map((line) => {
        if (line.key === 'NEW_TIMES' && isTutor) return null;
        if (line.key === 'UNCHANGED' || line.key === 'NEW_TIMES')
          return (
            <p key={line.key} className="pause-result">
              {t(`SESSION_CHANGES.FREEZE.RESULT.${line.key}`)}
            </p>
          );
        const times = line.times.map((time) => formatInstant(time, locale));
        if (line.more)
          times.push(
            t('SESSION_CHANGES.FREEZE.RESULT.MORE', { count: line.more }),
          );
        return (
          <p key={line.key} className="pause-result">
            {t(`SESSION_CHANGES.FREEZE.RESULT.${line.key}`, {
              count: line.times.length + line.more,
              times: times.join(' · '),
            })}
            {line.key !== 'BACK' &&
              line.ahead &&
              !isTutor &&
              ` ${t(`SESSION_CHANGES.FREEZE.RESULT.${line.key}_HELP`)}`}
          </p>
        );
      })}
    </>
  );
};

export default PauseResult;
