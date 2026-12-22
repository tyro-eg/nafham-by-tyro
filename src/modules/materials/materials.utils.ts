import type { Material } from '../../hooks/useMaterials';

export type FileKind = 'pdf' | 'image' | 'slides' | 'sheet' | 'doc';

/** What kind of file it is, for its icon */
export const fileKind = (material: Pick<Material, 'file' | 'title'>) => {
  const type = material.file?.content_type ?? '';
  const name = (material.file?.filename ?? material.title).toLowerCase();
  if (type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (type.startsWith('image/')) return 'image';
  if (type.includes('presentation') || /\.pptx?$/.test(name)) return 'slides';
  if (
    type.includes('sheet') ||
    type.includes('excel') ||
    /\.(xlsx?|csv)$/.test(name)
  )
    return 'sheet';
  return 'doc';
};

/** "8 Dec 2026" in the viewer's language */
export const formatDay = (iso: string, language: string) =>
  new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));

/**
 * A file belongs to a course when it names that course, or names none
 * (shared with the person "for any course"): a course card on My Courses
 */
export const ofCourse = (
  material: Pick<Material, 'grade_subject'>,
  courseId: number | undefined,
) => !material.grade_subject || material.grade_subject.id === courseId;
