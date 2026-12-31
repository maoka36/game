// C06, C07, C08: Data-Driven Adjacent Scene Registry, Read-Only Art Render API,
// Y-Sorted Occluders / Wall Sight-Blocking, and Bounded On-Demand Asset Cache with Stale-Load Guard.
// Strictly preserves existing camera angle, north = -y, character scale, and legacy routes!

import {
  FIFTH_ROUND_CORNER_PROJECTION,
  worldToLocal,
  localToWorld,
} from './spatial.js';

/**
 * Data-driven Dawn Capital adjacent scene segments (C06, C09).
 * Each segment declares:
 *   id, name, kind, projection, bounds, ground, obstacles, occluders, portals, neighbors,
 *   interactables, visibleActors, fallback, expectedAssetSize
 * Replacing any segment's artwork requires ONLY registering a scene renderer or swapping asset metadata —
 * ZERO engine copying or gameplay logic duplication!
 */
export const CAPITAL_SCENE_SEGMENTS = [
  {
    id: 'capital-shop-corner',
    name: '铁匠街七号 · 铺前街角',
    kind: 'street',
    projection: { ...FIFTH_ROUND_CORNER_PROJECTION },
    bounds: { x: 735, y: 3074, w: 576, h: 576 },
    expectedAssetSize: { w: 576, h: 576 },
    ground: { style: 'cobble-warm', baseColor: '#9c8669', trimColor: '#7a644b', opacity: 0.28 },
    // Obstacles strictly clear of shopDoor (895,3430), Bran (968,3435), and shop->guild corridor (y=3430)!
    obstacles: [
      { id: 'shop-pillar-l', x: 816, y: 3466, w: 22, h: 16, label: '铁匠铺左门柱', blocksSight: false },
      { id: 'shop-pillar-r', x: 1004, y: 3468, w: 20, h: 16, label: '街口石灯柱', blocksSight: false },
    ],
    // Foreground occluders Y-sorted by `footY` (player walks behind when L.y < footY, in front when L.y >= footY)
    occluders: [
      { id: 'occ-shop-pillar-l', kind: 'pillar', x: 827, footY: 3482, w: 22, h: 54, label: '门柱' },
      { id: 'occ-shop-pillar-r', kind: 'lanternPost', x: 1014, footY: 3484, w: 18, h: 58, label: '街灯' },
    ],
    portals: [
      { id: 'portal-shop', x: 895, y: 3430, targetArea: 'shop' },
    ],
    neighbors: ['capital-square-guild', 'capital-canal-arcade', 'capital-north-gate'],
    interactables: ['shopDoor'],
    visibleActors: ['smith', 'bran', 'lea'],
    fallback: { label: '铁匠街七号街角（占位图）', accent: '#c9883a' },
  },
  {
    id: 'capital-square-guild',
    name: '晨曦广场 · 金狮皇家公会门前',
    kind: 'plaza',
    projection: { originWorldX: 1120, originWorldY: 3120, originLocalX: 0, originLocalY: 0, localUnitsPerWorldUnit: 1 },
    bounds: { x: 1120, y: 3120, w: 420, h: 420 },
    expectedAssetSize: { w: 420, h: 420 },
    ground: { style: 'royal-slate', baseColor: '#8d877f', trimColor: '#c9a65b', opacity: 0.26 },
    // Courtyard east wall separates Guild forecourt from Streetlamp Alley (blocks walking & cross-wall clicking!)
    // Clear passages exist north of y=3338 and south of y=3466.
    obstacles: [
      { id: 'guild-east-wall', x: 1388, y: 3342, w: 20, h: 116, label: '公会东侧矮墙', blocksSight: true },
    ],
    occluders: [
      { id: 'occ-royal-arch-l', kind: 'royalPillar', x: 1204, footY: 3338, w: 24, h: 64, label: '金狮左柱' },
      { id: 'occ-royal-arch-r', kind: 'royalPillar', x: 1272, footY: 3338, w: 24, h: 64, label: '金狮右柱' },
      { id: 'occ-guild-east-wall', kind: 'stoneWall', x: 1398, footY: 3458, w: 20, h: 116, topY: 3342, label: '石墙' },
    ],
    portals: [
      { id: 'portal-guild', x: 1310, y: 3430, targetArea: 'guild' },
    ],
    neighbors: ['capital-shop-corner', 'capital-lantern-alley', 'capital-north-gate', 'capital-canal-arcade'],
    interactables: ['guildDoor', 'royalGuildSteps', 'royalSlipGutter'],
    visibleActors: ['smith', 'bran', 'lea'],
    fallback: { label: '金狮门前阶下（占位图）', accent: '#cfa042' },
  },
  {
    id: 'capital-canal-arcade',
    name: '王都水岸拱廊（晨曦内河）',
    kind: 'waterfront',
    projection: { originWorldX: 720, originWorldY: 3510, originLocalX: 0, originLocalY: 0, localUnitsPerWorldUnit: 1 },
    bounds: { x: 720, y: 3510, w: 700, h: 240 },
    expectedAssetSize: { w: 700, h: 240 },
    ground: { style: 'canal-promenade', baseColor: '#7f8f8b', trimColor: '#3a7b8c', opacity: 0.34 },
    // Inner-city canal railing along south edge (y=3654); two arcade columns walkable front & back!
    obstacles: [
      { id: 'canal-rail', x: 740, y: 3654, w: 660, h: 24, label: '水岸石栏', blocksSight: false },
      { id: 'arcade-col-1', x: 878, y: 3596, w: 22, h: 18, label: '拱廊西石柱', blocksSight: false },
      { id: 'arcade-col-2', x: 1140, y: 3596, w: 22, h: 18, label: '拱廊东石柱', blocksSight: false },
    ],
    occluders: [
      { id: 'occ-arcade-col-1', kind: 'arcadePillar', x: 889, footY: 3614, w: 24, h: 66, label: '拱廊柱' },
      { id: 'occ-arcade-col-2', kind: 'arcadePillar', x: 1151, footY: 3614, w: 24, h: 66, label: '拱廊柱' },
    ],
    portals: [],
    neighbors: ['capital-shop-corner', 'capital-square-guild', 'capital-lantern-alley'],
    interactables: ['canalArcade'],
    visibleActors: ['smith', 'bran'],
    fallback: { label: '王都水岸拱廊（占位图）', accent: '#2f8291' },
  },
  {
    id: 'capital-lantern-alley',
    name: '街灯小巷 · 面包房后屋',
    kind: 'alley',
    projection: { originWorldX: 1380, originWorldY: 3260, originLocalX: 0, originLocalY: 0, localUnitsPerWorldUnit: 1 },
    bounds: { x: 1380, y: 3260, w: 420, h: 420 },
    expectedAssetSize: { w: 420, h: 420 },
    ground: { style: 'alley-brick', baseColor: '#6f5c4e', trimColor: '#e2a84b', opacity: 0.34 },
    // Sight-blocking brick wall between western alley mouth (x=1445) and Bakery Backroom (x=1560, y=3475)
    // Walk around north (y < 3375) OR south (y > 3480)!
    obstacles: [
      { id: 'alley-brick-wall', x: 1482, y: 3392, w: 18, h: 72, label: '小巷砖墙', blocksSight: true },
    ],
    occluders: [
      { id: 'occ-alley-wall', kind: 'stoneWall', x: 1491, footY: 3464, w: 18, h: 72, topY: 3392, label: '砖墙' },
      { id: 'occ-alley-lantern', kind: 'alleyLantern', x: 1528, footY: 3502, w: 18, h: 58, label: '小灯' },
    ],
    portals: [],
    neighbors: ['capital-square-guild', 'capital-canal-arcade'],
    interactables: ['lanternAlleyGate', 'bakeryBackroom'],
    visibleActors: ['smith', 'bran', 'maeve'],
    fallback: { label: '街灯小巷与面包房后屋（占位图）', accent: '#e39e38' },
  },
  {
    id: 'capital-north-gate',
    name: '晨曦王都 · 北城门通道',
    kind: 'gate',
    projection: { originWorldX: 880, originWorldY: 2940, originLocalX: 0, originLocalY: 0, localUnitsPerWorldUnit: 1 },
    bounds: { x: 880, y: 2940, w: 440, h: 240 },
    expectedAssetSize: { w: 440, h: 240 },
    ground: { style: 'gate-flagstone', baseColor: '#8b7b65', trimColor: '#5c4d3e', opacity: 0.24 },
    obstacles: [],
    occluders: [
      { id: 'occ-gate-post-l', kind: 'gateTower', x: 940, footY: 3068, w: 32, h: 82, label: '北门西柱' },
      { id: 'occ-gate-post-r', kind: 'gateTower', x: 1260, footY: 3068, w: 32, h: 82, label: '北门东柱' },
    ],
    portals: [],
    neighbors: ['capital-shop-corner', 'capital-square-guild'],
    interactables: [],
    visibleActors: ['smith', 'bran', 'lea'],
    fallback: { label: '王都北门（占位图）', accent: '#7c6548' },
  },
];

