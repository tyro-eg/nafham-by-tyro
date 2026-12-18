import { FC, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  MenuItem,
  TextField,
} from '@mui/material';
import {
  AddRounded,
  ArrowBackRounded,
  DeleteOutlineRounded,
  EditCalendarRounded,
  LockRounded,
} from '@mui/icons-material';

import {
  errorStatus,
  paymentErrorCode,
  paymentErrorDetails,
  paymentErrorMessage,
  pickedTimesRefused,
  useStartCheckout,
} from '../../../hooks/usePayments';
import { useAcceptTerms } from '../../../hooks/useFamily';
import { formatMoney } from '../../../lib/money';
import { trackEvent } from '../../../lib/analytics';
import {
  scheduleIsEmpty,
  scheduleSummary,
  type ScheduleWindow,
} from '../../../lib/weekly-schedule';
import { subjectName } from '../../dashboard/dashboard.utils';
import {
  getCountries,
  PREFERRED_COUNTRIES,
} from '../../../assets/utils/countries';
import {
  MAX_LINES,
  basketTotals,
  offerSavingCents,
  toCheckoutLine,
  type BasketLine,
} from '../buy.types';
import { pickedTimesLabel } from '../pick-times';

interface BasketStepProps {
  lines: BasketLine[];
  currency: string;
  vatApplies: boolean;
  vatRatePercent: number;
  /** A parent whose family has not accepted the current terms */
  termsPending: boolean;
  /** Nothing on file for the payer: ask once, the server remembers it */
  countryMissing: boolean;
  bundle: { minSubjects: number; discountPercent: number };
  /** Lines for a course the child has meanwhile started with a tutor
   * (line key → that tutor): they can't be paid, only renewed (17 Dec 2026) */
  runningFor?: Record<string, string>;
  onRemove: (key: string) => void;
  /** Another of the line's sizes, picked in the basket */
  onChangeHours: (key: string, hours: number) => void;
  /** Pick a line's tutor times again (back to the times step) */
  onPickTimesAgain: (key: string) => void;
  onAddAnother: () => void;
  onBack: () => void;
  /** The basket is on its way to Nomod's page to pay this payment */
  onCheckout: (slug: string) => void;
}

/**
 * The basket: every course picked so far, grouped by child, the family
 * discount when there are enough subjects, VAT, and the one Pay button.
 * The server prices everything again and refuses when the total moved,
 * when a checkout for one of these courses is already open, when the
 * terms or the country are still missing; each refusal is shown with the
 * way out.
 */
