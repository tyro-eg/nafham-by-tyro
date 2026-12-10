import { useMemo } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { get, patch, post, remove } from '../assets/utils/api';
import { queryKeys, type BankItemFilters } from '../lib/queryKeys';
import type { AssignmentRubric, AttachmentFile } from './useAssignments';
import {
  bankItemFormData,
  type BankItemPayload,
} from '../modules/homework/homework-bank.utils';

/**
 * The tutor's homework bank: homework built without setting it, sorted into
 * the tutor's own categories, and set later for one or several students
 * (the assign form sends `bank_item_id`). Hooks stay silent; components
 * surface errors.
 */
export interface BankCategory {
  id: number;
  name: string;
  position: number;
  /** How much of the bank is in it (on the categories list only) */
  items_count?: number;
}

export interface BankItem {
  id: number;
  title: string;
  instructions: string | null;
  accept_late: boolean;
  category_id: number | null;
  grade_subject_id: number | null;
  rubric_id: number | null;
  category: BankCategory | null;
  grade_subject: { id: number; full_course_name: string } | null;
  rubric: AssignmentRubric | null;
  attachments: AttachmentFile[];
  created_at: string;
  updated_at: string;
}

interface BankItemsPage {
  data: BankItem[];
  total: number;
  page: number;
  totalPages: number;
}

interface BankCategoriesResponse {
  data: BankCategory[];
  meta: { uncategorised: number; total: number };
}

export const BANK_PAGE_SIZE = 30;

/** The bank lists and counts are stale once any of it changes */
const refreshBank = (queryClient: QueryClient) => () =>
  queryClient.invalidateQueries({ queryKey: queryKeys.homeworkBank.all });

/**
 * The tutor's bank homework, latest changed first, a page at a time
 *
 * @param filters - Words (title or instructions), a category or 'none'
 * @param pageSize - How many a page holds (the assign form's picker takes more)
 */
export function useBankItems(
  filters: BankItemFilters = {},
  { enabled = true, pageSize = BANK_PAGE_SIZE } = {},
) {
  const query = useInfiniteQuery({
    queryKey: [...queryKeys.homeworkBank.items(filters), pageSize],
    initialPageParam: 1,
    queryFn: async ({ pageParam }): Promise<BankItemsPage> => {
      const response = await get('/homework_bank_items', {
        params: { ...filters, per_page: pageSize, page: pageParam },
      });
      const { data } = response.data as { data: BankItem[] };
      const total = Number(response.headers['total-count']) || data.length;
      const totalPages = Number(response.headers['total-pages']) || 1;
      return { data, total, page: pageParam, totalPages };
    },
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled,
    staleTime: 60 * 1000,
  });
  const pages = query.data?.pages;
  const items = useMemo(
    () => (pages ?? []).flatMap((page) => page.data),
    [pages],
  );
  return { ...query, items, total: pages?.[0]?.total ?? 0 };
}

/** The tutor's categories in their order, with how much each holds */
export function useBankCategories(enabled = true) {
  return useQuery({
    queryKey: queryKeys.homeworkBank.categories(),
    queryFn: async () => {
      const response = await get('/homework_bank_categories');
      return response.data as BankCategoriesResponse;
    },
    enabled,
    staleTime: 60 * 1000,
  });
}

/** New bank homework (multipart, files optional) */
export function useCreateBankItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: BankItemPayload) => {
      const response = await post(
        '/homework_bank_items',
        bankItemFormData(payload),
      );
      return response.data.data as BankItem;
    },
    onSuccess: refreshBank(queryClient),
  });
}

/** Edit bank homework: new files join the kept ones; listed ones go */
export function useUpdateBankItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: BankItemPayload & { id: number }) => {
      const response = await patch(
        `/homework_bank_items/${id}`,
        bankItemFormData(payload),
      );
      return response.data.data as BankItem;
    },
    onSuccess: refreshBank(queryClient),
  });
}

export function useDeleteBankItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await remove(`/homework_bank_items/${id}`);
      return id;
    },
    onSuccess: refreshBank(queryClient),
  });
}

/** "Save to bank": a bank copy of one of the tutor's homework, files and all */
export function useSaveToBank() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      slug,
      categoryId,
    }: {
      slug: string;
      categoryId: number | null;
    }) => {
      const response = await post('/homework_bank_items', {
        from_assignment: slug,
        ...(categoryId ? { bank_item: { category_id: categoryId } } : {}),
      });
      return response.data.data as BankItem;
    },
    onSuccess: refreshBank(queryClient),
  });
}

export function useCreateBankCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const response = await post('/homework_bank_categories', {
        category: { name },
      });
      return response.data.data as BankCategory;
    },
    onSuccess: refreshBank(queryClient),
  });
}

export function useRenameBankCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name }: { id: number; name: string }) => {
      const response = await patch(`/homework_bank_categories/${id}`, {
        category: { name },
      });
      return response.data.data as BankCategory;
    },
    onSuccess: refreshBank(queryClient),
  });
}

/** Its homework stays in the bank, uncategorised */
export function useDeleteBankCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await remove(`/homework_bank_categories/${id}`);
      return id;
    },
    onSuccess: refreshBank(queryClient),
  });
}
