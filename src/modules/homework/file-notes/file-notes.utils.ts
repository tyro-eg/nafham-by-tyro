/**
 * The tutor's notes on a student's answer file: pen and highlighter
 * strokes, tick and cross stamps and text notes, one set per page. Every
 * position is a fraction of the page (0..1 across, 0..1 down) so the marks
 * land in the same place whatever size the page is shown at. Pure helpers
 * only (no DOM), so they run in node tests.
 */

export type Point = [number, number];
export type StrokeTool = 'pen' | 'highlighter';
export type StampKind = 'tick' | 'cross';
export type Tool = StrokeTool | 'text' | StampKind;

export interface Stroke {
  tool: StrokeTool;
  color: string;
  /** A fraction of the page width */
  width: number;
  points: Point[];
}

export interface Stamp {
  kind: StampKind;
  x: number;
  y: number;
}

export interface TextNote {
  x: number;
  y: number;
  text: string;
  color: string;
  /** Font size as a fraction of the page width */
  size: number;
}

export interface PageMarks {
  strokes: Stroke[];
  stamps: Stamp[];
  texts: TextNote[];
}

/** Marks keyed by page number (1-based) */
export type FileMarks = Record<number, PageMarks>;

/** One saved page as the server sends it */
export interface FileNoteRecord {
  id: number;
  attachment_id: number;
  page: number;
  data: Partial<PageMarks> | null;
  tutor_id: number;
  updated_at: string;
}

export const PEN_COLORS = ['#d32f2f', '#1565c0', '#2e7d32'] as const;
export const HIGHLIGHTER_COLOR = '#fdd835';
export const PEN_WIDTH = 0.004;
export const HIGHLIGHTER_WIDTH = 0.025;
export const TEXT_SIZE = 0.03;
/** A stamp's size as a fraction of the page width */
export const STAMP_SIZE = 0.05;
/** The server refuses a page over 200 KB; stay well under it */
export const MAX_PAGE_BYTES = 180 * 1024;
export const MAX_TEXT_LENGTH = 500;

export const emptyPage = (): PageMarks => ({
  strokes: [],
  stamps: [],
  texts: [],
});

export const isBlankPage = (page: PageMarks | undefined): boolean =>
  !page ||
  (page.strokes.length === 0 &&
    page.stamps.length === 0 &&
    page.texts.length === 0);

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const round4 = (n: number) => Math.round(n * 10000) / 10000;

/**
 * A pointer position (client pixels) as a fraction of the page box, held
 * to the page.
 */
export const toNormalized = (
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): Point => {
  if (rect.width <= 0 || rect.height <= 0) return [0, 0];
  return [
    round4(clamp01((clientX - rect.left) / rect.width)),
    round4(clamp01((clientY - rect.top) / rect.height)),
  ];
};

/** A page fraction back to pixels on a page drawn at width x height */
export const fromNormalized = (
  point: Point,
  width: number,
  height: number,
): Point => [point[0] * width, point[1] * height];

/**
 * Drops points closer than `minGap` (a page fraction) to the last kept one,
 * so a slow hand does not store hundreds of near-identical points. The
 * first and last points always stay.
 */
export const thinPoints = (points: Point[], minGap = 0.002): Point[] => {
  if (points.length <= 2) return points.slice();
  const kept: Point[] = [points[0]];
  for (let i = 1; i < points.length - 1; i += 1) {
    const last = kept[kept.length - 1];
    if (Math.hypot(points[i][0] - last[0], points[i][1] - last[1]) >= minGap) {
      kept.push(points[i]);
    }
  }
  kept.push(points[points.length - 1]);
  return kept;
};

const isNumber = (n: unknown): n is number =>
  typeof n === 'number' && Number.isFinite(n);
const isColor = (c: unknown): c is string =>
  typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

/**
 * A page as the server keeps it: known fields only, positions held to the
 * page and rounded, empty strokes and texts dropped. Also reads a saved
 * page back, so anything odd in it is left out rather than drawn.
 */
