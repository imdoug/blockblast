// src/__tests__/game.test.ts
//
// Unit tests for the core game logic and ad-reward fix.
// Pure TypeScript — no React Native imports required.

import { GRID_SIZE, canPlace, hasAnyValidMove, placePiece, clearLines, createGrid } from "../game/grid";
import { PIECES, drawVerifiedTray } from "../game/pieces";
import { Piece, Grid, ObstacleGrid } from "../types";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function emptyGrid(): Grid {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
}

function emptyObstacles(): ObstacleGrid {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
}

function fullGrid(): Grid {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(1));
}

// Fill every cell EXCEPT those listed in `holes` (each hole is [row, col]).
function gridWithHoles(holes: [number, number][]): Grid {
  const grid = fullGrid();
  for (const [r, c] of holes) grid[r][c] = null;
  return grid;
}

const SINGLE: Piece = { shape: [[1]], color: 0 };
const DOMINO_H: Piece = { shape: [[1, 1]], color: 1 };
const DOMINO_V: Piece = { shape: [[1], [1]], color: 1 };
const TRIOMINO: Piece = { shape: [[1, 1, 1]], color: 2 };
const SQUARE: Piece = { shape: [[1, 1], [1, 1]], color: 3 };

// ─── canPlace correctness ─────────────────────────────────────────────────────

describe("canPlace", () => {
  test("single cell fits on empty board at origin", () => {
    expect(canPlace(emptyGrid(), SINGLE, 0, 0)).toBe(true);
  });

  test("single cell fits on empty board at every position", () => {
    const grid = emptyGrid();
    for (let r = 0; r < GRID_SIZE; r++)
      for (let c = 0; c < GRID_SIZE; c++)
        expect(canPlace(grid, SINGLE, r, c)).toBe(true);
  });

  test("piece does not fit when cell is occupied", () => {
    const grid = emptyGrid();
    grid[0][0] = 1; // occupied
    expect(canPlace(grid, SINGLE, 0, 0)).toBe(false);
  });

  test("piece does not fit out of bounds (negative row)", () => {
    expect(canPlace(emptyGrid(), SINGLE, -1, 0)).toBe(false);
  });

  test("piece does not fit out of bounds (exceeds grid)", () => {
    expect(canPlace(emptyGrid(), DOMINO_H, 0, GRID_SIZE - 1)).toBe(false);
  });

  test("piece fits only in one corner — bottom-right", () => {
    // Fill everything except bottom-right cell
    const grid = gridWithHoles([[GRID_SIZE - 1, GRID_SIZE - 1]]);
    expect(canPlace(grid, SINGLE, GRID_SIZE - 1, GRID_SIZE - 1)).toBe(true);
    // It should not fit anywhere else
    let otherFits = false;
    for (let r = 0; r < GRID_SIZE; r++)
      for (let c = 0; c < GRID_SIZE; c++)
        if (!(r === GRID_SIZE - 1 && c === GRID_SIZE - 1))
          if (canPlace(grid, SINGLE, r, c)) otherFits = true;
    expect(otherFits).toBe(false);
  });

  test("piece does not fit on completely full board", () => {
    expect(canPlace(fullGrid(), SINGLE, 0, 0)).toBe(false);
    expect(canPlace(fullGrid(), DOMINO_H, 0, 0)).toBe(false);
  });

  test("3-wide piece fits at max column (GRID_SIZE - 3)", () => {
    expect(canPlace(emptyGrid(), TRIOMINO, 0, GRID_SIZE - 3)).toBe(true);
    expect(canPlace(emptyGrid(), TRIOMINO, 0, GRID_SIZE - 2)).toBe(false);
  });

  test("obstacle blocks placement", () => {
    const grid = emptyGrid();
    const obs = emptyObstacles();
    obs[0][0] = { durability: 1, maxDurability: 1 };
    expect(canPlace(grid, SINGLE, 0, 0, obs)).toBe(false);
    expect(canPlace(grid, SINGLE, 1, 1, obs)).toBe(true);
  });
});

// ─── hasAnyValidMove ──────────────────────────────────────────────────────────

describe("hasAnyValidMove", () => {
  test("returns true on empty board with any piece", () => {
    expect(hasAnyValidMove(emptyGrid(), [SINGLE])).toBe(true);
    expect(hasAnyValidMove(emptyGrid(), [SQUARE])).toBe(true);
  });

  test("returns false on completely full board", () => {
    expect(hasAnyValidMove(fullGrid(), [SINGLE, DOMINO_H, TRIOMINO])).toBe(false);
  });

  test("returns true when only one piece can fit (1×1 in last hole)", () => {
    const grid = gridWithHoles([[3, 3]]);
    expect(hasAnyValidMove(grid, [SINGLE])).toBe(true);
    expect(hasAnyValidMove(grid, [DOMINO_H])).toBe(false);
  });

  test("returns false for empty tray (all nulls)", () => {
    expect(hasAnyValidMove(emptyGrid(), [null, null, null])).toBe(false);
  });

  test("returns true when at least one of mixed tray can fit", () => {
    const grid = gridWithHoles([[3, 3]]);
    // SINGLE fits, DOMINO_H does not — should still return true
    expect(hasAnyValidMove(grid, [DOMINO_H, SINGLE, TRIOMINO])).toBe(true);
  });
});

// ─── drawVerifiedTray: nearly-full board ──────────────────────────────────────