const BasketStep: FC<BasketStepProps> = ({
  lines,
  currency,
  vatApplies,
  vatRatePercent,
  termsPending,
  countryMissing,
  bundle,
  runningFor,
  onRemove,
  onChangeHours,
  onPickTimesAgain,
  onAddAnother,
  onBack,
  onCheckout,
}) => {
  const { t, i18n } = useTranslation();
  const locale = `${i18n.language}-u-nu-latn`;
  const start = useStartCheckout();
  const acceptTerms = useAcceptTerms();
  const [terms, setTerms] = useState(!termsPending);
  const [country, setCountry] = useState('');
  // The server can still ask for either one when the page thought it had it
  const [countryAsked, setCountryAsked] = useState(false);
  const [termsAsked, setTermsAsked] = useState(false);
  const needCountry = countryMissing || countryAsked;
  const needTerms = termsPending || termsAsked;
  // Country names in the reader's language, the usual ones first
  const countries = useMemo(() => {
    if (!needCountry) return [];
    let names: Intl.DisplayNames | null = null;
    try {
      names = new Intl.DisplayNames([i18n.language], { type: 'region' });
    } catch {
      // An older browser: the English names will do
    }
    return getCountries().map((item) => ({
      code: item.code,
      name: names?.of(item.code) ?? item.name,
    }));
  }, [i18n.language, needCountry]);
  const [error, setError] = useState<string | null>(null);
  // A picked time was taken since: the lines with times offer to pick again
  const [timesTaken, setTimesTaken] = useState(false);
  const [newTotal, setNewTotal] = useState<number | null>(null);
  const [pending, setPending] = useState<{
    slug: string;
    url: string | null;
  } | null>(null);

  const money = (cents: number) =>
    formatMoney(cents / 100, currency, i18n.language);
  const totals = basketTotals(lines, bundle, vatApplies, vatRatePercent);
  // Subtotal at the usual prices; the offers and the family discount follow as their own rows
  const offerCents = offerSavingCents(lines);
  const saving = offerCents + totals.discountCents;
  const byChild = lines.reduce<Record<string, BasketLine[]>>((acc, line) => {
    (acc[line.studentName] ??= []).push(line);
    return acc;
  }, {});

  const windowLabel = (w: ScheduleWindow) => t(`BUY.WHEN.${w.toUpperCase()}`);
  const lessonsLabel = (n: number) => t('BUY.WHEN.LESSONS_COUNT', { count: n });

  const pay = async (expectedTotalCents: number) => {
    setError(null);
    setNewTotal(null);
    setPending(null);
    setTimesTaken(false);
    try {
      if (needTerms && !acceptTerms.isSuccess) await acceptTerms.mutateAsync();
      const payment = await start.mutateAsync({
        lines: lines.map(toCheckoutLine),
        bundle: lines.length > 1,
        expected_total_cents: expectedTotalCents,
        payer_country: needCountry ? country : undefined,
      });
      trackEvent('Payment', 'begin_checkout', payment.slug, payment.amount, {
        currency: payment.currency,
        lines: lines.length,
        kinds: lines.map((line) => line.choice.kind).join(','),
      });
      if (payment.checkout_url) {
        onCheckout(payment.slug);
        window.location.assign(payment.checkout_url);
      } else {
        setError(t('PAYMENTS.RENEW.UNAVAILABLE'));
      }
    } catch (err) {
      const code = paymentErrorCode(err);
      if (code === 'price_changed') {
        const details = paymentErrorDetails<{ total_cents: number }>(err);
        setNewTotal(details?.total_cents ?? null);
      } else if (code === 'already_pending') {
        const details = paymentErrorDetails<{
          payment_slug: string;
          checkout_url: string | null;
        }>(err);
        if (details)
          setPending({ slug: details.payment_slug, url: details.checkout_url });
      } else if (code === 'country_required') {
        // Nothing on file after all: the picker appears and Pay waits for it
        setCountryAsked(true);
        setError(t('BUY.BASKET.COUNTRY_NEEDED'));
        return;
      } else if (code === 'terms_required') {
        setTermsAsked(true);
        setTerms(false);
        setError(t('BUY.BASKET.TERMS_NEEDED'));
        return;
      } else if (pickedTimesRefused(err)) {
        setTimesTaken(true);
        setError(t('BUY.BASKET.TIMES_TAKEN'));
        return;
      }
      setError(
        errorStatus(err) === 503
          ? t('PAYMENTS.RENEW.UNAVAILABLE')
          : paymentErrorMessage(err, t('FAMILY.ERROR')),
      );
    }
  };

  const running = runningFor ?? {};
  const canPay =
    Object.keys(running).length === 0 &&
    lines.length > 0 &&
    lines.length <= MAX_LINES &&
    terms &&
    (!needCountry || country.length === 2) &&
    !start.isPending;

  return (
    <div className="trial__step">
      <h2 className="trial__step-title">{t('BUY.BASKET.TITLE')}</h2>

      {lines.length === 0 && (
        <div className="trial__empty-box">
          <p className="trial__empty">{t('BUY.BASKET.EMPTY')}</p>
        </div>
      )}

      {Object.entries(byChild).map(([name, group]) => (
        <section key={name} className="buy-basket__group">
          <h3 className="buy-basket__child">{name}</h3>
          <ul className="buy-basket__lines">
            {group.map((line) => {
              const perLine = totals.perLine.find((p) => p.key === line.key);
              const who =
                line.choice.kind === 'match'
                  ? t('BUY.BASKET.LINE_MATCH')
                  : line.choice.kind === 'renewal'
                    ? t('BUY.BASKET.LINE_RENEWAL', {
                        name: line.choice.tutorName,
                      })
                    : t('BUY.BASKET.LINE_TUTOR', {
                        name: line.choice.tutorName,
                      });
              return (
                <li key={line.key} className="buy-line">
                  <div className="buy-line__main">
                    <span className="buy-line__course" dir="auto">
                      {line.sizes && line.sizes.length > 1 ? (
                        <TextField
                          select
                          size="small"
                          variant="standard"
                          className="buy-line__hours"
                          value={line.hours}
                          onChange={(event) =>
                            onChangeHours(line.key, Number(event.target.value))
                          }
                          inputProps={{
                            'aria-label': t('BUY.BASKET.HOURS_LABEL'),
                          }}
                        >
                          {line.sizes.map((size) => (
                            <MenuItem key={size.hours} value={size.hours}>
                              {t('PAYMENTS.RENEW.HOURS', { count: size.hours })}
                            </MenuItem>
                          ))}
                        </TextField>
                      ) : (
                        t('PAYMENTS.RENEW.HOURS', { count: line.hours })
                      )}{' '}
                      · {subjectName(line.courseName)}
                      {line.examBoardName &&
                      !line.courseName.includes(line.examBoardName)
                        ? ` · ${line.examBoardName}`
                        : ''}
                    </span>
                    <span className="buy-line__meta" dir="auto">
                      {who}
                      {line.times?.length
                        ? ` · ${t('BUY.BASKET.LINE_TIMES', {
                            times: pickedTimesLabel(line.times, locale),
                          })}`
                        : line.choice.kind !== 'renewal' &&
                          !scheduleIsEmpty(line.schedule) &&
                          ` · ${scheduleSummary(line.schedule, locale, {
                            window: windowLabel,
                            lessons: lessonsLabel,
                          })}`}
                    </span>
                    {running[line.key] && (
                      <span className="buy-line__problem" dir="auto">
                        {t('BUY.BASKET.LINE_RUNNING', {
                          name: running[line.key],
                        })}
                      </span>
                    )}
                  </div>
                  <span className="buy-line__price">
                    {perLine &&
                    (perLine.discount > 0 ||
                      (line.listPrice ?? 0) > line.price) ? (
                      <>
                        <s>
                          {money(
                            Math.round(
                              Math.max(line.listPrice ?? 0, line.price) * 100,
                            ),
                          )}
                        </s>{' '}
                        {money(perLine.price)}
                      </>
                    ) : (
                      money(Math.round(line.price * 100))
                    )}
                  </span>
                  {line.choice.kind === 'tutor' && !!line.times?.length && (
                    <Button
                      size="small"
                      variant={timesTaken ? 'outlined' : 'text'}
                      startIcon={<EditCalendarRounded />}
                      onClick={() => onPickTimesAgain(line.key)}
                    >
                      {t('BUY.BASKET.PICK_AGAIN')}
                    </Button>
                  )}
                  <Button
                    size="small"
                    variant="text"
                    color="error"
                    startIcon={<DeleteOutlineRounded />}
                    onClick={() => onRemove(line.key)}
                  >
                    {t('BUY.BASKET.REMOVE')}
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {lines.length > 0 && lines.length < MAX_LINES && (
        <Button
          className="trial__link buy-basket__another"
          variant="text"
          startIcon={<AddRounded />}
          onClick={onAddAnother}
        >
          {t('BUY.ACTIONS.ANOTHER')}
        </Button>
      )}
      {lines.length >= MAX_LINES && (
        <Alert severity="info">
          {t('BUY.BASKET.TOO_MANY', { count: MAX_LINES })}
        </Alert>
      )}

      {lines.length > 0 && (
        <dl className="renew-summary">
          <div>
            <dt>{t('BUY.BASKET.SUBTOTAL')}</dt>
            <dd>{money(totals.subtotalCents + saving)}</dd>
          </div>
          {offerCents > 0 && (
            <div className="renew-summary__discount">
              <dt>{t('BUY.BASKET.OFFER_DISCOUNT')}</dt>
              <dd>−{money(offerCents)}</dd>
            </div>
          )}
          {totals.discounting && (
            <div className="renew-summary__discount">
              <dt>{t('BUY.BASKET.DISCOUNT', { count: lines.length })}</dt>
              <dd>−{money(totals.discountCents)}</dd>
            </div>
          )}
          {!totals.discounting && lines.length === bundle.minSubjects - 1 && (
            <div>
              <dt className="buy-basket__hint">
                {t('BUY.BASKET.DISCOUNT_HINT', {
                  percent: bundle.discountPercent,
                })}
              </dt>
              <dd />
            </div>
          )}
          {vatApplies && (
            <div>
              <dt>{t('PAYMENTS.RENEW.VAT', { rate: vatRatePercent })}</dt>
              <dd>{money(totals.vatCents)}</dd>
            </div>
          )}
          <div className="renew-summary__total">
            <dt>{t('PAYMENTS.RENEW.TOTAL')}</dt>
            <dd>{money(totals.totalCents)}</dd>
          </div>
          {offerCents > 0 && totals.discountCents > 0 && (
            <div className="renew-summary__discount buy-basket__saving">
              <dt>{t('BUY.BASKET.YOU_SAVE')}</dt>
              <dd>{money(saving)}</dd>
            </div>
          )}
        </dl>
      )}

      {needCountry && lines.length > 0 && (
        <TextField
          select
          label={t('BUY.BASKET.COUNTRY')}
          helperText={t('BUY.BASKET.COUNTRY_HINT')}
          value={country}
          onChange={(event) => setCountry(event.target.value)}
          sx={{ maxWidth: 320 }}
          SelectProps={{
            MenuProps: { PaperProps: { sx: { maxHeight: 320 } } },
          }}
        >
          {countries.flatMap((item, index) => [
            <MenuItem key={item.code} value={item.code}>
              {item.name}
            </MenuItem>,
            ...(index === PREFERRED_COUNTRIES.length - 1
              ? [<Divider key="divider" />]
              : []),
          ])}
        </TextField>
      )}

      {needTerms && lines.length > 0 && (
        <FormControlLabel
          control={
            <Checkbox
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
            />
          }
          label={
            <span>
              {t('BUY.BASKET.TERMS')}{' '}
              <Link to="/terms" target="_blank" rel="noreferrer">
                {t('BUY.BASKET.TERMS_LINK')}
              </Link>
            </span>
          }
        />
      )}

      {error && newTotal === null && !pending && (
        <Alert severity="error">{error}</Alert>
      )}

      {newTotal !== null && (
        <Alert
          severity="warning"
          action={
            <Button
              size="small"
              onClick={() => pay(newTotal)}
              disabled={start.isPending}
            >
              {t('BUY.BASKET.PAY_NEW', { amount: money(newTotal) })}
            </Button>
          }
        >
          {t('BUY.BASKET.PRICE_CHANGED', { amount: money(newTotal) })}
        </Alert>
      )}

      {pending && (
        <Alert
          severity="warning"
          action={
            <>
              {pending.url && (
                <Button size="small" href={pending.url}>
                  {t('BUY.BASKET.RESUME')}
                </Button>
              )}
              <Button size="small" component={Link} to="/payments">
                {t('BUY.BASKET.CANCEL_OPEN')}
              </Button>
            </>
          }
        >
          {t('BUY.BASKET.PENDING_OPEN')}
        </Alert>
      )}

      {lines.length > 0 && (
        <p className="renew-secure">
          <LockRounded fontSize="inherit" />{' '}
          {lines.some((line) => line.times?.length)
            ? t('BUY.BASKET.REDIRECT_TIMES')
            : t('BUY.BASKET.REDIRECT')}
        </p>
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
          className="trial__cta trial__cta--gold"
          variant="contained"
          disabled={!canPay}
          onClick={() => pay(totals.totalCents)}
        >
          {t('BUY.ACTIONS.PAY', { amount: money(totals.totalCents) })}
        </Button>
      </div>
    </div>
  );
};

export default BasketStep;
