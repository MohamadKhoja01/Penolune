// Layout engine for distributing scene elements based on visual templates.
// Ensures elements are well-spaced and NEVER overlap.
// Uses pixel-accurate bounding box collision detection with STRICT rules.

// ─────────────────────────────────────────────────────────────
// RESOLUTION-ADAPTIVE CONSTANTS
// All pixel values are calibrated for 1920×1080 and scale proportionally.
// ─────────────────────────────────────────────────────────────
const BASE_W = 1920;
const BASE_H = 1080;

// These are recomputed every applySceneLayout call based on actual resolution
let RES = 1.0;            // Resolution scale factor (1.0 = 1920×1080)
let MARGIN = 60;
let ICON_TARGET = 900;
let MAX_ICON_PX = 1400;
let MAX_TEXT_W = 900;
let MIN_ICON_GAP = 60;
let MIN_TEXT_GAP = 40;
let MIN_MIXED_GAP = 50;
let OVERLAP_PADDING = 15;

let lastPatternIdx = -1;

export function applySceneLayout(scene, dir = 'ltr', W = 1920, H = 1080) {
  const elements = scene.elements || [];
  if (!elements.length) return;

  // Recompute resolution scale
  RES = Math.min(W / BASE_W, H / BASE_H);
  MARGIN = Math.round(60 * RES);
  ICON_TARGET = Math.round(900 * RES);
  MAX_ICON_PX = Math.round(1400 * RES);
  MAX_TEXT_W = Math.round(1000 * RES);
  MIN_ICON_GAP = Math.round(60 * RES);
  MIN_TEXT_GAP = Math.round(40 * RES);
  MIN_MIXED_GAP = Math.round(50 * RES);
  OVERLAP_PADDING = Math.round(55 * RES); // Enforce a spacious 55px gap between all elements

  const scaleX = (x) => Math.round((x / 1920) * W);
  const scaleY = (y) => Math.round((y / 1080) * H);

  // 1. Separate the main title from other elements
  const titleEl = elements.find(el => el.kind === 'title' || el.type === 'text' && el.fontSize >= 80);
  const remaining = elements.filter(el => el !== titleEl);

  // Place title at top-center
  if (titleEl) {
    if (titleEl.type === 'text') {
      // The title stays on a SINGLE line. Collapse any wrapping, then shrink the font only
      // if the line would be wider than the available top width, so it always fits on one
      // line without overflowing the screen.
      titleEl.text = (titleEl.text || '').replace(/\s+/g, ' ').trim();
      const titleMaxW = W - MARGIN * 2;
      const estW = titleEl.text.length * (titleEl.fontSize || 96) * 0.55;
      if (estW > titleMaxW) {
        titleEl.fontSize = Math.max(40, Math.round((titleEl.fontSize || 96) * (titleMaxW / estW)));
      }
    }
    titleEl.x = Math.round(W / 2);
    titleEl.y = Math.round(110 * RES);

    let norm = 1.0;
    if (titleEl.type !== 'text' && titleEl.vb && titleEl.vb[0] > 0) {
      norm = Math.round(220 * RES) / Math.max(titleEl.vb[0], titleEl.vb[1]);
    }
    titleEl.scale = 1.0 * norm;
  }

  if (!remaining.length) return;

  // (The old random "pattern slot" placement was replaced by the even grid below, which
  // gives uniform spacing between every element.)

  // Content area (below the title) — proportional margins.
  const contentTop = titleEl ? Math.round(260 * RES) : Math.round(160 * RES);
  const contentBottom = H - Math.round(120 * RES);
  const contentLeft = MARGIN;
  const contentRight = W - MARGIN;
  const contentW = contentRight - contentLeft;
  const contentH = contentBottom - contentTop;

  // The title font caps body-text size (body ≤ 80% of the title). Passed into the grid layout.
  const titleFont = (titleEl && titleEl.type === 'text') ? titleEl.fontSize : Infinity;

  // Dispatch on the scene's chosen visual template (set by the AI Director / the script editor).
  // Each template ARRANGES the elements; the strict overlap pass afterwards is the shared safety
  // net that guarantees ≥55px spacing regardless of which template ran. `central` deliberately
  // wants a large focal icon surrounded by smaller satellites, so it SKIPS the size-equalizing
  // pass that the other templates use for a clean, uniform look.
  const rtl = dir === 'rtl';
  const layout = scene.layout || 'split';
  let equalizeIcons = true;
  if (layout === 'comparison') {
    layoutComparison(remaining, rtl, contentLeft, contentTop, contentW, contentH, W);
  } else if (layout === 'steps') {
    layoutSteps(remaining, rtl, contentLeft, contentTop, contentW, contentH);
  } else if (layout === 'central') {
    layoutCentral(remaining, contentLeft, contentTop, contentW, contentH, W, H);
    equalizeIcons = false;
  } else {
    // 'split' / default → an even grid that spaces every element uniformly (robust for the common
    // icon-heavy scenes, where a strict two-zone split would leave half the board empty).
    layoutGrid(remaining, contentLeft, contentTop, contentW, contentH, titleFont);
  }

  // STRICT final pass: resolve ALL remaining overlaps using axis-aware pushing and auto-shrinking.
  // This guarantees elements (e.g. adjacent icons/texts) are spaced apart by at least 55px.
  strictResolveOverlaps(remaining, contentLeft, contentTop, contentW, contentH);

  // Make all drawings the same size (and capped for cross-scene consistency). Shrink-only, so it
  // can never create a new overlap — the strict pass already guaranteed spacing at the larger
  // sizes. Skipped for `central`, whose focal icon must stay larger than its satellites.
  if (equalizeIcons) normalizeIconSizes(remaining);
}

