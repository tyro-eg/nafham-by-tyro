import type { BankCategory, BankItem } from '../../hooks/useHomeworkBank';
import type { HomeworkPrefill } from './homework.utils';

/** Fields of new or edited bank homework (sent as multipart FormData) */
export interface BankItemPayload {
  title?: string;
  instructions?: string;
  /** null leaves it with no course: the tutor picks one when setting it */
  grade_subject_id?: number | null;
  rubric_id?: number | null;
  accept_late?: boolean;
  /** null leaves it uncategorised */
  category_id?: number | null;
  /** New files (on an edit they join the kept ones) */
  attachments?: File[];
  /** On an edit: files to take off */
  remove_attachment_ids?: number[];
}

/** Rails nested keys: bank_item[title], bank_item[attachments][] ... An
 * empty value clears an optional link (course, rubric, category). */
export const bankItemFormData = (payload: BankItemPayload): FormData => {
  const form = new FormData();
  if (payload.title !== undefined)
    form.append('bank_item[title]', payload.title);
  if (payload.instructions !== undefined) {
    form.append('bank_item[instructions]', payload.instructions);
  }
  (['grade_subject_id', 'rubric_id', 'category_id'] as const).forEach((key) => {
    const value = payload[key];
    if (value !== undefined) {
      form.append(`bank_item[${key}]`, value === null ? '' : String(value));
    }
  });
  if (payload.accept_late !== undefined) {
    form.append('bank_item[accept_late]', String(payload.accept_late));
  }
  payload.attachments?.forEach((file) =>
    form.append('bank_item[attachments][]', file, file.name),
  );
  payload.remove_attachment_ids?.forEach((id) =>
    form.append('bank_item[remove_attachment_ids][]', String(id)),
  );
  return form;
};

export interface BankGroup {
  /** null for the uncategorised ones */
  category: BankCategory | null;
  items: BankItem[];
}

/**
 * Bank homework grouped by category, in the tutor's category order, the
 * uncategorised ones (and any whose category is not listed) last. Empty
 * groups are left out.
 */
export const groupBankItems = (
  items: BankItem[],
  categories: BankCategory[],
): BankGroup[] => {
  const ordered = [...categories].sort(
    (a, b) => a.position - b.position || a.name.localeCompare(b.name),
  );
  const known = new Set(ordered.map((category) => category.id));
  const groups: BankGroup[] = ordered.map((category) => ({
    category,
    items: items.filter((item) => item.category_id === category.id),
  }));
  groups.push({
    category: null,
    items: items.filter(
      (item) => item.category_id === null || !known.has(item.category_id),
    ),
  });
  return groups.filter((group) => group.items.length > 0);
};

/**
 * What the assign form takes from bank homework: title, instructions, its
 * course if it has one (else the tutor picks), rubric and late setting.
 * Students and the due date are picked fresh.
 */
export const bankPrefill = (
  item: BankItem,
): Omit<HomeworkPrefill, 'copy_of'> & { bank_item_id: number } => ({
  title: item.title,
  instructions: item.instructions ?? '',
  grade_subject_id: item.grade_subject ? String(item.grade_subject.id) : '',
  rubric_id: item.rubric ? String(item.rubric.id) : '',
  accept_late: item.accept_late,
  bank_item_id: item.id,
});

export const MAX_CATEGORY_NAME = 60;

/**
 * Why a category name cannot be used, as a translation key under
 * HOMEWORK.BANK.CATEGORIES, or null when it can: names are unique per
 * tutor whatever the case or spacing. `editingId` is the one being renamed.
 */
export const categoryNameProblem = (
  name: string,
  categories: BankCategory[],
  editingId?: number,
): 'NAME_REQUIRED' | 'NAME_TOO_LONG' | 'NAME_TAKEN' | null => {
  const tidy = name.replace(/\s+/g, ' ').trim();
  if (!tidy) return 'NAME_REQUIRED';
  if (tidy.length > MAX_CATEGORY_NAME) return 'NAME_TOO_LONG';
  const taken = categories.some(
    (category) =>
      category.id !== editingId &&
      category.name.trim().toLowerCase() === tidy.toLowerCase(),
  );
  return taken ? 'NAME_TAKEN' : null;
};

/** Bank homework keeps up to 10 files of up to 25 MB each (as the server) */
export const MAX_BANK_FILES = 10;
export const MAX_BANK_FILE_BYTES = 25 * 1024 * 1024;

/**
 * The picked files that fit next to the ones it already has, and whether
 * any were left out (empty, over 25 MB, or past the 10-file limit)
 */
export const checkBankFiles = (existing: number, added: File[]) => {
  const kept: File[] = [];
  let refused = 0;
  added.forEach((file) => {
    if (
      file.size === 0 ||
      file.size > MAX_BANK_FILE_BYTES ||
      existing + kept.length >= MAX_BANK_FILES
    ) {
      refused += 1;
    } else {
      kept.push(file);
    }
  });
  return { kept, refused };
};