function deepFreeze(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  Object.freeze(obj);
  for (const k of Object.keys(obj)) {
    deepFreeze(obj[k]);
  }
  return obj;
}

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function segmentIntersectsRect(x1, y1, x2, y2, rx, ry, rw, rh) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let tMin = 0;
  let tMax = 1;
  const checks = [
    [-dx, x1 - rx],
    [dx, rx + rw - x1],
    [-dy, y1 - ry],
    [dy, ry + rh - y1],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-6) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > tMax) return false;
        if (t > tMin) tMin = t;
      } else {
        if (t < tMin) return false;
        if (t < tMax) tMax = t;
      }
    }
  }
  return tMin <= tMax;
}

/**
 * C08: Bounded LRU Asset Cache with monotonic request tokens so slow/stale async loads
 * NEVER overwrite newer scenes or mismatched dimensions, and missing images degrade safely!
 */
export class SceneAssetCache {
  constructor({ maxEntries = 8, loader = null } = {}) {
    this.maxEntries = Math.max(2, maxEntries);
    this.loader = loader; // Optional custom loader for testing slow/missing/mismatched assets
    this.entries = new Map(); // key -> { key, status, asset, width, height, expected, lastUsed, token, error }
    this.seq = 0;
    this.metrics = {
      coldLoads: 0,
      warmHits: 0,
      evictions: 0,
      staleDropped: 0,
      failedAssets: 0,
      sizeMismatches: 0,
      peakEntries: 0,
    };
  }