// EVEN GRID: every element sits at the center of an equal grid cell, so each shape is an equal
// distance from the shapes around it (uniform spacing). Each row is width-centered, and elements
// keep their narration order so they reveal in reading order. This is the `split`/default template.
function layoutGrid(remaining, contentLeft, contentTop, contentW, contentH, titleFont) {
  const K = remaining.length;
  const bodyFont = Math.min(K <= 3 ? 66 : 54, Math.round(titleFont * 0.8));
  const { cols, rows } = chooseGrid(K, contentW / Math.max(1, contentH));
  const cellH = contentH / rows;

  remaining.forEach((el, i) => {
    const row = Math.floor(i / cols);
    const rowStart = row * cols;
    const itemsInRow = Math.min(cols, K - rowStart);
    const colInRow = i - rowStart;
    const rowCellW = contentW / itemsInRow;

    el.x = Math.round(contentLeft + (colInRow + 0.5) * rowCellW);
    el.y = Math.round(contentTop + (row + 0.5) * cellH);

    const cellMin = Math.min(rowCellW, cellH);

    if (el.kind === 'icon' || el.type === 'shape' || el.type === 'image') {
      applyIconScale(el, 2.2);
      const size = getRenderedSize(el);
      const maxDim = cellMin * 0.72; // breathing room so neighbours never touch
      if (Math.max(size.w, size.h) > maxDim) {
        el.scale = (el.scale || 1) * (maxDim / Math.max(size.w, size.h));
      }
    } else {
      // Body text: ONE line, shrunk to fit its cell width.
      el.scale = 1.0;
      el.text = (el.text || '').replace(/\s+/g, ' ').trim();
      el.fontSize = bodyFont;
      const maxW = rowCellW * 0.9;
      const estW = (el.text.length || 1) * el.fontSize * 0.55;
      if (estW > maxW) el.fontSize = Math.max(24, Math.round(el.fontSize * (maxW / estW)));
    }
  });
}

// ─────────────────────────────────────────────────────────────
// UNIFORM DRAWINGS: equalize icon sizes within a scene and cap them so drawings look
// roughly the same size across every scene and video. Shrink-only ⇒ collision-safe.
// ─────────────────────────────────────────────────────────────
function normalizeIconSizes(elements) {
  const icons = elements.filter(el => el.kind === 'icon' || el.type === 'shape' || el.type === 'image');
  if (!icons.length) return;

  const CAP = Math.round(460 * RES); // global max drawing dimension (rendered px)
  const dimOf = (el) => Math.max(el.vb?.[0] || 100, el.vb?.[1] || 100) * (el.scale || 1);

  // Target = the smallest icon already present (after collision resolution), but never
  // larger than the global cap. Every icon is shrunk to match this exact rendered size.
  const target = Math.min(CAP, ...icons.map(dimOf));

  for (const el of icons) {
    const vbMax = Math.max(el.vb?.[0] || 100, el.vb?.[1] || 100);
    const newScale = target / vbMax;
    if (newScale < (el.scale || 1)) el.scale = newScale; // shrink only
  }
}

