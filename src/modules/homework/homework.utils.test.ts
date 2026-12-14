import { afterEach, describe, expect, it } from 'vitest';

import {
  assignmentErrorMessage,
  type Assignment,
  type AssignmentSummary,
  type MarkPoint,
} from '../../hooks/useAssignments';
import {
  MAX_ANSWER_FILE_BYTES,
  answerDraftKey,
  checkAnswerFiles,
  courseOptions,
  draftToKeep,
  feedbackHint,
  MAX_FEEDBACK_REPLY,
  newRubricPayload,
  reusableRubricId,
  replyProblem,
  formatRelative,
  isSentBack,
  canMarkNow,
  markBars,
  marksStrips,
  pastHomeworkOptions,
  readAnswerDraft,
  reuseFrom,
  rubricFormFrom,
  saveAnswerDraft,
  sharedCourses,
  statusChip,
  studentFilter,
  summaryItems,
  trendKey,
  ALL,
  listFilters,
  NO_PICK,
  pickStatus,
  pickTile,
  shownPick,
} from './homework.utils';
import { queryKeys } from '../../lib/queryKeys';

const at = (iso: string) => new Date(iso);

describe('due dates', () => {
  // Wednesday 9 Dec, 18:30; due Tuesday 15 Dec at 18:00 (5 days 23.5 hours)
  const now = at('2026-12-09T18:30:00');
  const due = '2026-12-15T18:00:00';

  it('the chip and the date line count the same days', () => {
    const chip = statusChip(
      { status: 'assigned', due_at: due } as Assignment,
      'student',
      now,
    );
    expect(chip.values?.count).toBe(6);
    expect(formatRelative(due, 'en', now)).toBe('in 6 days');
  });

  it('says tomorrow, yesterday, or the hours on the day', () => {
    expect(formatRelative('2026-12-10T09:00:00', 'en', now)).toBe('tomorrow');
    expect(formatRelative('2026-12-08T09:00:00', 'en', now)).toBe('yesterday');
    expect(formatRelative('2026-12-09T08:00:00', 'en', now)).toMatch(/ago$/);
  });

  it('keeps Latin digits in Arabic', () => {
    expect(formatRelative(due, 'ar', now)).toMatch(/6/);
  });
});

describe('answer files', () => {
  const file = (name: string, size: number) =>
    ({ name, size }) as unknown as File;

  it('leaves out files over 25 MB, empty ones, and any past ten', () => {
    const current = Array.from({ length: 8 }, (_, i) => file(`a${i}`, 10));
    const result = checkAnswerFiles(current, [
      file('big.pdf', MAX_ANSWER_FILE_BYTES + 1),
      file('blank.txt', 0),
      file('one.pdf', 10),
      file('two.pdf', 10),
      file('three.pdf', 10),
    ]);
    expect(result.kept.map((f) => f.name)).toEqual(['one.pdf', 'two.pdf']);
    expect(result.tooBig).toEqual(['big.pdf']);
    expect(result.empty).toEqual(['blank.txt']);
    expect(result.overLimit).toBe(1);
  });
});

describe('answer drafts', () => {
  // A small stand-in for the browser's storage (the tests run outside a browser)
  const store = new Map<string, string>();
  Object.assign(globalThis, {
    window: {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    },
  });
  afterEach(() => store.clear());

  it('keeps an unsent answer per person and homework, and clears it', () => {
    const key = answerDraftKey('HW-1', 7);
    saveAnswerDraft(key, 'half an answer');
    expect(readAnswerDraft(key)).toBe('half an answer');
    expect(readAnswerDraft(answerDraftKey('HW-1', 8))).toBe('');
    saveAnswerDraft(key, '   ');
    expect(readAnswerDraft(key)).toBe('');
  });
});

describe('course filter', () => {
  const pkg = (studentId: number, id: number, name: string) => ({
    student: { id: studentId },
    grade_subject: { id, full_course_name: name },
  });

  it('lists each course once by name, or one student’s', () => {
    const packages = [
      pkg(1, 20, 'IGCSE - Physics'),
      pkg(1, 10, 'IGCSE - Math'),
      pkg(2, 10, 'IGCSE - Math'),
    ];
    expect(courseOptions(packages).map((c) => c.name)).toEqual([
      'IGCSE - Math',
      'IGCSE - Physics',
    ]);
    expect(courseOptions(packages, '2').map((c) => c.id)).toEqual([10]);
  });
});