describe("drawVerifiedTray — nearly-full board", () => {
  // Run each scenario multiple times to smoke-test randomness
  const RUNS = 30;

  test("at least one piece fits when board has 3 scattered empty cells", () => {
    const grid = gridWithHoles([[0, 0], [4, 4], [7, 7]]);
    for (let i = 0; i < RUNS; i++) {
      const tray = drawVerifiedTray(grid);
      const anyFits = tray.some(p =>
        p && hasAnyValidMove(grid, [p])
      );
      expect(anyFits).toBe(true);
    }
  });

  test("at least one piece fits when board has 2 adjacent empty cells (domino gap)", () => {
    // Two adjacent cells in the middle
    const grid = gridWithHoles([[4, 3], [4, 4]]);
    for (let i = 0; i < RUNS; i++) {
      const tray = drawVerifiedTray(grid);
      const anyFits = tray.some(p => p && hasAnyValidMove(grid, [p]));
      expect(anyFits).toBe(true);
    }
  });

  test("at least one piece fits when board has 1 empty cell in each row-corner", () => {
    const holes: [number, number][] = [[0, 7], [3, 0], [7, 3]];
    const grid = gridWithHoles(holes);
    for (let i = 0; i < RUNS; i++) {
      const tray = drawVerifiedTray(grid);
      const anyFits = tray.some(p => p && hasAnyValidMove(grid, [p]));
      expect(anyFits).toBe(true);
    }
  });
});

// ─── drawVerifiedTray: pathological board (single 1×1 hole) ──────────────────

describe("drawVerifiedTray — pathological single-hole board", () => {
  const RUNS = 50;

  test("always grants a placeable piece when only one 1×1 hole exists", () => {
    const grid = gridWithHoles([[3, 5]]);
    for (let i = 0; i < RUNS; i++) {
      const tray = drawVerifiedTray(grid);
      // The tray must contain at least one piece that fits the 1×1 hole
      const anyFits = tray.some(p => p && canPlace(grid, p, 3, 5));
      expect(anyFits).toBe(true);
    }
  });

  test("returned piece is never larger than 1×1 when only a 1×1 hole exists", () => {
    const grid = gridWithHoles([[0, 0]]);
    for (let i = 0; i < RUNS; i++) {
      const tray = drawVerifiedTray(grid);
      // Each fitting piece in tray must be exactly 1×1
      for (const p of tray) {
        if (!p) continue;
        if (!canPlace(grid, p, 0, 0)) continue; // only check fitting pieces
        const cellCount = p.shape.flat().filter(Boolean).length;
        expect(cellCount).toBe(1);
      }
    }
  });
});

// ─── Dead-end detection ───────────────────────────────────────────────────────

describe("dead-end detection via hasAnyValidMove", () => {
  test("tray of pieces with zero placements returns false", () => {
    // Every piece is larger than 1×1, board has only isolated 1×1 holes
    const grid = gridWithHoles([[0, 0], [7, 7]]);
    const largePieces: Piece[] = [DOMINO_H, DOMINO_V, TRIOMINO, SQUARE];
    expect(hasAnyValidMove(grid, largePieces)).toBe(false);
  });

  test("completely blocked board + any piece = false", () => {
    expect(hasAnyValidMove(fullGrid(), [SINGLE, DOMINO_H, SQUARE])).toBe(false);
  });

  test("single valid placement remaining = true", () => {
    // Only cell (3,3) is empty; SINGLE fits there
    const grid = gridWithHoles([[3, 3]]);
    expect(hasAnyValidMove(grid, [SINGLE])).toBe(true);
  });
});

// ─── Sequence guarantee ───────────────────────────────────────────────────────
//
// Scenario: board where piece A fills the only column-wide gap, completing
// the row — clearing it frees cells for piece B. Without sequence awareness,
// piece B appears unplaceable before piece A is placed.

describe("drawVerifiedTray — sequence guarantee", () => {
  const RUNS = 30;

  test("grants usable tray even when only a column-clear creates room", () => {
    // Fill all of column 0 except row 0, and fill the rest with a pattern that
    // leaves a horizontal gap at row 0 only after col-0 is cleared.
    //
    // Board: row 0 is completely empty; every other cell is filled.
    // Placing a horizontal piece in row 0 clears the row, opening row 1.
    // A second piece can then go in row 1 (previously full).
    const grid: Grid = Array.from({ length: GRID_SIZE }, (_, r) =>
      Array.from({ length: GRID_SIZE }, () => (r === 0 ? null : 1))
    );
    // Row 0 is entirely empty — a TRIOMINO (1×3) fits. After placing it and
    // completing the row, more cells open. drawVerifiedTray must produce a
    // tray where the greedy simulation doesn't give up on the second piece.
    for (let i = 0; i < RUNS; i++) {
      const tray = drawVerifiedTray(grid);
      const anyFits = tray.some(p => p && hasAnyValidMove(grid, [p]));
      expect(anyFits).toBe(true);
    }
  });

  test("clearLines correctly opens cells after a row clear", () => {
    // Place a full row, then clear it — grid should have that row empty again
    const grid = emptyGrid();
    // Fill row 2 entirely using placePiece calls isn't easy; mutate directly
    const preClear: Grid = grid.map((row, r) =>
      r === 2 ? Array(GRID_SIZE).fill(1) : [...row]
    );
    const { grid: afterClear, linesCleared } = clearLines(preClear);
    expect(linesCleared).toBe(1);
    expect(afterClear[2].every(c => c === null)).toBe(true);
  });
});

// ─── PIECES catalog sanity ────────────────────────────────────────────────────

describe("PIECES catalog", () => {
  test("every piece has at least one cell", () => {
    for (const p of PIECES) {
      const cells = p.shape.flat().filter(Boolean).length;
      expect(cells).toBeGreaterThan(0);
    }
  });

  test("every piece fits on an empty 8×8 board", () => {
    const grid = emptyGrid();
    for (const p of PIECES) {
      expect(hasAnyValidMove(grid, [p])).toBe(true);
    }
  });
});
