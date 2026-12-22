import {
  FC,
  PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  IconButton,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
} from '@mui/material';
import {
  BorderColorRounded,
  CheckRounded,
  ChevronLeftRounded,
  ChevronRightRounded,
  ClearRounded,
  CloseRounded,
  DeleteSweepRounded,
  DrawRounded,
  RedoRounded,
  SaveRounded,
  TextFieldsRounded,
  UndoRounded,
} from '@mui/icons-material';
import type { PDFDocumentProxy } from 'pdfjs-dist';

import {
  assignmentErrorMessage,
  useFileNotes,
  useSaveFileNote,
  type AttachmentFile,
} from '../../../hooks/useAssignments';
import { snackActions } from '../../../assets/utils/toaster';
import {
  HIGHLIGHTER_COLOR,
  HIGHLIGHTER_WIDTH,
  MAX_PAGE_BYTES,
  MAX_TEXT_LENGTH,
  PEN_COLORS,
  PEN_WIDTH,
  TEXT_SIZE,
  addStamp,
  addStroke,
  addText,
  canRedo,
  canUndo,
  changedPages,
  commit,
  createHistory,
  emptyPage,
  isBlankPage,
  marksFromRecords,
  noteFileKind,
  pageBytes,
  redo,
  serializePage,
  thinPoints,
  toNormalized,
  undo,
  withPage,
  type FileMarks,
  type History,
  type Point,
  type Stroke,
  type Tool,
} from './file-notes.utils';
import { drawPage } from './draw-marks';
import { openPdf, pageAspect, renderPage, type OpenPdf } from './pdf-pages';
import './file-notes.styles.scss';

export interface FileNotesDialogProps {
  slug: string;
  file: AttachmentFile;
  /** Students and parents see the notes; only the tutor writes them */
  readOnly: boolean;
  onClose: () => void;
}

const COLOR_KEYS = ['RED', 'BLUE', 'GREEN'] as const;

interface TextDraft {
  x: number;
  y: number;
  value: string;
}

/**
 * Full-screen notes on a student's answer file: the page (an image, or
 * each page of a PDF) with the tutor's pen, highlighter, text and tick or
 * cross marks drawn over it. The tutor writes and saves; the student and
 * their parents see the same page with the marks, read-only. The file
 * itself is never changed.
 */
