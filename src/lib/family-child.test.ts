import { describe, expect, it } from 'vitest';
import { ALL_CHILDREN, findChildPackage, pickChild } from './family-child';

const children = [
  { id: 1, first_name: 'Sara', packages: [{ id: 10 }, { id: 11 }] },
  { id: 2, first_name: 'Omar', packages: [{ id: 20 }] },
  { id: 3, first_name: 'Lina', packages: [] },
];

describe('findChildPackage', () => {
  it('finds the child that owns the package', () => {
    const found = findChildPackage(children, 20);
    expect(found?.child.first_name).toBe('Omar');
    expect(found?.pkg).toEqual({ id: 20 });
  });

  it('is null for a package no child owns, or before the family loads', () => {
    expect(findChildPackage(children, 99)).toBeNull();
    expect(findChildPackage(undefined, 10)).toBeNull();
  });
});

describe('pickChild', () => {
  const [sara, omar] = children;

  it('starts on all of several children, or on the only one', () => {
    expect(pickChild([sara, omar], null)).toBe(ALL_CHILDREN);
    expect(pickChild([sara], null)).toBe(sara.id);
  });

  it('leaves a good pick alone', () => {
    expect(pickChild([sara, omar], omar.id)).toBeNull();
    expect(pickChild([sara, omar], ALL_CHILDREN)).toBeNull();
  });

  it('replaces a pick that no longer fits the family', () => {
    expect(pickChild([sara, omar], 99)).toBe(ALL_CHILDREN);
    expect(pickChild([sara], ALL_CHILDREN)).toBe(sara.id);
  });

  it('waits for the family to load', () => {
    expect(pickChild(undefined, null)).toBeNull();
    expect(pickChild([], null)).toBeNull();
  });
});