describe('sent back and closed', () => {
  const now = at('2026-12-09T18:30:00');
  const past = '2026-12-08T18:00:00';

  it('says sent back while it waits for the redo, even past due', () => {
    const sent = {
      status: 'assigned',
      due_at: past,
      changes_requested_at: '2026-12-07T10:00:00',
    } as Assignment;
    expect(isSentBack(sent)).toBe(true);
    expect(statusChip(sent, 'student', now).key).toBe('SENT_BACK');
    expect(statusChip(sent, 'tutor', now).key).toBe('SENT_BACK');
    // Handed in again: no longer waiting on the student
    const redone = { ...sent, status: 'submitted' } as Assignment;
    expect(isSentBack(redone)).toBe(false);
    expect(statusChip(redone, 'tutor', now).key).toBe('TO_REVIEW');
  });

  it('lets the tutor mark only handed-in or reviewed work, not sent back', () => {
    const sent = {
      status: 'assigned',
      due_at: past,
      changes_requested_at: '2026-12-07T10:00:00',
    } as Assignment;
    expect(canMarkNow(sent)).toBe(false);
    expect(canMarkNow({ ...sent, status: 'submitted' } as Assignment)).toBe(
      true,
    );
    expect(canMarkNow({ ...sent, status: 'reviewed' } as Assignment)).toBe(
      true,
    );
    expect(canMarkNow({ status: 'assigned', due_at: past } as Assignment)).toBe(
      false,
    );
  });

  it('says closed when no late answers are taken, else overdue', () => {
    const open = { status: 'assigned', due_at: past } as Assignment;
    expect(statusChip({ ...open, closed: true }, 'student', now).key).toBe(
      'CLOSED',
    );
    expect(statusChip(open, 'student', now).key).toBe('OVERDUE');
  });
});

describe('several students', () => {
  const math = { id: 10, name: 'Math' };
  const physics = { id: 20, name: 'Physics' };
  const art = { id: 30, name: 'Art' };

  it('offers only the courses every picked student takes', () => {
    expect(
      sharedCourses([
        [math, physics],
        [physics, math, art],
      ]),
    ).toEqual([math, physics]);
    expect(sharedCourses([[math], [art]])).toEqual([]);
    expect(sharedCourses([[art, math]])).toEqual([art, math]);
    expect(sharedCourses([])).toEqual([]);
  });
});

describe('use again', () => {
  const homework = (
    slug: string,
    title: string,
    courseId: number,
    created: string,
  ) =>
    ({
      slug,
      title,
      instructions: null,
      created_at: created,
      grade_subject: { id: courseId, full_course_name: 'Math' },
      rubric: null,
    }) as unknown as Assignment;

  it('lists past homework newest first, one per title and course', () => {
    const list = pastHomeworkOptions([
      homework('HW-1', 'Fractions', 10, '2026-12-01T10:00:00Z'),
      homework('HW-2', 'fractions ', 10, '2026-12-05T10:00:00Z'),
      homework('HW-3', 'Fractions', 20, '2026-12-02T10:00:00Z'),
      homework('HW-4', 'Algebra', 10, '2026-12-03T10:00:00Z'),
    ]);
    expect(list.map((a) => a.slug)).toEqual(['HW-2', 'HW-4', 'HW-3']);
  });

  it('copies the fields, not the students or the due date', () => {
    const source = {
      ...homework('HW-9', 'Fractions', 10, '2026-12-01T10:00:00Z'),
      instructions: 'Page 4',
      rubric: { id: 3 },
      accept_late: false,
    } as unknown as Assignment;
    expect(reuseFrom(source)).toEqual({
      title: 'Fractions',
      instructions: 'Page 4',
      grade_subject_id: '10',
      rubric_id: '3',
      accept_late: false,
      copy_of: 'HW-9',
    });
    // Older homework without the flag takes late answers, as the server
    const plain = homework('HW-8', 'Algebra', 10, '2026-12-01T10:00:00Z');
    expect(reuseFrom(plain)).toMatchObject({
      instructions: '',
      rubric_id: '',
      accept_late: true,
    });
  });
});