const FileNotesDialog: FC<FileNotesDialogProps> = ({
  slug,
  file,
  readOnly,
  onClose,
}) => {
  const { t } = useTranslation();
  const kind = noteFileKind(file);
  const notesQuery = useFileNotes(slug, file.id);
  const saveNote = useSaveFileNote();

  const [saved, setSaved] = useState<FileMarks>({});
  const [history, setHistory] = useState<History<FileMarks> | null>(null);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [aspect, setAspect] = useState<number | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState<string>(PEN_COLORS[0]);
  const [textDraft, setTextDraft] = useState<TextDraft | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);

  // Held in state: the dialog draws its content a moment after it opens,
  // so the area is measured once it is there
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);
  const liveRef = useRef<Stroke | null>(null);
  const frameRef = useRef<number | null>(null);

  // The saved notes become the starting point once they arrive
  useEffect(() => {
    if (!notesQuery.data || history) return;
    const marks = marksFromRecords(notesQuery.data);
    setSaved(marks);
    setHistory(createHistory(marks));
  }, [notesQuery.data, history]);

  const marks = history?.present ?? saved;
  const dirtyPages = useMemo(
    () => (history ? changedPages(history.present, saved) : []),
    [history, saved],
  );

  // The PDF opens once; images need nothing loaded ahead
  useEffect(() => {
    if (kind !== 'pdf') return undefined;
    let cancelled = false;
    let opened: OpenPdf | null = null;
    openPdf(file.source_url || file.url)
      .then((result) => {
        opened = result;
        const { doc } = result;
        if (cancelled) {
          result.close();
          return;
        }
        setPageCount(doc.numPages);
        setPdf(doc);
      })
      .catch(() => !cancelled && setLoadError(true));
    return () => {
      cancelled = true;
      opened?.close();
    };
  }, [kind, file.source_url, file.url]);

  // The page's shape, so it can be fitted to the screen
  useEffect(() => {
    if (!pdf || pdf.numPages < page) return undefined;
    let cancelled = false;
    pageAspect(pdf, page)
      .then((value) => !cancelled && setAspect(value))
      .catch(() => !cancelled && setLoadError(true));
    return () => {
      cancelled = true;
    };
  }, [pdf, page]);

  // The space the page can take
  useLayoutEffect(() => {
    if (!stage) return undefined;
    const measure = () =>
      setBox({ width: stage.clientWidth, height: stage.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [stage]);

  // The page fills the space without scrolling, so a finger always draws
  const size = useMemo(() => {
    if (!aspect || !box.width || !box.height) return null;
    const width = Math.min(box.width, box.height * aspect);
    return { width: Math.floor(width), height: Math.floor(width / aspect) };
  }, [aspect, box]);

  // Draw the PDF page under the marks
  useEffect(() => {
    const canvas = pdfCanvasRef.current;
    if (!pdf || !canvas || !size) return undefined;
    let task: { cancel: () => void } | null = null;
    let cancelled = false;
    renderPage(pdf, page, canvas, size.width)
      .then((rendering) => {
        task = rendering;
        if (cancelled) rendering.cancel();
        return rendering.promise;
      })
      .catch((error: { name?: string }) => {
        if (!cancelled && error?.name !== 'RenderingCancelledException') {
          setLoadError(true);
        }
      });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdf, page, size]);

  const redraw = useCallback(() => {
    const canvas = overlayRef.current;
    if (!canvas || !size) return;
    drawPage(canvas, marks[page], size.width, size.height, liveRef.current);
  }, [marks, page, size]);

  // The overlay matches the page at the screen's pixel density
  useEffect(() => {
    const canvas = overlayRef.current;
    if (!canvas || !size) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(size.width * ratio);
    canvas.height = Math.floor(size.height * ratio);
    redraw();
  }, [size, redraw]);

  const update = (next: FileMarks) =>
    setHistory((current) => (current ? commit(current, next) : current));

  const pointFor = (event: { clientX: number; clientY: number }): Point => {
    const rect = overlayRef.current?.getBoundingClientRect();
    return rect ? toNormalized(event.clientX, event.clientY, rect) : [0, 0];
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (readOnly || !history || !size) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const point = pointFor(event);
    if (tool === 'pen' || tool === 'highlighter') {
      event.currentTarget.setPointerCapture(event.pointerId);
      liveRef.current = {
        tool,
        color: tool === 'highlighter' ? HIGHLIGHTER_COLOR : color,
        width: tool === 'highlighter' ? HIGHLIGHTER_WIDTH : PEN_WIDTH,
        points: [point],
      };
      redraw();
    } else if (tool === 'tick' || tool === 'cross') {
      update(
        withPage(
          marks,
          page,
          addStamp(marks[page], { kind: tool, x: point[0], y: point[1] }),
        ),
      );
    } else if (tool === 'text') {
      setTextDraft({ x: point[0], y: point[1], value: '' });
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const live = liveRef.current;
    if (!live) return;
    // Pens and fingers send more points than one frame can show
    const events = event.nativeEvent.getCoalescedEvents?.() ?? [
      event.nativeEvent,
    ];
    events.forEach((e) => live.points.push(pointFor(e)));
    if (frameRef.current === null) {
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = null;
        redraw();
      });
    }
  };

  const finishStroke = () => {
    const live = liveRef.current;
    liveRef.current = null;
    if (!live) return;
    update(
      withPage(
        marks,
        page,
        addStroke(marks[page], { ...live, points: thinPoints(live.points) }),
      ),
    );
  };

  const placeText = () => {
    if (!textDraft) return;
    const text = textDraft.value.trim();
    if (text) {
      update(
        withPage(
          marks,
          page,
          addText(marks[page], {
            x: textDraft.x,
            y: textDraft.y,
            text,
            color,
            size: TEXT_SIZE,
          }),
        ),
      );
    }
    setTextDraft(null);
  };

  const clearPage = () => {
    if (isBlankPage(marks[page])) return;
    update(withPage(marks, page, emptyPage()));
  };

  const save = async () => {
    if (!history) return;
    setSaveError(null);
    const pages = changedPages(history.present, saved);
    const tooBig = pages.find(
      (n) => pageBytes(history.present[n] ?? emptyPage()) > MAX_PAGE_BYTES,
    );
    if (tooBig) {
      setSaveError(t('HOMEWORK.NOTES.TOO_MUCH', { page: tooBig }));
      return;
    }
    let done = { ...saved };
    try {
      // One page at a time, so what saved stays saved if one fails
      for (const n of pages) {
        const data = serializePage(history.present[n]);
        await saveNote.mutateAsync({
          slug,
          attachmentId: file.id,
          page: n,
          data,
        });
        done = withPage(done, n, data);
      }
      setSaved(done);
      snackActions.success(t('HOMEWORK.NOTES.SAVED'));
    } catch (error) {
      setSaved(done);
      setSaveError(
        assignmentErrorMessage(error, t('HOMEWORK.NOTES.SAVE_FAILED')),
      );
    }
  };

  const close = () => {
    if (
      !readOnly &&
      dirtyPages.length > 0 &&
      !window.confirm(t('HOMEWORK.NOTES.UNSAVED'))
    ) {
      return;
    }
    onClose();
  };

  const goTo = (next: number) => {
    setTextDraft(null);
    setAspect(kind === 'pdf' ? null : aspect);
    setPage(Math.min(pageCount, Math.max(1, next)));
  };

  // Keyboard: Ctrl/Cmd+Z undoes, Ctrl/Cmd+Shift+Z (or Y) redoes
  useEffect(() => {
    if (readOnly) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || textDraft) return;
      const key = event.key.toLowerCase();
      if (key === 'z' || key === 'y') {
        event.preventDefault();
        setHistory((current) => {
          if (!current) return current;
          return key === 'y' || event.shiftKey ? redo(current) : undo(current);
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readOnly, textDraft]);

  const loading =
    notesQuery.isLoading || (kind === 'pdf' && !aspect && !loadError);
  const title = t(
    readOnly ? 'HOMEWORK.NOTES.TITLE_VIEW' : 'HOMEWORK.NOTES.TITLE_EDIT',
    { name: file.filename },
  );
  const pageMarks = marks[page];

  return (
    <Dialog
      fullScreen
      open
      onClose={close}
      aria-labelledby="hw-notes-title"
      className="hw-notes"
    >
      <header className="hw-notes__bar">
        <IconButton onClick={close} aria-label={t('HOMEWORK.NOTES.CLOSE')}>
          <CloseRounded />
        </IconButton>
        <h2 id="hw-notes-title" className="hw-notes__title" dir="auto">
          {title}
        </h2>
        {!readOnly && (
          <Button
            variant="contained"
            startIcon={
              saveNote.isPending ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <SaveRounded />
              )
            }
            disabled={saveNote.isPending || dirtyPages.length === 0}
            onClick={save}
          >
            {saveNote.isPending
              ? t('HOMEWORK.NOTES.SAVING')
              : t('HOMEWORK.NOTES.SAVE')}
          </Button>
        )}
      </header>

      {!readOnly && (
        <div
          className="hw-notes__tools"
          role="toolbar"
          aria-label={t('HOMEWORK.NOTES.TOOLS')}
        >
          <ToggleButtonGroup
            size="small"
            exclusive
            value={tool}
            onChange={(_, next: Tool | null) => {
              if (next) setTool(next);
              setTextDraft(null);
            }}
          >
            <ToggleButton value="pen" aria-label={t('HOMEWORK.NOTES.PEN')}>
              <Tooltip title={t('HOMEWORK.NOTES.PEN')}>
                <DrawRounded />
              </Tooltip>
            </ToggleButton>
            <ToggleButton
              value="highlighter"
              aria-label={t('HOMEWORK.NOTES.HIGHLIGHTER')}
            >
              <Tooltip title={t('HOMEWORK.NOTES.HIGHLIGHTER')}>
                <BorderColorRounded />
              </Tooltip>
            </ToggleButton>
            <ToggleButton value="text" aria-label={t('HOMEWORK.NOTES.TEXT')}>
              <Tooltip title={t('HOMEWORK.NOTES.TEXT')}>
                <TextFieldsRounded />
              </Tooltip>
            </ToggleButton>
            <ToggleButton value="tick" aria-label={t('HOMEWORK.NOTES.TICK')}>
              <Tooltip title={t('HOMEWORK.NOTES.TICK')}>
                <CheckRounded className="hw-notes__tick" />
              </Tooltip>
            </ToggleButton>
            <ToggleButton value="cross" aria-label={t('HOMEWORK.NOTES.CROSS')}>
              <Tooltip title={t('HOMEWORK.NOTES.CROSS')}>
                <ClearRounded className="hw-notes__cross" />
              </Tooltip>
            </ToggleButton>
          </ToggleButtonGroup>

          {(tool === 'pen' || tool === 'text') && (
            <div className="hw-notes__colors">
              {PEN_COLORS.map((swatch, i) => (
                <button
                  key={swatch}
                  type="button"
                  className={`hw-notes__swatch${
                    swatch === color ? ' hw-notes__swatch--on' : ''
                  }`}
                  style={{ background: swatch }}
                  aria-label={t(`HOMEWORK.NOTES.${COLOR_KEYS[i]}`)}
                  aria-pressed={swatch === color}
                  onClick={() => setColor(swatch)}
                />
              ))}
            </div>
          )}

          <div className="hw-notes__actions">
            <IconButton
              aria-label={t('HOMEWORK.NOTES.UNDO')}
              disabled={!history || !canUndo(history)}
              onClick={() => setHistory((h) => (h ? undo(h) : h))}
            >
              <UndoRounded className="hw-notes__flip" />
            </IconButton>
            <IconButton
              aria-label={t('HOMEWORK.NOTES.REDO')}
              disabled={!history || !canRedo(history)}
              onClick={() => setHistory((h) => (h ? redo(h) : h))}
            >
              <RedoRounded className="hw-notes__flip" />
            </IconButton>
            <Button
              size="small"
              color="inherit"
              startIcon={<DeleteSweepRounded />}
              disabled={isBlankPage(pageMarks)}
              onClick={clearPage}
            >
              {t('HOMEWORK.NOTES.CLEAR')}
            </Button>
          </div>
        </div>
      )}

      {saveError && (
        <Alert
          severity="error"
          className="hw-notes__alert"
          onClose={() => setSaveError(null)}
        >
          {saveError}
        </Alert>
      )}
      {/* Without the saved notes the tutor cannot draw (nothing to start
          from) and a student would read "no notes": say so instead */}
      {notesQuery.isError && (
        <Alert
          severity="error"
          className="hw-notes__alert"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => notesQuery.refetch()}
              disabled={notesQuery.isFetching}
            >
              {t('HOMEWORK.NOTES.RETRY')}
            </Button>
          }
        >
          {t('HOMEWORK.NOTES.NOTES_FAILED')}
        </Alert>
      )}
      {readOnly && (
        <p className="hw-notes__hint">{t('HOMEWORK.NOTES.VIEW_HINT')}</p>
      )}

      <div className="hw-notes__stage" ref={setStage}>
        {loadError ? (
          <Alert
            severity="warning"
            action={
              <Button
                color="inherit"
                size="small"
                href={file.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('HOMEWORK.NOTES.OPEN_FILE')}
              </Button>
            }
          >
            {t('HOMEWORK.NOTES.LOAD_FAILED')}
          </Alert>
        ) : (
          <>
            {loading && (
              <div className="hw-notes__loading" role="status">
                <CircularProgress size={28} />
                <span>{t('HOMEWORK.NOTES.LOADING')}</span>
              </div>
            )}
            <div
              className="hw-notes__page"
              style={
                size
                  ? { width: size.width, height: size.height }
                  : { visibility: 'hidden' }
              }
            >
              {kind === 'image' ? (
                <img
                  src={file.url}
                  alt={file.filename}
                  className="hw-notes__image"
                  draggable={false}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (img.naturalWidth && img.naturalHeight) {
                      setAspect(img.naturalWidth / img.naturalHeight);
                    }
                  }}
                  onError={() => setLoadError(true)}
                />
              ) : (
                <canvas ref={pdfCanvasRef} className="hw-notes__image" />
              )}
              <canvas
                ref={overlayRef}
                className={`hw-notes__overlay${
                  readOnly ? '' : ` hw-notes__overlay--${tool}`
                }`}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={finishStroke}
                onPointerCancel={finishStroke}
              />
              {textDraft && (
                <div
                  className="hw-notes__text-draft"
                  style={{
                    left: `${Math.min(textDraft.x, 0.6) * 100}%`,
                    top: `${Math.min(textDraft.y, 0.85) * 100}%`,
                  }}
                >
                  <TextField
                    size="small"
                    autoFocus
                    multiline
                    maxRows={4}
                    placeholder={t('HOMEWORK.NOTES.TEXT_PLACEHOLDER')}
                    value={textDraft.value}
                    inputProps={{ maxLength: MAX_TEXT_LENGTH, dir: 'auto' }}
                    onChange={(e) =>
                      setTextDraft({ ...textDraft, value: e.target.value })
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        placeText();
                      } else if (e.key === 'Escape') {
                        e.stopPropagation();
                        setTextDraft(null);
                      }
                    }}
                  />
                  <div className="hw-notes__text-actions">
                    <Button size="small" onClick={() => setTextDraft(null)}>
                      {t('HOMEWORK.NOTES.CANCEL')}
                    </Button>
                    <Button
                      size="small"
                      variant="contained"
                      onClick={placeText}
                    >
                      {t('HOMEWORK.NOTES.ADD_TEXT')}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <footer className="hw-notes__footer">
        {pageCount > 1 && (
          <div className="hw-notes__pager">
            <IconButton
              aria-label={t('HOMEWORK.NOTES.PREV_PAGE')}
              disabled={page <= 1}
              onClick={() => goTo(page - 1)}
            >
              <ChevronLeftRounded className="hw-notes__flip" />
            </IconButton>
            <span>{t('HOMEWORK.NOTES.PAGE', { page, count: pageCount })}</span>
            <IconButton
              aria-label={t('HOMEWORK.NOTES.NEXT_PAGE')}
              disabled={page >= pageCount}
              onClick={() => goTo(page + 1)}
            >
              <ChevronRightRounded className="hw-notes__flip" />
            </IconButton>
          </div>
        )}
        {readOnly && size && history && isBlankPage(pageMarks) && (
          <span className="hw-muted">{t('HOMEWORK.NOTES.NO_NOTES_PAGE')}</span>
        )}
        {!readOnly && (
          <span className="hw-muted">{t('HOMEWORK.NOTES.ORIGINAL_KEPT')}</span>
        )}
      </footer>
    </Dialog>
  );
};

export default FileNotesDialog;