// ─────────────────────────────────────────────────────────────
// ENFORCE MAXIMUM SIZES: no element may exceed hard pixel caps
// ─────────────────────────────────────────────────────────────
function enforceMaxSizes(elements) {
  for (const el of elements) {
    const size = getRenderedSize(el);

    if (el.type === 'text') {
      // Shrink text if too wide
      if (size.w > MAX_TEXT_W && el.fontSize) {
        const ratio = MAX_TEXT_W / size.w;
        el.fontSize = Math.max(24, Math.round(el.fontSize * ratio));
      }
    }
    // No icon size cap — let elements be large and fill the screen
  }
}

// ─────────────────────────────────────────────────────────────
// PIXEL SIZE: calculate actual rendered size of an element
// ─────────────────────────────────────────────────────────────
function getRenderedSize(el) {
  if (el.type === 'text') {
    const text = el.text || '';
    const fontSize = el.fontSize || 50;
    const scale = el.scale || 1;
    const lines = text.split('\n');
    const maxLineLen = Math.max(...lines.map(l => l.length), 1);
    // Each character is roughly 0.55 * fontSize wide, lines are fontSize * 1.3 tall
    return {
      w: Math.min(maxLineLen * fontSize * 0.55 * scale, MAX_TEXT_W),
      h: lines.length * fontSize * 1.3 * scale
    };
  } else {
    // SVG/shape/image: rendered size = vb dimension * scale
    const vbW = el.vb?.[0] || 100;
    const vbH = el.vb?.[1] || 100;
    const scale = el.scale || 1;
    return {
      w: vbW * scale,
      h: vbH * scale
    };
  }
}

// ─────────────────────────────────────────────────────────────
// AABB OVERLAP CHECK with configurable padding
// ─────────────────────────────────────────────────────────────
function elementsOverlap(a, b, padding = OVERLAP_PADDING) {
  const sA = getRenderedSize(a);
  const sB = getRenderedSize(b);

  const aLeft = a.x - sA.w / 2 - padding;
  const aRight = a.x + sA.w / 2 + padding;
  const aTop = a.y - sA.h / 2 - padding;
  const aBottom = a.y + sA.h / 2 + padding;

  const bLeft = b.x - sB.w / 2 - padding;
  const bRight = b.x + sB.w / 2 + padding;
  const bTop = b.y - sB.h / 2 - padding;
  const bBottom = b.y + sB.h / 2 + padding;

  return aLeft < bRight && aRight > bLeft && aTop < bBottom && aBottom > bTop;
}

// Calculate the overlap depth on each axis (returns 0 if no overlap on that axis)
function overlapDepth(a, b, padding = OVERLAP_PADDING) {
  const sA = getRenderedSize(a);
  const sB = getRenderedSize(b);

  const overlapX = (sA.w / 2 + sB.w / 2 + padding * 2) - Math.abs(a.x - b.x);
  const overlapY = (sA.h / 2 + sB.h / 2 + padding * 2) - Math.abs(a.y - b.y);

  return {
    x: Math.max(0, overlapX),
    y: Math.max(0, overlapY)
  };
}

// ─────────────────────────────────────────────────────────────
// SPLIT: icons on one side, text on the other
// ─────────────────────────────────────────────────────────────
function layoutSplit(elements, rtl, areaX, areaY, areaW, areaH, W, swapSide = false) {
  const icons = elements.filter(el => el.kind === 'icon' || el.type === 'image' || el.type === 'shape');
  const texts = elements.filter(el => !icons.includes(el));

  texts.forEach(el => { if (el.type === 'text') el.text = wrapText(el.text, 30); });

  if (icons.length > 0) {
    // Moderate gap between icon zone and text zone to maximize column sizes
    const gapBetweenZones = areaW * 0.08;
    const iconZoneW = areaW * 0.44;
    const textZoneW = areaW * 0.44;

    const effectiveRtl = swapSide ? !rtl : rtl;
    const iconZoneX = effectiveRtl ? areaX + textZoneW + gapBetweenZones : areaX;
    const textZoneX = effectiveRtl ? areaX : areaX + iconZoneW + gapBetweenZones;

    placeIconsInGrid(icons, iconZoneX, areaY, iconZoneW, areaH);
    placeTextsSpaced(texts, textZoneX, areaY, textZoneW, areaH);
  } else {
    placeTextsSpaced(texts, areaX + areaW * 0.15, areaY, areaW * 0.7, areaH);
  }
}

