import { ChangeEvent, FC, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { addDays, format, setHours, setMinutes } from 'date-fns';
import {
  Alert,
  Autocomplete,
  Button,
  Chip,
  FormControl,
  FormControlLabel,
  FormHelperText,
  IconButton,
  InputLabel,
  ListItemText,
  Menu,
  MenuItem,
  Select,
  Switch,
  TextField,
} from '@mui/material';
import {
  AddRounded,
  AssignmentRounded,
  AttachFileRounded,
  Close,
  DeleteOutlineRounded,
  LibraryBooksRounded,
} from '@mui/icons-material';

import { useTutorStudents } from '../../hooks/useTutorStudents';
import { useMaterials } from '../../hooks/useMaterials';
import {
  assignmentErrorMessage,
  PAST_HOMEWORK_PICKER_SIZE,
  useAssignments,
  useBulkAssign,
  useCreateAssignment,
  useCreateRubric,
  useRubricTemplates,
  useRubrics,
  type Assignment,
  type Rubric,
  type RubricPayload,
} from '../../hooks/useAssignments';
import {
  useBankCategories,
  useBankItems,
  type BankItem,
} from '../../hooks/useHomeworkBank';
import {
  newRubricPayload,
  pastHomeworkOptions,
  reusableRubricId,
  reuseFrom,
  rubricFormFrom,
  sharedCourses,
} from '../../modules/homework/homework.utils';
import {
  bankPrefill,
  groupBankItems,
} from '../../modules/homework/homework-bank.utils';
import { snackActions } from '../../assets/utils/toaster';
import {
  assignHomeworkSchema,
  type AssignHomeworkFormData,
} from '../../schemas/assignmentSchemas';

import './assign-homework-modal.styles.scss';

interface AssignHomeworkModalProps {
  handleClose: () => void;
  /** "Use again": start from this homework (students and due date fresh) */
  copyFrom?: Assignment;
  /** "Assign" from the bank: start from this bank homework */
  fromBank?: BankItem;
  /**
   * "Set homework" from a session (that student, course and session), from
   * a course card (no session), or from a student (the course to pick)
   */
  fromSession?: { studentId: number; courseId?: number; sessionId?: number };
}

/** What the new homework starts from: its files come along */
type Source =
  | { kind: 'past'; assignment: Assignment }
  | { kind: 'bank'; item: BankItem };

const sourceFiles = (source: Source | null) =>
  !source
    ? []
    : source.kind === 'bank'
      ? source.item.attachments
      : source.assignment.attachments;

const sourceTitle = (source: Source) =>
  source.kind === 'bank' ? source.item.title : source.assignment.title;

// Bank homework the picker lists for the words typed
const BANK_PICKER_SIZE = 50;

const NONE = '';
const NEW_RUBRIC = 'new';
const DEFAULT_DUE_DAYS = 7;
const DEFAULT_DUE_HOUR = 18;

/** `datetime-local` value for 18:00 local time, a week from now */
const defaultDueAt = () =>
  format(
    setMinutes(
      setHours(addDays(new Date(), DEFAULT_DUE_DAYS), DEFAULT_DUE_HOUR),
      0,
    ),
    "yyyy-MM-dd'T'HH:mm",
  );

const emptyCriterion = () => ({ name: '', description: '', max_points: '10' });

/**
 * Tutor form to assign homework to one or several of their students:
 * students and course from the tutor's packages, title, instructions, due
 * date, an optional rubric (existing, created inline from scratch or from a
 * ready template the tutor then adjusts), whether late answers are taken and
 * file attachments. It can start from the tutor's bank (searchable, grouped
 * by category) or a past homework, whose files then come along unless new
 * ones are attached.
 * Several students share one course and get no material picks.
 */
const AssignHomeworkModal: FC<AssignHomeworkModalProps> = ({
  handleClose,
  copyFrom,
  fromBank,
  fromSession,
}) => {
  const { t } = useTranslation();
  const createAssignment = useCreateAssignment();
  const bulkAssign = useBulkAssign();
  const createRubric = useCreateRubric();
  const {
    students,
    coursesFor,
    isLoading: packagesLoading,
  } = useTutorStudents();
  const { data: rubricsData } = useRubrics();
  const { data: templatesData } = useRubricTemplates();
  const templates = templatesData?.data ?? [];
  // "Start from a template": the menu's anchor and the template picked
  const [templateMenu, setTemplateMenu] = useState<HTMLElement | null>(null);
  const [fromTemplate, setFromTemplate] = useState<Rubric | null>(null);
  // The tutor's own homework, to start a new one from
  const { assignments: pastAssignments } = useAssignments(
    {},
    { pageSize: PAST_HOMEWORK_PICKER_SIZE },
  );
  const pastOptions = useMemo(
    () => pastHomeworkOptions(pastAssignments),
    [pastAssignments],
  );

  // The tutor's bank, searched as they type
  const [bankSearch, setBankSearch] = useState('');
  // What the box shows: the picked item's title, or what is being typed
  const [bankInput, setBankInput] = useState(fromBank?.title ?? '');
  const [bankQuery, setBankQuery] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setBankQuery(bankSearch.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [bankSearch]);
  const { data: bankCategories } = useBankCategories();
  const bankHasItems = (bankCategories?.meta.total ?? 0) > 0;
  const bankQueryResult = useBankItems(bankQuery ? { q: bankQuery } : {}, {
    enabled: bankHasItems,
    pageSize: BANK_PICKER_SIZE,
  });
  const [showPast, setShowPast] = useState(Boolean(copyFrom));

  const prefill = fromBank
    ? bankPrefill(fromBank)
    : copyFrom
      ? reuseFrom(copyFrom)
      : null;
  // The homework this one starts from, if any (its files come along)
  const [source, setSource] = useState<Source | null>(
    fromBank
      ? { kind: 'bank', item: fromBank }
      : copyFrom
        ? { kind: 'past', assignment: copyFrom }
        : null,
  );
  const bankItem = source?.kind === 'bank' ? source.item : null;
  const pastSource = source?.kind === 'past' ? source.assignment : null;
  /** The picker's choices in category order (the picked one always there) */
  const bankOptions = useMemo(() => {
    const items = bankQueryResult.items;
    const all =
      bankItem && !items.some((item) => item.id === bankItem.id)
        ? [bankItem, ...items]
        : items;
    return groupBankItems(all, bankCategories?.data ?? []).flatMap(
      (group) => group.items,
    );
  }, [bankQueryResult.items, bankItem, bankCategories]);
  // The course to pick once the students allow it
  const [preferredCourse, setPreferredCourse] = useState(
    fromSession?.courseId
      ? String(fromSession.courseId)
      : (prefill?.grade_subject_id ?? NONE),
  );
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // The rubric made on an earlier try, reused if sending the homework failed
  const madeRubric = useRef<{ payload: RubricPayload; id: number } | null>(
    null,
  );

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<AssignHomeworkFormData>({
    resolver: zodResolver(assignHomeworkSchema),
    defaultValues: {
      student_ids: fromSession ? [String(fromSession.studentId)] : [],
      grade_subject_id: NONE,
      title: prefill?.title ?? '',
      instructions: prefill?.instructions ?? '',
      due_at: defaultDueAt(),
      rubric_id: prefill?.rubric_id ?? NONE,
      accept_late: prefill?.accept_late ?? true,
      new_rubric: { title: '', criteria: [emptyCriterion()] },
    },
  });

  const criteria = useFieldArray({ control, name: 'new_rubric.criteria' });

  /** "Create your own": an empty new-rubric form */
  const createOwnRubric = () => {
    setFromTemplate(null);
    setValue('new_rubric.title', '');
    criteria.replace([emptyCriterion()]);
    setValue('rubric_id', NEW_RUBRIC);
  };

  /** "Start from a template": the form filled with its copy, to adjust */
  const startFromTemplate = (template: Rubric) => {
    setTemplateMenu(null);
    setFromTemplate(template);
    const values = rubricFormFrom(template);
    setValue('new_rubric.title', values.title);
    criteria.replace(values.criteria);
    setValue('rubric_id', NEW_RUBRIC);
  };

  const studentIds = watch('student_ids');
  const courseId = watch('grade_subject_id');
  const rubricId = watch('rubric_id');
  const creatingRubric = rubricId === NEW_RUBRIC;
  const several = studentIds.length > 1;
  // Materials belong to one student, so only one student can have picks
  const studentId = studentIds.length === 1 ? studentIds[0] : NONE;

  /** Courses every chosen student has a package for */
  const courses = useMemo(
    () => sharedCourses(studentIds.map((id) => coursesFor(id))),
    [coursesFor, studentIds],
  );

  /** Files already shared with the chosen student, to go with the homework */
  const [materialIds, setMaterialIds] = useState<number[]>([]);
  const materialsQuery = useMaterials(
    studentId !== NONE ? { student_id: Number(studentId) } : {},
    studentId !== NONE,
  );
  const studentMaterials = useMemo(
    () => (studentId !== NONE ? (materialsQuery.data?.data ?? []) : []),
    [materialsQuery.data, studentId],
  );
  useEffect(() => setMaterialIds([]), [studentId]);

  // Pick the wanted course (or the only one) once the students take it;
  // drop a pick they do not all take
  useEffect(() => {
    if (courseId && !courses.some((c) => String(c.id) === courseId)) {
      if (!packagesLoading) setValue('grade_subject_id', NONE);
    } else if (!courseId) {
      const wanted = courses.find((c) => String(c.id) === preferredCourse);
      const pick = wanted ?? (courses.length === 1 ? courses[0] : null);
      if (pick) {
        setValue('grade_subject_id', String(pick.id), {
          shouldValidate: false,
        });
      }
    }
  }, [courseId, courses, preferredCourse, packagesLoading, setValue]);

  /** Copy a source's fields into the form, keep the students */
  const fillFrom = (values: {
    title: string;
    instructions: string;
    accept_late: boolean;
    rubric_id: string;
    grade_subject_id: string;
  }) => {
    setValue('title', values.title);
    setValue('instructions', values.instructions);
    setValue('accept_late', values.accept_late);
    const rubricKnown = (rubricsData?.data ?? []).some(
      (rubric) => String(rubric.id) === values.rubric_id,
    );
    setValue('rubric_id', rubricKnown ? values.rubric_id : NONE);
    // Bank homework without a course leaves the tutor's pick alone
    if (!values.grade_subject_id) return;
    setPreferredCourse(values.grade_subject_id);
    if (courses.some((c) => String(c.id) === values.grade_subject_id)) {
      setValue('grade_subject_id', values.grade_subject_id);
    }
  };

  /** "Start from a past homework" */
  const startFrom = (slug: string) => {
    const picked = pastOptions.find((a) => a.slug === slug) ?? null;
    setSource(picked ? { kind: 'past', assignment: picked } : null);
    if (picked) fillFrom(reuseFrom(picked));
  };

  /** "Start from your bank" */
  const startFromBank = (item: BankItem | null) => {
    setSource(item ? { kind: 'bank', item } : null);
    if (item) fillFrom(bankPrefill(item));
  };

  const rubrics = rubricsData?.data ?? [];

  const addFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    if (picked.length) setFiles((prev) => [...prev, ...picked]);
    // Let the same file be picked again after removing it
    event.target.value = '';
  };

  const removeFile = (index: number) =>
    setFiles((prev) => prev.filter((_, i) => i !== index));

  const onSubmit = async (data: AssignHomeworkFormData) => {
    setError(null);

    let rubricIdToSend: number | null = null;
    if (data.rubric_id === NEW_RUBRIC && data.new_rubric) {
      const payload = newRubricPayload(data.new_rubric);
      rubricIdToSend = reusableRubricId(payload, madeRubric.current);
      try {
        if (rubricIdToSend === null) {
          const rubric = await createRubric.mutateAsync(payload);
          madeRubric.current = { payload, id: rubric.id };
          rubricIdToSend = rubric.id;
        }
      } catch (err) {
        setError(assignmentErrorMessage(err, t('HOMEWORK.FORM.RUBRIC_ERROR')));
        return;
      }
    } else if (data.rubric_id) {
      rubricIdToSend = Number(data.rubric_id);
    }

    const ids = data.student_ids.map(Number);
    const common = {
      title: data.title.trim(),
      instructions: data.instructions?.trim(),
      due_at: new Date(data.due_at).toISOString(),
      grade_subject_id: Number(data.grade_subject_id),
      rubric_id: rubricIdToSend,
      attachments: files,
      accept_late: data.accept_late,
      copy_of: pastSource?.slug ?? null,
      bank_item_id: bankItem?.id ?? null,
    };
    try {
      if (ids.length > 1) {
        await bulkAssign.mutateAsync({ ...common, student_ids: ids });
        snackActions.success(
          t('HOMEWORK.FORM.SUCCESS_MANY', { count: ids.length }),
        );
      } else {
        await createAssignment.mutateAsync({
          ...common,
          student_id: ids[0],
          material_ids: materialIds,
          // Still linked to the session only if it is still for its student
          session_id:
            fromSession && fromSession.studentId === ids[0]
              ? (fromSession.sessionId ?? null)
              : null,
        });
        snackActions.success(t('HOMEWORK.FORM.SUCCESS'));
      }
      handleClose();
    } catch (err) {
      setError(assignmentErrorMessage(err, t('HOMEWORK.FORM.ERROR')));
    }
  };

  const busy =
    isSubmitting ||
    createAssignment.isPending ||
    bulkAssign.isPending ||
    createRubric.isPending;
  const noSharedCourse = several && !packagesLoading && courses.length === 0;
  const studentName = (id: string) =>
    students.find((student) => String(student.id) === id)?.name ?? id;
  const noStudents = !packagesLoading && students.length === 0;

  return (
    <form
      className="assign-homework-modal"
      onSubmit={handleSubmit(onSubmit)}
      noValidate
    >
      <header className="assign-homework-modal__header">
        <div className="assign-homework-modal__icon">
          <AssignmentRounded />
        </div>
        <div className="assign-homework-modal__heading">
          <h4
            className="assign-homework-modal__title"
            id="assign-homework-title"
          >
            {t('HOMEWORK.FORM.TITLE')}
          </h4>
          <p className="assign-homework-modal__subtitle">
            {fromSession?.sessionId
              ? t('HOMEWORK.FORM.SUBTITLE_SESSION')
              : t('HOMEWORK.FORM.SUBTITLE')}
          </p>
        </div>
        <IconButton
          aria-label={t('HOMEWORK.FORM.CANCEL')}
          className="assign-homework-modal__close"
          onClick={handleClose}
        >
          <Close />
        </IconButton>
      </header>

      <div className="assign-homework-modal__body">
        {noStudents && (
          <Alert severity="info">{t('HOMEWORK.FORM.NO_STUDENTS')}</Alert>
        )}

        {bankHasItems && (
          <Autocomplete
            size="small"
            options={bankOptions}
            value={bankItem}
            onChange={(_, item) => startFromBank(item)}
            inputValue={bankInput}
            onInputChange={(_, value, reason) => {
              setBankInput(value);
              // Picking fills the box with the title; only typing searches
              if (reason === 'input' || reason === 'clear') {
                setBankSearch(value);
              }
            }}
            // The server already searched title and instructions
            filterOptions={(options) => options}
            groupBy={(item) =>
              item.category?.name ?? t('HOMEWORK.BANK.UNCATEGORISED')
            }
            getOptionLabel={(item) => item.title}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            loading={bankQueryResult.isFetching}
            noOptionsText={t('HOMEWORK.BANK.PICKER_EMPTY')}
            renderOption={(props, item) => {
              const { key, ...rest } = props as typeof props & {
                key: string;
              };
              return (
                <li key={key} {...rest}>
                  <span className="assign-homework-modal__past" dir="auto">
                    {item.title}
                    {item.grade_subject && (
                      <small>{item.grade_subject.full_course_name}</small>
                    )}
                  </span>
                </li>
              );
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                label={t('HOMEWORK.FORM.START_FROM_BANK')}
                placeholder={t('HOMEWORK.BANK.SEARCH')}
              />
            )}
          />
        )}

        {bankHasItems && !showPast && pastOptions.length > 0 && (
          <button
            type="button"
            className="assign-homework-modal__link"
            onClick={() => setShowPast(true)}
          >
            {t('HOMEWORK.FORM.START_FROM_PAST')}
          </button>
        )}

        {pastOptions.length > 0 && (showPast || !bankHasItems) && (
          <TextField
            select
            fullWidth
            size="small"
            label={t('HOMEWORK.FORM.START_FROM')}
            value={pastSource?.slug ?? NONE}
            onChange={(e) => startFrom(e.target.value)}
          >
            <MenuItem value={NONE}>{t('HOMEWORK.FORM.START_FRESH')}</MenuItem>
            {/* "Use again" may start from one past the first page */}
            {pastSource &&
              !pastOptions.some((a) => a.slug === pastSource.slug) && (
                <MenuItem value={pastSource.slug}>{pastSource.title}</MenuItem>
              )}
            {pastOptions.map((past) => (
              <MenuItem key={past.slug} value={past.slug}>
                <span className="assign-homework-modal__past" dir="auto">
                  {past.title}
                  <small>{past.grade_subject.full_course_name}</small>
                </span>
              </MenuItem>
            ))}
          </TextField>
        )}

        <div className="assign-homework-modal__row">
          <Controller
            name="student_ids"
            control={control}
            render={({ field }) => (
              <FormControl
                className="assign-homework-modal__field"
                size="small"
                error={!!errors.student_ids}
              >
                <InputLabel id="assign-student-label">
                  {t('HOMEWORK.FORM.STUDENTS')}
                </InputLabel>
                <Select
                  {...field}
                  multiple
                  labelId="assign-student-label"
                  label={t('HOMEWORK.FORM.STUDENTS')}
                  disabled={packagesLoading}
                  renderValue={(selected) =>
                    (selected as string[]).map(studentName).join(', ')
                  }
                  onChange={(e) => {
                    const value = e.target.value;
                    field.onChange(
                      typeof value === 'string' ? value.split(',') : value,
                    );
                  }}
                >
                  {students.map((student) => (
                    <MenuItem key={student.id} value={String(student.id)}>
                      {student.name}
                    </MenuItem>
                  ))}
                </Select>
                <FormHelperText>
                  {errors.student_ids?.message ??
                    (several
                      ? t('HOMEWORK.FORM.STUDENTS_SEVERAL', {
                          count: studentIds.length,
                        })
                      : t('HOMEWORK.FORM.STUDENTS_HINT'))}
                </FormHelperText>
              </FormControl>
            )}
          />

          <Controller
            name="grade_subject_id"
            control={control}
            render={({ field }) => (
              <FormControl
                className="assign-homework-modal__field"
                size="small"
                error={!!errors.grade_subject_id}
              >
                <InputLabel id="assign-course-label">
                  {t('HOMEWORK.FORM.COURSE')}
                </InputLabel>
                <Select
                  {...field}
                  labelId="assign-course-label"
                  label={t('HOMEWORK.FORM.COURSE')}
                  disabled={studentIds.length === 0 || courses.length === 0}
                >
                  {courses.map((course) => (
                    <MenuItem key={course.id} value={String(course.id)}>
                      {course.name}
                    </MenuItem>
                  ))}
                </Select>
                {(errors.grade_subject_id || noSharedCourse) && (
                  <FormHelperText error>
                    {noSharedCourse
                      ? t('HOMEWORK.FORM.NO_SHARED_COURSE')
                      : errors.grade_subject_id?.message}
                  </FormHelperText>
                )}
              </FormControl>
            )}
          />
        </div>

        <Controller
          name="title"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              className="assign-homework-modal__field"
              size="small"
              label={t('HOMEWORK.FORM.TITLE_FIELD')}
              placeholder={t('HOMEWORK.FORM.TITLE_PLACEHOLDER')}
              error={!!errors.title}
              helperText={errors.title?.message}
              inputProps={{ maxLength: 200, dir: 'auto' }}
            />
          )}
        />

        <Controller
          name="instructions"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              className="assign-homework-modal__field"
              size="small"
              multiline
              minRows={3}
              label={t('HOMEWORK.FORM.INSTRUCTIONS')}
              placeholder={t('HOMEWORK.FORM.INSTRUCTIONS_PLACEHOLDER')}
              error={!!errors.instructions}
              helperText={errors.instructions?.message}
              inputProps={{ maxLength: 5000, dir: 'auto' }}
            />
          )}
        />

        <div className="assign-homework-modal__row">
          <Controller
            name="due_at"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                className="assign-homework-modal__field"
                size="small"
                type="datetime-local"
                label={t('HOMEWORK.FORM.DUE_AT')}
                error={!!errors.due_at}
                helperText={errors.due_at?.message}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            )}
          />

          <Controller
            name="rubric_id"
            control={control}
            render={({ field }) => (
              <FormControl
                className="assign-homework-modal__field"
                size="small"
              >
                <InputLabel id="assign-rubric-label">
                  {t('HOMEWORK.FORM.RUBRIC')}
                </InputLabel>
                <Select
                  {...field}
                  labelId="assign-rubric-label"
                  label={t('HOMEWORK.FORM.RUBRIC')}
                >
                  <MenuItem value={NONE}>
                    {t('HOMEWORK.FORM.NO_RUBRIC')}
                  </MenuItem>
                  {rubrics.map((rubric) => (
                    <MenuItem key={rubric.id} value={String(rubric.id)}>
                      {rubric.title}
                      {rubric.shared && (
                        <span className="assign-homework-modal__shared">
                          {t('HOMEWORK.FORM.SHARED_RUBRIC')}
                        </span>
                      )}
                    </MenuItem>
                  ))}
                  <MenuItem value={NEW_RUBRIC}>
                    {t('HOMEWORK.FORM.NEW_RUBRIC')}
                  </MenuItem>
                </Select>
              </FormControl>
            )}
          />
        </div>

        <Controller
          name="accept_late"
          control={control}
          render={({ field }) => (
            <div className="assign-homework-modal__toggle">
              <FormControlLabel
                control={
                  <Switch
                    checked={field.value}
                    onChange={(e) => field.onChange(e.target.checked)}
                  />
                }
                label={t('HOMEWORK.FORM.ACCEPT_LATE')}
              />
              <FormHelperText>
                {field.value
                  ? t('HOMEWORK.FORM.ACCEPT_LATE_ON')
                  : t('HOMEWORK.FORM.ACCEPT_LATE_OFF')}
              </FormHelperText>
            </div>
          )}
        />

        {!creatingRubric && (
          <div className="assign-homework-modal__links">
            <button
              type="button"
              className="assign-homework-modal__link"
              onClick={createOwnRubric}
            >
              <AddRounded />
              {t('HOMEWORK.FORM.CREATE_RUBRIC')}
            </button>
            {templates.length > 0 && (
              <button
                type="button"
                className="assign-homework-modal__link"
                aria-haspopup="menu"
                onClick={(event) => setTemplateMenu(event.currentTarget)}
              >
                <LibraryBooksRounded />
                {t('HOMEWORK.FORM.FROM_TEMPLATE')}
              </button>
            )}
          </div>
        )}

        <Menu
          anchorEl={templateMenu}
          open={!!templateMenu}
          onClose={() => setTemplateMenu(null)}
        >
          {templates.map((template) => (
            <MenuItem
              key={template.id}
              onClick={() => startFromTemplate(template)}
            >
              <ListItemText
                primary={template.title}
                secondary={t('HOMEWORK.FORM.TEMPLATE_META', {
                  criteria: template.criteria.length,
                  points: template.criteria.reduce(
                    (sum, c) => sum + c.max_points,
                    0,
                  ),
                })}
              />
            </MenuItem>
          ))}
        </Menu>

        {creatingRubric && (
          <fieldset className="assign-homework-modal__rubric">
            <legend>{t('HOMEWORK.FORM.NEW_RUBRIC')}</legend>

            {fromTemplate && (
              <FormHelperText>
                {t('HOMEWORK.FORM.FROM_TEMPLATE_NOTE', {
                  title: fromTemplate.title,
                })}
              </FormHelperText>
            )}

            <Controller
              name="new_rubric.title"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  className="assign-homework-modal__field"
                  size="small"
                  label={t('HOMEWORK.FORM.RUBRIC_TITLE')}
                  error={!!errors.new_rubric?.title}
                  helperText={errors.new_rubric?.title?.message}
                  inputProps={{ maxLength: 120, dir: 'auto' }}
                />
              )}
            />

            {criteria.fields.map((row, index) => {
              const rowErrors = errors.new_rubric?.criteria?.[index];
              return (
                <div key={row.id} className="assign-homework-modal__criterion">
                  <Controller
                    name={`new_rubric.criteria.${index}.name`}
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        size="small"
                        className="assign-homework-modal__criterion-name"
                        label={t('HOMEWORK.FORM.CRITERION_NAME')}
                        error={!!rowErrors?.name}
                        helperText={rowErrors?.name?.message}
                        inputProps={{ maxLength: 120, dir: 'auto' }}
                      />
                    )}
                  />
                  <Controller
                    name={`new_rubric.criteria.${index}.max_points`}
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        size="small"
                        type="number"
                        className="assign-homework-modal__criterion-points"
                        label={t('HOMEWORK.FORM.CRITERION_POINTS')}
                        error={!!rowErrors?.max_points}
                        helperText={rowErrors?.max_points?.message}
                        inputProps={{ min: 1, max: 1000, step: 1 }}
                      />
                    )}
                  />
                  <IconButton
                    className="assign-homework-modal__criterion-remove"
                    aria-label={t('HOMEWORK.FORM.REMOVE_CRITERION')}
                    disabled={criteria.fields.length === 1}
                    onClick={() => criteria.remove(index)}
                  >
                    <DeleteOutlineRounded />
                  </IconButton>
                  <Controller
                    name={`new_rubric.criteria.${index}.description`}
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        size="small"
                        className="assign-homework-modal__criterion-description"
                        label={t('HOMEWORK.FORM.CRITERION_DESCRIPTION')}
                        inputProps={{ maxLength: 500, dir: 'auto' }}
                      />
                    )}
                  />
                </div>
              );
            })}

            {typeof errors.new_rubric?.criteria?.message === 'string' && (
              <FormHelperText error>
                {errors.new_rubric.criteria.message}
              </FormHelperText>
            )}

            <div className="assign-homework-modal__rubric-actions">
              <Button
                size="small"
                startIcon={<AddRounded />}
                onClick={() => criteria.append(emptyCriterion())}
              >
                {t('HOMEWORK.FORM.ADD_CRITERION')}
              </Button>
              <Button
                size="small"
                color="inherit"
                onClick={() => {
                  setFromTemplate(null);
                  setValue('rubric_id', NONE);
                }}
              >
                {t('HOMEWORK.FORM.CANCEL_RUBRIC')}
              </Button>
            </div>
          </fieldset>
        )}

        {!several && studentMaterials.length > 0 && (
          <TextField
            select
            fullWidth
            size="small"
            label={t('HOMEWORK.FORM.MATERIALS')}
            helperText={t('HOMEWORK.FORM.MATERIALS_HINT')}
            value={materialIds.map(String)}
            SelectProps={{
              multiple: true,
              renderValue: (selected) =>
                studentMaterials
                  .filter((m) => (selected as string[]).includes(String(m.id)))
                  .map((m) => m.title)
                  .join(', '),
            }}
            onChange={(e) => {
              const value = e.target.value as unknown as string[] | string;
              const list = Array.isArray(value) ? value : value.split(',');
              setMaterialIds(list.filter(Boolean).map(Number));
            }}
          >
            {studentMaterials.map((material) => (
              <MenuItem key={material.id} value={String(material.id)}>
                {material.title}
              </MenuItem>
            ))}
          </TextField>
        )}

        <div className="assign-homework-modal__files">
          <span className="assign-homework-modal__label">
            {t('HOMEWORK.FORM.ATTACHMENTS')}
          </span>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            hidden
            onChange={addFiles}
          />
          <div className="assign-homework-modal__file-list">
            {files.map((file, index) => (
              <Chip
                key={`${file.name}-${index}`}
                label={file.name}
                size="small"
                onDelete={() => removeFile(index)}
                deleteIcon={
                  <Close aria-label={t('HOMEWORK.FORM.REMOVE_FILE')} />
                }
              />
            ))}
            <Button
              size="small"
              variant="outlined"
              startIcon={<AttachFileRounded />}
              onClick={() => fileInputRef.current?.click()}
            >
              {t('HOMEWORK.FORM.ADD_FILES')}
            </Button>
          </div>
          {source && sourceFiles(source).length > 0 && files.length === 0 && (
            <FormHelperText>
              {t('HOMEWORK.FORM.COPY_FILES', {
                count: sourceFiles(source).length,
                title: sourceTitle(source),
              })}
            </FormHelperText>
          )}
        </div>

        {error && <Alert severity="error">{error}</Alert>}
      </div>

      <footer className="assign-homework-modal__footer">
        <Button variant="outlined" onClick={handleClose} disabled={busy}>
          {t('HOMEWORK.FORM.CANCEL')}
        </Button>
        <Button
          type="submit"
          variant="contained"
          color="primary"
          disabled={busy || noStudents || noSharedCourse}
        >
          {several
            ? t('HOMEWORK.FORM.SUBMIT_MANY', { count: studentIds.length })
            : t('HOMEWORK.FORM.SUBMIT')}
        </Button>
      </footer>
    </form>
  );
};

export default AssignHomeworkModal;