describe('summary strip', () => {
  const summary = {
    to_do: 3,
    late: 1,
    handed_in: 0,
    reviewed: 2,
    sent_back: 1,
  };

  it('puts what waits on the viewer first and leaves out zeros', () => {
    expect(summaryItems(summary, 'student').map((i) => i.key)).toEqual([
      'to_do',
      'late',
      'sent_back',
      'reviewed',
    ]);
    expect(
      summaryItems({ ...summary, handed_in: 5 }, 'tutor').map((i) => i.key),
    ).toEqual(['handed_in', 'late', 'sent_back', 'to_do', 'reviewed']);
  });

  it('lists no status on a tile: the tile key is its own filter', () => {
    const items = summaryItems({ ...summary, handed_in: 4 }, 'tutor');
    expect(items).toEqual([
      { key: 'handed_in', count: 4 },
      { key: 'late', count: 1 },
      { key: 'sent_back', count: 1 },
      { key: 'to_do', count: 3 },
      { key: 'reviewed', count: 2 },
    ]);
    expect(summaryItems(undefined, 'tutor')).toEqual([]);
  });
});

describe('list pick: one tile or one status', () => {
  it('a tile press picks only that tile and clears the status', () => {
    const late = pickTile(pickStatus('submitted'), 'late');
    expect(late).toEqual({ status: ALL, tile: 'late' });
    // Another tile replaces it; only one is ever pressed
    expect(pickTile(late, 'sent_back')).toEqual({
      status: ALL,
      tile: 'sent_back',
    });
  });

  it('pressing the pressed tile again lists everything', () => {
    expect(pickTile({ status: ALL, tile: 'to_do' }, 'to_do')).toEqual(NO_PICK);
  });

  it('a status clears the tile', () => {
    expect(pickStatus('reviewed')).toEqual({ status: 'reviewed', tile: null });
    expect(pickStatus(ALL)).toEqual(NO_PICK);
  });

  it('a pressed tile that is no longer shown stops filtering the list', () => {
    const sentBack = pickTile(NO_PICK, 'sent_back');
    // A parent pressed "Sent back" on All children, then picked a child
    // with nothing sent back: the tile is gone, so the list shows all
    const shown = summaryItems(
      { to_do: 0, late: 1, handed_in: 1, reviewed: 0, sent_back: 0 },
      'student',
    );
    expect(shownPick(sentBack, shown, true)).toEqual(NO_PICK);
    // Still shown: kept
    expect(shownPick(pickTile(NO_PICK, 'late'), shown, true)).toEqual({
      status: ALL,
      tile: 'late',
    });
    // Counts not loaded yet: kept until they are
    expect(shownPick(sentBack, [], false)).toEqual(sentBack);
    // A status pick is never touched
    expect(shownPick(pickStatus('reviewed'), shown, true)).toEqual(
      pickStatus('reviewed'),
    );
  });
});

describe('list query params', () => {
  const base = { studentId: ALL, courseId: ALL, query: '' };

  it.each(['to_do', 'late', 'handed_in', 'reviewed', 'sent_back'] as const)(
    'the %s tile sends filter=%s and no status',
    (tile) => {
      expect(listFilters({ ...base, pick: pickTile(NO_PICK, tile) })).toEqual({
        filter: tile,
      });
    },
  );

  it('a status sends status and no filter', () => {
    expect(listFilters({ ...base, pick: pickStatus('assigned') })).toEqual({
      status: 'assigned',
    });
    expect(listFilters({ ...base, pick: NO_PICK })).toEqual({});
  });

  it('never sends a tile and a status together', () => {
    const params = listFilters({
      ...base,
      pick: { status: 'submitted', tile: 'late' },
    });
    expect(params).toEqual({ filter: 'late' });
  });

  it('keeps the child, course and words with a tile', () => {
    expect(
      listFilters({
        pick: pickTile(NO_PICK, 'late'),
        studentId: '12',
        courseId: '7',
        query: 'algebra',
      }),
    ).toEqual({
      filter: 'late',
      student_id: 12,
      grade_subject_id: 7,
      q: 'algebra',
    });
  });

  it('gives each tile its own cache key', () => {
    const key = (tile: 'late' | 'to_do') =>
      JSON.stringify(
        queryKeys.assignments.list(
          listFilters({ ...base, pick: pickTile(NO_PICK, tile) }),
        ),
      );
    expect(key('late')).not.toEqual(key('to_do'));
  });
});

