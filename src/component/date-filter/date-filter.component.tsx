import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Popover, TextField } from '@mui/material';
import { ArrowDropDownRounded, DateRangeRounded } from '@mui/icons-material';

import {
  DATE_PRESETS,
  presetOf,
  presetRange,
  type DateRange,
} from './date-range';

import './date-filter.styles.scss';

interface DateFilterProps {
  value: DateRange;
  onChange: (next: DateRange) => void;
}

/** A date field: today, this week… in one click, or any days from and to */
const DateFilter: FC<DateFilterProps> = ({ value, onChange }) => {
  const { t, i18n } = useTranslation();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const today = new Date();
  const preset = presetOf(value, today);
  const on = !!value.from || !!value.to;

  const show = (iso: string) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString(
      `${i18n.language}-u-nu-latn`,
      { day: 'numeric', month: 'short' },
    );
  const label = preset
    ? t(`DATE_FILTER.PRESETS.${preset.toUpperCase()}`)
    : value.from && value.to
      ? `${show(value.from)} – ${show(value.to)}`
      : value.from
        ? t('DATE_FILTER.SINCE', { date: show(value.from) })
        : value.to
          ? t('DATE_FILTER.UNTIL', { date: show(value.to) })
          : t('DATE_FILTER.ANY');

  const pick = (next: DateRange) => {
    onChange(next);
    setAnchor(null);
  };

  return (
    <>
      <button
        type="button"
        className={`date-filter${on ? ' is-on' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <DateRangeRounded aria-hidden="true" />
        <span>{label}</span>
        <ArrowDropDownRounded aria-hidden="true" />
      </button>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { className: 'date-filter__panel' } }}
      >
        <div className="date-filter__presets">
          {DATE_PRESETS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={preset === key}
              className={`date-filter__preset${preset === key ? ' is-on' : ''}`}
              onClick={() => pick(presetRange(key, today))}
            >
              {t(`DATE_FILTER.PRESETS.${key.toUpperCase()}`)}
            </button>
          ))}
        </div>
        <div className="date-filter__days">
          <TextField
            size="small"
            type="date"
            label={t('DATE_FILTER.FROM')}
            value={value.from ?? ''}
            onChange={({ target }) => {
              const from = target.value || undefined;
              const late = from && value.to && value.to < from;
              onChange({ from, to: late ? from : value.to });
            }}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            size="small"
            type="date"
            label={t('DATE_FILTER.TO')}
            value={value.to ?? ''}
            onChange={({ target }) =>
              onChange({ from: value.from, to: target.value || undefined })
            }
            slotProps={{
              inputLabel: { shrink: true },
              htmlInput: { min: value.from },
            }}
          />
        </div>
        <div className="date-filter__foot">
          <Button size="small" disabled={!on} onClick={() => pick({})}>
            {t('DATE_FILTER.ANY')}
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={() => setAnchor(null)}
          >
            {t('DATE_FILTER.DONE')}
          </Button>
        </div>
      </Popover>
    </>
  );
};

export default DateFilter;