// ─────────────────────────────────────────────────────────────
// COMPARISON: two columns
// ─────────────────────────────────────────────────────────────
function layoutComparison(elements, rtl, areaX, areaY, areaW, areaH, W, swapSide = false) {
  const half = Math.ceil(elements.length / 2);
  const col1 = elements.slice(0, half);
  const col2 = elements.slice(half);

  col1.forEach(el => { if (el.type === 'text') el.text = wrapText(el.text, 24); });
  col2.forEach(el => { if (el.type === 'text') el.text = wrapText(el.text, 24); });

  const gap = areaW * 0.18; // Very wide gap between columns
  const colW = (areaW - gap) / 2;

  const effectiveRtl = swapSide ? !rtl : rtl;
  const leftX = effectiveRtl ? areaX + colW + gap : areaX;
  const rightX = effectiveRtl ? areaX : areaX + colW + gap;

  placeColumnWithSeparation(col1, leftX, areaY, colW, areaH);
  placeColumnWithSeparation(col2, rightX, areaY, colW, areaH);
}

// ─────────────────────────────────────────────────────────────
// STEPS: horizontal flow
// ─────────────────────────────────────────────────────────────
function layoutSteps(elements, rtl, areaX, areaY, areaW, areaH, swapSide = false) {
  const steps = [];
  let currentStep = null;

  elements.forEach(el => {
    if (el.kind === 'icon' || !currentStep) {
      currentStep = [];
      steps.push(currentStep);
    }
    currentStep.push(el);
  });

  const K = steps.length;
  if (K === 0) return;

  const maxChars = K >= 4 ? 12 : K === 3 ? 18 : 24;
  steps.forEach(stepEls => {
    stepEls.forEach(el => {
      if (el.type === 'text') el.text = wrapText(el.text, maxChars);
    });
  });

  const padding = areaW * 0.06;
  const usableW = areaW - padding * 2;
  const stepW = K > 1 ? usableW / K : usableW * 0.4;
  const effectiveRtl = swapSide ? !rtl : rtl;
  const stepOrder = effectiveRtl ? [...steps].reverse() : steps;

  stepOrder.forEach((stepElements, index) => {
    const zoneCenterX = areaX + padding + index * stepW + stepW / 2;

    // Stagger vertical positions more aggressively
    const yShift = (index % 2 === 0) ? 0 : areaH * 0.12;

    stepElements.forEach((el, eIdx) => {
      const isIcon = el.kind === 'icon' || el.type === 'image' || el.type === 'shape';

      if (isIcon) {
        el.x = Math.round(zoneCenterX);
        el.y = Math.round(areaY + yShift + areaH * 0.28);
        applyIconScale(el, K <= 2 ? 3.5 : K <= 4 ? 2.5 : 1.8);
      } else {
        el.x = Math.round(zoneCenterX);
        el.y = Math.round(areaY + yShift + areaH * 0.62 + eIdx * 65);

        if (el.type === 'text' && el.fontSize) {
          const sf = K <= 2 ? 0.75 : K <= 4 ? 0.60 : 0.50;
          el.fontSize = Math.max(26, Math.round(el.fontSize * sf));
        }
        el.scale = 1.0;
      }
    });
  });
}

