import { FC, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Skeleton } from '@mui/material';
import { AddShoppingCartRounded, ArrowBackRounded } from '@mui/icons-material';
import { parseISO, format } from 'date-fns';
import { arSA } from 'date-fns/locale/ar-SA';
import { enUS } from 'date-fns/locale/en-US';

import {
  paymentErrorMessage,
  useRenewalOptions,
  type RenewalOption,
} from '../../../hooks/usePayments';
import { usePurchaseOptions } from '../../../hooks/usePurchases';
import { formatMoney } from '../../../lib/money';
import { wasPrice } from '../../payments/was-price';
import type { TutorChoice } from '../buy.types';
import type { TutorOpening } from '../pick-times';

const LOCALES = { ar: arSA, en: enUS };

interface HoursStepProps {
  studentId: number;
  courseId: number;
  examBoardId?: number;
  choice: TutorChoice;
  lessonsPerWeek?: number;
  /** Of the weekly times picked; an hour a lesson when none are */
  hoursPerWeek?: number;
  hours?: number;
  onPick?: (hours: number | undefined) => void;
  onAdd: (
    option: RenewalOption,
    quote: { currency: string; vatApplies: boolean; vatRatePercent: number },
    sizes: RenewalOption[],
    /** A renewal's weekly times, shown on its basket line */
    usualTimes?: TutorOpening[],
  ) => void;
  onBack: () => void;
}

/**
 * How many hours: every size on the price list that applies to the chosen
 * tutor (or to a standard tutor for a match, or to the package being
 * renewed), priced today with VAT when the payer is in the UAE.
 */