  setLoader(fn) {
    this.loader = fn;
  }

  get(key) {
    const entry = this.entries.get(key);
    if (!entry) return null;
    entry.lastUsed = ++this.seq;
    // Refresh insertion order for LRU
    this.entries.delete(key);
    this.entries.set(key, entry);
    if (entry.status === 'ready') this.metrics.warmHits += 1;
    return entry;
  }

  request(key, url, expectedSize = null) {
    const existing = this.entries.get(key);
    if (existing && (existing.status === 'ready' || existing.status === 'loading') && existing.url === url) {
      existing.lastUsed = ++this.seq;
      if (existing.status === 'ready') this.metrics.warmHits += 1;
      return existing;
    }

    const token = ++this.seq;
    const entry = {
      key,
      url,
      status: 'loading',
      asset: null,
      width: 0,
      height: 0,
      expectedSize,
      token,
      lastUsed: token,
      error: null,
    };
    this.entries.set(key, entry);
    this.metrics.coldLoads += 1;
    this.evictIfNeeded();
    if (this.entries.size > this.metrics.peakEntries) {
      this.metrics.peakEntries = this.entries.size;
    }

    const settle = (ok, asset, errReason = null) => {
      const cur = this.entries.get(key);
      // Stale request guard: evicted or superseded by a newer request token -> drop safely!
      if (!cur || cur.token !== token) {
        this.metrics.staleDropped += 1;
        return;
      }
      if (!ok || !asset) {
        cur.status = 'failed';
        cur.asset = null;
        cur.error = errReason || 'load_failed';
        this.metrics.failedAssets += 1;
        return;
      }
      const w = Number(asset.naturalWidth ?? asset.width ?? 0);
      const h = Number(asset.naturalHeight ?? asset.height ?? 0);
      if (w <= 0 || h <= 0) {
        cur.status = 'failed';
        cur.asset = null;
        cur.error = 'zero_dimensions';
        this.metrics.failedAssets += 1;
        return;
      }
      if (expectedSize && expectedSize.w > 0 && expectedSize.h > 0) {
        const ratioDiff = Math.abs((w / h) - (expectedSize.w / expectedSize.h));
        if (ratioDiff > 0.35 || w < expectedSize.w * 0.25 || h < expectedSize.h * 0.25) {
          cur.status = 'mismatch';
          cur.asset = null;
          cur.width = w;
          cur.height = h;
          cur.error = `size_mismatch:${w}x${h}_expected_${expectedSize.w}x${expectedSize.h}`;
          this.metrics.sizeMismatches += 1;
          return;
        }
      }
      cur.status = 'ready';
      cur.asset = asset;
      cur.width = w;
      cur.height = h;
      cur.error = null;
    };

    if (typeof this.loader === 'function') {
      Promise.resolve()
        .then(() => this.loader(url, key, token))
        .then((img) => settle(true, img))
        .catch((err) => settle(false, null, String(err?.message || err)));
    } else if (typeof Image !== 'undefined' && url) {
      const img = new Image();
      img.onload = () => settle(true, img);
      img.onerror = () => settle(false, null, 'image_error');
      img.src = url;
    } else {
      settle(false, null, 'no_image_loader');
    }
    return entry;
  }

  invalidate(key) {
    if (this.entries.delete(key)) {
      this.metrics.evictions += 1;
    }
  }