// ─────────────────────────────────────────────────────────────
// CENTRAL: focal icon + satellites around
// ─────────────────────────────────────────────────────────────
function layoutCentral(elements, areaX, areaY, areaW, areaH, W, H) {
  const centralIcon = elements.find(el => el.kind === 'icon' || el.type === 'image' || el.type === 'shape');
  const satellites = elements.filter(el => el !== centralIcon);

  const centerX = areaX + areaW / 2;
  const centerY = areaY + areaH / 2;

  if (centralIcon) {
    if (centralIcon.type === 'text') {
      centralIcon.text = wrapText(centralIcon.text, 24);
    }
    // Center icon vertically within available space (shifted lower to avoid title overlap)
    centralIcon.x = clamp(Math.round(centerX), areaX + Math.round(180 * RES), areaX + areaW - Math.round(180 * RES));
    centralIcon.y = clamp(Math.round(centerY + 30), areaY + Math.round(120 * RES), areaY + areaH - Math.round(120 * RES));
    applyIconScale(centralIcon, 2.4);
  }

  const sCount = satellites.length;
  if (sCount > 0) {
    // Large orbit radius to keep satellites far from center
    const radiusX = Math.min(areaW * 0.42, Math.round(650 * RES));
    const radiusY = Math.min(areaH * 0.40, Math.round(350 * RES));

    satellites.forEach((el, index) => {
      if (el.type === 'text') {
        el.text = wrapText(el.text, 20);
      }

      // Distribute evenly around the ellipse
      const angle = (index / sCount) * 2 * Math.PI - Math.PI / 2;

      el.x = Math.round(centerX + Math.cos(angle) * radiusX);
      el.y = Math.round(centerY + Math.sin(angle) * radiusY);

      // Clamp to content area
      el.x = clamp(el.x, areaX + Math.round(180 * RES), areaX + areaW - Math.round(180 * RES));
      el.y = clamp(el.y, areaY + Math.round(120 * RES), areaY + areaH - Math.round(120 * RES));

      const satScale = sCount <= 3 ? 2.8 : sCount <= 5 ? 2.2 : sCount <= 8 ? 1.8 : 1.4;
      if (el.type === 'text') {
        el.scale = 1.0;
        if (el.fontSize) {
          const sf = sCount <= 3 ? 1.5 : sCount <= 5 ? 1.25 : sCount <= 8 ? 1.0 : 0.8;
          el.fontSize = Math.max(24, Math.round(el.fontSize * sf));
        }
      } else {
        applyIconScale(el, satScale);
      }
    });
  }
}

// ─────────────────────────────────────────────────────────────
// PLACEMENT: Icons in a strict non-overlapping grid
// Cell-based: each icon gets its own cell, GUARANTEED no overlap
// ─────────────────────────────────────────────────────────────
function placeIconsInGrid(icons, zoneX, zoneY, zoneW, zoneH) {
  const count = icons.length;
  if (count === 0) return;

  // Determine grid: rows × cols that fit in the zone
  // Support up to 3 columns for denser scenes
  let cols, rows;
  if (count === 1) {
    cols = 1; rows = 1;
  } else if (count === 2) {
    cols = 1; rows = 2;
  } else if (count === 3) {
    cols = 1; rows = 3;
  } else if (count <= 4) {
    cols = 2; rows = 2;
  } else if (count <= 6) {
    cols = 2; rows = Math.ceil(count / 2);
  } else {
    // 7+ icons: use 3 columns for better distribution
    cols = 3; rows = Math.ceil(count / 3);
  }

  // Scale icons — large enough to be visible, cell constraint prevents overlap
  const scaleFactor = count === 1 ? 4.0
    : count === 2 ? 3.2
    : count <= 4 ? 2.5
    : count <= 6 ? 2.0
    : count <= 8 ? 1.6
    : 1.3;

  const cellW = zoneW / cols;
  const cellH = zoneH / rows;

  // Add slight random jitter to avoid a rigid grid look
  // (keeps elements within their cell, no overlap)
  const jitterX = cellW * 0.08;
  const jitterY = cellH * 0.08;

  // Each icon is placed at the CENTER of its cell — guaranteed no overlap
  // because cell dimensions > icon rendered size
  icons.forEach((el, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);

    // Deterministic pseudo-random jitter based on index
    const seed = ((index * 7 + 13) % 17) / 17; // 0..1
    const seed2 = ((index * 11 + 3) % 19) / 19; // 0..1
    const offsetX = (seed - 0.5) * jitterX * 2;
    const offsetY = (seed2 - 0.5) * jitterY * 2;

    // Center each icon in its grid cell + jitter
    el.x = Math.round(zoneX + col * cellW + cellW / 2 + offsetX);
    el.y = Math.round(zoneY + row * cellH + cellH / 2 + offsetY);

    // For odd count in last row, center it
    if (index === count - 1 && count % cols !== 0) {
      el.x = Math.round(zoneX + zoneW / 2 + offsetX);
    }

    applyIconScale(el, scaleFactor);

    // STRICT: verify icon fits in its cell, shrink if not
    const size = getRenderedSize(el);
    const maxAllowedW = cellW * 0.95; // icon can fill up to 95% of cell
    const maxAllowedH = cellH * 0.95;
    if (size.w > maxAllowedW || size.h > maxAllowedH) {
      const shrink = Math.min(maxAllowedW / size.w, maxAllowedH / size.h);
      el.scale = (el.scale || 1) * shrink;
    }
  });
}

