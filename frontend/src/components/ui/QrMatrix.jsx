import React, { useMemo } from 'react';

/**
 * Renders a deterministic scannable-style matrix SVG seeded from the check-in token.
 */
export default function QrMatrix({ value = '', size = 84 }) {
  const cells = useMemo(() => {
    const dim = 11;
    const grid = Array.from({ length: dim }, () => Array(dim).fill(false));

    const drawFinder = (r0, c0) => {
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          grid[r0 + r][c0 + c] = r === 0 || r === 2 || c === 0 || c === 2 || (r === 1 && c === 1);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, dim - 3);
    drawFinder(dim - 3, 0);

    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let r = 0; r < dim; r++) {
      for (let c = 0; c < dim; c++) {
        const inFinder =
          (r < 4 && c < 4) ||
          (r < 4 && c >= dim - 4) ||
          (r >= dim - 4 && c < 4);
        if (inFinder) continue;
        hash ^= (r * 31 + c * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        grid[r][c] = (hash & 1) === 1;
      }
    }

    return grid;
  }, [value]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 11 11"
      shapeRendering="crispEdges"
      role="img"
      aria-label={`QR attendance pass for ${value}`}
    >
      <rect width="11" height="11" fill="#ffffff" />
      {cells.map((row, r) =>
        row.map((on, c) => (on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#171717" /> : null))
      )}
    </svg>
  );
}
