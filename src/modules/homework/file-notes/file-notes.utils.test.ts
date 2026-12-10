import { describe, expect, it } from 'vitest';

import {
  HISTORY_LIMIT,
  addStamp,
  addStroke,
  addText,
  canRedo,
  canUndo,
  changedPages,
  commit,
  createHistory,
  emptyPage,
  fromNormalized,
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
  type FileNoteRecord,
  type PageMarks,
  type Stroke,
} from './file-notes.utils';

const rect = { left: 100, top: 50, width: 400, height: 800 };
const pen = (points: [number, number][]): Stroke => ({
  tool: 'pen',
  color: '#d32f2f',
  width: 0.004,
  points,
});

describe('coordinates', () => {
  it('turns a pointer position into a fraction of the page', () => {
    expect(toNormalized(300, 450, rect)).toEqual([0.5, 0.5]);
    expect(toNormalized(100, 50, rect)).toEqual([0, 0]);
    expect(toNormalized(500, 850, rect)).toEqual([1, 1]);
  });

  it('holds positions off the page to its edge', () => {
    expect(toNormalized(0, 2000, rect)).toEqual([0, 1]);
  });

  it('rounds to four places and survives an empty box', () => {
    expect(toNormalized(233.33333, 50, rect)).toEqual([0.3333, 0]);
    expect(toNormalized(10, 10, { ...rect, width: 0 })).toEqual([0, 0]);
  });

  it('maps back to pixels at any size the page is shown at', () => {
    expect(fromNormalized([0.25, 0.5], 800, 1600)).toEqual([200, 800]);
    expect(fromNormalized([0.25, 0.5], 200, 400)).toEqual([50, 200]);
  });

  it('thins near-identical points but keeps both ends', () => {
    const points: [number, number][] = [
      [0.1, 0.1],
      [0.1001, 0.1001],
      [0.1002, 0.1],
      [0.2, 0.2],
      [0.2001, 0.2],
    ];
    expect(thinPoints(points)).toEqual([
      [0.1, 0.1],
      [0.2, 0.2],
      [0.2001, 0.2],
    ]);
    expect(thinPoints([[0.5, 0.5]])).toEqual([[0.5, 0.5]]);
  });
});

describe('serializing a page', () => {
  it('keeps the known marks, held to the page', () => {
    const page = serializePage({
      strokes: [
        { ...pen([[0.1, 1.5]]), color: '#1565C0' },
        { ...pen([]), tool: 'pen' },
      ],
      stamps: [
        { kind: 'tick', x: -0.2, y: 0.5 },
        { kind: 'star' as 'tick', x: 0.5, y: 0.5 },
      ],
      texts: [
        { x: 0.3, y: 0.3, text: '  Units?  ', color: 'red', size: 0.03 },
        { x: 0.3, y: 0.3, text: '   ', color: '#000000', size: 0.03 },
      ],
    });
    expect(page.strokes).toEqual([
      { tool: 'pen', color: '#1565c0', width: 0.004, points: [[0.1, 1]] },
    ]);
    expect(page.stamps).toEqual([{ kind: 'tick', x: 0, y: 0.5 }]);
    expect(page.texts).toEqual([
      { x: 0.3, y: 0.3, text: 'Units?', color: '#d32f2f', size: 0.03 },
    ]);
  });

  it('reads an empty or broken saved page as a blank one', () => {
    expect(serializePage(null)).toEqual(emptyPage());
    expect(serializePage({ strokes: 'x' as unknown as Stroke[] })).toEqual(
      emptyPage(),
    );
    expect(isBlankPage(serializePage(undefined))).toBe(true);
  });

  it('round-trips through JSON unchanged', () => {
    const page: PageMarks = {
      strokes: [
        pen([
          [0.1, 0.2],
          [0.3, 0.4],
        ]),
      ],
      stamps: [{ kind: 'cross', x: 0.9, y: 0.1 }],
      texts: [{ x: 0.5, y: 0.5, text: 'Good', color: '#2e7d32', size: 0.03 }],
    };
    expect(serializePage(JSON.parse(JSON.stringify(page)))).toEqual(page);
    expect(pageBytes(page)).toBe(JSON.stringify(page).length);
  });

  it('builds the pages of a file from the saved records', () => {
    const records = [
      { page: 2, data: { stamps: [{ kind: 'tick', x: 0.5, y: 0.5 }] } },
      { page: 1, data: null },
    ] as FileNoteRecord[];
    const marks = marksFromRecords(records);
    expect(marks[2].stamps).toHaveLength(1);
    expect(isBlankPage(marks[1])).toBe(true);
  });

  it('finds the pages that changed since the last save', () => {
    const saved = { 1: addStamp(undefined, { kind: 'tick', x: 0.1, y: 0.1 }) };
    let current = withPage(
      saved,
      3,
      addText(undefined, {
        x: 0.2,
        y: 0.2,
        text: 'Why?',
        color: '#d32f2f',
        size: 0.03,
      }),
    );
    expect(changedPages(current, saved)).toEqual([3]);
    current = withPage(current, 1, emptyPage());
    expect(changedPages(current, saved)).toEqual([1, 3]);
    expect(changedPages(saved, saved)).toEqual([]);
  });
});

describe('undo', () => {
  it('steps back and forward through changes', () => {
    let history = createHistory<PageMarks>(emptyPage());
    expect(canUndo(history)).toBe(false);

    history = commit(history, addStroke(history.present, pen([[0, 0]])));
    history = commit(
      history,
      addStamp(history.present, { kind: 'tick', x: 0.5, y: 0.5 }),
    );
    expect(history.present.stamps).toHaveLength(1);

    history = undo(history);
    expect(history.present.stamps).toHaveLength(0);
    expect(history.present.strokes).toHaveLength(1);
    expect(canRedo(history)).toBe(true);

    history = redo(history);
    expect(history.present.stamps).toHaveLength(1);
  });

  it('a new change drops what was undone', () => {
    let history = createHistory(0);
    history = commit(history, 1);
    history = undo(history);
    history = commit(history, 2);
    expect(canRedo(history)).toBe(false);
    expect(undo(history).present).toBe(0);
  });

  it('clearing is one undoable step', () => {
    let history = createHistory<PageMarks>(
      addStroke(undefined, pen([[0.1, 0.1]])),
    );
    history = commit(history, emptyPage());
    expect(isBlankPage(history.present)).toBe(true);
    expect(undo(history).present.strokes).toHaveLength(1);
  });

  it('keeps a bounded number of steps and ignores undo at the start', () => {
    let history = createHistory(0);
    for (let i = 1; i <= HISTORY_LIMIT + 20; i += 1) {
      history = commit(history, i);
    }
    expect(history.past).toHaveLength(HISTORY_LIMIT);
    const start = createHistory('a');
    expect(undo(start)).toBe(start);
    expect(redo(start)).toBe(start);
  });
});

describe('files that take notes', () => {
  it('accepts images and PDFs only', () => {
    expect(noteFileKind({ content_type: 'image/jpeg' })).toBe('image');
    expect(noteFileKind({ content_type: 'image/png' })).toBe('image');
    expect(noteFileKind({ content_type: 'application/pdf' })).toBe('pdf');
    expect(
      noteFileKind({
        content_type:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    ).toBeNull();
    expect(noteFileKind({})).toBeNull();
  });
});