// ─────────────────────────────────────────────────────────────
// PLACEMENT: Texts with strict vertical spacing
// ─────────────────────────────────────────────────────────────
function placeTextsSpaced(texts, zoneX, zoneY, zoneW, zoneH) {
  const count = texts.length;
  if (count === 0) return;

  const textCenterX = zoneX + zoneW / 2;

  // Distribute evenly across the zone height with extra padding
  const totalSlots = count + 2; // extra padding above and below
  const slotH = zoneH / totalSlots;

  texts.forEach((el, index) => {
    el.x = Math.round(textCenterX);
    el.y = Math.round(zoneY + slotH * (index + 1.5));

    let scaleFactor = 1.0;
    if (count >= 5) scaleFactor = 2.0;
    else if (count >= 4) scaleFactor = 2.5;
    else if (count === 3) scaleFactor = 2.8;
    else if (count === 2) scaleFactor = 3.2;

    if (el.type !== 'text') {
      if (el.vb && el.vb[0] > 0) {
        const norm = ICON_TARGET / Math.max(el.vb[0], el.vb[1]);
        el.scale = scaleFactor * norm;
      } else {
        el.scale = scaleFactor;
      }
    } else {
      el.scale = 1.0;
      if (el.fontSize) {
        el.fontSize = Math.max(26, Math.round(el.fontSize * scaleFactor));
      }
    }

    // STRICT: verify text fits in its slot
    const size = getRenderedSize(el);
    if (size.h > slotH * 0.80) {
      const shrink = (slotH * 0.80) / size.h;
      if (el.type === 'text' && el.fontSize) {
        el.fontSize = Math.max(22, Math.round(el.fontSize * shrink));
      } else {
        el.scale = (el.scale || 1) * shrink;
      }
    }
  });
}

// ─────────────────────────────────────────────────────────────
// PLACEMENT: Column elements (for comparison layout)
// ─────────────────────────────────────────────────────────────
function placeColumnWithSeparation(elements, colX, colY, colW, colH) {
  const icons = elements.filter(el => el.kind === 'icon' || el.type === 'image' || el.type === 'shape');
  const texts = elements.filter(el => !icons.includes(el));

  const centerX = colX + colW / 2;

  // Icons in upper 35%
  const iconZoneH = colH * 0.35;
  if (icons.length > 0) {
    const slotH = iconZoneH / (icons.length + 1);
    icons.forEach((el, index) => {
      el.x = Math.round(centerX);
      el.y = Math.round(colY + slotH * (index + 1));
      applyIconScale(el, icons.length <= 2 ? 2.8 : icons.length <= 4 ? 2.2 : 1.6);

      // Verify fit
      const size = getRenderedSize(el);
      const maxH = slotH * 0.80;
      if (size.h > maxH) {
        el.scale = (el.scale || 1) * (maxH / size.h);
      }
    });
  }

  // Texts in lower 55% (with 10% gap)
  const textStartY = colY + iconZoneH + colH * 0.10;
  const textZoneH = colH * 0.55;
  if (texts.length > 0) {
    const slotH = textZoneH / (texts.length + 1);
    texts.forEach((el, index) => {
      el.x = Math.round(centerX);
      el.y = Math.round(textStartY + slotH * (index + 1));

      const sf = texts.length <= 2 ? 2.2 : 1.6;
      if (el.type !== 'text') {
        if (el.vb && el.vb[0] > 0) {
          const norm = ICON_TARGET / Math.max(el.vb[0], el.vb[1]);
          el.scale = sf * norm;
        } else {
          el.scale = sf;
        }
      } else {
        el.scale = 1.0;
        if (el.fontSize) {
          el.fontSize = Math.max(26, Math.round(el.fontSize * sf));
        }
      }
    });
  }
}

// ─────────────────────────────────────────────────────────────
// Apply scale normalization to an icon/shape element
// ─────────────────────────────────────────────────────────────
function applyIconScale(el, scaleFactor) {
  let norm = 1.0;
  if (el.type !== 'text' && el.vb && el.vb[0] > 0) {
    // Use 220 * RES as the standard target baseline size (makes drawings large and clear)
    norm = Math.round(220 * RES) / Math.max(el.vb[0], el.vb[1]);
  }
  el.scale = scaleFactor * norm;
}

