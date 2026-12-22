import { useMemo } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { get, post, remove } from '../assets/utils/api';
import { queryKeys, type MaterialFilters } from '../lib/queryKeys';
import type { AttachmentFile } from './useAssignments';

/**
 * The Materials page: files a tutor and a student share with each other.
 * A tutor uploads for one of their students; a student (or their parent,
 * through the picked child) uploads for one of their tutors. Hooks stay
 * silent; components surface errors.
 */
export type MaterialUploader = 'tutor' | 'student' | 'parent';

/** upload: put on this page; homework: a homework file; chat: sent in the lesson chat */
export type MaterialSource = 'upload' | 'homework' | 'chat';

export interface MaterialPerson {
  id: number;
  name: string;
}

export interface Material {
  id: number;
  title: string;
  note: string | null;
  created_at: string;
  uploaded_as: MaterialUploader;
  source: MaterialSource;
  /** The homework it goes with, if any */
  homework: { slug: string; title: string }[];
  file: AttachmentFile | null;
  tutor: MaterialPerson;
  student: MaterialPerson;
  uploaded_by: MaterialPerson;
  grade_subject: { id: number; full_course_name: string } | null;
  /** Only whoever uploaded it may delete it */
  can_delete: boolean;
}

/** Someone the viewer can share with: a student (tutor's view) or a tutor */
export interface MaterialContact {
  id: number;
  name: string;
  avatar: string | null;
  courses: { id: number; full_course_name: string }[];
}

/** A parent names the child a call is about (X-Child-Id), from a course card */
export type ChildHeaders = Record<string, string> | undefined;

export interface MaterialPayload {
  /** The other side: a student for a tutor, a tutor for a student */
  personId: number;
  asTutor: boolean;
  gradeSubjectId?: number | null;
  note?: string;
  files: File[];
  headers?: ChildHeaders;
}

interface MaterialsResponse {
  data: Material[];
  meta: { count: number; page: number; pages: number };
}

/** Same limits as the backend (Material::MAX_BYTES, MAX_FILES) */
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_FILES = 10;
export const ACCEPTED_FILES = [
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.txt',
  '.csv',
  'image/*',
].join(',');

const PAGE_SIZE = 100;

/** Rails nested keys: material[student_id], material[files][] ... */
export const materialFormData = (payload: MaterialPayload): FormData => {
  const form = new FormData();
  form.append(
    payload.asTutor ? 'material[student_id]' : 'material[tutor_id]',
    String(payload.personId),
  );
  if (payload.gradeSubjectId) {
    form.append('material[grade_subject_id]', String(payload.gradeSubjectId));
  }
  form.append('material[note]', payload.note ?? '');
  payload.files.forEach((file) =>
    form.append('material[files][]', file, file.name),
  );
  return form;
};

/** The viewer's shared files, newest first (the first PAGE_SIZE) */
export function useMaterials(
  filters: MaterialFilters = {},
  enabled = true,
  headers?: ChildHeaders,
) {
  return useQuery({
    queryKey: queryKeys.materials.list(filters),
    queryFn: async (): Promise<MaterialsResponse> => {
      const response = await get('/materials', {
        params: { ...filters, per_page: PAGE_SIZE, page: 1 },
        config: { headers },
      });
      return response.data as MaterialsResponse;
    },
    enabled,
  });
}

/** How many files a course card loads at a time */
export const MATERIALS_PAGE_SIZE = 50;

/**
 * The viewer's shared files, a page at a time (a course card on My
 * Courses): `fetchNextPage` loads more, `count` is how many there are
 */
export function useMaterialPages(
  filters: MaterialFilters,
  headers?: ChildHeaders,
) {
  const query = useInfiniteQuery({
    queryKey: [...queryKeys.materials.all, 'pages', filters],
    initialPageParam: 1,
    queryFn: async ({ pageParam }): Promise<MaterialsResponse> => {
      const response = await get('/materials', {
        params: { ...filters, per_page: MATERIALS_PAGE_SIZE, page: pageParam },
        config: { headers },
      });
      return response.data as MaterialsResponse;
    },
    getNextPageParam: (last) =>
      last.meta && last.meta.page < last.meta.pages
        ? last.meta.page + 1
        : undefined,
  });
  const pages = query.data?.pages;
  const materials = useMemo(
    () => (pages ?? []).flatMap((page) => page.data),
    [pages],
  );
  const count = pages?.[0]?.meta?.count ?? materials.length;
  return { ...query, materials, count };
}

/** Who the viewer can share with, and on which courses */
export function useMaterialContacts(enabled = true) {
  return useQuery({
    queryKey: queryKeys.materials.contacts(),
    queryFn: async (): Promise<MaterialContact[]> => {
      const response = await get('/materials/contacts');
      return (response.data as { data: MaterialContact[] }).data;
    },
    enabled,
  });
}

export function useUploadMaterials() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: MaterialPayload) => {
      const response = await post('/materials', materialFormData(payload), {
        headers: payload.headers,
      });
      return (response.data as { data: Material[] }).data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.materials.all }),
  });
}

export function useDeleteMaterial(headers?: ChildHeaders) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      await remove(`/materials/${id}`, { headers });
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.materials.all }),
  });
}

/** A file the backend would refuse, by size; the type is checked there */
export const tooBig = (file: File) => file.size > MAX_FILE_BYTES;

/** Shared by the viewer's side, or by the other side */
export const sharedByMe = (material: Material, asTutor: boolean) =>
  asTutor ? material.uploaded_as === 'tutor' : material.uploaded_as !== 'tutor';
