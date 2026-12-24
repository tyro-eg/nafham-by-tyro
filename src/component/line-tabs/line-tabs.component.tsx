import { ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import './line-tabs.styles.scss';

export interface LineTab<K extends string> {
  key: K;
  label: string;
  /** How many; nothing at zero */
  count?: number;
  /** Something the viewer has to act on */
  urgent?: boolean;
  /** Just arrived here: the count pops in green */
  fresh?: boolean;
}

interface LineTabsProps<K extends string> {
  tabs: LineTab<K>[];
  value: K;
  onChange: (key: K) => void;
  label: string;
  /** At the end of the row, e.g. a list or calendar switch */
  end?: ReactNode;
}

/** Tabs on a line, with a marker that slides to the chosen one */
const LineTabs = <K extends string>({
  tabs,
  value,
  onChange,
  label,
  end,
}: LineTabsProps<K>) => {
  const { i18n } = useTranslation();
  const row = useRef<HTMLDivElement>(null);
  const [marker, setMarker] = useState({ left: 0, width: 0 });

  // Measured, so it also follows a count that appears and the other language
  useLayoutEffect(() => {
    const place = () => {
      const on = row.current?.querySelector<HTMLElement>(
        '[aria-selected=true]',
      );
      if (!on) return;
      setMarker((was) =>
        was.left === on.offsetLeft && was.width === on.offsetWidth
          ? was
          : { left: on.offsetLeft, width: on.offsetWidth },
      );
    };
    place();
    if (typeof ResizeObserver === 'undefined' || !row.current) return;
    const watch = new ResizeObserver(place);
    [row.current, ...row.current.children].forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, [value, tabs, i18n.language]);

  return (
    <div className="line-tabs">
      <div
        ref={row}
        className="line-tabs__row"
        role="tablist"
        aria-label={label}
      >
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={value === tab.key}
            className={`line-tabs__tab${value === tab.key ? ' is-on' : ''}`}
            onClick={() => onChange(tab.key)}
          >
            {tab.label}
            {!!tab.count && (
              <span
                // A new count is a new element, so it pops again
                key={`${tab.count}-${!!tab.fresh}`}
                className={`line-tabs__count${tab.urgent ? ' is-urgent' : ''}${
                  tab.fresh ? ' is-fresh' : ''
                }`}
              >
                {tab.fresh && '+'}
                {tab.count}
              </span>
            )}
          </button>
        ))}
        <span
          className="line-tabs__marker"
          aria-hidden="true"
          style={{ left: marker.left, width: marker.width }}
        />
      </div>
      {end && <div className="line-tabs__end">{end}</div>}
    </div>
  );
};

export default LineTabs;