  evictIfNeeded() {
    while (this.entries.size > this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) break;
      this.entries.delete(oldestKey);
      this.metrics.evictions += 1;
    }
  }

  clear() {
    this.entries.clear();
  }

  getStats() {
    return {
      maxEntries: this.maxEntries,
      currentEntries: this.entries.size,
      keys: [...this.entries.keys()],
      statuses: Object.fromEntries([...this.entries.entries()].map(([k, v]) => [k, v.status])),
      ...this.metrics,
    };
  }
}

/**
 * Central Scene Manager handling segment registration, active viewport + neighbor culling,
 * read-only custom scene renderer plugins (Claude / placeholder consumers), and collision/LOS queries.
 */
export class SceneManager {
  constructor(initialSegments = CAPITAL_SCENE_SEGMENTS, opts = {}) {
    this.segments = new Map();
    this.customRenderers = new Map(); // segmentId -> { drawGround?, drawOverlay?, assetUrl?, meta? }
    this.activeIds = new Set();
    this.visibleIds = new Set();
    this.assetCache = new SceneAssetCache({ maxEntries: opts.maxCacheEntries || 8 });
    this.metrics = {
      segmentActivations: 0,
      segmentUnloads: 0,
      peakActiveSegments: 0,
      rendererErrors: 0,
      customDraws: 0,
      fallbackDraws: 0,
    };
    for (const seg of initialSegments) {
      this.registerSegment(seg);
    }
  }

  registerSegment(seg) {
    if (!seg || typeof seg.id !== 'string' || !seg.bounds) {
      throw new Error('Scene segment requires id and bounds');
    }
    const normalized = {
      ...seg,
      projection: {
        originWorldX: seg.projection?.originWorldX ?? seg.bounds.x,
        originWorldY: seg.projection?.originWorldY ?? seg.bounds.y,
        originLocalX: seg.projection?.originLocalX ?? 0,
        originLocalY: seg.projection?.originLocalY ?? 0,
        localUnitsPerWorldUnit: seg.projection?.localUnitsPerWorldUnit ?? seg.projection?.scale ?? 1,
      },
      obstacles: Array.isArray(seg.obstacles) ? seg.obstacles : [],
      occluders: Array.isArray(seg.occluders) ? seg.occluders : [],
      portals: Array.isArray(seg.portals) ? seg.portals : [],
      neighbors: Array.isArray(seg.neighbors) ? seg.neighbors : [],
      interactables: Array.isArray(seg.interactables) ? seg.interactables : [],
      visibleActors: Array.isArray(seg.visibleActors) ? seg.visibleActors : [],
    };
    this.segments.set(seg.id, normalized);
    return normalized;
  }

  getSegment(segmentId) {
    return this.segments.get(segmentId) || null;
  }

  listSegments() {
    return [...this.segments.values()].map((seg) => deepFreeze(JSON.parse(JSON.stringify(seg))));
  }

  /**
   * C06 / C14: Register a removable read-only scene renderer for a specific segmentId.
   * Accepts either a function `(ctx, readOnlyView) => void` or `{ drawGround, drawOverlay, assetUrl, expectedAssetSize, name }`.
   * Returns an idempotent `unregister()` function!
   */
  registerSceneRenderer(segmentId, rendererOrFn) {
    if (typeof segmentId !== 'string' || !segmentId) return () => {};
    const entry = typeof rendererOrFn === 'function'
      ? { drawGround: rendererOrFn, drawOverlay: null, assetUrl: null, name: `fn:${segmentId}` }
      : {
          drawGround: typeof rendererOrFn?.drawGround === 'function' ? rendererOrFn.drawGround : null,
          drawOverlay: typeof rendererOrFn?.drawOverlay === 'function' ? rendererOrFn.drawOverlay : null,
          assetUrl: typeof rendererOrFn?.assetUrl === 'string' ? rendererOrFn.assetUrl : null,
          expectedAssetSize: rendererOrFn?.expectedAssetSize || null,
          name: rendererOrFn?.name || `plugin:${segmentId}`,
        };
    this.customRenderers.set(segmentId, entry);
    // Invalidate any cached asset for this segment so updated assetUrl loads cleanly
    this.assetCache.invalidate(`seg:${segmentId}`);
    return () => {
      if (this.customRenderers.get(segmentId) === entry) {
        this.unregisterSceneRenderer(segmentId);
      }
    };
  }

  unregisterSceneRenderer(segmentId) {
    const removed = this.customRenderers.delete(segmentId);
    this.assetCache.invalidate(`seg:${segmentId}`);
    return removed;
  }

  listSceneRenderers() {
    return [...this.customRenderers.keys()];
  }

