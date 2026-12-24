import { describe, expect, it } from 'vitest';

import { studentColors } from './student-colors';

const rgb = (color: string): number[] => {
  if (color.startsWith('#')) {
    return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  }
  const [h, s, l] = color.match(/\d+/g)!.map(Number);
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  return [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12;
    return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  });
};
/** The contrast of white text on a colour (WCAG) */
const contrast = (color: string) => {
  const [r, g, b] = rgb(color).map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
};

describe('studentColors', () => {
  const ids = Array.from({ length: 60 }, (_, i) => i + 1);

  it('gives every student their own, white readable on it', () => {
    const colors = Object.values(studentColors(ids));
    expect(new Set(colors).size).toBe(60);
    colors.forEach((c) => expect(contrast(c), c).toBeGreaterThanOrEqual(4.5));
  });

  it('keeps a colour whatever the order, and when a student joins', () => {
    const before = studentColors([12, 5, 9, 5]);
    expect(studentColors([5, 9, 12])).toEqual(before);
    expect(studentColors([31, 12, 5, 9])).toMatchObject(before);
  });
});
