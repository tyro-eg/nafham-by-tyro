import { FC, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Chip,
  Dialog,
  InputAdornment,
  Skeleton,
  TextField,
} from '@mui/material';
import {
  AddRounded,
  AttachFileRounded,
  CategoryRounded,
  DeleteOutlineRounded,
  EditRounded,
  MenuBookRounded,
  SearchRounded,
  SendRounded,
} from '@mui/icons-material';

import {
  useBankCategories,
  useBankItems,
  useDeleteBankItem,
  type BankItem,
} from '../../../hooks/useHomeworkBank';
import { assignmentErrorMessage } from '../../../hooks/useAssignments';
import { snackActions } from '../../../assets/utils/toaster';
import BankItemModal from './bank-item-modal.component';
import BankCategoriesModal from './bank-categories-modal.component';
import emptyArt from '../../../assets/images/newLanding/rafiki.svg?url';

import './homework-bank.styles.scss';

const ALL = 'all';
const NONE = 'none';

interface HomeworkBankProps {
  /** "Assign": open the assign form from this bank homework */
  onAssign: (item: BankItem) => void;
}

/**
 * The tutor's homework bank on the Homework page: homework built without
 * setting it, searched by title or instructions and filtered by the
 * tutor's own categories. Each can be edited, deleted or assigned (the
 * assign form opens filled in; students are picked there).
 */