  /**
   * C08: Computes ONLY segments intersecting the viewport plus their immediate neighbors,
   * instantiating newly active segments and unloading distant ones cleanly!
   */
  updateActiveWindow(camLeft, camTop, viewW, viewH) {
    const pad = 48;
    const nextVisible = new Set();
    for (const seg of this.segments.values()) {
      if (seg.collisionOnly) continue;
      const b = seg.bounds;
      if (rectsOverlap(camLeft - pad, camTop - pad, viewW + pad * 2, viewH + pad * 2, b.x, b.y, b.w, b.h)) {
        nextVisible.add(seg.id);
      }
    }
    const nextActive = new Set(nextVisible);
    for (const vid of nextVisible) {
      const seg = this.segments.get(vid);
      if (!seg) continue;
      for (const nid of seg.neighbors) {
        if (this.segments.has(nid)) nextActive.add(nid);
      }
    }

    for (const id of nextActive) {
      if (!this.activeIds.has(id)) {
        this.metrics.segmentActivations += 1;
      }
      // On-demand trigger asset load ONLY for active segments with a declared assetUrl
      const custom = this.customRenderers.get(id);
      const seg = this.segments.get(id);
      const assetUrl = custom?.assetUrl || seg?.assetUrl || null;
      if (assetUrl) {
        this.assetCache.request(`seg:${id}`, assetUrl, custom?.expectedAssetSize || seg?.expectedAssetSize || null);
      }
    }

    for (const oldId of this.activeIds) {
      if (!nextActive.has(oldId)) {
        this.metrics.segmentUnloads += 1;
        this.assetCache.invalidate(`seg:${oldId}`);
      }
    }

    this.visibleIds = nextVisible;
    this.activeIds = nextActive;
    if (this.activeIds.size > this.metrics.peakActiveSegments) {
      this.metrics.peakActiveSegments = this.activeIds.size;
    }
    return [...this.visibleIds].map((id) => this.segments.get(id));
  }

  /** Build strictly read-only frozen view passed to external scene renderers (C06: cannot mutate state/gold/combat/save!). */
  buildReadOnlyView(seg, { camLeft, camTop, viewW, viewH, time, dpr, reduceFlash, stateSummary, phase, assetEntry }) {
    const proj = seg.projection;
    return deepFreeze({
      phase,
      segment: JSON.parse(JSON.stringify(seg)),
      camera: { left: camLeft, top: camTop, width: viewW, height: viewH },
      time,
      dpr,
      reduceFlash: Boolean(reduceFlash),
      assetStatus: assetEntry ? assetEntry.status : 'none',
      assetError: assetEntry ? assetEntry.error : null,
      assetSize: assetEntry ? { w: assetEntry.width, h: assetEntry.height } : null,
      stateSummary: JSON.parse(JSON.stringify(stateSummary || {})),
      // Non-mutating asset handle exposed via getter? No, keep asset reference separately via `asset` (read-only object)
    });
  }

  /** Renders ground layer for all currently visible segments using registered custom renderer or safe built-in placeholder! */
  renderGroundPass(ctx, opts) {
    const { camLeft, camTop, viewW, viewH, time, dpr, reduceFlash, stateSummary } = opts;
    const visibleSegs = this.updateActiveWindow(camLeft, camTop, viewW, viewH);

    for (const seg of visibleSegs) {
      const custom = this.customRenderers.get(seg.id);
      const assetEntry = this.assetCache.get(`seg:${seg.id}`);
      const readyAsset = assetEntry?.status === 'ready' ? assetEntry.asset : null;

      let customOk = false;
      if (custom?.drawGround) {
        const roView = this.buildReadOnlyView(seg, {
          camLeft, camTop, viewW, viewH, time, dpr, reduceFlash, stateSummary, phase: 'ground', assetEntry,
        });
        ctx.save();
        try {
          const res = custom.drawGround(ctx, roView, {
            asset: readyAsset,
            worldToLocal: (wx, wy) => worldToLocal(seg.projection, wx, wy),
            localToWorld: (lx, ly) => localToWorld(seg.projection, lx, ly),
          });
          if (res !== false) {
            customOk = true;
            this.metrics.customDraws += 1;
          }
        } catch {
          this.metrics.rendererErrors += 1;
          customOk = false;
        } finally {
          ctx.restore();
        }
      } else if (readyAsset) {
        ctx.save();
        ctx.drawImage(readyAsset, seg.bounds.x, seg.bounds.y, seg.bounds.w, seg.bounds.h);
        ctx.restore();
        customOk = true;
        this.metrics.customDraws += 1;
      }

      if (!customOk) {
        this.drawPlaceholderGround(ctx, seg, stateSummary, time);
        this.metrics.fallbackDraws += 1;
      }
    }
    return visibleSegs;
  }