describe('a refused review', () => {
  it('shows the server message on a 422 for sent-back homework', () => {
    const message =
      'This homework was sent back; mark it when the student hands it in again';
    const error = { response: { status: 422, data: { errors: [message] } } };
    expect(assignmentErrorMessage(error, 'Could not save')).toBe(message);
  });
});

describe('feedback replies', () => {
  const reply = (role: 'student' | 'parent' | 'tutor', id: number) => ({
    id,
    body: 'x',
    created_at: '2026-12-10T10:00:00Z',
    author: { id, name: 'Someone', role },
  });
  const reviewed = (review: Partial<Assignment['review']> = {}) =>
    ({
      status: 'reviewed',
      review: {
        status: 'released',
        feedback_read_at: null,
        replies: [],
        ...review,
      },
    }) as unknown as Assignment;

  it('takes a reply that is not blank and at most 2000 characters', () => {
    expect(replyProblem('  ')).toBe('EMPTY');
    expect(replyProblem('x'.repeat(MAX_FEEDBACK_REPLY + 1))).toBe('TOO_LONG');
    expect(replyProblem(` ${'x'.repeat(MAX_FEEDBACK_REPLY)} `)).toBeNull();
  });

  it('tells the tutor when the student replied last, else when it was read', () => {
    expect(feedbackHint(reviewed())).toBeNull();
    expect(feedbackHint(reviewed({ feedback_read_at: '2026-12-10' }))).toBe(
      'READ',
    );
    expect(
      feedbackHint(
        reviewed({
          feedback_read_at: '2026-12-10',
          replies: [reply('parent', 1)],
        }),
      ),
    ).toBe('REPLIED');
    expect(
      feedbackHint(
        reviewed({
          feedback_read_at: '2026-12-10',
          replies: [reply('student', 1), reply('tutor', 2)],
        }),
      ),
    ).toBe('READ');
    expect(
      feedbackHint({
        status: 'submitted',
        review: { status: 'draft' },
      } as unknown as Assignment),
    ).toBeNull();
  });
});

describe('rubricFormFrom', () => {
  it('fills the new-rubric form from a template, points as text', () => {
    expect(
      rubricFormFrom({
        title: 'Essay / writing',
        criteria: [
          {
            name: 'Structure',
            description: 'Intro and conclusion',
            max_points: 5,
          },
          { name: 'Spelling', description: null, max_points: 3 },
        ],
      }),
    ).toEqual({
      title: 'Essay / writing',
      criteria: [
        {
          name: 'Structure',
          description: 'Intro and conclusion',
          max_points: '5',
        },
        { name: 'Spelling', description: '', max_points: '3' },
      ],
    });
  });

  it('gives fresh rows, so editing the form leaves the template alone', () => {
    const template = {
      title: 'Maths',
      criteria: [{ name: 'Method', description: null, max_points: 5 }],
    };
    const form = rubricFormFrom(template);
    form.criteria[0].name = 'Changed';
    expect(template.criteria[0].name).toBe('Method');
  });
});

