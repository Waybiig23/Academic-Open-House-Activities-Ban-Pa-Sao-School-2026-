import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Eye,
  EyeOff,
  Hand,
  Info,
  Layers,
  Minus,
  Move,
  Plus,
  Rotate3d,
  RotateCcw,
  X,
} from 'lucide-react';
import { ZONES } from '../data/campusData';
import {
  CampusPoint,
  DomeVisibility,
  MapInteractionMode,
  ZoneId,
} from '../types/campus';

interface CampusMap25DProps {
  points: CampusPoint[];
  selectedId: string | null;
  hoveredId: string | null;
  activeZone: ZoneId | 'all';
  matchedIds: Set<string> | null;
  domeVisibility: DomeVisibility;
  yawDeg: number;
  pitchDeg: number;
  interactionMode: MapInteractionMode;
  isCreatorMode: boolean;
  showLabels: boolean;
  onSelectPoint: (id: string) => void;
  onHoverPoint: (id: string | null) => void;
  onChangeDomeVisibility: (v: DomeVisibility) => void;
  onChangeCamera: (yaw: number, pitch: number) => void;
  onChangeInteractionMode: (mode: MapInteractionMode) => void;
  onToggleLabels: () => void;
  onBeginDragTransform: () => void;
  onUpdatePointGeometry: (
    id: string,
    patch: Partial<CampusPoint['geometry']>
  ) => void;
  exportSvgRef?: React.RefObject<SVGSVGElement | null>;
}

interface Vec2 {
  x: number;
  y: number;
}

const CENTER_X = 37.5;
const CENTER_Y = 41.5;
const VIEW_WIDTH = 1280;
const VIEW_HEIGHT = 860;
const WORLD_SCALE = 11.2;