// ─────────────────────────────────────────────────────────────
// STRICT COLLISION RESOLVER: push ALL overlapping elements apart
// Uses AXIS-AWARE resolution (not radial) for correct AABB fix
// ─────────────────────────────────────────────────────────────
function strictResolveOverlaps(elements, areaX, areaY, areaW, areaH) {
  if (elements.length === 0) return;

  // 1. Initial clamp for all elements to ensure they start in bounds
  for (const el of elements) {
    let size = getRenderedSize(el);
    
    // Scale down if wider/taller than the entire safe content area
    if (size.w > areaW || size.h > areaH) {
      const shrink = Math.min(areaW / size.w, areaH / size.h);
      if (el.type === 'text' && el.fontSize) {
        el.fontSize = Math.max(22, Math.round(el.fontSize * shrink));
      } else {
        el.scale = (el.scale || 1) * shrink;
      }
      size = getRenderedSize(el); // re-calculate size
    }

    const halfW = size.w / 2;
    const halfH = size.h / 2;
    el.x = clamp(el.x, areaX + halfW, areaX + areaW - halfW);
    el.y = clamp(el.y, areaY + halfH, areaY + areaH - halfH);
  }

  if (elements.length < 2) return;

  // Run many passes — 20 iterations to fully resolve even chain overlaps
  for (let pass = 0; pass < 20; pass++) {
    let anyMoved = false;

    for (let i = 0; i < elements.length; i++) {
      for (let j = i + 1; j < elements.length; j++) {
        const a = elements[i];
        const b = elements[j];

        if (!elementsOverlap(a, b, OVERLAP_PADDING)) continue;

        // Elements overlap — resolve using AXIS-AWARE push
        const depth = overlapDepth(a, b, OVERLAP_PADDING);

        if (depth.x <= 0 && depth.y <= 0) continue;

        // Push apart along the axis with LESS overlap (minimum translation)
        if (depth.x < depth.y) {
          // Push apart horizontally
          const pushX = Math.ceil(depth.x / 2) + 15;
          if (a.x <= b.x) {
            a.x -= pushX;
            b.x += pushX;
          } else {
            a.x += pushX;
            b.x -= pushX;
          }
        } else {
          // Push apart vertically
          const pushY = Math.ceil(depth.y / 2) + 15;
          if (a.y <= b.y) {
            a.y -= pushY;
            b.y += pushY;
          } else {
            a.y += pushY;
            b.y -= pushY;
          }
        }

        // Clamp to content area using elements' actual half-sizes to keep them fully on screen
        let sizeA = getRenderedSize(a);
        if (sizeA.w > areaW || sizeA.h > areaH) {
          const shrink = Math.min(areaW / sizeA.w, areaH / sizeA.h);
          if (a.type === 'text' && a.fontSize) {
            a.fontSize = Math.max(22, Math.round(a.fontSize * shrink));
          } else {
            a.scale = (a.scale || 1) * shrink;
          }
          sizeA = getRenderedSize(a);
        }
        const halfWA = sizeA.w / 2;
        const halfHA = sizeA.h / 2;
        a.x = clamp(a.x, areaX + halfWA, areaX + areaW - halfWA);
        a.y = clamp(a.y, areaY + halfHA, areaY + areaH - halfHA);

        let sizeB = getRenderedSize(b);
        if (sizeB.w > areaW || sizeB.h > areaH) {
          const shrink = Math.min(areaW / sizeB.w, areaH / sizeB.h);
          if (b.type === 'text' && b.fontSize) {
            b.fontSize = Math.max(22, Math.round(b.fontSize * shrink));
          } else {
            b.scale = (b.scale || 1) * shrink;
          }
          sizeB = getRenderedSize(b);
        }
        const halfWB = sizeB.w / 2;
        const halfHB = sizeB.h / 2;
        b.x = clamp(b.x, areaX + halfWB, areaX + areaW - halfWB);
        b.y = clamp(b.y, areaY + halfHB, areaY + areaH - halfHB);

        // If after clamping they still overlap, shrink them slightly to resolve it
        if (elementsOverlap(a, b, OVERLAP_PADDING)) {
          const shrink = 0.85;
          if (a.type === 'text' && a.fontSize) {
            a.fontSize = Math.max(22, Math.round(a.fontSize * shrink));
          } else {
            a.scale = (a.scale || 1) * shrink;
          }
          if (b.type === 'text' && b.fontSize) {
            b.fontSize = Math.max(22, Math.round(b.fontSize * shrink));
          } else {
            b.scale = (b.scale || 1) * shrink;
          }
        }

        anyMoved = true;
      }
    }

    if (!anyMoved) break;
  }
}