export const serializePage = (
  page: Partial<PageMarks> | null | undefined,
): PageMarks => {
  const strokes = (Array.isArray(page?.strokes) ? page.strokes : []).flatMap(
    (stroke): Stroke[] => {
      if (!stroke || (stroke.tool !== 'pen' && stroke.tool !== 'highlighter')) {
        return [];
      }
      const points = (Array.isArray(stroke.points) ? stroke.points : [])
        .filter(
          (p): p is Point =>
            Array.isArray(p) && p.length === 2 && p.every(isNumber),
        )
        .map((p): Point => [round4(clamp01(p[0])), round4(clamp01(p[1]))]);
      if (!points.length) return [];
      return [
        {
          tool: stroke.tool,
          color: isColor(stroke.color)
            ? stroke.color.toLowerCase()
            : PEN_COLORS[0],
          width: isNumber(stroke.width) ? stroke.width : PEN_WIDTH,
          points,
        },
      ];
    },
  );
  const stamps = (Array.isArray(page?.stamps) ? page.stamps : []).flatMap(
    (stamp): Stamp[] =>
      stamp &&
      (stamp.kind === 'tick' || stamp.kind === 'cross') &&
      isNumber(stamp.x) &&
      isNumber(stamp.y)
        ? [
            {
              kind: stamp.kind,
              x: round4(clamp01(stamp.x)),
              y: round4(clamp01(stamp.y)),
            },
          ]
        : [],
  );
  const texts = (Array.isArray(page?.texts) ? page.texts : []).flatMap(
    (note): TextNote[] => {
      if (!note || !isNumber(note.x) || !isNumber(note.y)) return [];
      const text = String(note.text ?? '')
        .trim()
        .slice(0, MAX_TEXT_LENGTH);
      if (!text) return [];
      return [
        {
          x: round4(clamp01(note.x)),
          y: round4(clamp01(note.y)),
          text,
          color: isColor(note.color) ? note.color.toLowerCase() : PEN_COLORS[0],
          size: isNumber(note.size) ? note.size : TEXT_SIZE,
        },
      ];
    },
  );
  return { strokes, stamps, texts };
};

/** The saved pages of one file, by page number */
export const marksFromRecords = (records: FileNoteRecord[]): FileMarks =>
  records.reduce<FileMarks>((all, record) => {
    all[record.page] = serializePage(record.data);
    return all;
  }, {});

/** The size of a page as it will be sent */
export const pageBytes = (page: PageMarks): number =>
  new TextEncoder().encode(JSON.stringify(serializePage(page))).length;

/** Pages whose marks differ from what was last saved */
export const changedPages = (
  current: FileMarks,
  saved: FileMarks,
): number[] => {
  const pages = new Set(
    [...Object.keys(current), ...Object.keys(saved)].map(Number),
  );
  return [...pages]
    .filter((page) => {
      const now = serializePage(current[page]);
      const before = serializePage(saved[page]);
      return JSON.stringify(now) !== JSON.stringify(before);
    })
    .sort((a, b) => a - b);
};

/** A copy of the file's marks with one page replaced */
export const withPage = (
  marks: FileMarks,
  page: number,
  next: PageMarks,
): FileMarks => ({ ...marks, [page]: next });

/** A page with one mark added */
export const addStroke = (page: PageMarks | undefined, stroke: Stroke) => {
  const base = page ?? emptyPage();
  return { ...base, strokes: [...base.strokes, stroke] };
};

export const addStamp = (page: PageMarks | undefined, stamp: Stamp) => {
  const base = page ?? emptyPage();
  return { ...base, stamps: [...base.stamps, stamp] };
};

export const addText = (page: PageMarks | undefined, note: TextNote) => {
  const base = page ?? emptyPage();
  return { ...base, texts: [...base.texts, note] };
};

/* ----- Undo ----- */

export interface History<T> {
  past: T[];
  present: T;
  future: T[];
}

/** How many steps back undo goes */
export const HISTORY_LIMIT = 100;

export const createHistory = <T>(present: T): History<T> => ({
  past: [],
  present,
  future: [],
});

/** A new state; anything undone before it can no longer be redone */
export const commit = <T>(history: History<T>, next: T): History<T> => ({
  past: [...history.past, history.present].slice(-HISTORY_LIMIT),
  present: next,
  future: [],
});

export const undo = <T>(history: History<T>): History<T> => {
  if (!history.past.length) return history;
  return {
    past: history.past.slice(0, -1),
    present: history.past[history.past.length - 1],
    future: [history.present, ...history.future],
  };
};

export const redo = <T>(history: History<T>): History<T> => {
  if (!history.future.length) return history;
  return {
    past: [...history.past, history.present],
    present: history.future[0],
    future: history.future.slice(1),
  };
};

export const canUndo = <T>(history: History<T>) => history.past.length > 0;
export const canRedo = <T>(history: History<T>) => history.future.length > 0;

/* ----- Files ----- */

export type NoteFileKind = 'image' | 'pdf' | null;

/** Which files take notes: images (phone photos too) and PDFs */
export const noteFileKind = (file: {
  content_type?: string | null;
  filename?: string;
}): NoteFileKind => {
  const type = (file.content_type ?? '').toLowerCase();
  if (type.startsWith('image/')) return 'image';
  if (type === 'application/pdf') return 'pdf';
  return null;
};
