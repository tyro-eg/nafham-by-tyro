import { createInstance } from 'i18next';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import ar from '../../component/i18next/locales/ar/translation.json';
import en from '../../component/i18next/locales/en/translation.json';
import type { FamilyChild } from '../../hooks/useFamily';
import type { TrialFollowUp } from '../../hooks/usePurchases';
import type { FamilyTrial } from '../../hooks/useTrial';
import { trialCardContent } from './trial-card-content';
import { trialStage, type TrialFacts, type TrialStage } from './trial-stage';

// The whole icon library takes a minute to load
vi.mock('@mui/icons-material', () => ({ ArrowForwardRounded: () => null }));

const i18n = createInstance();
void i18n.init({
  lng: 'en',
  initAsync: false,
  interpolation: { escapeValue: false },
  resources: { en: { translation: en }, ar: { translation: ar } },
});

const NOW = new Date('2027-01-01T10:00:00Z');
let seed = 11;
const any = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
const pick = <T,>(...list: T[]): T => list[any(list.length)];
const near = () =>
  new Date(NOW.getTime() + (any(200) - 100) * 1_800_000).toISOString();
const NAMES = ['Salmaa', 'محمد', "O'Neil", 'A'.repeat(60), '<b>x</b>'];

const randomChild = () => {
  const start = near();
  return {
    id: 1 + any(3),
    first_name: pick(...NAMES),
    packages: any(5) ? [] : [{ id: 1 }],
    latest_trial: pick(undefined, null, {
      id: 4,
      slug: 's',
      status: pick('scheduled', 'open', 'completed', 'cancelled', 'missed'),
      start_time: start,
      end_time: new Date(Date.parse(start) + 1_800_000).toISOString(),
      course_name: pick('IGCSE - G9 - Math', 'Math', ''),
      tutor_name: pick('Zienab Habib', ''),
    }),
  } as unknown as FamilyChild;
};
const randomRequest = (_: unknown, id: number) =>
  ({
    id,
    status: pick(
      'pending',
      'awaiting_approval',
      'booked',
      'unmatched',
      'refused',
      'cancelled',
    ),
    dispatch: pick('direct', 'fastest'),
    created_at: near(),
    start_time: near(),
    from_team: pick(true, false),
    exception_reply: pick(null, 'Ask again on Sunday'),
    tutor: pick(null, { id: 1, first_name: 'Test', last_name: null }),
    student: pick(null, { id: 1 + any(3), first_name: 'S' }),
    grade_subject: pick(null, { id: 2, full_course_name: 'IGCSE - G9 - Math' }),
  }) as unknown as FamilyTrial;
const randomFacts = (): TrialFacts => ({
  requests: Array.from({ length: any(5) }, randomRequest),
  followUps: Array.from({ length: any(3) }, () => ({
    student_id: 1 + any(3),
    session_id: 3,
    grade_subject_id: 2,
    exam_board_id: pick(null, 5),
    course_name: 'Math',
    tutor_first_name: pick(...NAMES),
    trial_on: near(),
    buy_path: '/buy?child=1',
  })) as unknown as TrialFollowUp[],
  allowance: [1, 2].map((id) => ({
    student_id: id,
    first_name: 'S',
    used: 0,
    left: any(3),
    max: 3,
  })),
  waitingFor: any(4) ? [] : [1 + any(3)],
  now: NOW,
});

const check = (child: FamilyChild, facts: TrialFacts, state: TrialStage) => {
  const own = facts.requests.filter((r) => r.student?.id === child.id);
  const open = own.some((r) =>
    ['pending', 'awaiting_approval'].includes(r.status),
  );
  // Never a second request while one waits, nor one they may not have
  if (state.stage === 'book') {
    expect(open).toBe(false);
    expect(
      facts.allowance.find((row) => row.student_id === child.id)?.left,
    ).toBeGreaterThan(0);
  }
  if (state.stage === 'sent') expect(own).toContain(state.request);
  if (state.stage === 'booked')
    expect(Date.parse(state.trial.end_time)).toBeGreaterThan(NOW.getTime());
  if (state.stage === 'done') expect(state.followUp.student_id).toBe(child.id);
};

describe('the free trial card, for any family', () => {
  for (const language of ['en', 'ar'])
    it(`follows its rules and says whole sentences in ${language}`, () => {
      const t = i18n.getFixedT(language);
      const seen = new Set<string>();
      for (let run = 0; run < 1500; run += 1) {
        const child = randomChild();
        const facts = randomFacts();
        const state = trialStage(child, facts);
        const hasCourse =
          child.packages.length > 0 || facts.waitingFor.includes(child.id);
        if (hasCourse) expect(state).toBeNull();
        if (!state) continue;
        check(child, facts, state);
        seen.add(
          state.stage === 'book'
            ? `book:${state.setback?.kind ?? 'new'}`
            : state.stage,
        );
        const card = trialCardContent(state, {
          child,
          t,
          locale: `${language}-u-nu-latn`,
          onOpen: () => undefined,
        });
        const said = [card.tag, card.title, card.note, card.text].join(' | ');
        expect(said).not.toMatch(
          /FAMILY\.|TRIAL\.|\{\{|undefined|\bnull\b|Invalid/,
        );
        const html = renderToStaticMarkup(
          <MemoryRouter>{card.actions}</MemoryRouter>,
        );
        expect(html).not.toMatch(/FAMILY\.|BUY\.|undefined|null/);
      }
      // Every state was met
      expect([...seen].sort()).toEqual([
        'book:cancelled',
        'book:new',
        'book:refused',
        'book:trial_cancelled',
        'book:trial_missed',
        'book:unmatched',
        'booked',
        'checking',
        'done',
        'sent',
      ]);
    });
});