const HoursStep: FC<HoursStepProps> = ({
  studentId,
  courseId,
  examBoardId,
  choice,
  lessonsPerWeek,
  hoursPerWeek = lessonsPerWeek,
  hours,
  onPick,
  onAdd,
  onBack,
}) => {
  const { t, i18n } = useTranslation();
  const locale = LOCALES[i18n.language as 'en' | 'ar'] ?? enUS;
  const renewal = useRenewalOptions(
    choice.kind === 'renewal' ? choice.packageId : null,
  );
  const purchase = usePurchaseOptions(
    choice.kind === 'renewal'
      ? null
      : {
          student_id: studentId,
          grade_subject_id: courseId,
          tutor_id: choice.kind === 'tutor' ? choice.tutorId : undefined,
          match: choice.kind === 'match',
          exam_board_id: examBoardId,
        },
  );
  const query = choice.kind === 'renewal' ? renewal : purchase;
  const data = query.data;
  // A renewal in the basket keeps or grows the package (the checkout
  // refuses a smaller one in a basket of several, 17 Dec 2026)
  const renewalMin =
    choice.kind === 'renewal' ? renewal.data?.package.current_size : undefined;
  const options = (data?.options ?? []).filter(
    (option) => !renewalMin || option.hours >= renewalMin,
  );
  const ok =
    choice.kind === 'renewal'
      ? (renewal.data?.renewable ?? false)
      : (purchase.data?.purchasable ?? false);
  const reasons = data?.reasons ?? [];
  const [picked, setPicked] = useState<number | undefined>(hours);

  // The size the package was bought at, else the first size; also when the
  // size remembered from an earlier course is not sold by this tutor, so a
  // size is always ticked and Add to basket never sits greyed out
  useEffect(() => {
    if (options.length === 0) return;
    if (options.some((option) => option.hours === picked)) return;
    const current = options.find((option) => option.same_as_current);
    setPicked((current ?? options[0]).hours);
  }, [options, picked]);

  useEffect(() => {
    onPick?.(picked);
  }, [onPick, picked]);

  const currency = data?.currency ?? 'AED';
  const money = (value: number) => formatMoney(value, currency, i18n.language);
  const chosen = options.find((option) => option.hours === picked) ?? null;
  const offerDay = (iso: string) => format(parseISO(iso), 'PP', { locale });
  const weeks =
    chosen && hoursPerWeek ? Math.ceil(chosen.hours / hoursPerWeek) : null;

  return (
    <div className="trial__step">
      <h2 className="trial__step-title">
        {choice.kind === 'match'
          ? t('BUY.HOURS.TITLE_MATCH')
          : t('BUY.HOURS.TITLE')}
      </h2>
      {choice.kind !== 'match' && (
        <p className="trial__hint">
          {t('BUY.HOURS.WITH', { name: choice.tutorName })}
        </p>
      )}

      {query.isLoading && (
        <>
          <Skeleton variant="rounded" height={64} />
          <Skeleton variant="rounded" height={64} />
          <Skeleton variant="rounded" height={64} />
        </>
      )}

      {query.isError && (
        <Alert severity="error">
          {paymentErrorMessage(query.error, t('FAMILY.ERROR'))}
        </Alert>
      )}

      {data && !ok && (
        <Alert severity="info">
          <strong>{t('BUY.TUTORS.NOT_ONLINE')}</strong>
          <ul className="renew-reasons">
            {reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </Alert>
      )}

      {data && ok && (
        <>
          <p className="renew-choose">{t('BUY.HOURS.CHOOSE')}</p>
          {renewalMin ? (
            <p className="renew-choose">
              {t('BUY.HOURS.RENEW_MIN', { count: renewalMin })}
            </p>
          ) : null}
          <ul className="renew-options">
            {options.map((option) => {
              const selected = option.hours === picked;
              const cheaper = wasPrice(option);
              return (
                <li key={option.hours}>
                  <button
                    type="button"
                    className={`renew-option${selected ? ' renew-option--on' : ''}`}
                    onClick={() => setPicked(option.hours)}
                    aria-pressed={selected}
                  >
                    <span className="renew-option__hours">
                      {t('PAYMENTS.RENEW.HOURS', { count: option.hours })}
                    </span>
                    <span className="renew-option__price">
                      {money(option.price)}
                      {cheaper && (
                        <s className="renew-option__list">
                          {money(cheaper.was)}
                        </s>
                      )}
                    </span>
                    <span className="renew-option__tags">
                      {option.label && (
                        <span className="renew-tag">{option.label}</span>
                      )}
                      {cheaper && (
                        <span className="renew-tag renew-tag--save">
                          {t('PAYMENTS.RENEW.SAVE', {
                            amount: money(cheaper.saving),
                          })}
                        </span>
                      )}
                      {option.offer_until && (
                        <span className="renew-option__until">
                          {t('PAYMENTS.RENEW.OFFER_UNTIL', {
                            date: offerDay(option.offer_until),
                          })}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {chosen && (
            <dl className="renew-summary">
              <div>
                <dt>{t('PAYMENTS.RENEW.HOURS', { count: chosen.hours })}</dt>
                <dd>{money(chosen.price)}</dd>
              </div>
              {data.vat_applies && (
                <div>
                  <dt>
                    {t('PAYMENTS.RENEW.VAT', { rate: data.vat_rate_percent })}
                  </dt>
                  <dd>{money(chosen.vat)}</dd>
                </div>
              )}
              <div className="renew-summary__total">
                <dt>{t('PAYMENTS.RENEW.TOTAL')}</dt>
                <dd>{money(chosen.total)}</dd>
              </div>
            </dl>
          )}
          {weeks && (
            <p className="trial__hint">
              {t('BUY.HOURS.WEEKS', { count: weeks, lessons: lessonsPerWeek })}
            </p>
          )}
        </>
      )}

      <div className="trial__actions">
        <Button
          className="trial__back"
          variant="outlined"
          startIcon={<ArrowBackRounded />}
          onClick={onBack}
        >
          {t('BUY.ACTIONS.BACK')}
        </Button>
        <Button
          className="trial__cta"
          variant="contained"
          startIcon={<AddShoppingCartRounded />}
          disabled={!chosen || !ok}
          onClick={() =>
            chosen &&
            data &&
            onAdd(
              chosen,
              {
                currency: data.currency,
                vatApplies: data.vat_applies,
                vatRatePercent: data.vat_rate_percent,
              },
              options,
              renewal.data?.package.usual_times,
            )
          }
        >
          {t('BUY.ACTIONS.ADD')}
        </Button>
      </div>
    </div>
  );
};

export default HoursStep;