  renderOverlayPass(ctx, visibleSegs, opts) {
    const { camLeft, camTop, viewW, viewH, time, dpr, reduceFlash, stateSummary } = opts;
    for (const seg of visibleSegs) {
      const custom = this.customRenderers.get(seg.id);
      if (!custom?.drawOverlay) continue;
      const assetEntry = this.assetCache.get(`seg:${seg.id}`);
      const readyAsset = assetEntry?.status === 'ready' ? assetEntry.asset : null;
      const roView = this.buildReadOnlyView(seg, {
        camLeft, camTop, viewW, viewH, time, dpr, reduceFlash, stateSummary, phase: 'overlay', assetEntry,
      });
      ctx.save();
      try {
        custom.drawOverlay(ctx, roView, {
          asset: readyAsset,
          worldToLocal: (wx, wy) => worldToLocal(seg.projection, wx, wy),
          localToWorld: (lx, ly) => localToWorld(seg.projection, lx, ly),
        });
      } catch {
        this.metrics.rendererErrors += 1;
      } finally {
        ctx.restore();
      }
    }
  }

  /** Built-in clean placeholder architecture ground for Dawn Capital segments (C07, C09). */
  drawPlaceholderGround(ctx, seg, stateSummary = {}, time = 0) {
    const b = seg.bounds;
    ctx.save();
    // Subtle street stone surface overlay preserving unified overworld top-down angle & scale!
    ctx.fillStyle = seg.ground?.baseColor || '#8c7a62';
    ctx.globalAlpha = seg.ground?.opacity ?? 0.28;
    ctx.beginPath();
    ctx.roundRect(b.x + 6, b.y + 6, b.w - 12, b.h - 12, 10);
    ctx.fill();
    ctx.globalAlpha = 1;

    if (seg.id === 'capital-square-guild') {
      // Royal Guild stone steps & carpet strip (1204..1272, y 3338..3382)
      ctx.fillStyle = 'rgba(210, 194, 166, 0.78)';
      ctx.strokeStyle = 'rgba(72, 48, 28, 0.55)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(1196 + i * 3, 3338 + i * 10, 86 - i * 6, 9);
        ctx.strokeRect(1196 + i * 3, 3338 + i * 10, 86 - i * 6, 9);
      }
      // Golden lion crest mat
      ctx.fillStyle = 'rgba(154, 42, 32, 0.72)';
      ctx.fillRect(1224, 3340, 30, 30);
      ctx.fillStyle = '#f3cd6a';
      ctx.font = '800 10px "Songti SC", serif';
      ctx.textAlign = 'center';
      ctx.fillText('金狮阶', 1239, 3359);

      // L03: Read-only placeholder consumer for `royal-hall/register` ('plain' | 'pencilled') — no player name/orderId baked in!
      const regState = stateSummary?.roomDisplays?.byKey?.['royal-hall/register']?.state || 'plain';
      ctx.fillStyle = regState === 'pencilled' ? '#f5e7c4' : '#e5d9be';
      ctx.strokeStyle = '#4e311a';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(1284, 3344, 22, 16, 2);
      ctx.fill();
      ctx.stroke();
      if (regState === 'pencilled') {
        ctx.strokeStyle = '#5c4d3e';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(1288, 3350); ctx.lineTo(1302, 3350);
        ctx.moveTo(1288, 3355); ctx.lineTo(1299, 3355);
        ctx.stroke();
      }

      // C10: Wind-blown rejected slip in the gutter by steps if dropped & not yet picked up by Nora!
      if (stateSummary?.chapter1?.slipDropped && !stateSummary?.chapter1?.noraDrawnMap) {
        const flutter = Math.sin(time * 5) * 2;
        ctx.fillStyle = '#f7ebd0';
        ctx.strokeStyle = '#6c4524';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(1214 + flutter, 3386, 18, 12, 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#a6281c';
        ctx.font = '700 8.5px "PingFang SC", sans-serif';
        ctx.fillText('退单', 1223 + flutter, 3395);
      }
    } else if (seg.id === 'capital-canal-arcade') {
      // Inner-city Dawn Capital scenic canal water strip strictly south of railing (y: 3676..3745)
      ctx.fillStyle = '#2d6d7e';
      ctx.fillRect(b.x + 12, 3674, b.w - 24, 66);
      ctx.strokeStyle = 'rgba(190, 238, 245, 0.48)';
      ctx.lineWidth = 1.5;
      for (let rx = b.x + 36; rx < b.x + b.w - 40; rx += 64) {
        const wave = Math.sin(time * 2.4 + rx * 0.05) * 4;
        ctx.beginPath();
        ctx.moveTo(rx + wave, 3696);
        ctx.lineTo(rx + 28 + wave, 3696);
        ctx.moveTo(rx + 14 - wave, 3716);
        ctx.lineTo(rx + 42 - wave, 3716);
        ctx.stroke();
      }
      // Stone embankment railing
      ctx.fillStyle = '#9b8d7a';
      ctx.strokeStyle = '#3d2c1e';
      ctx.lineWidth = 2;
      ctx.fillRect(740, 3654, 660, 20);
      ctx.strokeRect(740, 3654, 660, 20);
      ctx.fillStyle = 'rgba(28, 18, 12, 0.78)';
      ctx.beginPath(); ctx.roundRect(900, 3628, 124, 18, 5); ctx.fill();
      ctx.fillStyle = '#d9f6f3';
      ctx.font = '700 10px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('王都水岸拱廊（内河）', 962, 3640);
    } else if (seg.id === 'capital-lantern-alley') {
      // Warm streetlamp alley brick paving & Bakery Backroom doorway mat at (1560, 3475)
      ctx.strokeStyle = 'rgba(54, 34, 22, 0.25)';
      ctx.lineWidth = 1.2;
      for (let py = b.y + 24; py < b.y + b.h - 20; py += 26) {
        ctx.beginPath();
        ctx.moveTo(b.x + 18, py);
        ctx.lineTo(b.x + b.w - 18, py);
        ctx.stroke();
      }
      // Bakery backroom wooden facade & warm glowing doorway
      ctx.fillStyle = '#5c3c27';
      ctx.strokeStyle = '#26140c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(1522, 3412, 92, 54, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e7a948';
      ctx.fillRect(1548, 3432, 26, 34);
      ctx.strokeRect(1548, 3432, 26, 34);
      // Warm lantern halo on alley cobblestones
      if (!stateSummary?.reduceFlash) {
        const g = ctx.createRadialGradient(1548, 3474, 4, 1548, 3474, 52);
        g.addColorStop(0, 'rgba(255, 214, 118, 0.36)');
        g.addColorStop(1, 'rgba(255, 214, 118, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(1548, 3474, 52, 0, Math.PI * 2);
        ctx.fill();
      }
      // C12 & L03/L11: Read-only consumer of `lamp-backroom/rack` ('empty' | 'delivered') + follow-up deposit settled notch!
      const rackDisplay = stateSummary?.roomDisplays?.byKey?.['lamp-backroom/rack'];
      const rackDelivered = rackDisplay ? rackDisplay.state === 'delivered' : Boolean(stateSummary?.chapter1?.smallGuildDoorSignChanged || stateSummary?.smallGuildDone);
      const depositSettled = rackDisplay?.followUp?.depositStatus === 'settled';
      if (rackDelivered) {
        ctx.fillStyle = '#18544b';
        ctx.strokeStyle = '#f2c864';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(1522, 3392, 96, 18, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffe99c';
        ctx.font = '800 9.5px "Songti SC", serif';
        ctx.textAlign = 'center';
        ctx.fillText(depositSettled ? '✦ 街灯铁徽 · 续单入册' : '✦ 街灯铁徽 · 互助会', 1570, 3404);
        // Compact placeholder patrol-sword rack tag beside doorway (no baked player name/orderId!)
        ctx.fillStyle = '#f6e8c8';
        ctx.strokeStyle = '#18544b';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(1582, 3436, 22, 16, 3);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#2d1c15';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(1587, 3448); ctx.lineTo(1599, 3440);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(28, 17, 12, 0.82)';
        ctx.beginPath(); ctx.roundRect(1528, 3394, 84, 16, 4); ctx.fill();
        ctx.fillStyle = '#ffe29c';
        ctx.font = '700 9.5px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('面包房后屋·小灯', 1570, 3405);
      }
    }
    ctx.restore();
  }

  /** Collects Y-sorted foreground occluders (pillars, walls, arches, lanterns) for visible segments (C07). */
  collectVisibleOccluders(visibleSegs, reduceFlash = false, time = 0) {
    const out = [];
    for (const seg of visibleSegs) {
      for (const occ of seg.occluders || []) {
        out.push({
          y: occ.footY,
          id: occ.id,
          fn: (ctx) => this.drawPlaceholderOccluder(ctx, occ, reduceFlash, time),
        });
      }
    }
    return out;
  }

  drawPlaceholderOccluder(ctx, occ, reduceFlash = false, time = 0) {
    ctx.save();
    ctx.strokeStyle = '#24160e';
    ctx.lineWidth = 2;
    if (occ.kind === 'stoneWall') {
      const topY = occ.topY ?? (occ.footY - occ.h);
      ctx.fillStyle = '#736558';
      ctx.fillRect(occ.x - occ.w / 2, topY - 14, occ.w, occ.footY - topY + 14);
      ctx.strokeRect(occ.x - occ.w / 2, topY - 14, occ.w, occ.footY - topY + 14);
      ctx.fillStyle = '#998978';
      ctx.fillRect(occ.x - occ.w / 2 - 2, topY - 18, occ.w + 4, 8);
      ctx.strokeRect(occ.x - occ.w / 2 - 2, topY - 18, occ.w + 4, 8);
    } else if (occ.kind === 'lanternPost' || occ.kind === 'alleyLantern') {
      // Base + iron post + glowing warm glass lantern
      ctx.fillStyle = '#4f4640';
      ctx.fillRect(occ.x - 6, occ.footY - 12, 12, 12);
      ctx.strokeRect(occ.x - 6, occ.footY - 12, 12, 12);
      ctx.fillStyle = '#2f2926';
      ctx.fillRect(occ.x - 2.5, occ.footY - occ.h, 5, occ.h - 10);
      const pulse = reduceFlash ? 0 : Math.sin(time * 4.2) * 1.5;
      ctx.fillStyle = '#ffd56a';
      ctx.beginPath();
      ctx.arc(occ.x, occ.footY - occ.h - 2, 7.5 + pulse * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Stone pillar / royal arch column / arcade pillar / gate tower
      const col = occ.kind === 'royalPillar' ? '#cfc0a4'
        : occ.kind === 'arcadePillar' ? '#b8a995'
        : occ.kind === 'gateTower' ? '#7d7369'
        : '#a69276';
      ctx.fillStyle = 'rgba(20, 12, 8, 0.28)';
      ctx.beginPath();
      ctx.ellipse(occ.x, occ.footY + 2, occ.w * 0.65, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = col;
      ctx.fillRect(occ.x - occ.w / 2, occ.footY - occ.h, occ.w, occ.h);
      ctx.strokeRect(occ.x - occ.w / 2, occ.footY - occ.h, occ.w, occ.h);
      // Cap stone
      ctx.fillStyle = occ.kind === 'royalPillar' ? '#d9a43d' : '#c8b89f';
      ctx.fillRect(occ.x - occ.w / 2 - 3, occ.footY - occ.h - 6, occ.w + 6, 8);
      ctx.strokeRect(occ.x - occ.w / 2 - 3, occ.footY - occ.h - 6, occ.w + 6, 8);
    }
    ctx.restore();
  }

  /** C07: Clamps actor movement against solid registered Dawn Capital segment obstacles (smooth axis sliding). */
  clampAgainstSegmentObstacles(oldX, oldY, nx, ny, actorRadius = 11) {
    let x = nx;
    let y = ny;
    for (const seg of this.segments.values()) {
      const b = seg.bounds;
      if (x < b.x - 40 || x > b.x + b.w + 40 || y < b.y - 40 || y > b.y + b.h + 40) continue;
      for (const ob of seg.obstacles) {
        const left = ob.x - actorRadius;
        const right = ob.x + ob.w + actorRadius;
        const top = ob.y - actorRadius;
        const bottom = ob.y + ob.h + actorRadius;
        if (x > left && x < right && y > top && y < bottom) {
          const fromLeft = oldX <= left;
          const fromRight = oldX >= right;
          const fromTop = oldY <= top;
          const fromBottom = oldY >= bottom;
          if (fromLeft || fromRight) {
            x = fromLeft ? left : right;
          } else if (fromTop || fromBottom) {
            y = fromTop ? top : bottom;
          } else {
            const dL = Math.abs(x - left);
            const dR = Math.abs(x - right);
            const dT = Math.abs(y - top);
            const dB = Math.abs(y - bottom);
            const m = Math.min(dL, dR, dT, dB);
            if (m === dL) x = left;
            else if (m === dR) x = right;
            else if (m === dT) y = top;
            else y = bottom;
          }
        }
      }
    }
    return [x, y];
  }

  /** C07: Blocks overworld interaction through solid sight-blocking street/courtyard/alley walls! */
  isSightBlocked(x1, y1, x2, y2) {
    const sx = x1 + (x2 - x1) * 0.04;
    const sy = y1 + (y2 - y1) * 0.04;
    const ex = x1 + (x2 - x1) * 0.94;
    const ey = y1 + (y2 - y1) * 0.94;
    for (const seg of this.segments.values()) {
      for (const ob of seg.obstacles) {
        if (!ob.blocksSight) continue;
        if (segmentIntersectsRect(sx, sy, ex, ey, ob.x, ob.y, ob.w, ob.h)) {
          return true;
        }
      }
    }
    return false;
  }

  getStats() {
    return {
      registeredSegments: [...this.segments.keys()],
      visibleSegments: [...this.visibleIds],
      activeSegments: [...this.activeIds],
      customRenderers: [...this.customRenderers.keys()],
      assetCache: this.assetCache.getStats(),
      ...this.metrics,
    };
  }
}

export const defaultSceneManager = new SceneManager(CAPITAL_SCENE_SEGMENTS);
