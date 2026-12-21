/** Pure game rules shared by the UI and focused regression tests. */
export type ChristmasOrnament = { id: number; label: string };
export type ChristmasPlacement = Record<number, number>;
export type ChristmasAnchor = { x: number; y: number };

// Retain the original artwork; omit duplicate present #5 and snowflake #15.
export const CHRISTMAS_ORNAMENTS: readonly ChristmasOrnament[] = [
  { id: 1, label: 'Golden tree-top star' }, { id: 2, label: 'Candy canes' },
  { id: 3, label: 'Red present' }, { id: 4, label: 'Striped present' },
  { id: 6, label: 'Golden bells' }, { id: 7, label: 'Golden bauble' },
  { id: 8, label: 'Golden snowflake' }, { id: 9, label: 'Red bauble' },
  { id: 10, label: 'Green bauble' }, { id: 11, label: 'Red snowflake bauble' },
  { id: 12, label: 'Golden ornament star' }, { id: 13, label: 'Christmas present' },
  { id: 14, label: 'Festive bauble' }, { id: 16, label: 'Gold ornament' },
];

// Symmetric, staggered rows over the existing transparent tree image.
export const CHRISTMAS_ANCHORS: readonly ChristmasAnchor[] = [
  { x: .50, y: .055 },
  { x: .43, y: .20 }, { x: .57, y: .20 },
  { x: .50, y: .30 },
  { x: .35, y: .38 }, { x: .65, y: .38 },
  { x: .47, y: .46 }, { x: .33, y: .53 }, { x: .67, y: .53 },
  { x: .42, y: .61 }, { x: .58, y: .61 },
  { x: .31, y: .73 }, { x: .50, y: .75 }, { x: .69, y: .73 },
];

export function availableChristmasAnchors(placements: ChristmasPlacement, id: number): number[] {
  if (!CHRISTMAS_ORNAMENTS.some(o => o.id === id)) return [];
  const occupied = new Set(Object.entries(placements).filter(([key]) => Number(key) !== id).map(([, anchor]) => anchor));
  return CHRISTMAS_ANCHORS.flatMap((_, anchor) => ((id === 1 ? anchor === 0 : anchor !== 0) && !occupied.has(anchor)) ? [anchor] : []);
}

export function nextChristmasAnchor(placements: ChristmasPlacement, id: number): number | null {
  return availableChristmasAnchors(placements, id)[0] ?? null;
}

export function nearestChristmasAnchor(placements: ChristmasPlacement, id: number, x: number, y: number, treeAspect: number): number | null {
  // A generous snap target on branches, but never accept a drop outside the tree area.
  if (![x, y, treeAspect].every(Number.isFinite) || x < 0 || x > 1 || y < 0 || y > 1 || treeAspect <= 0) return null;
  let nearest: number | null = null;
  let bestDistance = .16;
  for (const anchor of availableChristmasAnchors(placements, id)) {
    const target = CHRISTMAS_ANCHORS[anchor];
    const distance = Math.hypot((target.x - x) * treeAspect, target.y - y);
    if (distance < bestDistance) { bestDistance = distance; nearest = anchor; }
  }
  return nearest;
}

export function moveChristmasOrnament(placements: ChristmasPlacement, id: number, anchor: number | null): ChristmasPlacement {
  if (!CHRISTMAS_ORNAMENTS.some(o => o.id === id)) return placements;
  if (anchor === null) {
    if (placements[id] === undefined) return placements;
    const next = { ...placements }; delete next[id]; return next;
  }
  if (placements[id] === anchor || !availableChristmasAnchors(placements, id).includes(anchor)) return placements;
  return { ...placements, [id]: anchor };
}