function normalizeYaw(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function makeProjector(yawDeg: number, pitchDeg: number) {
  const radY = (yawDeg * Math.PI) / 180;
  const radP = (pitchDeg * Math.PI) / 180;
  const cosY = Math.cos(radY);
  const sinY = Math.sin(radY);
  const sinP = Math.sin(radP);
  const cosP = Math.cos(radP);

  const project = (wx: number, wy: number, wz = 0): Vec2 => {
    const dx = wx - CENTER_X;
    const dy = wy - CENTER_Y;
    const rx = dx * cosY - dy * sinY;
    const ry = dx * sinY + dy * cosY;
    return {
      x: VIEW_WIDTH / 2 + rx * WORLD_SCALE,
      y: VIEW_HEIGHT / 2 + 8 + (ry * sinP - wz * cosP) * WORLD_SCALE,
    };
  };

  const unprojectGroundDelta = (dxSvg: number, dySvg: number): Vec2 => {
    const rx = dxSvg / WORLD_SCALE;
    const safeSinP = Math.max(0.25, sinP);
    const ry = dySvg / (WORLD_SCALE * safeSinP);
    return {
      x: rx * cosY + ry * sinY,
      y: -rx * sinY + ry * cosY,
    };
  };

  const depthOf = (wx: number, wy: number, wz = 0): number => {
    const dx = wx - CENTER_X;
    const dy = wy - CENTER_Y;
    return (dx * sinY + dy * cosY) * 100 + wz * 0.25;
  };

  return { project, unprojectGroundDelta, depthOf, sinY, cosY, sinP, cosP };
}

function ptsToStr(pts: Vec2[]): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

function snapHalf(val: number): number {
  return Math.round(val * 2) / 2;
}

const TREE_POSITIONS: Array<{ x: number; y: number; r: number }> = [
  { x: 5, y: 7, r: 1.7 },
  { x: 12, y: 6.5, r: 1.5 },
  { x: 19, y: 7, r: 1.4 },
  { x: 54, y: 6.5, r: 1.7 },
  { x: 63, y: 6.5, r: 1.8 },
  { x: 72, y: 7, r: 1.6 },
  { x: 73, y: 60, r: 1.8 },
  { x: 72, y: 68, r: 1.7 },
  { x: 12, y: 71, r: 1.6 },
  { x: 5.5, y: 60, r: 1.5 },
];

type DragSession =
  | { kind: 'pan'; startClientX: number; startClientY: number; origPanX: number; origPanY: number }
  | { kind: 'orbit'; startClientX: number; startClientY: number; origYaw: number; origPitch: number }
  | {
      kind: 'move-point';
      pointId: string;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
    }
  | {
      kind: 'resize-w' | 'resize-d' | 'resize-h';
      pointId: string;
      startClientX: number;
      startClientY: number;
      origW: number;
      origD: number;
      origZ1: number;
    };

export const CampusMap25D: React.FC<CampusMap25DProps> = ({
  points,
  selectedId,
  hoveredId,
  activeZone,
  matchedIds,
  domeVisibility,
  yawDeg,
  pitchDeg,
  interactionMode,
  isCreatorMode,
  showLabels,
  onSelectPoint,
  onHoverPoint,
  onChangeDomeVisibility,
  onChangeCamera,
  onChangeInteractionMode,
  onToggleLabels,
  onBeginDragTransform,
  onUpdatePointGeometry,
  exportSvgRef,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1.0);
  const [pan, setPan] = useState<Vec2>({ x: 0, y: 0 });
  const [dragSession, setDragSession] = useState<DragSession | null>(null);
  const [showLegendPanel, setShowLegendPanel] = useState(false);
  const [showCameraControls, setShowCameraControls] = useState(false);
  const didDragRef = useRef(false);

  // Two-finger pinch-to-zoom tracking for mobile & tablet
  const activeTouchesRef = useRef<Map<number, Vec2>>(new Map());
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1.0);

  const { project, unprojectGroundDelta, depthOf, sinY, cosY, sinP, cosP } = useMemo(
    () => makeProjector(yawDeg, pitchDeg),
    [yawDeg, pitchDeg]
  );

  const clientDeltaToSvg = (dxClient: number, dyClient: number): Vec2 => {
    const svg = svgRef.current;
    if (!svg) return { x: dxClient / zoom, y: dyClient / zoom };
    const rect = svg.getBoundingClientRect();
    const scaleX = VIEW_WIDTH / Math.max(1, rect.width);
    const scaleY = VIEW_HEIGHT / Math.max(1, rect.height);
    return {
      x: (dxClient * scaleX) / zoom,
      y: (dyClient * scaleY) / zoom,
    };
  };

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      setZoom((z) => Math.min(2.4, Math.max(0.55, Number((z + delta).toFixed(2)))));
    };
    svg.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onNativeWheel);
  }, []);

  const isPointHighlighted = (pt: CampusPoint): boolean => {
    const zoneMatch = activeZone === 'all' || pt.zoneId === activeZone;
    const searchMatch = matchedIds === null || matchedIds.has(pt.id);
    return zoneMatch && searchMatch;
  };

  const tentPoints = useMemo(
    () => points.filter((p) => p.geometry.roofType === 'tent'),
    [points]
  );

  const groundPoints = useMemo(
    () => points.filter((p) => p.geometry.roofType !== 'tent'),
    [points]
  );

  type BoxBounds = { x1: number; y1: number; x2: number; y2: number; z0: number; cx: number; cy: number };
  type RenderItem =
    | { kind: 'point'; box: BoxBounds; point: CampusPoint }
    | { kind: 'tree'; box: BoxBounds; idx: number; x: number; y: number; r: number };

  const sortedItems = useMemo(() => {
    const items: RenderItem[] = [
      ...groundPoints.map((p) => ({
        kind: 'point' as const,
        point: p,
        box: {
          x1: p.geometry.x,
          y1: p.geometry.y,
          x2: p.geometry.x + p.geometry.w,
          y2: p.geometry.y + p.geometry.d,
          z0: p.geometry.z0,
          cx: p.geometry.x + p.geometry.w / 2,
          cy: p.geometry.y + p.geometry.d / 2,
        },
      })),
      ...TREE_POSITIONS.map((t, idx) => ({
        kind: 'tree' as const,
        idx,
        x: t.x,
        y: t.y,
        r: t.r,
        box: {
          x1: t.x - t.r * 0.4,
          y1: t.y - t.r * 0.4,
          x2: t.x + t.r * 0.4,
          y2: t.y + t.r * 0.4,
          z0: 0,
          cx: t.x,
          cy: t.y,
        },
      })),
    ];

    const n = items.length;
    const adj: number[][] = Array.from({ length: n }, () => []);
    const inDeg = new Array<number>(n).fill(0);
    const eps = 0.05;

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const A = items[i].box;
        const B = items[j].box;

        let aBehindB = false;
        let bBehindA = false;

        if (A.x2 <= B.x1 + eps) {
          if (sinY > 0.01) aBehindB = true;
          else if (sinY < -0.01) bBehindA = true;
        } else if (B.x2 <= A.x1 + eps) {
          if (sinY > 0.01) bBehindA = true;
          else if (sinY < -0.01) aBehindB = true;
        }

        if (A.y2 <= B.y1 + eps) {
          if (cosY > 0.01) aBehindB = true;
          else if (cosY < -0.01) bBehindA = true;
        } else if (B.y2 <= A.y1 + eps) {
          if (cosY > 0.01) bBehindA = true;
          else if (cosY < -0.01) aBehindB = true;
        }

        if (aBehindB && !bBehindA) {
          adj[i].push(j);
          inDeg[j]++;
        } else if (bBehindA && !aBehindB) {
          adj[j].push(i);
          inDeg[i]++;
        }
      }
    }

    const baseDepth = items.map((it) => depthOf(it.box.cx, it.box.cy, it.box.z0));
    const ready: number[] = [];
    for (let i = 0; i < n; i++) {
      if (inDeg[i] === 0) ready.push(i);
    }

    const result: RenderItem[] = [];
    const visited = new Array<boolean>(n).fill(false);

    while (ready.length > 0) {
      ready.sort((a, b) => baseDepth[a] - baseDepth[b]);
      const curr = ready.shift()!;
      visited[curr] = true;
      result.push(items[curr]);
      for (const nxt of adj[curr]) {
        inDeg[nxt]--;
        if (inDeg[nxt] === 0) ready.push(nxt);
      }
    }

    if (result.length < n) {
      const remaining = items
        .map((it, idx) => ({ it, idx }))
        .filter((x) => !visited[x.idx])
        .sort((a, b) => baseDepth[a.idx] - baseDepth[b.idx]);
      for (const r of remaining) result.push(r.it);
    }

    return result;
  }, [groundPoints, sinY, cosY, depthOf]);

  const sortedTents = useMemo(() => {
    return [...tentPoints].sort((a, b) => {
      const da = depthOf(
        a.geometry.x + a.geometry.w / 2,
        a.geometry.y + a.geometry.d / 2,
        a.geometry.z1
      );
      const db = depthOf(
        b.geometry.x + b.geometry.w / 2,
        b.geometry.y + b.geometry.d / 2,
        b.geometry.z1
      );
      return da - db;
    });
  }, [tentPoints, depthOf]);

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activeTouchesRef.current.size === 2) {
      const pts = Array.from(activeTouchesRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartDistRef.current = dist;
      pinchStartZoomRef.current = zoom;
      setDragSession(null);
      return;
    }

    didDragRef.current = false;
    if (e.button === 2 || e.altKey || e.shiftKey || interactionMode === 'rotate') {
      e.preventDefault();
      setDragSession({
        kind: 'orbit',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origYaw: yawDeg,
        origPitch: pitchDeg,
      });
      return;
    }
    if (e.button === 0) {
      setDragSession({
        kind: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      });
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (activeTouchesRef.current.has(e.pointerId)) {
      activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (activeTouchesRef.current.size === 2 && pinchStartDistRef.current) {
      const pts = Array.from(activeTouchesRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const ratio = dist / Math.max(10, pinchStartDistRef.current);
      setZoom(Math.min(2.4, Math.max(0.55, Number((pinchStartZoomRef.current * ratio).toFixed(2)))));
      return;
    }

    if (!dragSession) return;
    const dxClient = e.clientX - dragSession.startClientX;
    const dyClient = e.clientY - dragSession.startClientY;
    if (Math.abs(dxClient) > 3 || Math.abs(dyClient) > 3) {
      didDragRef.current = true;
    }

    if (dragSession.kind === 'pan') {
      const svg = svgRef.current;
      const rect = svg?.getBoundingClientRect();
      const sX = rect ? VIEW_WIDTH / Math.max(1, rect.width) : 1;
      const sY = rect ? VIEW_HEIGHT / Math.max(1, rect.height) : 1;
      setPan({
        x: dragSession.origPanX + dxClient * sX,
        y: dragSession.origPanY + dyClient * sY,
      });
    } else if (dragSession.kind === 'orbit') {
      const nextYaw = normalizeYaw(Math.round(dragSession.origYaw + dxClient * 0.45));
      const nextPitch = Math.min(88, Math.max(30, Math.round(dragSession.origPitch + dyClient * 0.25)));
      onChangeCamera(nextYaw, nextPitch);
    } else if (isCreatorMode && dragSession.kind === 'move-point') {
      const svgDelta = clientDeltaToSvg(dxClient, dyClient);
      const groundDelta = unprojectGroundDelta(svgDelta.x, svgDelta.y);
      const nextX = snapHalf(Math.max(-4, Math.min(82, dragSession.origX + groundDelta.x)));
      const nextY = snapHalf(Math.max(-2, Math.min(82, dragSession.origY + groundDelta.y)));
      onUpdatePointGeometry(dragSession.pointId, { x: nextX, y: nextY });
    } else if (isCreatorMode && dragSession.kind === 'resize-w') {
      const svgDelta = clientDeltaToSvg(dxClient, dyClient);
      const groundDelta = unprojectGroundDelta(svgDelta.x, svgDelta.y);
      const nextW = snapHalf(Math.max(2, Math.min(55, dragSession.origW + groundDelta.x)));
      onUpdatePointGeometry(dragSession.pointId, { w: nextW });
    } else if (isCreatorMode && dragSession.kind === 'resize-d') {
      const svgDelta = clientDeltaToSvg(dxClient, dyClient);
      const groundDelta = unprojectGroundDelta(svgDelta.x, svgDelta.y);
      const nextD = snapHalf(Math.max(2, Math.min(55, dragSession.origD + groundDelta.y)));
      onUpdatePointGeometry(dragSession.pointId, { d: nextD });
    } else if (isCreatorMode && dragSession.kind === 'resize-h') {
      const svgDelta = clientDeltaToSvg(dxClient, dyClient);
      const safeCosP = Math.max(0.18, cosP);
      const dZ = -svgDelta.y / (WORLD_SCALE * safeCosP);
      const nextZ1 = snapHalf(Math.max(0.5, Math.min(14, dragSession.origZ1 + dZ)));
      onUpdatePointGeometry(dragSession.pointId, { z1: nextZ1 });
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    activeTouchesRef.current.delete(e.pointerId);
    if (activeTouchesRef.current.size < 2) {
      pinchStartDistRef.current = null;
    }
    setDragSession(null);
  };

  const resetCamera = () => {
    setZoom(1.0);
    setPan({ x: 0, y: 0 });
    onChangeCamera(325, 44);
  };

  const renderExtrudedBox = (
    x: number,
    y: number,
    w: number,
    d: number,
    z0: number,
    z1: number,
    topColor: string,
    nsColor: string,
    ewColor: string,
    strokeColor: string,
    strokeWidth = 1
  ) => {
    const p00_b = project(x, y, z0);
    const p10_b = project(x + w, y, z0);
    const p11_b = project(x + w, y + d, z0);
    const p01_b = project(x, y + d, z0);

    const p00_t = project(x, y, z1);
    const p10_t = project(x + w, y, z1);
    const p11_t = project(x + w, y + d, z1);
    const p01_t = project(x, y + d, z1);

    const showEast = sinY > 0.001;
    const showWest = sinY < -0.001;
    const showSouth = cosY > 0.001;
    const showNorth = cosY < -0.001;

    return (
      <g>
        {showWest && (
          <polygon
            points={ptsToStr([p00_b, p01_b, p01_t, p00_t])}
            fill={ewColor}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
        )}
        {showEast && (
          <polygon
            points={ptsToStr([p10_b, p11_b, p11_t, p10_t])}
            fill={ewColor}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
        )}
        {showSouth && (
          <polygon
            points={ptsToStr([p01_b, p11_b, p11_t, p01_t])}
            fill={nsColor}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
        )}
        {showNorth && (
          <polygon
            points={ptsToStr([p00_b, p10_b, p10_t, p00_t])}
            fill={nsColor}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
        )}
        <polygon
          points={ptsToStr([p00_t, p10_t, p11_t, p01_t])}
          fill={topColor}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      </g>
    );
  };

  const renderCampusPoint = (pt: CampusPoint) => {
    const zone = ZONES[pt.zoneId];
    const isSelected = selectedId === pt.id;
    const isHovered = hoveredId === pt.id;
    const highlighted = isPointHighlighted(pt);
    const { x, y, w, d, z0, z1, roofType, customRoofColor, customWallColor } = pt.geometry;

    const isArrange = isCreatorMode && interactionMode === 'arrange';
    const lift = isSelected && !isArrange ? 0.3 : isHovered ? 0.15 : 0;
    const zBase = z0 + lift;
    const zTop = z1 + lift;

    const roofBase = customRoofColor ?? zone.roofColor;
    const wallBase = customWallColor ?? '#FFFFFF';
    const nsWall = customWallColor ? shadeHex(wallBase, 0.9) : shadeHex(zone.roofColor, 0.85);
    const ewWall = customWallColor ? shadeHex(wallBase, 0.78) : shadeHex(zone.roofColor, 0.72);

    const stroke = isSelected
      ? '#1D4ED8'
      : isHovered
        ? '#0F172A'
        : 'rgba(15, 23, 42, 0.25)';
    const strokeW = isSelected ? 2.0 : isHovered ? 1.4 : 0.8;

    const shOffset = 0.7 + lift * 0.5;
    const shadowPts = [
      project(x + shOffset, y + shOffset * 0.7, 0.02),
      project(x + w + shOffset, y + shOffset * 0.7, 0.02),
      project(x + w + shOffset, y + d + shOffset * 0.7, 0.02),
      project(x + shOffset, y + d + shOffset * 0.7, 0.02),
    ];

    const labelZ =
      roofType === 'gable-ns' || roofType === 'gable-ew'
        ? zTop + 2.1
        : roofType === 'stage'
          ? zTop + 2.6
          : zTop + 0.55;
    const labelAnchor = project(x + w / 2, y + d / 2, labelZ);

    const opacity = highlighted ? 1 : 0.24;

    return (
      <g
        key={pt.id}
        data-export-full-opacity="true"
        style={{
          opacity,
          cursor: isArrange ? 'move' : 'pointer',
          transition: dragSession ? 'none' : 'opacity 180ms ease',
        }}
        onMouseEnter={() => onHoverPoint(pt.id)}
        onMouseLeave={() => onHoverPoint(null)}
        onPointerDown={(e) => {
          if (e.button === 0 && isArrange && !e.altKey && !e.shiftKey) {
            e.stopPropagation();
            onBeginDragTransform();
            onSelectPoint(pt.id);
            didDragRef.current = false;
            setDragSession({
              kind: 'move-point',
              pointId: pt.id,
              startClientX: e.clientX,
              startClientY: e.clientY,
              origX: x,
              origY: y,
            });
          }
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (!didDragRef.current) {
            onSelectPoint(pt.id);
          }
        }}
        role="button"
        tabIndex={0}
        aria-label={`${pt.name} - ผู้รับผิดชอบ: ${pt.responsible}`}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectPoint(pt.id);
          }
        }}
      >
        {isSelected && (
          <polygon
            data-export-exclude="true"
            points={ptsToStr([
              project(x - 0.45, y - 0.45, 0.05),
              project(x + w + 0.45, y - 0.45, 0.05),
              project(x + w + 0.45, y + d + 0.45, 0.05),
              project(x - 0.45, y + d + 0.45, 0.05),
            ])}
            fill="rgba(37, 99, 235, 0.16)"
            stroke="#2563EB"
            strokeWidth={2.0}
            strokeDasharray="4 3"
          />
        )}

        <polygon points={ptsToStr(shadowPts)} fill="rgba(15, 23, 42, 0.1)" />

        {/* Gable N-S Building */}
        {roofType === 'gable-ns' && (
          <g>
            {renderExtrudedBox(x, y, w, d, zBase, zTop, wallBase, nsWall, ewWall, stroke, strokeW)}
            {Math.abs(sinY) > 0.08 &&
              Array.from({ length: Math.max(2, Math.floor(d / 6.0)) }).map((_, wi, arr) => {
                const step = (d - 3.2) / arr.length;
                const wy = y + 1.8 + wi * step;
                const wx = sinY < 0 ? x : x + w;
                const winW = Math.min(2.8, step * 0.58);
                return (
                  <polygon
                    key={wi}
                    points={ptsToStr([
                      project(wx, wy, zBase + 1.2),
                      project(wx, wy + winW, zBase + 1.2),
                      project(wx, wy + winW, zBase + Math.min(zTop - 0.5, 2.8)),
                      project(wx, wy, zBase + Math.min(zTop - 0.5, 2.8)),
                    ])}
                    fill="rgba(59, 130, 246, 0.34)"
                    stroke="rgba(15, 23, 42, 0.2)"
                    strokeWidth={0.5}
                  />
                );
              })}

            {(() => {
              const ov = 0.45;
              const rPeak = zTop + Math.min(2.0, w * 0.22);
              const nw = project(x - ov, y - ov, zTop - 0.1);
              const ne = project(x + w + ov, y - ov, zTop - 0.1);
              const se = project(x + w + ov, y + d + ov, zTop - 0.1);
              const sw = project(x - ov, y + d + ov, zTop - 0.1);
              const ridgeN = project(x + w / 2, y - ov * 0.3, rPeak);
              const ridgeS = project(x + w / 2, y + d + ov * 0.3, rPeak);

              const roofPieces = [
                {
                  key: 'west-slope',
                  depth: depthOf(x + w * 0.25, y + d / 2, (zTop + rPeak) / 2),
                  pts: [nw, ridgeN, ridgeS, sw],
                  fill: shadeHex(roofBase, 1.04),
                  visible: true,
                },
                {
                  key: 'east-slope',
                  depth: depthOf(x + w * 0.75, y + d / 2, (zTop + rPeak) / 2),
                  pts: [ne, se, ridgeS, ridgeN],
                  fill: shadeHex(roofBase, 0.82),
                  visible: true,
                },
                {
                  key: 'south-gable',
                  depth: depthOf(x + w / 2, y + d, zTop + 0.4),
                  pts: [sw, se, ridgeS],
                  fill: shadeHex(wallBase, 0.84),
                  visible: cosY > 0.001,
                },
                {
                  key: 'north-gable',
                  depth: depthOf(x + w / 2, y, zTop + 0.4),
                  pts: [nw, ne, ridgeN],
                  fill: shadeHex(wallBase, 0.84),
                  visible: cosY < -0.001,
                },
              ]
                .filter((p) => p.visible)
                .sort((a, b) => a.depth - b.depth);

              return (
                <g>
                  {roofPieces.map((rp) => (
                    <polygon
                      key={rp.key}
                      points={ptsToStr(rp.pts)}
                      fill={rp.fill}
                      stroke={stroke}
                      strokeWidth={strokeW}
                      strokeLinejoin="round"
                    />
                  ))}
                </g>
              );
            })()}
          </g>
        )}

        {/* Gable E-W Building */}
        {roofType === 'gable-ew' && (
          <g>
            {renderExtrudedBox(x, y, w, d, zBase, zTop, wallBase, nsWall, ewWall, stroke, strokeW)}
            {Math.abs(cosY) > 0.08 &&
              Array.from({ length: Math.max(2, Math.floor(w / 6.5)) }).map((_, wi, arr) => {
                const step = (w - 4) / arr.length;
                const wx = x + 2.2 + wi * step;
                const wy = cosY > 0 ? y + d : y;
                const winW = Math.min(3.0, step * 0.6);
                return (
                  <polygon
                    key={wi}
                    points={ptsToStr([
                      project(wx, wy, zBase + 1.4),
                      project(wx + winW, wy, zBase + 1.4),
                      project(wx + winW, wy, zBase + Math.min(zTop - 0.6, 3.1)),
                      project(wx, wy, zBase + Math.min(zTop - 0.6, 3.1)),
                    ])}
                    fill="rgba(59, 130, 246, 0.34)"
                    stroke="rgba(15, 23, 42, 0.2)"
                    strokeWidth={0.5}
                  />
                );
              })}

            {(() => {
              const ov = 0.45;
              const rPeak = zTop + Math.min(2.0, d * 0.22);
              const nw = project(x - ov, y - ov, zTop - 0.1);
              const ne = project(x + w + ov, y - ov, zTop - 0.1);
              const se = project(x + w + ov, y + d + ov, zTop - 0.1);
              const sw = project(x - ov, y + d + ov, zTop - 0.1);
              const ridgeW = project(x - ov * 0.3, y + d / 2, rPeak);
              const ridgeE = project(x + w + ov * 0.3, y + d / 2, rPeak);

              const roofPieces = [
                {
                  key: 'north-slope',
                  depth: depthOf(x + w / 2, y + d * 0.25, (zTop + rPeak) / 2),
                  pts: [nw, ne, ridgeE, ridgeW],
                  fill: shadeHex(roofBase, 0.84),
                  visible: true,
                },
                {
                  key: 'south-slope',
                  depth: depthOf(x + w / 2, y + d * 0.75, (zTop + rPeak) / 2),
                  pts: [sw, ridgeW, ridgeE, se],
                  fill: shadeHex(roofBase, 1.04),
                  visible: true,
                },
                {
                  key: 'west-gable',
                  depth: depthOf(x, y + d / 2, zTop + 0.4),
                  pts: [nw, sw, ridgeW],
                  fill: shadeHex(wallBase, 0.8),
                  visible: sinY < -0.001,
                },
                {
                  key: 'east-gable',
                  depth: depthOf(x + w, y + d / 2, zTop + 0.4),
                  pts: [ne, se, ridgeE],
                  fill: shadeHex(wallBase, 0.8),
                  visible: sinY > 0.001,
                },
              ]
                .filter((p) => p.visible)
                .sort((a, b) => a.depth - b.depth);

              return (
                <g>
                  {roofPieces.map((rp) => (
                    <polygon
                      key={rp.key}
                      points={ptsToStr(rp.pts)}
                      fill={rp.fill}
                      stroke={stroke}
                      strokeWidth={strokeW}
                      strokeLinejoin="round"
                    />
                  ))}
                </g>
              );
            })()}
          </g>
        )}

        {/* Market Shop Stall */}
        {roofType === 'shop' && (
          <g>
            {renderExtrudedBox(
              x + 0.2,
              y + 0.2,
              Math.max(0.6, w - 0.4),
              Math.max(0.6, d - 0.4),
              zBase,
              zBase + 1.0,
              '#FFE4E6',
              '#FDA4AF',
              '#FB7185',
              stroke,
              strokeW * 0.85
            )}
            {[
              [x + 0.25, y + 0.25],
              [x + w - 0.25, y + 0.25],
              [x + 0.25, y + d - 0.25],
              [x + w - 0.25, y + d - 0.25],
            ].map(([px, py], idx) => {
              const b = project(px, py, zBase + 1.0);
              const t = project(px, py, zTop - 0.4);
              return (
                <line
                  key={`sp-${idx}`}
                  x1={b.x}
                  y1={b.y}
                  x2={t.x}
                  y2={t.y}
                  stroke="#9F1239"
                  strokeWidth={1.3}
                />
              );
            })}
            {(() => {
              const zBack = zTop;
              const zFront = Math.max(zBase + 1.2, zTop - 0.5);
              const nw = project(x - 0.15, y - 0.1, zBack);
              const ne = project(x + w + 0.25, y - 0.1, zFront);
              const se = project(x + w + 0.25, y + d + 0.1, zFront);
              const sw = project(x - 0.15, y + d + 0.1, zBack);

              const stripe1_nw = nw;
              const stripe1_ne = ne;
              const stripe1_se = project(x + w + 0.25, y + d * 0.33, zFront);
              const stripe1_sw = project(x - 0.15, y + d * 0.33, zBack);

              const stripe2_nw = stripe1_sw;
              const stripe2_ne = stripe1_se;
              const stripe2_se = project(x + w + 0.25, y + d * 0.66, zFront);
              const stripe2_sw = project(x - 0.15, y + d * 0.66, zBack);

              return (
                <g>
                  <polygon
                    points={ptsToStr([nw, ne, se, sw])}
                    fill="#E11D48"
                    stroke={stroke}
                    strokeWidth={strokeW}
                    strokeLinejoin="round"
                  />
                  <polygon points={ptsToStr([stripe1_nw, stripe1_ne, stripe1_se, stripe1_sw])} fill="#E11D48" />
                  <polygon points={ptsToStr([stripe2_nw, stripe2_ne, stripe2_se, stripe2_sw])} fill="#FFF1F2" />
                  <polygon
                    points={ptsToStr([nw, ne, se, sw])}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={strokeW}
                    strokeLinejoin="round"
                  />
                </g>
              );
            })()}
          </g>
        )}

        {/* Indoor Exhibition Booth (supports single bay or multi-bay showcase like บูธผลงานโรงเรียน) */}
        {roofType === 'indoor-booth' && (() => {
          const boothMain = pt.geometry.customRoofColor ?? '#10B981';
          const boothFloor = shadeHex(boothMain, 1.38);
          const boothCounter = shadeHex(boothMain, 1.18);
          const boothDark = shadeHex(boothMain, 0.72);
          const bayCount = d >= 8 ? Math.max(2, Math.round(d / 4.2)) : 1;
          const bayStep = d / bayCount;

          const subBoxes: Array<{ key: string; depth: number; el: React.ReactNode }> = [];

          Array.from({ length: bayCount }).forEach((_, bi) => {
            const by = y + bi * bayStep;
            const bd = bayStep;
            subBoxes.push({
              key: `counter-${bi}`,
              depth: depthOf(x + 0.45 + Math.max(0.8, w - 1.5) / 2, by + bd / 2, zBase + 0.55),
              el: renderExtrudedBox(
                x + 0.45,
                by + 0.4,
                Math.max(0.8, w - 1.5),
                Math.max(0.8, bd - 0.8),
                zBase + 0.14,
                zBase + 0.95,
                '#FFFBEB',
                boothCounter,
                boothMain,
                stroke,
                strokeW * 0.85
              ),
            });
            subBoxes.push({
              key: `board-${bi}`,
              depth: depthOf(x + w - 0.49, by + bd / 2, (zBase + zTop) / 2),
              el: renderExtrudedBox(
                x + w - 0.72,
                by + 0.25,
                0.46,
                Math.max(0.8, bd - 0.5),
                zBase + 0.14,
                zTop,
                boothCounter,
                boothMain,
                boothDark,
                stroke,
                strokeW * 0.85
              ),
            });
            if (bi > 0) {
              subBoxes.push({
                key: `div-${bi}`,
                depth: depthOf(x + w / 2, by, (zBase + zTop) / 2),
                el: renderExtrudedBox(
                  x + 0.2,
                  by - 0.08,
                  w - 0.4,
                  0.16,
                  zBase + 0.14,
                  zTop - 0.35,
                  boothCounter,
                  boothMain,
                  boothDark,
                  stroke,
                  strokeW * 0.7
                ),
              });
            }
          });

          if (bayCount > 1) {
            Array.from({ length: bayCount + 1 }).forEach((_, pi) => {
              const py = y + Math.min(d - 0.2, pi * bayStep);
              const pb = project(x + 0.2, py, zBase + 0.14);
              const ptTop = project(x + 0.2, py, zTop - 0.1);
              subBoxes.push({
                key: `post-${pi}`,
                depth: depthOf(x + 0.2, py, (zBase + zTop) / 2),
                el: (
                  <line
                    x1={pb.x}
                    y1={pb.y}
                    x2={ptTop.x}
                    y2={ptTop.y}
                    stroke={boothDark}
                    strokeWidth={2.0}
                  />
                ),
              });
            });
            subBoxes.push({
              key: 'fascia',
              depth: depthOf(x + 0.35, y + d / 2, zTop - 0.15),
              el: renderExtrudedBox(
                x + 0.08,
                y + 0.1,
                0.55,
                d - 0.2,
                Math.max(zBase + 1.4, zTop - 0.45),
                zTop + 0.15,
                '#FACC15',
                boothMain,
                boothDark,
                stroke,
                strokeW * 0.85
              ),
            });
          }

          subBoxes.sort((a, b) => a.depth - b.depth);

          return (
            <g>
              {renderExtrudedBox(
                x,
                y,
                w,
                d,
                zBase,
                zBase + 0.14,
                boothFloor,
                boothMain,
                boothDark,
                stroke,
                strokeW * 0.75
              )}
              {subBoxes.map((sb) => (
                <React.Fragment key={sb.key}>{sb.el}</React.Fragment>
              ))}
            </g>
          );
        })()}

        {/* Open-air Awning Booth */}
        {roofType === 'awning' && (
          <g>
            {renderExtrudedBox(
              x + 0.2,
              y + 0.2,
              Math.max(0.6, w - 0.4),
              Math.max(0.6, d - 0.4),
              zBase,
              Math.max(zBase + 0.5, zTop - 0.65),
              '#F8FAFC',
              '#E2E8F0',
              '#CBD5E1',
              stroke,
              strokeW * 0.85
            )}
            {(() => {
              const zEave = Math.max(zBase + 0.5, zTop - 0.65);
              const zPeak = zTop + 0.5;
              const nw = project(x, y, zEave);
              const ne = project(x + w, y, zEave);
              const se = project(x + w, y + d, zEave);
              const sw = project(x, y + d, zEave);
              const peak = project(x + w / 2, y + d / 2, zPeak);

              const faces = [
                { key: 'n', depth: depthOf(x + w / 2, y + d * 0.2, zEave), pts: [nw, ne, peak], fill: shadeHex(roofBase, 0.92) },
                { key: 'e', depth: depthOf(x + w * 0.8, y + d / 2, zEave), pts: [ne, se, peak], fill: shadeHex(roofBase, 0.84) },
                { key: 'w', depth: depthOf(x + w * 0.2, y + d / 2, zEave), pts: [nw, sw, peak], fill: shadeHex(roofBase, 1.06) },
                { key: 's', depth: depthOf(x + w / 2, y + d * 0.8, zEave), pts: [sw, se, peak], fill: shadeHex(roofBase, 0.98) },
              ].sort((a, b) => a.depth - b.depth);

              return (
                <g>
                  {faces.map((f) => (
                    <polygon
                      key={f.key}
                      points={ptsToStr(f.pts)}
                      fill={f.fill}
                      stroke={stroke}
                      strokeWidth={strokeW}
                      strokeLinejoin="round"
                    />
                  ))}
                </g>
              );
            })()}
          </g>
        )}

        {/* Festive Main Stage */}
        {roofType === 'stage' && (() => {
          const stageParts = [
            {
              key: 'deck',
              depth: depthOf(x + w / 2, y + d / 2, zTop * 0.5),
              el: renderExtrudedBox(x, y, w, d, zBase, zTop, '#FDE68A', '#B45309', '#92400E', stroke, strokeW),
            },
            {
              key: 'steps',
              depth: depthOf(x + w / 2, y + d + 0.4, zTop * 0.25),
              el: renderExtrudedBox(
                x + w / 2 - 2.2,
                y + d,
                4.4,
                0.8,
                zBase,
                zTop * 0.48,
                '#FEF3C7',
                '#B45309',
                '#92400E',
                stroke,
                strokeW * 0.8
              ),
            },
            {
              key: 'backdrop',
              depth: depthOf(x + w / 2, y + 0.7, zTop + 1.2),
              el: (
                <g>
                  {renderExtrudedBox(
                    x + 0.8,
                    y + 0.3,
                    Math.max(1, w - 1.6),
                    Math.min(0.9, d * 0.22),
                    zTop,
                    zTop + 2.4,
                    '#FACC15',
                    '#1E3A8A',
                    '#1E40AF',
                    stroke,
                    strokeW
                  )}
                  {cosY > 0.05 && (
                    <line
                      x1={project(x + 1.2, y + 1.2, zTop + 2.1).x}
                      y1={project(x + 1.2, y + 1.2, zTop + 2.1).y}
                      x2={project(x + w - 1.2, y + 1.2, zTop + 2.1).x}
                      y2={project(x + w - 1.2, y + 1.2, zTop + 2.1).y}
                      stroke="#FACC15"
                      strokeWidth={2.2}
                    />
                  )}
                </g>
              ),
            },
          ].sort((a, b) => a.depth - b.depth);

          return (
            <g>
              {stageParts.map((sp) => (
                <React.Fragment key={sp.key}>{sp.el}</React.Fragment>
              ))}
            </g>
          );
        })()}

        {/* Seating */}
        {roofType === 'seating' && (
          <g>
            {renderExtrudedBox(x, y, w, d, zBase, zBase + 0.22, '#FEF3C7', '#F59E0B', '#D97706', stroke, strokeW * 0.85)}
            {Array.from({ length: 5 }).map((_, ci) => {
              const cx = x + 0.8 + ci * ((w - 1.6) / 5);
              return (
                <g key={`vip-chair-${ci}`}>
                  {renderExtrudedBox(
                    cx,
                    y + 0.7,
                    Math.min(1.3, (w - 2) / 7),
                    1.1,
                    zBase + 0.22,
                    zBase + 0.82,
                    '#F59E0B',
                    '#B45309',
                    '#92400E',
                    'rgba(15,23,42,0.28)',
                    0.5
                  )}
                </g>
              );
            })}
            {[0, 1, 2, 3].map((row) =>
              [0, 1, 2, 3, 4, 5].map((col) => {
                const cx = x + 0.7 + col * ((w - 1.4) / 6);
                const cy = y + 2.7 + row * ((d - 3.2) / 4);
                return (
                  <g key={`chair-${row}-${col}`}>
                    {renderExtrudedBox(
                      cx,
                      cy,
                      Math.min(1.2, (w - 2) / 8),
                      Math.min(1.1, (d - 3.5) / 6),
                      zBase + 0.22,
                      zBase + 0.68,
                      '#FFFFFF',
                      '#CBD5E1',
                      '#94A3B8',
                      'rgba(15,23,42,0.2)',
                      0.45
                    )}
                  </g>
                );
              })
            )}
          </g>
        )}

        {/* Festive School Gate Archway */}
        {roofType === 'gate' && (
          <g>
            {renderExtrudedBox(x, y, Math.min(1.6, w * 0.35), Math.min(1.6, d * 0.3), zBase, zTop, '#EDE9FE', '#7C3AED', '#5B21B6', stroke, strokeW)}
            {renderExtrudedBox(
              x,
              y + d - Math.min(1.6, d * 0.3),
              Math.min(1.6, w * 0.35),
              Math.min(1.6, d * 0.3),
              zBase,
              zTop,
              '#EDE9FE',
              '#7C3AED',
              '#5B21B6',
              stroke,
              strokeW
            )}
            {renderExtrudedBox(
              x - 0.2,
              y - 0.2,
              Math.min(2.0, w * 0.42),
              d + 0.4,
              Math.max(zBase + 0.5, zTop - 0.8),
              zTop + 0.4,
              '#1D4ED8',
              '#FACC15',
              '#1E3A8A',
              stroke,
              strokeW
            )}
          </g>
        )}

        {(roofType === 'flat' || roofType === 'plaza') && (
          <g>
            {renderExtrudedBox(
              x,
              y,
              w,
              d,
              zBase,
              zTop,
              roofBase,
              shadeHex(roofBase, 0.85),
              shadeHex(roofBase, 0.75),
              stroke,
              strokeW
            )}
            {/* Compact VIP Reception Table & Armchairs */}
            {pt.id === 'dome-vip' && (
              <g>
                {renderExtrudedBox(
                  x + 0.6,
                  y + 0.7,
                  Math.max(0.8, w * 0.28),
                  Math.max(0.8, d - 1.4),
                  zTop,
                  zTop + 0.58,
                  '#FEF3C7',
                  '#D97706',
                  '#B45309',
                  stroke,
                  strokeW * 0.7
                )}
                {renderExtrudedBox(
                  x + w * 0.48,
                  y + d * 0.28,
                  Math.max(0.7, w * 0.26),
                  Math.max(0.7, d * 0.44),
                  zTop,
                  zTop + 0.48,
                  '#FFFFFF',
                  '#CBD5E1',
                  '#94A3B8',
                  stroke,
                  strokeW * 0.7
                )}
              </g>
            )}
          </g>
        )}

        {showLabels && (
          <g pointerEvents="none">
            <text
              x={labelAnchor.x}
              y={labelAnchor.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={pt.category === 'building' ? 11.5 : roofType === 'indoor-booth' ? 9.5 : 9.8}
              fontWeight={isSelected ? 700 : 600}
              fill={isSelected ? '#1E3A8A' : '#0F172A'}
              stroke="#FFFFFF"
              strokeWidth={3.3}
              paintOrder="stroke"
            >
              {pt.code}
            </text>
          </g>
        )}
      </g>
    );
  };

  // Large Translucent Tent Canopy
  const renderTentCanopy = (pt: CampusPoint) => {
    const isSelected = selectedId === pt.id;
    const isHovered = hoveredId === pt.id;
    const highlighted = isPointHighlighted(pt);
    const { x, y, w, d, z0, z1, customRoofColor } = pt.geometry;

    const zEave = Math.max(2.2, z1 - 0.9);
    const zRidge = z1 + 0.5;
    const tentColor = customRoofColor ?? '#0D9488';

    const nw = project(x, y, zEave);
    const ne = project(x + w, y, zEave);
    const se = project(x + w, y + d, zEave);
    const sw = project(x, y + d, zEave);
    const ridgeN = project(x + w / 2, y + 0.8, zRidge);
    const ridgeS = project(x + w / 2, y + d - 0.8, zRidge);

    const poles = [
      { px: x + 0.15, py: y + 0.15 },
      { px: x + w - 0.15, py: y + 0.15 },
      { px: x + 0.15, py: y + d / 2 },
      { px: x + w - 0.15, py: y + d / 2 },
      { px: x + 0.15, py: y + d - 0.15 },
      { px: x + w - 0.15, py: y + d - 0.15 },
    ];

    const faces = [
      { key: 'n', depth: depthOf(x + w / 2, y + 0.4, zEave), pts: [nw, ne, ridgeN], fill: shadeHex(tentColor, 0.92) },
      { key: 'w', depth: depthOf(x + w * 0.25, y + d / 2, zEave), pts: [nw, ridgeN, ridgeS, sw], fill: shadeHex(tentColor, 1.06) },
      { key: 'e', depth: depthOf(x + w * 0.75, y + d / 2, zEave), pts: [ne, se, ridgeS, ridgeN], fill: shadeHex(tentColor, 0.84) },
      { key: 's', depth: depthOf(x + w / 2, y + d - 0.4, zEave), pts: [sw, se, ridgeS], fill: shadeHex(tentColor, 0.98) },
    ].sort((a, b) => a.depth - b.depth);

    const badgeAnchor = project(x + w + 0.6, y + 1.5, zEave + 0.2);

    const isSolid = domeVisibility === 'solid';
    const canopyOpacity = domeVisibility === 'hidden' ? 0.06 : isSolid ? 0.82 : 0.22;
    const isArrange = isCreatorMode && interactionMode === 'arrange';

    return (
      <g key={`tent-${pt.id}`} data-export-full-opacity="true" style={{ opacity: highlighted ? 1 : 0.24 }}>
        <polygon
          points={ptsToStr([
            project(x, y, z0 + 0.04),
            project(x + w, y, z0 + 0.04),
            project(x + w, y + d, z0 + 0.04),
            project(x, y + d, z0 + 0.04),
          ])}
          fill="rgba(13, 148, 136, 0.06)"
          stroke={isSelected ? '#1D4ED8' : tentColor}
          strokeWidth={isSelected ? 2.2 : 1.3}
          strokeDasharray="5 3"
          pointerEvents="none"
        />

        {poles.map((p, idx) => {
          const b = project(p.px, p.py, z0);
          const t = project(p.px, p.py, zEave);
          return (
            <line
              key={`pole-${idx}`}
              x1={b.x}
              y1={b.y}
              x2={t.x}
              y2={t.y}
              stroke={isSelected ? '#1D4ED8' : '#0F766E'}
              strokeWidth={isSelected ? 2.6 : 2.0}
              pointerEvents="none"
            />
          );
        })}

        <g pointerEvents={isArrange ? 'auto' : 'none'}>
          {faces.map((f) => (
            <polygon
              key={f.key}
              points={ptsToStr(f.pts)}
              fill={f.fill}
              fillOpacity={canopyOpacity}
              stroke={isSelected ? '#1D4ED8' : isHovered ? '#0F172A' : '#0F766E'}
              strokeOpacity={0.75}
              strokeWidth={isSelected ? 2 : 1.1}
              strokeDasharray={isSolid ? undefined : '4 3'}
              style={{ cursor: isArrange ? 'move' : 'default' }}
              onPointerDown={(e) => {
                if (e.button === 0 && isArrange && !e.altKey && !e.shiftKey) {
                  e.stopPropagation();
                  onBeginDragTransform();
                  onSelectPoint(pt.id);
                  didDragRef.current = false;
                  setDragSession({
                    kind: 'move-point',
                    pointId: pt.id,
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    origX: x,
                    origY: y,
                  });
                }
              }}
            />
          ))}
        </g>

        <g
          style={{ cursor: isArrange ? 'move' : 'pointer' }}
          onMouseEnter={() => onHoverPoint(pt.id)}
          onMouseLeave={() => onHoverPoint(null)}
          onPointerDown={(e) => {
            if (e.button === 0 && isArrange && !e.altKey && !e.shiftKey) {
              e.stopPropagation();
              onBeginDragTransform();
              onSelectPoint(pt.id);
              didDragRef.current = false;
              setDragSession({
                kind: 'move-point',
                pointId: pt.id,
                startClientX: e.clientX,
                startClientY: e.clientY,
                origX: x,
                origY: y,
              });
            }
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (!didDragRef.current) {
              onSelectPoint(pt.id);
            }
          }}
        >
          <rect
            x={badgeAnchor.x - 28}
            y={badgeAnchor.y - 10}
            width={56}
            height={20}
            rx={4}
            fill={isSelected ? '#1D4ED8' : '#0F766E'}
            stroke="#FFFFFF"
            strokeWidth={1.5}
          />
          <text
            x={badgeAnchor.x}
            y={badgeAnchor.y + 1}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={9.5}
            fontWeight={700}
            fill="#FFFFFF"
          >
            {pt.code}
          </text>
        </g>
      </g>
    );
  };

  const renderArrangeHandles = () => {
    if (!isCreatorMode || interactionMode !== 'arrange' || !selectedId) return null;
    const pt = points.find((p) => p.id === selectedId);
    if (!pt) return null;
    const { x, y, w, d, z1 } = pt.geometry;

    const handleE = project(x + w, y + d / 2, 0.2);
    const handleS = project(x + w / 2, y + d, 0.2);
    const handleH = project(x + w / 2, y + d / 2, z1 + 0.4);

    return (
      <g data-export-exclude="true">
        <g
          style={{ cursor: 'ew-resize' }}
          onPointerDown={(e) => {
            e.stopPropagation();
            onBeginDragTransform();
            setDragSession({
              kind: 'resize-w',
              pointId: pt.id,
              startClientX: e.clientX,
              startClientY: e.clientY,
              origW: w,
              origD: d,
              origZ1: z1,
            });
          }}
        >
          <circle cx={handleE.x} cy={handleE.y} r={8} fill="#2563EB" stroke="#FFFFFF" strokeWidth={2.2} />
          <text
            x={handleE.x}
            y={handleE.y - 13}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={700}
            fill="#1D4ED8"
            stroke="#FFFFFF"
            strokeWidth={2.8}
            paintOrder="stroke"
          >
            กว้าง {w.toFixed(1)} ม.
          </text>
        </g>

        <g
          style={{ cursor: 'ns-resize' }}
          onPointerDown={(e) => {
            e.stopPropagation();
            onBeginDragTransform();
            setDragSession({
              kind: 'resize-d',
              pointId: pt.id,
              startClientX: e.clientX,
              startClientY: e.clientY,
              origW: w,
              origD: d,
              origZ1: z1,
            });
          }}
        >
          <circle cx={handleS.x} cy={handleS.y} r={8} fill="#059669" stroke="#FFFFFF" strokeWidth={2.2} />
          <text
            x={handleS.x}
            y={handleS.y + 17}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={700}
            fill="#047857"
            stroke="#FFFFFF"
            strokeWidth={2.8}
            paintOrder="stroke"
          >
            ลึก {d.toFixed(1)} ม.
          </text>
        </g>

        <g
          style={{ cursor: 'n-resize' }}
          onPointerDown={(e) => {
            e.stopPropagation();
            onBeginDragTransform();
            setDragSession({
              kind: 'resize-h',
              pointId: pt.id,
              startClientX: e.clientX,
              startClientY: e.clientY,
              origW: w,
              origD: d,
              origZ1: z1,
            });
          }}
        >
          <circle cx={handleH.x} cy={handleH.y} r={8} fill="#D97706" stroke="#FFFFFF" strokeWidth={2.2} />
          <text
            x={handleH.x}
            y={handleH.y - 13}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={700}
            fill="#B45309"
            stroke="#FFFFFF"
            strokeWidth={2.8}
            paintOrder="stroke"
          >
            สูง {z1.toFixed(1)} ม.
          </text>
        </g>
      </g>
    );
  };

  const renderTree = (x: number, y: number, r: number, idx: number) => {
    const trunkTop = project(x, y, 1.5);
    const trunkBase = project(x, y, 0);
    const canopyCenter = project(x, y, 2.2);
    const rx = r * WORLD_SCALE * 0.95;
    const ry = r * WORLD_SCALE * (0.45 + 0.5 * sinP);
    return (
      <g key={`tree-${idx}`} pointerEvents="none">
        <ellipse
          cx={trunkBase.x + 2}
          cy={trunkBase.y + 1.5}
          rx={rx * 0.85}
          ry={rx * sinP * 0.85}
          fill="rgba(15, 23, 42, 0.1)"
        />
        <line
          x1={trunkBase.x}
          y1={trunkBase.y}
          x2={trunkTop.x}
          y2={trunkTop.y}
          stroke="#785A3C"
          strokeWidth={2.8}
          strokeLinecap="round"
        />
        <ellipse cx={canopyCenter.x} cy={canopyCenter.y + 1.5} rx={rx} ry={ry} fill="#4D7C5B" />
        <ellipse cx={canopyCenter.x - 1.5} cy={canopyCenter.y - 2} rx={rx * 0.78} ry={ry * 0.76} fill="#689F77" />
      </g>
    );
  };

  // Cute Festive Pennant String & Simple Label at Dome Entrance (ทางเข้าโดม)
  const renderFestiveDecor = () => {
    const pLeft = project(23, 46.8, 3.8);
    const pRight = project(46, 46.8, 3.8);
    const postLeftB = project(23, 46.8, 0);
    const postRightB = project(46, 46.8, 0);
    const labelPt = project(34.5, 44.5, 0.25);
    const flagColors = ['#FACC15', '#FB7185', '#34D399', '#38BDF8', '#F59E0B'];

    return (
      <g pointerEvents="none">
        {/* Simple Entrance Walkway Pad (no details/inspector needed) */}
        <polygon
          points={ptsToStr([
            project(25.5, 42.2, 0.08),
            project(43.5, 42.2, 0.08),
            project(43.5, 46.4, 0.08),
            project(25.5, 46.4, 0.08),
          ])}
          fill="#FEF3C7"
          stroke="#F59E0B"
          strokeOpacity={0.55}
          strokeWidth={1.1}
          strokeDasharray="4 3"
        />
        {showLabels && (
          <text
            x={labelPt.x}
            y={labelPt.y}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={10.5}
            fontWeight={600}
            fill="#92400E"
            stroke="#FFFFFF"
            strokeWidth={3.2}
            paintOrder="stroke"
          >
            ทางเข้าโดม
          </text>
        )}
        <line x1={postLeftB.x} y1={postLeftB.y} x2={pLeft.x} y2={pLeft.y} stroke="#1D4ED8" strokeWidth={1.6} strokeOpacity={0.45} />
        <line x1={postRightB.x} y1={postRightB.y} x2={pRight.x} y2={pRight.y} stroke="#1D4ED8" strokeWidth={1.6} strokeOpacity={0.45} />
        <line x1={pLeft.x} y1={pLeft.y} x2={pRight.x} y2={pRight.y} stroke="rgba(30,58,138,0.4)" strokeWidth={1.2} />
        {Array.from({ length: 12 }).map((_, i) => {
          const t1 = (i + 0.2) / 12.5;
          const t2 = (i + 0.85) / 12.5;
          const tm = (t1 + t2) / 2;
          const x1 = pLeft.x + (pRight.x - pLeft.x) * t1;
          const y1 = pLeft.y + (pRight.y - pLeft.y) * t1;
          const x2 = pLeft.x + (pRight.x - pLeft.x) * t2;
          const y2 = pLeft.y + (pRight.y - pLeft.y) * t2;
          const xm = pLeft.x + (pRight.x - pLeft.x) * tm;
          const ym = pLeft.y + (pRight.y - pLeft.y) * tm + 8;
          return (
            <polygon
              key={`flag-${i}`}
              points={`${x1},${y1} ${x2},${y2} ${xm},${ym}`}
              fill={flagColors[i % flagColors.length]}
              opacity={0.9}
            />
          );
        })}
      </g>
    );
  };

  const renderDomeRoof = () => {
    if (domeVisibility === 'hidden') return null;
    const dx = 22.5;
    const dy = 11;
    const dw = 24;
    const dd = 36;
    const zEave = 5.4;
    const zRidge = 7.6;

    const nw = project(dx, dy, zEave);
    const ne = project(dx + dw, dy, zEave);
    const se = project(dx + dw, dy + dd, zEave);
    const sw = project(dx, dy + dd, zEave);
    const ridgeN = project(dx + dw / 2, dy + 2.2, zRidge);
    const ridgeS = project(dx + dw / 2, dy + dd - 2.2, zRidge);

    const pillars = [
      { x: dx + 0.5, y: dy + 0.5 },
      { x: dx + dw - 0.5, y: dy + 0.5 },
      { x: dx + 0.5, y: dy + dd / 2 },
      { x: dx + dw - 0.5, y: dy + dd / 2 },
      { x: dx + 0.5, y: dy + dd - 0.5 },
      { x: dx + dw - 0.5, y: dy + dd - 0.5 },
    ];

    const isSolid = domeVisibility === 'solid';
    const fillOpacity = isSolid ? 0.88 : 0.18;

    const faces = [
      { key: 'n', depth: depthOf(dx + dw / 2, dy + 1, zEave), pts: [nw, ne, ridgeN], fill: '#C2A382' },
      { key: 'w', depth: depthOf(dx + dw * 0.25, dy + dd / 2, zEave), pts: [nw, ridgeN, ridgeS, sw], fill: '#D7BC9C' },
      { key: 'e', depth: depthOf(dx + dw * 0.75, dy + dd / 2, zEave), pts: [ne, se, ridgeS, ridgeN], fill: '#B69470' },
      { key: 's', depth: depthOf(dx + dw / 2, dy + dd - 1, zEave), pts: [sw, se, ridgeS], fill: '#CCA983' },
    ].sort((a, b) => a.depth - b.depth);

    return (
      <g pointerEvents="none">
        {pillars.map((p, i) => {
          const b = project(p.x, p.y, 0);
          const t = project(p.x, p.y, zEave);
          return (
            <line
              key={`dome-pillar-${i}`}
              x1={b.x}
              y1={b.y}
              x2={t.x}
              y2={t.y}
              stroke="rgba(120, 86, 52, 0.52)"
              strokeWidth={2}
            />
          );
        })}

        {faces.map((f) => (
          <polygon
            key={f.key}
            points={ptsToStr(f.pts)}
            fill={f.fill}
            fillOpacity={fillOpacity}
            stroke="rgba(120, 86, 52, 0.52)"
            strokeWidth={1}
            strokeDasharray={isSolid ? undefined : '5 4'}
          />
        ))}

        {isSolid && (
          <text
            x={(ridgeN.x + ridgeS.x) / 2}
            y={(ridgeN.y + ridgeS.y) / 2}
            textAnchor="middle"
            fontSize={12.5}
            fontWeight={700}
            fill="#4A3219"
            stroke="#FFFFFF"
            strokeWidth={3.5}
            paintOrder="stroke"
          >
            หลังคาโดมอเนกประสงค์ (24 × 36 ม.)
          </text>
        )}
      </g>
    );
  };

  const hoveredPoint = hoveredId ? points.find((p) => p.id === hoveredId) ?? null : null;
  const activeDraggedPoint =
    dragSession && 'pointId' in dragSession
      ? points.find((p) => p.id === dragSession.pointId) ?? null
      : null;

  return (
    <div
      className="relative w-full h-full min-h-0 flex-1 bg-[#EEF2F6] overflow-hidden select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className="absolute inset-0 pointer-events-none opacity-45"
        style={{
          backgroundImage: 'radial-gradient(#CBD5E1 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      />

      {/* Top-Left Map Toolbar (Responsive wrapping on mobile/tablet) */}
      <div className="absolute top-2.5 left-2.5 right-28 sm:right-40 z-10 flex flex-wrap items-center gap-1.5 sm:gap-2 no-print">
        <div
          className="flex items-center gap-1 p-1 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-xs"
          role="group"
          aria-label="โหมดการควบคุมแผนผัง"
        >
          <button
            type="button"
            onClick={() => onChangeInteractionMode('pan')}
            className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              interactionMode === 'pan'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">เลื่อนดูผัง</span>
            <span className="sm:hidden">เลื่อน</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeInteractionMode('rotate')}
            className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              interactionMode === 'rotate'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Rotate3d className="w-3.5 h-3.5" />
            หมุน 360°
          </button>
          {isCreatorMode && (
            <button
              type="button"
              onClick={() => onChangeInteractionMode('arrange')}
              className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                interactionMode === 'arrange'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Move className="w-3.5 h-3.5" />
              ย้าย / ขยาย
            </button>
          )}
        </div>

        {/* Canopy Visibility */}
        <div
          className="hidden sm:flex items-center gap-1 p-1 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-xs"
          role="group"
          aria-label="การแสดงหลังคาโดมและเต็นท์"
        >
          <span className="px-2 text-[11px] font-medium text-slate-500 whitespace-nowrap shrink-0 flex items-center gap-1">
            <Layers className="w-3.5 h-3.5" />
            หลังคา
          </span>
          {(['translucent', 'solid', 'hidden'] as DomeVisibility[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onChangeDomeVisibility(v)}
              className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                domeVisibility === v
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {v === 'translucent' ? 'โปร่งแสง' : v === 'solid' ? 'ปิดทึบ' : 'ซ่อน'}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleLabels}
          className="flex items-center gap-1 px-2.5 py-2 text-xs font-medium bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 transition-colors shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="สลับป้ายชื่อ"
        >
          {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span className="hidden md:inline">{showLabels ? 'ซ่อนป้าย' : 'แสดงป้าย'}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowLegendPanel((v) => !v)}
          className={`flex items-center gap-1 px-2.5 py-2 text-xs font-medium border rounded-lg transition-colors shadow-xs whitespace-nowrap shrink-0 cursor-pointer ${
            showLegendPanel
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white/95 backdrop-blur-sm border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Info className="w-3.5 h-3.5" />
          <span className="hidden md:inline">คำอธิบายสีและโครงสร้าง</span>
          <span className="md:hidden">สี/สัญลักษณ์</span>
        </button>
      </div>

      {/* Expandable Visual Legend Card */}
      {showLegendPanel && (
        <div className="absolute top-14 right-2.5 z-20 w-72 sm:w-80 bg-white border border-slate-200 rounded-xl shadow-lg p-4 text-xs no-print max-h-[70vh] overflow-y-auto">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 mb-3">
            <span className="font-semibold text-slate-900 text-sm">
              ความหมายสีและลักษณะโครงสร้าง 2.5 มิติ
            </span>
            <button
              type="button"
              onClick={() => setShowLegendPanel(false)}
              className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              aria-label="ปิดคำอธิบาย"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-2.5">
            <div className="flex items-start gap-2.5">
              <span className="w-4 h-4 rounded-xs shrink-0 mt-0.5 bg-[#0D9488]/30 border-2 border-[#0D9488] border-dashed" />
              <div>
                <div className="font-semibold text-slate-900">เต็นท์ขนาดใหญ่ (เต็นท์ 1, 2, 3)</div>
                <div className="text-slate-500">หลังคาโปร่งแสงสีเขียวมิ้นต์มีเสา 6 ต้น คลุมบูธวิชาการอยู่ด้านใน</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="w-4 h-4 rounded-xs shrink-0 mt-0.5 bg-[#10B981] border border-[#047857]" />
              <div>
                <div className="font-semibold text-slate-900">บูธวิชาการภายในเต็นท์</div>
                <div className="text-slate-500">โต๊ะและป้ายบอร์ดสีเขียวมรกต ตั้งอยู่ใต้หลังคาเต็นท์ 1–3</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <span
                className="w-4 h-4 rounded-xs shrink-0 mt-0.5 border border-[#BE123C]"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(90deg, #E11D48 0 4px, #FFF1F2 4px 8px)',
                }}
              />
              <div>
                <div className="font-semibold text-slate-900">บูธร้านค้า (ป.1–ม.3/2)</div>
                <div className="text-slate-500">ซุ้มกันสาดลายแถบสีแดงอมชมพู หน้าอาคารสุจินดา</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="w-4 h-4 rounded-xs shrink-0 mt-0.5 bg-[#F59E0B] border border-[#B45309]" />
              <div>
                <div className="font-semibold text-slate-900">โดมกลาง เวที และที่นั่ง VIP</div>
                <div className="text-slate-500">หลังคาโดมสีน้ำตาลทอง ครอบเวที เก้าอี้ และบูธโรงเรียน</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="w-4 h-4 rounded-xs shrink-0 mt-0.5 bg-[#7C3AED] border border-[#5B21B6]" />
              <div>
                <div className="font-semibold text-slate-900">ซุ้มลานกิจกรรมและประตูทางเข้า</div>
                <div className="text-slate-500">หลังคาสีม่วง ได้แก่ ช่วงชั้น 1, กอท. อาชีพ, ศิลปะ และประตู</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <div className="flex gap-0.5 shrink-0 mt-0.5">
                <span className="w-1.5 h-4 rounded-xs bg-[#B85D43]" />
                <span className="w-1.5 h-4 rounded-xs bg-[#3B6E9C]" />
                <span className="w-1.5 h-4 rounded-xs bg-[#475569]" />
              </div>
              <div>
                <div className="font-semibold text-slate-900">อาคารเรียนถาวร</div>
                <div className="text-slate-500">สุจินดา & สุนทรไพบูลย์ (อิฐ), 700 ปี (น้ำเงิน), อาคารอำนวยการ (เทาเข้ม)</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top-Right Rotating Compass (toggles camera bar on mobile!) */}
      <button
        type="button"
        onClick={() => setShowCameraControls((v) => !v)}
        className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5 px-2.5 py-1.5 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg text-xs text-slate-700 shadow-xs cursor-pointer hover:bg-slate-50"
        title="กดเพื่อเปิด/ซ่อนแถบปรับองศา"
      >
        <Compass
          className="w-4 h-4 text-blue-600 shrink-0"
          style={{ transform: `rotate(${-yawDeg}deg)`, transition: 'transform 60ms linear' }}
        />
        <span className="font-medium tabular-nums">
          {Math.round(yawDeg)}° · {Math.round(pitchDeg)}°
        </span>
      </button>

      {/* Camera Angle & Tilt Controls (Always shown on md+, toggleable on mobile) */}
      <div
        className={`${
          showCameraControls ? 'flex' : 'hidden md:flex'
        } absolute bottom-14 left-2.5 right-2.5 md:right-auto z-10 flex-wrap items-center gap-2.5 px-3 py-2 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg text-xs text-slate-700 shadow-xs no-print`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="yaw-slider" className="font-medium text-slate-600 whitespace-nowrap">
            หมุน
          </label>
          <input
            id="yaw-slider"
            type="range"
            min={0}
            max={359}
            value={Math.round(yawDeg)}
            onChange={(e) => onChangeCamera(Number(e.target.value), pitchDeg)}
            className="w-20 sm:w-24 accent-blue-700 cursor-pointer"
          />
          <div className="flex items-center gap-1">
            {[
              { label: 'เฉียงซ้าย', y: 325, p: 44 },
              { label: 'ตรง', y: 0, p: 45 },
              { label: 'เฉียงขวา', y: 35, p: 44 },
              { label: 'แปลนบน', y: 0, p: 88 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChangeCamera(preset.y, preset.p)}
                className="px-2 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded transition-colors whitespace-nowrap cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 border-l border-slate-200 pl-2.5">
          <label htmlFor="pitch-slider" className="font-medium text-slate-600 whitespace-nowrap">
            มุมก้ม
          </label>
          <input
            id="pitch-slider"
            type="range"
            min={30}
            max={88}
            value={Math.round(pitchDeg)}
            onChange={(e) => onChangeCamera(yawDeg, Number(e.target.value))}
            className="w-16 sm:w-20 accent-blue-700 cursor-pointer"
          />
        </div>
      </div>

      {/* Live Drag / Hover HUD */}
      {(activeDraggedPoint || hoveredPoint) && (
        <div className="hidden sm:block absolute top-16 left-3 z-10 max-w-sm bg-slate-900/95 text-white px-4 py-2.5 rounded-lg shadow-lg pointer-events-none">
          {activeDraggedPoint ? (
            <>
              <div className="text-[11px] text-blue-300">กำลังปรับตำแหน่ง / ขนาด</div>
              <div className="text-sm font-semibold">{activeDraggedPoint.name}</div>
              <div className="text-xs text-slate-200 tabular-nums mt-0.5">
                X: {activeDraggedPoint.geometry.x.toFixed(1)} ม. · Y:{' '}
                {activeDraggedPoint.geometry.y.toFixed(1)} ม. · ขนาด{' '}
                {activeDraggedPoint.geometry.w.toFixed(1)} ×{' '}
                {activeDraggedPoint.geometry.d.toFixed(1)} × สูง{' '}
                {activeDraggedPoint.geometry.z1.toFixed(1)} ม.
              </div>
            </>
          ) : (
            hoveredPoint && (
              <>
                <div className="text-[11px] text-slate-300">
                  {ZONES[hoveredPoint.zoneId].shortName} ·{' '}
                  <span className="tabular-nums">
                    {hoveredPoint.geometry.w.toFixed(1)} × {hoveredPoint.geometry.d.toFixed(1)} ม.
                  </span>
                </div>
                <div className="text-sm font-semibold leading-snug">{hoveredPoint.name}</div>
                <div className="text-xs text-amber-300 mt-0.5">
                  ผู้รับผิดชอบ: {hoveredPoint.responsible}
                </div>
              </>
            )
          )}
        </div>
      )}

      {/* Bottom-Right Zoom & Reset */}
      <div className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1 p-1 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg shadow-xs no-print">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
          className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
          aria-label="ซูมออก"
        >
          <Minus className="w-4 h-4" />
        </button>
        <span className="px-1.5 text-xs font-medium text-slate-700 tabular-nums min-w-[2.8rem] text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.15).toFixed(2))))}
          className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
          aria-label="ซูมเข้า"
        >
          <Plus className="w-4 h-4" />
        </button>
        <div className="w-px h-5 bg-slate-200 mx-0.5" />
        <button
          type="button"
          onClick={resetCamera}
          className="flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          aria-label="รีเซ็ตมุมมอง"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">รีเซ็ต</span>
        </button>
      </div>

      {/* Main SVG Stage (touchAction: none for smooth mobile/tablet drag & pinch) */}
      <svg
        ref={(el) => {
          svgRef.current = el;
          if (exportSvgRef) {
            exportSvgRef.current = el;
          }
        }}
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        style={{ touchAction: 'none' }}
        className={`w-full h-full ${
          dragSession
            ? 'cursor-grabbing'
            : interactionMode === 'rotate'
              ? 'cursor-ew-resize'
              : isCreatorMode && interactionMode === 'arrange'
                ? 'cursor-crosshair'
                : 'cursor-grab'
        }`}
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onPointerCancel={handleSvgPointerUp}
      >
        <g
          data-map-stage="true"
          transform={`translate(${VIEW_WIDTH / 2 + pan.x}, ${VIEW_HEIGHT / 2 + pan.y}) scale(${zoom}) translate(${-VIEW_WIDTH / 2}, ${-VIEW_HEIGHT / 2})`}
        >
          {/* 1. Campus Ground Slab */}
          <g>
            {renderExtrudedBox(
              -1,
              2,
              80,
              76,
              -1.2,
              0,
              '#DFE7DC',
              '#BCC9B8',
              '#A5B4A1',
              '#94A3B8',
              1
            )}

            <polygon
              points={ptsToStr([
                project(12, 9, 0.02),
                project(63, 9, 0.02),
                project(63, 64, 0.02),
                project(12, 64, 0.02),
              ])}
              fill="#F1F5F9"
              stroke="#CBD5E1"
              strokeWidth={1.1}
            />

            {isCreatorMode && interactionMode === 'arrange' && (
              <g data-export-exclude="true" pointerEvents="none" opacity={0.38}>
                {Array.from({ length: 38 }).map((_, gx) => {
                  const wx = gx * 2;
                  const p1 = project(wx, 4, 0.04);
                  const p2 = project(wx, 76, 0.04);
                  return (
                    <line
                      key={`gx-${gx}`}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke="#94A3B8"
                      strokeWidth={0.5}
                    />
                  );
                })}
                {Array.from({ length: 37 }).map((_, gy) => {
                  const wy = 4 + gy * 2;
                  const p1 = project(0, wy, 0.04);
                  const p2 = project(76, wy, 0.04);
                  return (
                    <line
                      key={`gy-${gy}`}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke="#94A3B8"
                      strokeWidth={0.5}
                    />
                  );
                })}
              </g>
            )}

            <polygon
              points={ptsToStr([
                project(22.5, 11, 0.05),
                project(46.5, 11, 0.05),
                project(46.5, 47, 0.05),
                project(22.5, 47, 0.05),
              ])}
              fill="#FFFBEB"
              stroke="#F59E0B"
              strokeOpacity={0.45}
              strokeWidth={1.2}
            />

            <polygon
              points={ptsToStr([
                project(13.5, 11, 0.04),
                project(20, 11, 0.04),
                project(20, 58, 0.04),
                project(13.5, 58, 0.04),
              ])}
              fill="#FFF1F2"
              stroke="#FECDD3"
              strokeWidth={0.9}
            />

            <polygon
              points={ptsToStr([
                project(49.5, 11, 0.04),
                project(60.5, 11, 0.04),
                project(60.5, 55, 0.04),
                project(49.5, 55, 0.04),
              ])}
              fill="#F0FDFA"
              stroke="#99F6E4"
              strokeWidth={0.9}
            />

            <polygon
              points={ptsToStr([
                project(-1, 63, 0.03),
                project(15, 63, 0.03),
                project(15, 69.5, 0.03),
                project(-1, 69.5, 0.03),
              ])}
              fill="#CBD5E1"
            />
            <polygon
              points={ptsToStr([
                project(11.5, 57, 0.03),
                project(18.5, 57, 0.03),
                project(18.5, 69.5, 0.03),
                project(11.5, 69.5, 0.03),
              ])}
              fill="#E2E8F0"
            />

            {(() => {
              const s1 = project(52, 75, 0.1);
              const s2 = project(72, 75, 0.1);
              return (
                <g pointerEvents="none">
                  <line x1={s1.x} y1={s1.y} x2={s2.x} y2={s2.y} stroke="#334155" strokeWidth={2.2} />
                  <text
                    x={(s1.x + s2.x) / 2}
                    y={(s1.y + s2.y) / 2 - 7}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={600}
                    fill="#334155"
                    stroke="#FFFFFF"
                    strokeWidth={2.5}
                    paintOrder="stroke"
                  >
                    สเกล 20 ม.
                  </text>
                </g>
              );
            })()}
          </g>

          {/* 2. Ground Structures, Buildings, Shops & Indoor Booths */}
          {sortedItems.map((item) =>
            item.kind === 'point'
              ? renderCampusPoint(item.point)
              : renderTree(item.x, item.y, item.r, item.idx)
          )}

          {/* 3. Festive Bunting Flags */}
          {renderFestiveDecor()}

          {/* 4. Translucent Tent Canopies */}
          {sortedTents.map((tent) => renderTentCanopy(tent))}

          {/* 5. Dome Overhead Canopy */}
          {renderDomeRoof()}

          {/* 6. Creator Mode Resize Handles */}
          {renderArrangeHandles()}
        </g>
      </svg>

      {/* Compact Bottom Color Legend Strip */}
      <div className="hidden lg:flex items-center gap-3.5 absolute bottom-3 left-3 z-10 px-3 py-1.5 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg text-xs text-slate-700 shadow-xs no-print">
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#0D9488]" />
          <span>เต็นท์ 1–3</span>
        </div>
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#10B981]" />
          <span>บูธในเต็นท์</span>
        </div>
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#E11D48]" />
          <span>ร้านค้า ป.1–ม.3</span>
        </div>
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#F59E0B]" />
          <span>โดม & เวที</span>
        </div>
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#7C3AED]" />
          <span>ลาน & ประตู</span>
        </div>
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#3B6E9C]" />
          <span>อาคาร 700 ปี / อำนวยการ</span>
        </div>
      </div>
    </div>
  );
};
