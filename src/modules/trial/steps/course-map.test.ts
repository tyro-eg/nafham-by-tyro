import { describe, expect, it } from 'vitest';
import {
  asksExamBoard,
  asksLevel,
  compareGrades,
  curriculumName,
  offersGrade,
  offersStage,
  shownCurriculum,
  stageOf,
} from './course-map';

describe('stageOf (Nafham System: grades count to stages)', () => {
  it('KG is PreSchool, G1–6 Primary, G7–9 Preparatory, G10+ Secondary', () => {
    expect(stageOf('KG1')).toBe('PRESCHOOL');
    expect(stageOf('KG2')).toBe('PRESCHOOL');
    expect(stageOf('G1')).toBe('PRIMARY');
    expect(stageOf('G6')).toBe('PRIMARY');
    expect(stageOf('G7')).toBe('PREPARATORY');
    expect(stageOf('G9')).toBe('PREPARATORY');
    expect(stageOf('G10')).toBe('SECONDARY');
    expect(stageOf('G12')).toBe('SECONDARY');
    expect(stageOf('Grade 11')).toBe('SECONDARY');
  });

  it('IB counts in PYP, MYP and DP', () => {
    expect(stageOf('G5', 'IB')).toBe('PYP');
    expect(stageOf('G6', 'IB')).toBe('MYP');
    expect(stageOf('G10', 'IB')).toBe('MYP');
    expect(stageOf('G11', 'IB')).toBe('DP');
    expect(stageOf('PYP3', 'IB')).toBe('PYP');
    expect(stageOf('MYP5', 'IB')).toBe('MYP');
    expect(stageOf('DP1', 'IB')).toBe('DP');
  });

  it('places the named grades the backend has', () => {
    expect(stageOf('KS1')).toBe('PRIMARY');
    expect(stageOf('Checkpoint')).toBe('PREPARATORY');
    expect(stageOf('Secondary')).toBe('SECONDARY');
    expect(stageOf('University')).toBe('UNIVERSITY');
    expect(stageOf('Adults')).toBe('ADULTS');
    expect(stageOf('Unspecified')).toBe('OTHER');
  });

  it('reads "Year N" as grade N, as Nafham System does', () => {
    expect(stageOf('Year 10', 'IGCSE')).toBe('SECONDARY');
    expect(stageOf('Year 12', 'IGCSE')).toBe('SECONDARY');
    expect(stageOf('Year 8', 'British System')).toBe('PREPARATORY');
    expect(stageOf('Year 3', 'British System')).toBe('PRIMARY');
    expect(stageOf('Year 7', 'IB')).toBe('MYP');
    expect(stageOf('Year 2', 'University')).toBe('UNIVERSITY');
  });

  it('keeps IGCSE courses on grades named "Year N"', () => {
    expect(offersStage('IGCSE', stageOf('Year 10', 'IGCSE'))).toBe(true);
    expect(
      offersStage('British System', stageOf('Year 11', 'British System')),
    ).toBe(false);
  });
});

describe('asksLevel', () => {
  it('British System never asks one', () => {
    expect(asksLevel('British System', 'PREPARATORY')).toBe(false);
    expect(asksLevel('British System', 'PRIMARY')).toBe(false);
  });

  it('IGCSE, American and IB ask one at Secondary (DP) only', () => {
    expect(asksLevel('IGCSE', 'SECONDARY')).toBe(true);
    expect(asksLevel('IGCSE', 'PREPARATORY')).toBe(false);
    expect(asksLevel('American Diploma', 'SECONDARY')).toBe(true);
    expect(asksLevel('American System', 'SECONDARY')).toBe(true);
    expect(asksLevel('American System', 'PRIMARY')).toBe(false);
    expect(asksLevel('IB', 'DP')).toBe(true);
    expect(asksLevel('IB', 'MYP')).toBe(false);
  });

  it('other curricula never ask one', () => {
    expect(asksLevel('UAE National', 'SECONDARY')).toBe(false);
    expect(asksLevel('Egyptian National Languages', 'SECONDARY')).toBe(false);
  });
});

describe('asksExamBoard', () => {
  it('only IGCSE', () => {
    expect(asksExamBoard('IGCSE')).toBe(true);
    expect(asksExamBoard('British System')).toBe(false);
    expect(asksExamBoard('Pre-IGCSE')).toBe(false);
    expect(asksExamBoard('American Diploma')).toBe(false);
  });
});

describe('offersGrade', () => {
  it('leaves out grades named after a stage', () => {
    expect(offersGrade('IGCSE', 'Secondary')).toBe(false);
    expect(offersGrade('British System', 'Primary')).toBe(false);
    expect(offersGrade('American System', 'Preparatory')).toBe(false);
    expect(offersGrade('IGCSE', 'G10')).toBe(true);
  });
  it('IGCSE has Grade 9 too, with levels; not G8', () => {
    expect(offersGrade('IGCSE', 'G9')).toBe(true);
    expect(offersGrade('IGCSE', 'Year 9')).toBe(true);
    expect(offersGrade('IGCSE', 'G8')).toBe(false);
    expect(asksLevel('IGCSE', 'PREPARATORY', 'G9')).toBe(true);
    expect(asksLevel('British System', 'PREPARATORY', 'G9')).toBe(false);
    expect(offersGrade('British System', 'G9')).toBe(true);
    expect(offersGrade('Pre-IGCSE', 'G9')).toBe(true);
  });
});

describe('offersStage: British Secondary is IGCSE', () => {
  it('British System has no Secondary', () => {
    expect(offersStage('British System', 'SECONDARY')).toBe(false);
    expect(offersStage('British System', 'PREPARATORY')).toBe(true);
    expect(offersStage('British System', 'PRESCHOOL')).toBe(true);
  });

  it('IGCSE is Secondary only', () => {
    expect(offersStage('IGCSE', 'SECONDARY')).toBe(true);
    expect(offersStage('IGCSE', 'PREPARATORY')).toBe(false);
    expect(offersStage('IGCSE', 'PRIMARY')).toBe(false);
  });

  it('other curricula keep every stage', () => {
    expect(offersStage('American System', 'SECONDARY')).toBe(true);
    expect(offersStage('Pre-IGCSE', 'PREPARATORY')).toBe(true);
  });
});

describe('curriculum names', () => {
  it("uses Nafham System's names and hides the import's placeholder", () => {
    expect(curriculumName('Kuwaiti National')).toBe('Kuwait National');
    expect(curriculumName('Jordanian National')).toBe('Jordan National');
    expect(curriculumName('British System')).toBe('British System');
    expect(shownCurriculum('Unknown (import)')).toBe(false);
    expect(shownCurriculum('IGCSE')).toBe(true);
  });
});

describe('compareGrades', () => {
  it('orders KG before grades, and grades by number', () => {
    expect(['G10', 'G2', 'KG2', 'G1', 'KG1'].sort(compareGrades)).toEqual([
      'KG1',
      'KG2',
      'G1',
      'G2',
      'G10',
    ]);
  });
});

describe('compareGrades with named grades', () => {
  it('puts named grades after the numbered ones', () => {
    expect(['Primary', 'KS1', 'G2', 'G1'].sort(compareGrades)).toEqual([
      'G1',
      'G2',
      'KS1',
      'Primary',
    ]);
    expect(['Preschool', 'KG2', 'KG'].sort(compareGrades)).toEqual([
      'KG',
      'KG2',
      'Preschool',
    ]);
  });
});
