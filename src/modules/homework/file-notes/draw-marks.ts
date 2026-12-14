import {
  HIGHLIGHTER_COLOR,
  STAMP_SIZE,
  fromNormalized,
  type PageMarks,
  type Stamp,
  type Stroke,
} from './file-notes.utils';

const TICK_COLOR = '#2e7d32';
const CROSS_COLOR = '#d32f2f';

/** One pen or highlighter stroke on a page drawn at width x height (CSS px) */
export const drawStroke = (
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  width: number,
  height: number,
) => {
  if (!stroke.points.length) return;
  ctx.save();
  ctx.lineCap = stroke.tool === 'highlighter' ? 'butt' : 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1, stroke.width * width);
  ctx.strokeStyle =
    stroke.tool === 'highlighter' ? HIGHLIGHTER_COLOR : stroke.color;
  ctx.globalAlpha = stroke.tool === 'highlighter' ? 0.35 : 1;
  // Highlighter strokes darken where they cross, like a real one
  ctx.globalCompositeOperation =
    stroke.tool === 'highlighter' ? 'multiply' : 'source-over';
  ctx.beginPath();
  const [x0, y0] = fromNormalized(stroke.points[0], width, height);
  ctx.moveTo(x0, y0);
  if (stroke.points.length === 1) {
    ctx.lineTo(x0 + 0.01, y0);
  }
  stroke.points.slice(1).forEach((point) => {
    const [x, y] = fromNormalized(point, width, height);
    ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.restore();
};

const drawStamp = (
  ctx: CanvasRenderingContext2D,
  stamp: Stamp,
  width: number,
  height: number,
) => {
  const size = STAMP_SIZE * width;
  const [cx, cy] = fromNormalized([stamp.x, stamp.y], width, height);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, size * 0.14);
  ctx.beginPath();
  if (stamp.kind === 'tick') {
    ctx.strokeStyle = TICK_COLOR;
    ctx.moveTo(cx - size * 0.45, cy);
    ctx.lineTo(cx - size * 0.1, cy + size * 0.35);
    ctx.lineTo(cx + size * 0.5, cy - size * 0.4);
  } else {
    ctx.strokeStyle = CROSS_COLOR;
    ctx.moveTo(cx - size * 0.38, cy - size * 0.38);
    ctx.lineTo(cx + size * 0.38, cy + size * 0.38);
    ctx.moveTo(cx + size * 0.38, cy - size * 0.38);
    ctx.lineTo(cx - size * 0.38, cy + size * 0.38);
  }
  ctx.stroke();
  ctx.restore();
};

/**
 * Clears the overlay and draws a page's marks (plus the stroke being drawn).
 * The canvas is sized width x height CSS pixels at the device's pixel ratio.
 */
export const drawPage = (
  canvas: HTMLCanvasElement,
  marks: PageMarks | undefined,
  width: number,
  height: number,
  live?: Stroke | null,
) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const ratio = canvas.width / Math.max(1, width);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  marks?.strokes.forEach((stroke) => drawStroke(ctx, stroke, width, height));
  if (live) drawStroke(ctx, live, width, height);
  marks?.stamps.forEach((stamp) => drawStamp(ctx, stamp, width, height));
  marks?.texts.forEach((note) => {
    const size = Math.max(10, note.size * width);
    ctx.save();
    ctx.font = `600 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textBaseline = 'top';
    ctx.direction = 'inherit';
    const [x, y] = fromNormalized([note.x, note.y], width, height);
    const lines = note.text.split('\n');
    // A soft white edge keeps the note readable on a busy page
    ctx.lineWidth = Math.max(2, size * 0.18);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.fillStyle = note.color;
    lines.forEach((line, i) => {
      ctx.strokeText(line, x, y + i * size * 1.2);
      ctx.fillText(line, x, y + i * size * 1.2);
    });
    ctx.restore();
  });
};
