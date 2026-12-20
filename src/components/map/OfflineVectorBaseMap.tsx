import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  Compass,
  HardDrive,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  WifiOff,
  X,
} from 'lucide-react';
import {
  FALLBACK_VECTOR_DATASET,
  latLngToSvgPoint,
  loadOfflineVectorDataset,
  svgPointToLatLng,
  type OfflineVectorDataset,
  type VectorLoadSource,
} from '../../utils/offlineVectorTiles';
import {
  formatNumber,
  formatTimestamp,
  getIncidentCategoryLabel,
  getSeverityMeta,
} from '../../utils/constants';
import { AnimatePresence, motion } from 'motion/react';
import { OriginBadge, SeverityBadge, StatusBadge } from '../common/Badges';
import { useAppReducedMotion } from '../motion/MotionPrimitives';
import { MOTION_DURATIONS, MOTION_EASING } from '../../config/motionConfig';

const MAP_WIDTH = 800;
const MAP_HEIGHT = 600;
const MIN_ZOOM = 1;
const MAX_ZOOM = 6;

const SEVERITY_FILL: Record<string, { bg: string; stroke: string }> = {
  critical: { bg: '#DC2626', stroke: '#991B1B' },
  high: { bg: '#F28C28', stroke: '#9A4E0A' },
  medium: { bg: '#D97706', stroke: '#92400E' },
  low: { bg: '#13A89E', stroke: '#0E6F68' },
};

interface CameraTarget {
  lat: number;
  lng: number;
  zoom?: number;
  ts?: number;
}

interface OfflineVectorBaseMapProps {
  mode?: 'incidents' | 'picker' | 'dispatch';
  incidents?: any[];
  shelters?: any[];
  showShelters?: boolean;
  dispatches?: any[];
  selectedDispatchId?: string | null;
  onSelectDispatch?: (id: string | null) => void;
  pickedCoord?: { lat: number; lng: number } | null;
  onPickCoord?: (coord: { lat: number; lng: number }) => void;
  cameraTarget?: CameraTarget | null;
  isOnline?: boolean;
  onReturnToLiveMap?: () => void;
  compact?: boolean;
}

interface SelectedOverlay {
  kind: 'incident' | 'shelter' | 'dispatch';
  data: any;
}

function clampView(cx: number, cy: number, zoom: number) {
  const z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
  const halfW = MAP_WIDTH / (2 * z);
  const halfH = MAP_HEIGHT / (2 * z);
  const clampedX = Math.max(halfW, Math.min(MAP_WIDTH - halfW, cx));
  const clampedY = Math.max(halfH, Math.min(MAP_HEIGHT - halfH, cy));
  return { cx: clampedX, cy: clampedY, zoom: z };
}

function googleZoomToVectorZoom(gZoom?: number): number {
  if (!Number.isFinite(gZoom)) return 2.2;
  // Google zoom ~10.5 = 1x, 12 = 1.8x, 13 = 2.6x, 14 = 3.8x
  const mapped = Math.pow(1.45, (gZoom as number) - 10.5);
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, mapped));
}