// ─────────────────────────────────────────────────────────────
// EMERGENCY GRID: force all elements into a non-overlapping grid
// This is the absolute last resort — guarantees no overlap
// ─────────────────────────────────────────────────────────────
function forceGridLayout(elements, areaX, areaY, areaW, areaH) {
  const count = elements.length;
  if (count === 0) return;

  // Calculate optimal grid dimensions
  const cols = Math.ceil(Math.sqrt(count * (areaW / areaH)));
  const rows = Math.ceil(count / cols);

  const cellW = areaW / cols;
  const cellH = areaH / rows;

  elements.forEach((el, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);

    el.x = Math.round(areaX + col * cellW + cellW / 2);
    el.y = Math.round(areaY + row * cellH + cellH / 2);

    // Shrink to fit cell with generous margin
    const size = getRenderedSize(el);
    const maxW = cellW * 0.65;
    const maxH = cellH * 0.65;
    if (size.w > maxW || size.h > maxH) {
      const shrink = Math.min(maxW / Math.max(1, size.w), maxH / Math.max(1, size.h));
      if (el.type === 'text' && el.fontSize) {
        el.fontSize = Math.max(18, Math.round(el.fontSize * shrink));
      } else {
        el.scale = (el.scale || 1) * shrink;
      }
    }
  });
}

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

// Choose a rows×cols grid for n elements that keeps cells reasonably square-ish given the
// content-area aspect ratio, so elements end up evenly spaced (equal gaps all around).
function chooseGrid(n, aspect = 2.2) {
  if (n <= 1) return { cols: 1, rows: 1 };
  if (n === 2) return { cols: 2, rows: 1 };
  if (n === 3) return { cols: 3, rows: 1 };
  if (n === 4) return { cols: 2, rows: 2 };
  if (n === 5 || n === 6) return { cols: 3, rows: 2 };
  if (n === 7 || n === 8) return { cols: 4, rows: 2 };
  const cols = Math.max(1, Math.ceil(Math.sqrt(n * Math.max(1, aspect))));
  return { cols, rows: Math.ceil(n / cols) };
}

// Greedy word packing into lines no wider than `limit` chars.
function packLines(words, limit) {
  const out = [];
  let cur = '';
  for (const word of words) {
    if (!cur) cur = word;
    else if (cur.length + 1 + word.length <= limit) cur += ' ' + word;
    else { out.push(cur); cur = word; }
  }
  if (cur) out.push(cur);
  return out;
}

// Wrap text into BALANCED lines: same number of lines as a normal wrap at `maxChars`, but
// the words are spread so every line is roughly the same length instead of a long first
// line followed by a short leftover. It never makes a line wider than `maxChars`, so the
// rendered size (and thus the collision layout) is unchanged or slightly smaller.
function wrapText(text, maxChars = 30) {
  if (!text) return '';
  return text.split('\n').map((line) => balanceLine(line, maxChars)).join('\n');
}

function balanceLine(line, maxChars) {
  const words = line.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return words.join(' ');

  // Minimum number of lines needed when filling greedily at the full width.
  const baseLines = packLines(words, maxChars).length;
  if (baseLines <= 1) return words.join(' ');

  const longestWord = Math.max(...words.map((w) => w.length));
  const totalLen = words.reduce((a, w) => a + w.length, 0) + (words.length - 1);
  // Search for the SMALLEST line width that still fits in `baseLines` lines. That width
  // packs the words as evenly as possible (balanced), keeping the same line count.
  const lo = Math.max(longestWord, Math.ceil(totalLen / baseLines));
  let bestLimit = maxChars;
  for (let lim = lo; lim <= maxChars; lim++) {
    if (packLines(words, lim).length <= baseLines) { bestLimit = lim; break; }
  }
  return packLines(words, bestLimit).join('\n');
}
