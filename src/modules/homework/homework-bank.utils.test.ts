import { describe, expect, it } from 'vitest';

import type { BankCategory, BankItem } from '../../hooks/useHomeworkBank';
import {
  MAX_BANK_FILE_BYTES,
  bankItemFormData,
  checkBankFiles,
  bankPrefill,
  categoryNameProblem,
  groupBankItems,
} from './homework-bank.utils';

const category = (id: number, name: string, position: number) =>
  ({ id, name, position }) as BankCategory;

const item = (id: number, categoryId: number | null, extra = {}) =>
  ({
    id,
    title: `Item ${id}`,
    instructions: null,
    accept_late: true,
    category_id: categoryId,
    grade_subject: null,
    rubric: null,
    attachments: [],
    ...extra,
  }) as unknown as BankItem;

describe('groupBankItems', () => {
  const algebra = category(1, 'Algebra', 1);
  const geometry = category(2, 'Geometry', 0);

  it('follows the category order and puts the uncategorised last', () => {
    const groups = groupBankItems(
      [item(1, 1), item(2, null), item(3, 2), item(4, 1)],
      [algebra, geometry],
    );
    expect(groups.map((g) => g.category?.name ?? null)).toEqual([
      'Geometry',
      'Algebra',
      null,
    ]);
    expect(groups[1].items.map((i) => i.id)).toEqual([1, 4]);
  });

  it('leaves out empty groups and treats an unknown category as none', () => {
    const groups = groupBankItems([item(1, 99)], [algebra]);
    expect(groups).toHaveLength(1);
    expect(groups[0].category).toBeNull();
    expect(groups[0].items.map((i) => i.id)).toEqual([1]);
  });
});

describe('bankPrefill', () => {
  it('takes the course when the bank homework has one', () => {
    const prefill = bankPrefill(
      item(7, null, {
        title: 'Fractions',
        instructions: 'Do 1 to 10',
        accept_late: false,
        grade_subject: { id: 3, full_course_name: 'Maths' },
        rubric: { id: 5, title: 'R', criteria: [] },
      }),
    );
    expect(prefill).toEqual({
      title: 'Fractions',
      instructions: 'Do 1 to 10',
      grade_subject_id: '3',
      rubric_id: '5',
      accept_late: false,
      bank_item_id: 7,
    });
  });

  it('leaves the course to pick when it has none', () => {
    const prefill = bankPrefill(item(8, null));
    expect(prefill.grade_subject_id).toBe('');
    expect(prefill.rubric_id).toBe('');
    expect(prefill.instructions).toBe('');
  });
});

describe('categoryNameProblem', () => {
  const categories = [category(1, 'Algebra', 0), category(2, 'Exam prep', 1)];

  it('needs a name of at most 60 characters', () => {
    expect(categoryNameProblem('   ', categories)).toBe('NAME_REQUIRED');
    expect(categoryNameProblem('x'.repeat(61), categories)).toBe(
      'NAME_TOO_LONG',
    );
  });

  it('refuses a name already used, whatever the case or spacing', () => {
    expect(categoryNameProblem(' algebra ', categories)).toBe('NAME_TAKEN');
    expect(categoryNameProblem('exam   prep', categories)).toBe('NAME_TAKEN');
    expect(categoryNameProblem('Geometry', categories)).toBeNull();
  });

  it('lets a category keep its own name when renamed', () => {
    expect(categoryNameProblem('ALGEBRA', categories, 1)).toBeNull();
  });
});

describe('checkBankFiles', () => {
  const file = (name: string, size: number) =>
    ({ name, size }) as unknown as File;

  it('keeps what fits next to the files it already has', () => {
    const result = checkBankFiles(8, [
      file('a', 10),
      file('empty', 0),
      file('huge', MAX_BANK_FILE_BYTES + 1),
      file('b', 10),
      file('c', 10),
    ]);
    expect(result.kept.map((f) => f.name)).toEqual(['a', 'b']);
    expect(result.refused).toBe(3);
  });
});

describe('bankItemFormData', () => {
  it('sends only what is given, clearing links with an empty value', () => {
    const file = new File(['x'], 'sheet.pdf');
    const form = bankItemFormData({
      title: 'Fractions',
      grade_subject_id: null,
      category_id: 4,
      accept_late: false,
      attachments: [file],
      remove_attachment_ids: [11, 12],
    });
    expect(form.get('bank_item[title]')).toBe('Fractions');
    expect(form.has('bank_item[instructions]')).toBe(false);
    expect(form.get('bank_item[grade_subject_id]')).toBe('');
    expect(form.has('bank_item[rubric_id]')).toBe(false);
    expect(form.get('bank_item[category_id]')).toBe('4');
    expect(form.get('bank_item[accept_late]')).toBe('false');
    expect((form.get('bank_item[attachments][]') as File).name).toBe(
      'sheet.pdf',
    );
    expect(form.getAll('bank_item[remove_attachment_ids][]')).toEqual([
      '11',
      '12',
    ]);
  });
});
