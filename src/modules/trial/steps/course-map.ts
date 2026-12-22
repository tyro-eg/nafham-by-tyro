/**
 * The course map Nafham System uses (Find an Instructor), for the trial and
 * buy wizards:
 * - Curriculum, then grade. Grades sit under their stage: KG is PreSchool,
 *   G1–6 Primary, G7–9 Preparatory, G10 and up Secondary; IB counts in PYP,
 *   MYP and DP.
 * - British System has no Secondary: it ends at Preparatory (G9). British
 *   Secondary is IGCSE, its own curriculum: Secondary plus Grade 9 (17 Dec
 *   2026), with levels (OL, AS…) at Grade 9 too.
 * - Grades named after a stage (Primary, Preparatory, Secondary) are stage
 *   names, not grades a family picks, so the picker leaves them out.
 * - A level (OL, AS, A2…) only for IGCSE, American and IB, and only at
 *   Secondary (DP for IB). Every other curriculum is grade and subject only.
 * - An exam board (Cambridge, Edexcel, Oxford…) only for IGCSE.
 * - "Year N" is grade N, as in Nafham System (its importer reads "Year 10"
 *   as G10): staging's IGCSE grade is "Year 10", which is Secondary. Only
 *   under a University curriculum is "Year N" a university year.
 */

export const STAGES = [
  'PRESCHOOL',
  'PRIMARY',
  'PREPARATORY',
  'SECONDARY',
  'PYP',
  'MYP',
  'DP',
  'UNIVERSITY',
  'ADULTS',
  'OTHER',
] as const;
export type Stage = (typeof STAGES)[number];

const isIB = (curriculum: string) =>
  /^(ib|international baccalaureate)\b/i.test(curriculum.trim());
const isBritishSystem = (curriculum: string) =>
  /^british\b/i.test(curriculum.trim());
const isIGCSE = (curriculum: string) => /^igcse\b/i.test(curriculum.trim());
const isUniversity = (curriculum: string) =>
  /^universit/i.test(curriculum.trim());

/** The stage a grade belongs to, as Nafham System counts it */
export const stageOf = (grade: string, curriculum = ''): Stage => {
  const g = grade.trim().toUpperCase();
  if (/^(KG|FS|PRE-?SCHOOL)/.test(g)) return 'PRESCHOOL';
  if (/^PYP/.test(g)) return 'PYP';
  if (/^MYP/.test(g)) return 'MYP';
  if (/^DP/.test(g)) return 'DP';
  if (/^KS[12]$/.test(g) || g === 'PRIMARY') return 'PRIMARY';
  if (g === 'PREPARATORY' || g === 'CHECKPOINT') return 'PREPARATORY';
  if (g === 'SECONDARY') return 'SECONDARY';
  if (/^UNIVERSITY/.test(g)) return 'UNIVERSITY';
  if (/^YEAR\s*\d/.test(g) && isUniversity(curriculum)) return 'UNIVERSITY';
  if (/^ADULT/.test(g)) return 'ADULTS';
  const number = /^(?:G|GRADE|YEAR)\s*-?\s*(\d{1,2})$/.exec(g);
  if (!number) return 'OTHER';
  const n = Number(number[1]);
  if (n < 1) return 'OTHER';
  if (isIB(curriculum)) return n <= 5 ? 'PYP' : n <= 10 ? 'MYP' : 'DP';
  return n <= 6 ? 'PRIMARY' : n <= 9 ? 'PREPARATORY' : 'SECONDARY';
};

/** British System has no Secondary (that is IGCSE); IGCSE is Secondary only */
export const offersStage = (curriculum: string, stage: Stage): boolean => {
  if (isBritishSystem(curriculum)) return stage !== 'SECONDARY';
  if (isIGCSE(curriculum)) return stage === 'SECONDARY';
  return true;
};

const isGrade9 = (grade: string) =>
  /^(?:G|GRADE|YEAR)\s*-?\s*9$/i.test(grade.trim());

/** A grade named after its stage ("Secondary"): not shown in the picker */
const STAGE_NAME = /^(primary|prep|preparatory|secondary)$/i;

/** Grades the picker shows for a curriculum (IGCSE: Secondary and Grade 9) */
export const offersGrade = (curriculum: string, grade: string): boolean => {
  if (STAGE_NAME.test(grade.trim())) return false;
  if (isIGCSE(curriculum) && isGrade9(grade)) return true;
  return offersStage(curriculum, stageOf(grade, curriculum));
};

/** IGCSE, American and IB ask a level, at Secondary (DP for IB) only, and IGCSE at Grade 9 */
export const asksLevel = (
  curriculum: string,
  stage: Stage,
  grade = '',
): boolean =>
  (isIGCSE(curriculum) && isGrade9(grade)) ||
  ((isIGCSE(curriculum) ||
    /^(american|ib|international baccalaureate)\b/i.test(curriculum.trim())) &&
    (stage === 'SECONDARY' || stage === 'DP'));

/** Only IGCSE asks which exam board the student sits */
export const asksExamBoard = (curriculum: string): boolean =>
  isIGCSE(curriculum);

/** Curricula the website has that Nafham System does not offer */
const HIDDEN = /^unknown\b/i;
export const shownCurriculum = (name: string): boolean => !HIDDEN.test(name);

/** The website's curriculum names in Nafham System's words */
const NAMES: Record<string, string> = {
  'kuwaiti national': 'Kuwait National',
  'jordanian national': 'Jordan National',
};
export const curriculumName = (name: string): string =>
  NAMES[name.trim().toLowerCase()] ?? name;

/** Grades in the order they are taught (KG1, KG2, G1 … G12), named ones last */
export const compareGrades = (a: string, b: string): number => {
  const rank = (g: string) =>
    /^(kg|fs)\d*$/i.test(g.trim())
      ? 0
      : /^(g|grade)\s*\d/i.test(g.trim())
        ? 1
        : 2;
  return (
    rank(a) - rank(b) ||
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );
};