describe('marks over time', () => {
  const mark = (percent: number, slug = `HW-${percent}`): MarkPoint => ({
    slug,
    title: `Homework ${percent}`,
    course: 'IGCSE - Grade 9 - Physics',
    percent,
    released_at: '2026-12-01T10:00:00Z',
  });
  const counts = {
    to_do: 0,
    late: 0,
    handed_in: 0,
    reviewed: 0,
    sent_back: 0,
  };

  it("shows a student's own marks, none for a tutor or an older server", () => {
    const own: AssignmentSummary = {
      ...counts,
      marks: [mark(60), mark(80)],
      trend: 'not_enough',
    };
    expect(marksStrips(own)).toEqual([
      { key: 'own', marks: own.marks, trend: 'not_enough' },
    ]);
    expect(marksStrips({ ...counts })).toEqual([]);
    expect(marksStrips(undefined)).toEqual([]);
  });

  it("shows each child's marks to a parent, or the picked child's", () => {
    const summary: AssignmentSummary = {
      ...counts,
      children: [
        {
          id: 1,
          first_name: 'Omar',
          last_name: 'Hassan',
          marks: [mark(50), mark(60), mark(70)],
          trend: 'up',
        },
        {
          id: 2,
          first_name: 'Lina',
          last_name: 'Hassan',
          marks: [mark(90)],
          trend: 'not_enough',
        },
        {
          id: 3,
          first_name: 'Ali',
          last_name: 'Hassan',
          marks: [],
          trend: 'not_enough',
        },
      ],
    };
    expect(marksStrips(summary).map((s) => [s.name, s.trend])).toEqual([
      ['Omar', 'up'],
      ['Lina', 'not_enough'],
    ]);
    expect(marksStrips(summary, '2').map((s) => s.key)).toEqual(['child-2']);
    expect(marksStrips(summary, '3')).toEqual([]);
  });

  it('names each direction, reading unknown ones as too few', () => {
    expect(trendKey('up')).toBe('UP');
    expect(trendKey('down')).toBe('DOWN');
    expect(trendKey('steady')).toBe('STEADY');
    expect(trendKey('not_enough')).toBe('NOT_ENOUGH');
    expect(trendKey(undefined)).toBe('NOT_ENOUGH');
  });

  it('draws bars as tall as the percent, oldest on the left', () => {
    const bars = markBars([100, 50, 0], { width: 38, height: 20, gap: 4 });
    expect(bars.map((b) => b.x)).toEqual([0, 14, 28]);
    expect(bars.map((b) => b.width)).toEqual([10, 10, 10]);
    expect(bars.map((b) => b.height)).toEqual([20, 10, 2]);
    expect(bars.map((b) => b.y)).toEqual([0, 10, 18]);
    expect(markBars([140], { width: 10, height: 20 })[0].height).toBe(20);
    expect(markBars([], { width: 10, height: 20 })).toEqual([]);
  });
});

describe('studentFilter', () => {
  it('keeps the pick for a tutor and for a parent on all children', () => {
    expect(studentFilter('7', { isParent: false, allChildren: false })).toBe(
      '7',
    );
    expect(studentFilter('7', { isParent: true, allChildren: true })).toBe('7');
  });

  it('ignores a child pick while the header names one child', () => {
    // From the family page (?student=7), or child 7 picked before the
    // parent switched the header to child 9: the list is the header's child
    expect(studentFilter('7', { isParent: true, allChildren: false })).toBe(
      'all',
    );
  });
});

describe('draftToKeep', () => {
  it('keeps nothing once the text is what was handed in, ends trimmed', () => {
    // The answer goes out trimmed: "Answer\n" was handed in as "Answer"
    expect(draftToKeep('Answer\n', 'Answer')).toBe('');
    expect(draftToKeep('  ', null)).toBe('');
    expect(draftToKeep('', undefined)).toBe('');
  });

  it('keeps a changed answer as it was typed', () => {
    expect(draftToKeep('Answer, longer ', 'Answer')).toBe('Answer, longer ');
    expect(draftToKeep('New', null)).toBe('New');
  });
});

describe('rubric made in the assign form', () => {
  const form = {
    title: ' Essay ',
    criteria: [
      { name: ' Structure ', description: ' ', max_points: '5' },
      { name: 'Spelling', description: 'Each word', max_points: '3' },
    ],
  };

  it('is sent trimmed with points as numbers', () => {
    expect(newRubricPayload(form)).toEqual({
      title: 'Essay',
      criteria: [
        { name: 'Structure', description: undefined, max_points: 5 },
        { name: 'Spelling', description: 'Each word', max_points: 3 },
      ],
    });
  });

  it('is made once: a retry after a failed send reuses it', () => {
    const payload = newRubricPayload(form);
    expect(reusableRubricId(payload, null)).toBeNull();
    const made = { payload, id: 41 };
    expect(reusableRubricId(newRubricPayload({ ...form }), made)).toBe(41);
    // Changed before the retry: a new rubric is made
    const changed = newRubricPayload({
      ...form,
      criteria: [{ ...form.criteria[0], max_points: '6' }, form.criteria[1]],
    });
    expect(reusableRubricId(changed, made)).toBeNull();
  });
});