const HomeworkBank: FC<HomeworkBankProps> = ({ onAssign }) => {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>(ALL);
  // undefined: closed; null: a new one
  const [editing, setEditing] = useState<BankItem | null | undefined>();
  const [managing, setManaging] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const categoriesQuery = useBankCategories();
  const categories = categoriesQuery.data?.data ?? [];
  const meta = categoriesQuery.data?.meta;
  // A deleted category is no filter any more
  useEffect(() => {
    if (
      category !== ALL &&
      category !== NONE &&
      categoriesQuery.data &&
      !categories.some((c) => String(c.id) === category)
    ) {
      setCategory(ALL);
    }
  }, [categories, categoriesQuery.data, category]);

  const itemsQuery = useBankItems({
    ...(query ? { q: query } : {}),
    ...(category === NONE
      ? { category_id: 'none' as const }
      : category !== ALL
        ? { category_id: Number(category) }
        : {}),
  });
  const { items, total } = itemsQuery;
  const deleteItem = useDeleteBankItem();

  useEffect(() => {
    if (itemsQuery.isError) {
      snackActions.error(
        assignmentErrorMessage(
          itemsQuery.error,
          t('HOMEWORK.BANK.LOAD_FAILED'),
        ),
      );
    }
  }, [itemsQuery.isError, itemsQuery.error, t]);

  const remove = async (id: number) => {
    try {
      await deleteItem.mutateAsync(id);
      snackActions.success(t('HOMEWORK.BANK.DELETED'));
    } catch (err) {
      snackActions.error(
        assignmentErrorMessage(err, t('HOMEWORK.BANK.DELETE_ERROR')),
      );
    } finally {
      setConfirmDelete(null);
    }
  };

  const filtered = Boolean(query) || category !== ALL;
  const loading = itemsQuery.isLoading;

  const chip = (key: string, label: string, count?: number) => (
    <Chip
      key={key}
      clickable
      label={count === undefined ? label : `${label} · ${count}`}
      color={category === key ? 'primary' : 'default'}
      variant={category === key ? 'filled' : 'outlined'}
      aria-pressed={category === key}
      onClick={() => setCategory(key)}
    />
  );

  const renderCard = (item: BankItem) => (
    <li key={item.id} className="hw-card hwb-card">
      <div className="hwb-card__body">
        <div className="hw-card__top">
          <h3 className="hw-card__title" dir="auto">
            {item.title}
          </h3>
          {item.category && (
            <span className="hw-chip hw-chip--lilac" dir="auto">
              {item.category.name}
            </span>
          )}
        </div>
        {item.instructions && (
          <p className="hwb-card__instructions" dir="auto">
            {item.instructions}
          </p>
        )}
        <dl className="hw-card__facts">
          <div>
            <dt>
              <MenuBookRounded aria-hidden="true" />
              {t('HOMEWORK.CARD.COURSE')}
            </dt>
            <dd dir="auto">
              {item.grade_subject?.full_course_name ??
                t('HOMEWORK.BANK.ANY_COURSE')}
            </dd>
          </div>
          <div>
            <dt>
              <AttachFileRounded aria-hidden="true" />
              {t('HOMEWORK.BANK.FILES')}
            </dt>
            <dd>{item.attachments.length}</dd>
          </div>
        </dl>
      </div>

      {confirmDelete === item.id ? (
        <div className="hw-confirm hw-confirm--danger hwb-card__confirm">
          <strong>{t('HOMEWORK.BANK.DELETE_CONFIRM')}</strong>
          <div className="hw-confirm__actions">
            <Button size="small" onClick={() => setConfirmDelete(null)}>
              {t('HOMEWORK.FORM.CANCEL')}
            </Button>
            <Button
              size="small"
              color="error"
              variant="contained"
              disabled={deleteItem.isPending}
              onClick={() => remove(item.id)}
            >
              {t('HOMEWORK.BANK.DELETE')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="hwb-card__actions">
          <Button
            size="small"
            variant="contained"
            startIcon={<SendRounded />}
            onClick={() => onAssign(item)}
          >
            {t('HOMEWORK.BANK.ASSIGN')}
          </Button>
          <Button
            size="small"
            startIcon={<EditRounded />}
            onClick={() => setEditing(item)}
          >
            {t('HOMEWORK.BANK.EDIT')}
          </Button>
          <Button
            size="small"
            color="error"
            startIcon={<DeleteOutlineRounded />}
            onClick={() => setConfirmDelete(item.id)}
          >
            {t('HOMEWORK.BANK.DELETE')}
          </Button>
        </div>
      )}
    </li>
  );

  return (
    <section className="hwb" aria-label={t('HOMEWORK.BANK.TITLE')}>
      <p className="hw-header__subtitle hwb__intro">
        {t('HOMEWORK.BANK.INTRO')}
      </p>

      <div className="hw-toolbar">
        <TextField
          size="small"
          className="hw-toolbar__search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('HOMEWORK.BANK.SEARCH')}
          inputProps={{ 'aria-label': t('HOMEWORK.BANK.SEARCH'), dir: 'auto' }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRounded fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
        <Button
          variant="outlined"
          startIcon={<CategoryRounded />}
          onClick={() => setManaging(true)}
        >
          {t('HOMEWORK.BANK.CATEGORIES.MANAGE')}
        </Button>
        <Button
          variant="contained"
          startIcon={<AddRounded />}
          onClick={() => setEditing(null)}
        >
          {t('HOMEWORK.BANK.NEW')}
        </Button>
      </div>

      {(categories.length > 0 || (meta?.uncategorised ?? 0) > 0) && (
        <div
          className="hwb__chips"
          role="group"
          aria-label={t('HOMEWORK.BANK.CATEGORY_FILTER')}
        >
          {chip(ALL, t('HOMEWORK.BANK.ALL'), meta?.total)}
          {categories.map((c) => chip(String(c.id), c.name, c.items_count))}
          {categories.length > 0 &&
            chip(NONE, t('HOMEWORK.BANK.UNCATEGORISED'), meta?.uncategorised)}
        </div>
      )}

      {loading && (
        <div className="hw-grid">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} variant="rounded" height={200} />
          ))}
        </div>
      )}

      {!loading && items.length === 0 && (
        <div className="hw-empty">
          <img src={emptyArt} alt="" />
          <h2>
            {filtered
              ? t('HOMEWORK.BANK.NO_MATCH')
              : t('HOMEWORK.BANK.EMPTY_TITLE')}
          </h2>
          {!filtered && <p>{t('HOMEWORK.BANK.EMPTY_TEXT')}</p>}
          {!filtered && (
            <Button
              variant="contained"
              startIcon={<AddRounded />}
              onClick={() => setEditing(null)}
            >
              {t('HOMEWORK.BANK.NEW')}
            </Button>
          )}
        </div>
      )}

      {!loading && items.length > 0 && (
        <ul className="hw-grid">{items.map(renderCard)}</ul>
      )}

      {itemsQuery.hasNextPage && (
        <div className="hw-more">
          <Button
            variant="outlined"
            onClick={() => itemsQuery.fetchNextPage()}
            disabled={itemsQuery.isFetchingNextPage}
          >
            {itemsQuery.isFetchingNextPage
              ? t('HOMEWORK.LOADING_MORE')
              : t('HOMEWORK.SHOW_MORE', { shown: items.length, total })}
          </Button>
        </div>
      )}

      {editing !== undefined && (
        <Dialog
          maxWidth="sm"
          fullWidth
          open
          onClose={() => setEditing(undefined)}
          aria-labelledby="bank-item-title"
        >
          <BankItemModal
            item={editing ?? undefined}
            defaultCategoryId={
              !editing && category !== ALL && category !== NONE
                ? Number(category)
                : null
            }
            handleClose={() => setEditing(undefined)}
          />
        </Dialog>
      )}

      {managing && (
        <Dialog
          maxWidth="xs"
          fullWidth
          open
          onClose={() => setManaging(false)}
          aria-labelledby="bank-categories-title"
        >
          <BankCategoriesModal handleClose={() => setManaging(false)} />
        </Dialog>
      )}
    </section>
  );
};

export default HomeworkBank;
