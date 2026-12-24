/** Told apart at a glance, neighbours most of all; white reads on each */
const COLORS = [
  '#1d6fa5',
  '#c2410c',
  '#15803d',
  '#7c3aed',
  '#be185d',
  '#0f766e',
  '#a16207',
  '#b91c1c',
  '#1e3a8a',
  '#4d7c0f',
  '#a21caf',
  '#78350f',
  '#0e7490',
  '#475569',
  '#6b21a8',
  '#14532d',
  '#881337',
  '#4f46e5',
  '#57534e',
  '#a8456a',
  '#3f6212',
  '#164e63',
  '#7d5f4c',
  '#312e81',
];

/** Past the list, dark shades far apart on the colour wheel */
const colorAt = (index: number) =>
  COLORS[index] ?? `hsl(${Math.round(index * 137.5) % 360}, 60%, 27%)`;

/**
 * A colour for each of a tutor's students, none used twice. They go by id,
 * so a new student takes the next one and the others keep theirs.
 */
export const studentColors = (ids: number[]): Record<number, string> =>
  Object.fromEntries(
    [...new Set(ids)]
      .sort((a, b) => a - b)
      .map((id, index) => [id, colorAt(index)]),
  );