export function OfflineVectorBaseMap({
  mode = 'incidents',
  incidents = [],
  shelters = [],
  showShelters = true,
  dispatches = [],
  selectedDispatchId = null,
  onSelectDispatch,
  pickedCoord = null,
  onPickCoord,
  cameraTarget = null,
  isOnline = false,
  onReturnToLiveMap,
  compact = false,
}: OfflineVectorBaseMapProps) {
  const { t } = useTranslation();
  const { shouldReduceMotion } = useAppReducedMotion();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const animRafRef = useRef<number | null>(null);

  const [dataset, setDataset] = useState<OfflineVectorDataset>(FALLBACK_VECTOR_DATASET);
  const [cacheSource, setCacheSource] = useState<VectorLoadSource>('embedded-fallback');
  const [view, setView] = useState(() => clampView(MAP_WIDTH / 2, MAP_HEIGHT / 2, 1.15));
  const viewRef = useRef(view);
  viewRef.current = view;
  const [selectedOverlay, setSelectedOverlay] = useState<SelectedOverlay | null>(null);
  const [dragging, setDragging] = useState(false);

  const cancelViewAnim = () => {
    if (animRafRef.current !== null) {
      window.cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
  };

  const animateViewTo = (target: { cx: number; cy: number; zoom: number }) => {
    cancelViewAnim();
    const clampedTarget = clampView(target.cx, target.cy, target.zoom);
    if (shouldReduceMotion) {
      setView(clampedTarget);
      return;
    }
    const start = viewRef.current;
    const startTime = performance.now();
    const durationMs = 320;
    const step = (now: number) => {
      const tNorm = Math.min(1, (now - startTime) / durationMs);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - tNorm, 3);
      setView({
        cx: start.cx + (clampedTarget.cx - start.cx) * eased,
        cy: start.cy + (clampedTarget.cy - start.cy) * eased,
        zoom: start.zoom + (clampedTarget.zoom - start.zoom) * eased,
      });
      if (tNorm < 1) {
        animRafRef.current = window.requestAnimationFrame(step);
      } else {
        animRafRef.current = null;
      }
    };
    animRafRef.current = window.requestAnimationFrame(step);
  };

  useEffect(() => () => cancelViewAnim(), []);

  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    startCx: number;
    startCy: number;
  }>({
    active: false,
    moved: false,
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    startCx: MAP_WIDTH / 2,
    startCy: MAP_HEIGHT / 2,
  });

  useEffect(() => {
    let active = true;
    loadOfflineVectorDataset().then((res) => {
      if (!active) return;
      setDataset(res.dataset);
      setCacheSource(res.source);
    });
    return () => {
      active = false;
    };
  }, []);

  // Respond to external camera focus (locality jump, search match, dispatch selection)
  useEffect(() => {
    if (!cameraTarget || !Number.isFinite(cameraTarget.lat) || !Number.isFinite(cameraTarget.lng)) {
      return;
    }
    const pt = latLngToSvgPoint(
      cameraTarget.lat,
      cameraTarget.lng,
      dataset.bounds,
      MAP_WIDTH,
      MAP_HEIGHT
    );
    const targetZoom = googleZoomToVectorZoom(cameraTarget.zoom);
    animateViewTo({ cx: pt.x, cy: pt.y, zoom: targetZoom });
  }, [cameraTarget, dataset.bounds]);

  // Center on selected dispatch in dispatch mode
  const selectedDispatch = useMemo(() => {
    if (mode !== 'dispatch' || !selectedDispatchId) return null;
    return dispatches.find((d) => d.id === selectedDispatchId) || null;
  }, [mode, dispatches, selectedDispatchId]);

  useEffect(() => {
    if (
      mode === 'dispatch' &&
      selectedDispatch &&
      Number.isFinite(Number(selectedDispatch.latitude)) &&
      Number.isFinite(Number(selectedDispatch.longitude))
    ) {
      const pt = latLngToSvgPoint(
        Number(selectedDispatch.latitude),
        Number(selectedDispatch.longitude),
        dataset.bounds,
        MAP_WIDTH,
        MAP_HEIGHT
      );
      animateViewTo({ cx: pt.x, cy: pt.y, zoom: Math.max(viewRef.current.zoom, 2.2) });
    }
  }, [mode, selectedDispatch, dataset.bounds]);

  const viewBox = useMemo(() => {
    const vbW = MAP_WIDTH / view.zoom;
    const vbH = MAP_HEIGHT / view.zoom;
    const vbX = view.cx - vbW / 2;
    const vbY = view.cy - vbH / 2;
    return { x: vbX, y: vbY, w: vbW, h: vbH };
  }, [view]);

  const toPolygonPoints = (coords: [number, number][]) =>
    coords
      .map(([lat, lng]) => {
        const pt = latLngToSvgPoint(lat, lng, dataset.bounds, MAP_WIDTH, MAP_HEIGHT);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  const toPolylinePoints = (coords: [number, number][]) => toPolygonPoints(coords);

  const clientToSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    // Account for preserveAspectRatio="xMidYMid slice"
    const scaleX = rect.width / viewBox.w;
    const scaleY = rect.height / viewBox.h;
    const scale = Math.max(scaleX, scaleY);
    const renderedW = viewBox.w * scale;
    const renderedH = viewBox.h * scale;
    const offsetX = (rect.width - renderedW) / 2;
    const offsetY = (rect.height - renderedH) / 2;

    const sx = viewBox.x + (clientX - rect.left - offsetX) / scale;
    const sy = viewBox.y + (clientY - rect.top - offsetY) / scale;
    return { x: sx, y: sy };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    cancelViewAnim();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      moved: false,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCx: view.cx,
      startCy: view.cy,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || !svgRef.current) return;

    const dxPx = e.clientX - drag.startClientX;
    const dyPx = e.clientY - drag.startClientY;
    if (Math.hypot(dxPx, dyPx) > 5) {
      drag.moved = true;
    }
    if (!drag.moved) return;

    const rect = svgRef.current.getBoundingClientRect();
    const scale = Math.max(rect.width / viewBox.w, rect.height / viewBox.h);
    const dxSvg = dxPx / scale;
    const dySvg = dyPx / scale;
    setView((prev) => clampView(drag.startCx - dxSvg, drag.startCy - dySvg, prev.zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active) return;
    const wasMoved = drag.moved;
    drag.active = false;
    setDragging(false);

    if (!wasMoved) {
      if (mode === 'picker' && onPickCoord) {
        const pt = clientToSvgCoords(e.clientX, e.clientY);
        if (pt) {
          const picked = svgPointToLatLng(pt.x, pt.y, dataset.bounds, MAP_WIDTH, MAP_HEIGHT);
          onPickCoord(picked);
        }
      } else {
        setSelectedOverlay(null);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    cancelViewAnim();
    const factor = e.deltaY < 0 ? 1.2 : 0.84;
    setView((prev) => clampView(prev.cx, prev.cy, prev.zoom * factor));
  };

  const handleZoomIn = () =>
    animateViewTo({ cx: viewRef.current.cx, cy: viewRef.current.cy, zoom: viewRef.current.zoom * 1.35 });
  const handleZoomOut = () =>
    animateViewTo({ cx: viewRef.current.cx, cy: viewRef.current.cy, zoom: viewRef.current.zoom / 1.35 });
  const handleReset = () =>
    animateViewTo({ cx: MAP_WIDTH / 2, cy: MAP_HEIGHT / 2, zoom: 1.15 });

  const invScale = 1 / view.zoom;

  // Graticule coordinates (0.1 degree lines)
  const latLines = [16.8, 16.9, 17.0, 17.1, 17.2];
  const lngLines = [81.65, 81.75, 81.85, 81.95, 82.05];

  const cacheSourceLabel =
    cacheSource === 'workbox-cache'
      ? t('map.offlineCacheWorkbox')
      : cacheSource === 'local-backup'
      ? t('map.offlineCacheLocal')
      : t('map.offlineCacheReady');

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#EEF3F6] select-none">
      {/* Top Offline Vector Status Strip */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 bg-[#0B2545]/92 px-3 py-1.5 text-[11px] text-white backdrop-blur-xs">
        <div className="flex items-center gap-2 min-w-0">
          {isOnline ? (
            <HardDrive className="h-3.5 w-3.5 shrink-0 text-[#13A89E]" aria-hidden="true" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#F28C28]" aria-hidden="true" />
          )}
          <span className="font-semibold truncate">
            {isOnline ? t('map.offlineVectorPreviewTitle') : t('map.offlineVectorActiveTitle')}
          </span>
          <span className="hidden sm:inline-flex items-center rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-medium text-[#7EE8DF]">
            {cacheSourceLabel}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {isOnline && onReturnToLiveMap ? (
            <button
              type="button"
              onClick={onReturnToLiveMap}
              className="rounded bg-[#13A89E] px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-[#0F8C83] transition-colors"
            >
              {t('map.returnToLiveGoogleMap')}
            </button>
          ) : (
            <span className="hidden md:inline text-[10px] text-slate-300">
              {t('map.offlineGoogleResumesNote')}
            </span>
          )}
        </div>
      </div>

      {/* Interactive SVG Vector Map */}
      <svg
        ref={svgRef}
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label={t('map.offlineVectorActiveTitle')}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className={`h-full w-full touch-none ${
          mode === 'picker'
            ? 'cursor-crosshair'
            : dragging
            ? 'cursor-grabbing'
            : 'cursor-grab'
        }`}
      >
        {/* Background Terrain Base */}
        <rect x={0} y={0} width={MAP_WIDTH} height={MAP_HEIGHT} fill="#EFF4F7" />

        {/* Coordinate Graticule */}
        <g stroke="#DCE5EC" strokeWidth={0.8 * invScale} strokeDasharray={`${3 * invScale} ${3 * invScale}`}>
          {latLines.map((lat) => {
            const pt = latLngToSvgPoint(lat, dataset.bounds.minLng, dataset.bounds, MAP_WIDTH, MAP_HEIGHT);
            return <line key={`lat-${lat}`} x1={0} y1={pt.y} x2={MAP_WIDTH} y2={pt.y} />;
          })}
          {lngLines.map((lng) => {
            const pt = latLngToSvgPoint(dataset.bounds.minLat, lng, dataset.bounds, MAP_WIDTH, MAP_HEIGHT);
            return <line key={`lng-${lng}`} x1={pt.x} y1={0} x2={pt.x} y2={MAP_HEIGHT} />;
          })}
        </g>

        {/* Subtle Floodplain Reference Wash */}
        <g>
          {dataset.floodplainZones.map((zone) => (
            <polygon
              key={zone.id}
              points={toPolygonPoints(zone.coordinates)}
              fill="#D9ECEF"
              fillOpacity={0.55}
              stroke="#B2D8DE"
              strokeWidth={0.8 * invScale}
            />
          ))}
        </g>

        {/* Godavari River & Distributaries */}
        <g>
          {dataset.waterPolygons.map((poly) => (
            <polygon
              key={poly.id}
              points={toPolygonPoints(poly.coordinates)}
              fill="#7FC6DA"
              stroke="#4B9DB6"
              strokeWidth={1.3 * invScale}
              strokeLinejoin="round"
            />
          ))}
        </g>

        {/* Delta Irrigation Canals */}
        <g fill="none" stroke="#60B2C9" strokeLinecap="round" strokeLinejoin="round">
          {dataset.canals.map((canal) => (
            <polyline
              key={canal.id}
              points={toPolylinePoints(canal.coordinates)}
              strokeWidth={1.5 * invScale}
              strokeDasharray={`${5 * invScale} ${3 * invScale}`}
            />
          ))}
        </g>

        {/* Road Network: Local -> State -> National Highways */}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {dataset.roads.map((road) => {
            const isNational = road.tier === 'national';
            const isState = road.tier === 'state';
            return (
              <g key={road.id}>
                {isNational ? (
                  <polyline
                    points={toPolylinePoints(road.coordinates)}
                    stroke="#FFFFFF"
                    strokeWidth={4.2 * invScale}
                  />
                ) : null}
                <polyline
                  points={toPolylinePoints(road.coordinates)}
                  stroke={isNational ? '#D97706' : isState ? '#94A3B8' : '#CBD5E1'}
                  strokeWidth={(isNational ? 2.4 : isState ? 1.6 : 1.1) * invScale}
                />
              </g>
            );
          })}
        </g>

        {/* River Label along Godavari Mainstem */}
        {(() => {
          const riverLabelPt = latLngToSvgPoint(17.075, 81.735, dataset.bounds, MAP_WIDTH, MAP_HEIGHT);
          return (
            <text
              x={riverLabelPt.x}
              y={riverLabelPt.y}
              transform={`rotate(56 ${riverLabelPt.x} ${riverLabelPt.y})`}
              fill="#1E607A"
              fontSize={9.5 * invScale}
              fontWeight={700}
              letterSpacing={1.4 * invScale}
              textAnchor="middle"
              className="pointer-events-none"
            >
              GODAVARI RIVER
            </text>
          );
        })()}

        {/* Key Infrastructure Landmarks (Barrage & Bridges) */}
        <g className="pointer-events-none">
          {dataset.landmarks.map((lm) => {
            const pt = latLngToSvgPoint(lm.lat, lm.lng, dataset.bounds, MAP_WIDTH, MAP_HEIGHT);
            return (
              <g key={lm.id} transform={`translate(${pt.x}, ${pt.y})`}>
                <rect
                  x={-4 * invScale}
                  y={-2.5 * invScale}
                  width={8 * invScale}
                  height={5 * invScale}
                  rx={1 * invScale}
                  fill="#0B2545"
                  stroke="#FFFFFF"
                  strokeWidth={0.9 * invScale}
                />
                {view.zoom >= 1.5 ? (
                  <text
                    x={6 * invScale}
                    y={3 * invScale}
                    fill="#0B2545"
                    fontSize={8 * invScale}
                    fontWeight={600}
                  >
                    {lm.name}
                  </text>
                ) : null}
              </g>
            );
          })}
        </g>

        {/* East Godavari Locality Nodes & Labels */}
        <g className="pointer-events-none">
          {dataset.localities.map((loc) => {
            if (loc.tier === 'village' && view.zoom < 1.7) return null;
            const pt = latLngToSvgPoint(loc.lat, loc.lng, dataset.bounds, MAP_WIDTH, MAP_HEIGHT);
            const isPrimary = loc.tier === 'primary';
            return (
              <g key={loc.name} transform={`translate(${pt.x}, ${pt.y})`}>
                <circle
                  r={(isPrimary ? 3.2 : 2.1) * invScale}
                  fill={isPrimary ? '#0B2545' : '#475569'}
                  stroke="#FFFFFF"
                  strokeWidth={1.1 * invScale}
                />
                <text
                  x={5 * invScale}
                  y={3 * invScale}
                  fill={isPrimary ? '#0B2545' : '#334155'}
                  fontSize={(isPrimary ? 10.5 : 8.5) * invScale}
                  fontWeight={isPrimary ? 700 : 600}
                  paintOrder="stroke"
                  stroke="#EFF4F7"
                  strokeWidth={2.6 * invScale}
                  strokeLinejoin="round"
                >
                  {loc.shortName}
                </text>
              </g>
            );
          })}
        </g>

        {/* Mode: Flood Incidents & Relief Shelters */}
        {mode === 'incidents' ? (
          <>
            {/* Relief Shelters */}
            {showShelters
              ? shelters.map((sh) => {
                  const lat = Number(sh.latitude);
                  const lng = Number(sh.longitude);
                  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
                  const pt = latLngToSvgPoint(lat, lng, dataset.bounds, MAP_WIDTH, MAP_HEIGHT);
                  const size = 14 * invScale;
                  const isSelected =
                    selectedOverlay?.kind === 'shelter' && selectedOverlay.data?.id === sh.id;
                  return (
                    <g
                      key={sh.id}
                      transform={`translate(${pt.x}, ${pt.y})`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setSelectedOverlay({ kind: 'shelter', data: sh });
                      }}
                      className="cursor-pointer"
                    >
                      <rect
                        x={-size / 2}
                        y={-size / 2}
                        width={size}
                        height={size}
                        rx={3 * invScale}
                        fill="#0B2545"
                        stroke={isSelected ? '#F28C28' : '#13A89E'}
                        strokeWidth={(isSelected ? 2.4 : 1.7) * invScale}
                      />
                      <text
                        x={0}
                        y={3.2 * invScale}
                        fill="#FFFFFF"
                        fontSize={8.5 * invScale}
                        fontWeight={700}
                        textAnchor="middle"
                      >
                        S
                      </text>
                    </g>
                  );
                })
              : null}

            {/* Flood Incidents */}
            {incidents.map((inc) => {
              const lat = Number(inc.latitude);
              const lng = Number(inc.longitude);
              if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
              const pt = latLngToSvgPoint(lat, lng, dataset.bounds, MAP_WIDTH, MAP_HEIGHT);
              const severity = inc.reviewed_priority || inc.severity || 'medium';
              const colors = SEVERITY_FILL[severity] || SEVERITY_FILL.medium;
              const isSelected =
                selectedOverlay?.kind === 'incident' && selectedOverlay.data?.id === inc.id;
              const r = (severity === 'critical' ? 7.6 : 6.4) * (isSelected ? 1.25 : 1) * invScale;

              return (
                <g
                  key={inc.id}
                  transform={`translate(${pt.x}, ${pt.y})`}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setSelectedOverlay({ kind: 'incident', data: inc });
                  }}
                  className="cursor-pointer"
                >
                  <circle
                    r={r + 2.5 * invScale}
                    fill={colors.bg}
                    fillOpacity={isSelected ? 0.35 : 0.18}
                  />
                  <circle
                    r={r}
                    fill={colors.bg}
                    stroke="#FFFFFF"
                    strokeWidth={1.8 * invScale}
                  />
                  <circle r={2 * invScale} fill="#FFFFFF" />
                </g>
              );
            })}
          </>
        ) : null}

        {/* Mode: Rescue Dispatch Targets */}
        {mode === 'dispatch'
          ? dispatches.map((req, index) => {
              const lat = Number(req.latitude);
              const lng = Number(req.longitude);
              if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
              const pt = latLngToSvgPoint(lat, lng, dataset.bounds, MAP_WIDTH, MAP_HEIGHT);
              const priority = req.reviewed_priority || req.severity || 'high';
              const colors = SEVERITY_FILL[priority] || SEVERITY_FILL.high;
              const isSelected = req.id === selectedDispatchId;
              const r = (isSelected ? 9 : 7) * invScale;

              return (
                <g
                  key={req.id}
                  transform={`translate(${pt.x}, ${pt.y})`}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    if (onSelectDispatch) onSelectDispatch(req.id);
                    setSelectedOverlay({ kind: 'dispatch', data: req });
                  }}
                  className="cursor-pointer"
                >
                  <circle
                    r={r + 3.5 * invScale}
                    fill={colors.bg}
                    fillOpacity={isSelected ? 0.32 : 0.16}
                  />
                  <circle
                    r={r}
                    fill={colors.bg}
                    stroke={isSelected ? '#0B2545' : '#FFFFFF'}
                    strokeWidth={2 * invScale}
                  />
                  <text
                    x={0}
                    y={3 * invScale}
                    fill="#FFFFFF"
                    fontSize={8 * invScale}
                    fontWeight={700}
                    textAnchor="middle"
                  >
                    {index + 1}
                  </text>
                </g>
              );
            })
          : null}

        {/* Mode: Interactive Coordinate Picker Pin */}
        {mode === 'picker' &&
        pickedCoord &&
        Number.isFinite(pickedCoord.lat) &&
        Number.isFinite(pickedCoord.lng) ? (
          (() => {
            const pt = latLngToSvgPoint(
              pickedCoord.lat,
              pickedCoord.lng,
              dataset.bounds,
              MAP_WIDTH,
              MAP_HEIGHT
            );
            return (
              <g transform={`translate(${pt.x}, ${pt.y})`} className="pointer-events-none">
                <circle r={12 * invScale} fill="#13A89E" fillOpacity={0.22} />
                <line
                  x1={-11 * invScale}
                  y1={0}
                  x2={11 * invScale}
                  y2={0}
                  stroke="#0B2545"
                  strokeWidth={1.2 * invScale}
                />
                <line
                  x1={0}
                  y1={-11 * invScale}
                  x2={0}
                  y2={11 * invScale}
                  stroke="#0B2545"
                  strokeWidth={1.2 * invScale}
                />
                <circle
                  r={6.5 * invScale}
                  fill="#0B2545"
                  stroke="#13A89E"
                  strokeWidth={2.2 * invScale}
                />
                <circle r={2 * invScale} fill="#FFFFFF" />
              </g>
            );
          })()
        ) : null}
      </svg>

      {/* Right-Side Zoom & Reset Controls */}
      <div className="absolute right-2.5 top-11 z-20 flex flex-col gap-1">
        <button
          type="button"
          onClick={handleZoomIn}
          aria-label="Zoom in"
          className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white/95 text-[#0B2545] shadow-xs hover:bg-white transition-colors"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          aria-label="Zoom out"
          className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white/95 text-[#0B2545] shadow-xs hover:bg-white transition-colors"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleReset}
          aria-label={t('map.resetView')}
          title={t('map.resetView')}
          className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white/95 text-[#0B2545] shadow-xs hover:bg-white transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Bottom-Left Compass & Vector Attribution */}
      <div className="pointer-events-none absolute bottom-2 left-2.5 z-10 flex items-center gap-2 rounded bg-white/90 px-2 py-1 text-[10px] font-medium text-slate-700 shadow-xs border border-slate-200/80">
        <Compass className="h-3.5 w-3.5 text-[#0B2545]" aria-hidden="true" />
        <span>{dataset.attribution}</span>
        {!compact ? (
          <span className="hidden sm:inline text-slate-400">· {view.zoom.toFixed(1)}x</span>
        ) : null}
      </div>

      {/* Selected Incident / Shelter / Dispatch Detail Card */}
      <AnimatePresence>
        {selectedOverlay ? (
          <motion.div
            key={`${selectedOverlay.kind}-${selectedOverlay.data?.id || 'sel'}`}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: 6 }}
            transition={{ duration: MOTION_DURATIONS.fast, ease: MOTION_EASING.easeOut }}
            className="absolute bottom-10 left-2.5 right-2.5 sm:right-auto sm:w-80 z-30 rounded-lg border border-slate-200 bg-white p-3.5 shadow-lg text-[#0B2545]"
          >
          <button
            type="button"
            onClick={() => setSelectedOverlay(null)}
            aria-label={t('common.close')}
            className="absolute right-2.5 top-2.5 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          {selectedOverlay.kind === 'incident' ? (
            <div className="space-y-1.5 pr-6">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs font-semibold text-[#0E857D] tabular-nums">
                  {selectedOverlay.data.incident_code}
                </span>
                <OriginBadge origin={selectedOverlay.data.info_origin} />
              </div>
              <p className="text-sm font-bold leading-snug">{selectedOverlay.data.title}</p>
              <div className="flex flex-wrap items-center gap-1.5">
                <SeverityBadge
                  severity={selectedOverlay.data.reviewed_priority || selectedOverlay.data.severity}
                />
                <StatusBadge status={selectedOverlay.data.status} kind="incident" />
              </div>
              <div className="border-t border-slate-100 pt-1.5 text-xs text-slate-600 space-y-0.5">
                <p>
                  <strong className="text-slate-800">{t('common.type')}:</strong>{' '}
                  {getIncidentCategoryLabel(selectedOverlay.data.category)}
                </p>
                <p>
                  <strong className="text-slate-800">{t('map.popupLocation')}:</strong>{' '}
                  {selectedOverlay.data.location_text}, {selectedOverlay.data.locality}
                </p>
                <p className="tabular-nums">
                  <strong className="text-slate-800">{t('map.popupReportedAt')}:</strong>{' '}
                  {formatTimestamp(selectedOverlay.data.observed_at || selectedOverlay.data.created_at)}
                </p>
              </div>
            </div>
          ) : selectedOverlay.kind === 'shelter' ? (
            <div className="space-y-1.5 pr-6">
              <div className="flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-[#13A89E]" aria-hidden="true" />
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0E857D]">
                  {t('map.legendShelter')}
                </span>
              </div>
              <p className="text-sm font-bold leading-snug">{selectedOverlay.data.name}</p>
              <p className="text-xs text-slate-600">
                {selectedOverlay.data.address} ({selectedOverlay.data.locality})
              </p>
              <p className="text-xs font-medium text-slate-700 tabular-nums">
                {t('map.popupShelterCapacity')}: {formatNumber(selectedOverlay.data.current_occupancy)} /{' '}
                {formatNumber(selectedOverlay.data.capacity)}
              </p>
            </div>
          ) : (
            <div className="space-y-1 pr-6 text-xs">
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
                <span className="font-mono font-bold text-[#0B2545]">
                  {selectedOverlay.data.request_code}
                </span>
              </div>
              <p className="font-semibold text-slate-800">{selectedOverlay.data.requester_name}</p>
              <p className="text-slate-600">{selectedOverlay.data.location_text}</p>
              <p className="text-slate-700">
                {t('rescue.popupPeoplePriority', {
                  count: formatNumber(selectedOverlay.data.people_count),
                  priority: getSeverityMeta(
                    selectedOverlay.data.reviewed_priority || selectedOverlay.data.severity || 'high'
                  ).label,
                })}
              </p>
              <p className="font-mono font-semibold text-[#0E857D]">
                {t('rescue.telPrefix')}: {selectedOverlay.data.contact_phone}
              </p>
            </div>
          )}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
