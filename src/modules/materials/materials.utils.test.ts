import { describe, expect, it } from 'vitest';
import {
  materialFormData,
  sharedByMe,
  tooBig,
  MAX_FILE_BYTES,
  type Material,
} from '../../hooks/useMaterials';
import { fileKind, ofCourse } from './materials.utils';

const material = (overrides: Partial<Material> = {}): Material => ({
  id: 1,
  title: 'sheet.pdf',
  note: null,
  created_at: '2026-12-08T10:00:00Z',
  uploaded_as: 'tutor',
  source: 'upload',
  homework: [],
  file: {
    id: 1,
    filename: 'sheet.pdf',
    url: 'http://localhost/sheet.pdf',
    content_type: 'application/pdf',
    byte_size: 1200,
  },
  tutor: { id: 7, name: 'Nada Tharwat' },
  student: { id: 9, name: 'Omar Hafez' },
  uploaded_by: { id: 7, name: 'Nada Tharwat' },
  grade_subject: null,
  can_delete: true,
  ...overrides,
});

describe('materials', () => {
  it('names the file kind for its icon', () => {
    expect(fileKind(material())).toBe('pdf');
    const image = material({
      file: {
        ...material().file!,
        content_type: 'image/png',
        filename: 'a.png',
      },
    });
    expect(fileKind(image)).toBe('image');
    const slides = material({
      file: {
        ...material().file!,
        content_type:
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        filename: 'lesson.pptx',
      },
    });
    expect(fileKind(slides)).toBe('slides');
    const sheet = material({
      file: {
        ...material().file!,
        content_type: 'text/csv',
        filename: 'marks.csv',
      },
    });
    expect(fileKind(sheet)).toBe('sheet');
  });

  it('tells sent from received for each side', () => {
    expect(sharedByMe(material(), true)).toBe(true);
    expect(sharedByMe(material(), false)).toBe(false);
    expect(sharedByMe(material({ uploaded_as: 'parent' }), false)).toBe(true);
    expect(sharedByMe(material({ uploaded_as: 'student' }), true)).toBe(false);
  });

  it('sends the other side, the course, the note and the files', () => {
    const file = new File(['%PDF'], 'sheet.pdf', { type: 'application/pdf' });
    const tutorForm = materialFormData({
      personId: 9,
      asTutor: true,
      gradeSubjectId: 3,
      note: 'For Sunday',
      files: [file],
    });
    expect(tutorForm.get('material[student_id]')).toBe('9');
    expect(tutorForm.get('material[tutor_id]')).toBeNull();
    expect(tutorForm.get('material[grade_subject_id]')).toBe('3');
    expect(tutorForm.get('material[note]')).toBe('For Sunday');
    expect(tutorForm.getAll('material[files][]')).toHaveLength(1);

    const studentForm = materialFormData({
      personId: 7,
      asTutor: false,
      files: [file],
    });
    expect(studentForm.get('material[tutor_id]')).toBe('7');
    expect(studentForm.get('material[grade_subject_id]')).toBeNull();
  });

  it('flags files over 25 MB', () => {
    const small = new File(['a'], 'a.pdf');
    const big = { size: MAX_FILE_BYTES + 1 } as File;
    expect(tooBig(small)).toBe(false);
    expect(tooBig(big)).toBe(true);
  });
});

describe('ofCourse', () => {
  const math = { id: 7, full_course_name: 'IGCSE Maths' };

  it('keeps files of the course and files for any course', () => {
    expect(ofCourse(material({ grade_subject: math }), 7)).toBe(true);
    expect(ofCourse(material({ grade_subject: null }), 7)).toBe(true);
  });

  it('leaves out files of another course', () => {
    expect(ofCourse(material({ grade_subject: math }), 8)).toBe(false);
  });
});
