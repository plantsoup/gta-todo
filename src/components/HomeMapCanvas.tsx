import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Globe,
  LocateFixed,
  Minus,
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  getRoomName,
  MAP_HEIGHT,
  MAP_WIDTH,
  ROOMS,
  ROOM_BY_ID,
} from '../data/floorplan';
import { CameraFocus, getSubMissionStats, Mission } from '../types/mission';
import { findRoomAtPoint } from '../utils/roomMatcher';
import { MissionPin } from './MissionPin';
import { MissionTooltipCard } from './MissionTooltipCard';
import { UnpinnedTray } from './UnpinnedTray';

interface HomeMapCanvasProps {
  missions: Mission[];
  selectedMissionId: string | null;
  activeFocus: CameraFocus;
  isDropPinMode: boolean;
  movingMission: Mission | null;
  appreciationName: string;
  customRoomNames?: Record<string, string>;
  playerMode: boolean;
  busyMissionId: string | null;
  busySubMissionId: string | null;
  worldMissionCount: number;
  onSwitchToWorld: () => void;
  onSelectMission: (id: string | null) => void;
  onChangeFocus: (focus: CameraFocus) => void;
  onDropNewPin: (roomId: string, x: number, y: number) => void;
  onFinishMovePin: (mission: Mission, roomId: string, x: number, y: number) => void;
  onCancelTargeting: () => void;
  onCompleteMission: (mission: Mission) => void;
  onToggleSubMission: (mission: Mission, subMissionId: string) => void;
  onAddSubMission: (mission: Mission, title: string) => void | Promise<void>;
  onDeleteSubMission: (mission: Mission, subMissionId: string) => void;
  onEditMission: (mission: Mission) => void;
  onStartMoveMission: (mission: Mission) => void;
  onStartMoveToWorld: (mission: Mission) => void;
  onUnpinMission: (mission: Mission) => void;
  onDeleteMission: (mission: Mission) => void;
  onCreateUnpinned: () => void;
}

interface ViewState {
  x: number; // translation X in screen px
  y: number; // translation Y in screen px
  scale: number;
}

export const HomeMapCanvas: React.FC<HomeMapCanvasProps> = ({
  missions,
  selectedMissionId,
  activeFocus,
  isDropPinMode,
  movingMission,
  appreciationName,
  customRoomNames,
  playerMode,
  busyMissionId,
  busySubMissionId,
  worldMissionCount,
  onSwitchToWorld,
  onSelectMission,
  onChangeFocus,
  onDropNewPin,
  onFinishMovePin,
  onCancelTargeting,
  onCompleteMission,
  onToggleSubMission,
  onAddSubMission,
  onDeleteSubMission,
  onEditMission,
  onStartMoveMission,
  onStartMoveToWorld,
  onUnpinMission,
  onDeleteMission,
  onCreateUnpinned,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerSize, setContainerSize] = useState({ w: 1200, h: 760 });
  const [view, setView] = useState<ViewState>({ x: 0, y: 0, scale: 0.85 });
  const [isAnimatingCamera, setIsAnimatingCamera] = useState(false);

  const [hoveredRoomId, setHoveredRoomId] = useState<string | null>(null);
  const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);

  const isCompact = containerSize.w < 640;

  // Panning refs (mouse)
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startClientX: number;
    startClientY: number;
    startViewX: number;
    startViewY: number;
  }>({
    active: false,
    moved: false,
    startClientX: 0,
    startClientY: 0,
    startViewX: 0,
    startViewY: 0,
  });

  // Multi-touch pan & pinch-to-zoom ref (mobile / tablet)
  const touchRef = useRef<{
    mode: 'none' | 'pan' | 'pinch';
    moved: boolean;
    startX: number;
    startY: number;
    startViewX: number;
    startViewY: number;
    startScale: number;
    startDist: number;
    startMidX: number;
    startMidY: number;
  }>({
    mode: 'none',
    moved: false,
    startX: 0,
    startY: 0,
    startViewX: 0,
    startViewY: 0,
    startScale: 1,
    startDist: 0,
    startMidX: 0,
    startMidY: 0,
  });

  const isTargeting = isDropPinMode || Boolean(movingMission);

  // Measure container dynamically
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setContainerSize({ w: el.clientWidth, h: el.clientHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute exact fit transform for any bounding box inside the current viewport
  const computeFitForBounds = useCallback(
    (bounds: { x: number; y: number; w: number; h: number }): ViewState => {
      const compact = containerSize.w < 640;
      const padX = compact ? 14 : 44;
      const padTop = compact ? 64 : 58;
      const padBottom = compact ? 52 : 42;

      const availW = Math.max(120, containerSize.w - padX * 2);
      const availH = Math.max(120, containerSize.h - padTop - padBottom);
      const scale = Math.min(2.6, Math.min(availW / bounds.w, availH / bounds.h));

      const cx = bounds.x + bounds.w / 2;
      const cy = bounds.y + bounds.h / 2;
      const centerX = containerSize.w / 2;
      const centerY = padTop + availH / 2;

      return {
        scale,
        x: centerX - cx * scale,
        y: centerY - cy * scale,
      };
    },
    [containerSize.w, containerSize.h]
  );

  // Minimum allowed zoom = exact overview (ALL) scale for this viewport
  const overviewFit = useMemo(
    () => computeFitForBounds(CAMERA_PRESETS.overview.bounds),
    [computeFitForBounds]
  );
  const minScale = overviewFit.scale;

  // Clamp camera transform so you can never zoom out past overview or pan off into empty blue void
  const clampView = useCallback(
    (nextX: number, nextY: number, nextScale: number): ViewState => {
      const clampedScale = Math.min(2.8, Math.max(minScale, nextScale));

      const contentLeft = 26;
      const contentRight = 1342;
      const contentTop = 18;
      const contentBottom = 886;
      const compact = containerSize.w < 640;
      const padX = compact ? 14 : 36;
      const padTop = compact ? 64 : 48;
      const padBottom = compact ? 52 : 42;

      const scaledW = (contentRight - contentLeft) * clampedScale;
      const scaledH = (contentBottom - contentTop) * clampedScale;
      const availW = containerSize.w - padX * 2;
      const availH = containerSize.h - padTop - padBottom;

      let x = nextX;
      let y = nextY;

      if (scaledW <= availW) {
        const cx = (contentLeft + contentRight) / 2;
        x = containerSize.w / 2 - cx * clampedScale;
      } else {
        const maxX = padX - contentLeft * clampedScale;
        const minX = containerSize.w - padX - contentRight * clampedScale;
        x = Math.min(maxX, Math.max(minX, nextX));
      }

      if (scaledH <= availH) {
        const cy = (contentTop + contentBottom) / 2;
        y = padTop + availH / 2 - cy * clampedScale;
      } else {
        const maxY = padTop - contentTop * clampedScale;
        const minY = containerSize.h - padBottom - contentBottom * clampedScale;
        y = Math.min(maxY, Math.max(minY, nextY));
      }

      return { x, y, scale: clampedScale };
    },
    [containerSize.w, containerSize.h, minScale]
  );

  // Compute camera transform for a preset
  const focusCameraOn = useCallback(
    (focus: CameraFocus, animate = true) => {
      const preset = CAMERA_PRESETS[focus];
      const fit = computeFitForBounds(preset.bounds);
      setIsAnimatingCamera(animate);
      setView(clampView(fit.x, fit.y, fit.scale));
    },
    [computeFitForBounds, clampView]
  );

  // Refit whenever container size or focus preset changes
  useEffect(() => {
    if (containerSize.w > 0 && containerSize.h > 0) {
      focusCameraOn(activeFocus, true);
    }
  }, [activeFocus, containerSize.w, containerSize.h, focusCameraOn]);

  // Turn off smooth transition after camera animation finishes
  useEffect(() => {
    if (!isAnimatingCamera) return;
    const t = window.setTimeout(() => setIsAnimatingCamera(false), 420);
    return () => window.clearTimeout(t);
  }, [isAnimatingCamera]);

  // Convert screen client coordinates to SVG map coordinates
  const clientToMap = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - view.x) / view.scale,
        y: (sy - view.y) / view.scale,
      };
    },
    [view]
  );

  // Convert SVG map coordinates to container screen coordinates (for floating tooltip)
  const mapToScreen = useCallback(
    (mx: number, my: number) => ({
      x: mx * view.scale + view.x,
      y: my * view.scale + view.y,
    }),
    [view]
  );

  // Wheel zoom around cursor (cannot zoom out past overview level)
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    setIsAnimatingCamera(false);
    setView((prev) => {
      const nextScale = Math.min(2.8, Math.max(minScale, prev.scale * factor));
      if (Math.abs(nextScale - prev.scale) < 0.0005) return prev;
      const ratio = nextScale / prev.scale;
      return clampView(
        mx - (mx - prev.x) * ratio,
        my - (my - prev.y) * ratio,
        nextScale
      );
    });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsAnimatingCamera(false);
    dragRef.current = {
      active: true,
      moved: false,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startViewX: view.x,
      startViewY: view.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const pt = clientToMap(e.clientX, e.clientY);
    const overRoom = findRoomAtPoint(pt.x, pt.y);
    if (overRoom !== hoveredRoomId) {
      setHoveredRoomId(overRoom);
    }

    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startClientX;
    const dy = e.clientY - dragRef.current.startClientY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    if (dragRef.current.moved) {
      setView((prev) =>
        clampView(
          dragRef.current.startViewX + dx,
          dragRef.current.startViewY + dy,
          prev.scale
        )
      );
    }
  };

  const handleMouseUp = () => {
    dragRef.current.active = false;
  };

  // Multi-touch handlers for mobile 1-finger pan & 2-finger pinch zoom
  const handleTouchStart = (e: React.TouchEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setIsAnimatingCamera(false);

    if (e.touches.length === 1) {
      const t = e.touches[0];
      touchRef.current = {
        mode: 'pan',
        moved: false,
        startX: t.clientX,
        startY: t.clientY,
        startViewX: view.x,
        startViewY: view.y,
        startScale: view.scale,
        startDist: 0,
        startMidX: 0,
        startMidY: 0,
      };
    } else if (e.touches.length >= 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const midX = (t1.clientX + t2.clientX) / 2 - rect.left;
      const midY = (t1.clientY + t2.clientY) / 2 - rect.top;
      touchRef.current = {
        mode: 'pinch',
        moved: true,
        startX: 0,
        startY: 0,
        startViewX: view.x,
        startViewY: view.y,
        startScale: view.scale,
        startDist: Math.max(1, dist),
        startMidX: midX,
        startMidY: midY,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    if (e.touches.length === 1 && touchRef.current.mode === 'pan') {
      const t = e.touches[0];
      const dx = t.clientX - touchRef.current.startX;
      const dy = t.clientY - touchRef.current.startY;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
        touchRef.current.moved = true;
      }
      if (touchRef.current.moved) {
        setView(
          clampView(
            touchRef.current.startViewX + dx,
            touchRef.current.startViewY + dy,
            touchRef.current.startScale
          )
        );
      }
    } else if (e.touches.length >= 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const midX = (t1.clientX + t2.clientX) / 2 - rect.left;
      const midY = (t1.clientY + t2.clientY) / 2 - rect.top;

      if (touchRef.current.mode !== 'pinch') {
        touchRef.current = {
          mode: 'pinch',
          moved: true,
          startX: 0,
          startY: 0,
          startViewX: view.x,
          startViewY: view.y,
          startScale: view.scale,
          startDist: Math.max(1, dist),
          startMidX: midX,
          startMidY: midY,
        };
        return;
      }

      const rawScale = touchRef.current.startScale * (dist / touchRef.current.startDist);
      const nextScale = Math.min(2.8, Math.max(minScale, rawScale));
      const ratio = nextScale / touchRef.current.startScale;
      const nextX = midX - (touchRef.current.startMidX - touchRef.current.startViewX) * ratio;
      const nextY = midY - (touchRef.current.startMidY - touchRef.current.startViewY) * ratio;

      setView(clampView(nextX, nextY, nextScale));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      // Transition cleanly from 2-finger pinch to 1-finger pan without jumping
      const t = e.touches[0];
      touchRef.current = {
        mode: 'pan',
        moved: true,
        startX: t.clientX,
        startY: t.clientY,
        startViewX: view.x,
        startViewY: view.y,
        startScale: view.scale,
        startDist: 0,
        startMidX: 0,
        startMidY: 0,
      };
    } else if (e.touches.length === 0) {
      // Reset after click synthesis finishes
      window.setTimeout(() => {
        touchRef.current.mode = 'none';
        touchRef.current.moved = false;
      }, 60);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent) => {
    if (dragRef.current.moved || touchRef.current.moved) return;
    const pt = clientToMap(e.clientX, e.clientY);
    const roomId = findRoomAtPoint(pt.x, pt.y);

    if (movingMission) {
      const targetRoom = roomId ?? movingMission.roomId ?? 'kitchen-diner';
      onFinishMovePin(movingMission, targetRoom, Math.round(pt.x), Math.round(pt.y));
      return;
    }

    if (isDropPinMode) {
      const targetRoom = roomId ?? 'garden-patio';
      onDropNewPin(targetRoom, Math.round(pt.x), Math.round(pt.y));
      return;
    }

    // Normal click on empty space deselects pin
    if (selectedMissionId) {
      onSelectMission(null);
    }
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent) => {
    if (playerMode) return;
    const pt = clientToMap(e.clientX, e.clientY);
    const roomId = findRoomAtPoint(pt.x, pt.y);
    if (roomId) {
      onDropNewPin(roomId, Math.round(pt.x), Math.round(pt.y));
    }
  };

  const zoomStep = (multiplier: number) => {
    setIsAnimatingCamera(true);
    setView((prev) => {
      const cx = containerSize.w / 2;
      const cy = containerSize.h / 2;
      const nextScale = Math.min(2.8, Math.max(minScale, prev.scale * multiplier));
      const ratio = nextScale / prev.scale;
      return clampView(
        cx - (cx - prev.x) * ratio,
        cy - (cy - prev.y) * ratio,
        nextScale
      );
    });
  };

  const isAtMinZoom = view.scale <= minScale + 0.005;

  // Active pinned vs unassigned missions
  const activeMissions = useMemo(
    () => missions.filter((m) => !m.isCompleted),
    [missions]
  );

  const pinnedMissions = useMemo(
    () =>
      activeMissions.filter(
        (m) => !m.worldLocation && m.roomId !== null && m.x !== undefined && m.y !== undefined
      ),
    [activeMissions]
  );

  const unassignedMissions = useMemo(
    () =>
      activeMissions.filter(
        (m) => !m.worldLocation && (m.roomId === null || m.x === undefined || m.y === undefined)
      ),
    [activeMissions]
  );

  // Mission count per room & per floor preset
  const { roomCounts, focusCounts } = useMemo(() => {
    const rCounts: Record<string, number> = {};
    const fCounts: Record<CameraFocus, number> = {
      overview: pinnedMissions.length,
      ground: 0,
      first: 0,
      garage: 0,
    };
    for (const m of pinnedMissions) {
      if (!m.roomId) continue;
      rCounts[m.roomId] = (rCounts[m.roomId] || 0) + 1;
      const floor = ROOM_BY_ID[m.roomId]?.floor;
      if (floor === 'ground') fCounts.ground += 1;
      else if (floor === 'first') fCounts.first += 1;
      else if (floor === 'detached' || floor === 'exterior') fCounts.garage += 1;
    }
    return { roomCounts: rCounts, focusCounts: fCounts };
  }, [pinnedMissions]);

  const selectedMission = useMemo(
    () => activeMissions.find((m) => m.id === selectedMissionId) || null,
    [activeMissions, selectedMissionId]
  );

  const hoveredMission = useMemo(
    () =>
      !isCompact && !selectedMission && hoveredPinId
        ? pinnedMissions.find((m) => m.id === hoveredPinId) || null
        : null,
    [isCompact, selectedMission, hoveredPinId, pinnedMissions]
  );

  // On mobile, smoothly nudge selected pin into upper view so bottom card never hides it
  const handleSelectPin = useCallback(
    (m: Mission) => {
      const nextId = m.id === selectedMissionId ? null : m.id;
      onSelectMission(nextId);
      if (nextId && isCompact && m.x !== undefined && m.y !== undefined) {
        setIsAnimatingCamera(true);
        setView((prev) => {
          const targetScale = Math.max(prev.scale, Math.min(1.05, minScale * 2.1));
          const targetX = containerSize.w / 2 - m.x! * targetScale;
          const targetY = containerSize.h * 0.31 - m.y! * targetScale;
          return clampView(targetX, targetY, targetScale);
        });
      }
    },
    [selectedMissionId, onSelectMission, isCompact, minScale, containerSize.w, containerSize.h, clampView]
  );

  // Compute safe screen position for selected mission tooltip card (desktop)
  const selectedTooltipPos = useMemo(() => {
    if (isCompact || !selectedMission || selectedMission.x === undefined || selectedMission.y === undefined) {
      return null;
    }
    const screen = mapToScreen(selectedMission.x, selectedMission.y);
    const subCount = selectedMission.subMissions?.length ?? 0;
    const cardW = 376;
    const cardH = Math.min(480, 275 + (subCount > 0 ? 58 + Math.min(subCount, 4) * 34 : 0));
    const margin = 16;

    // Prefer right side of pin (just like og-card.jpg!), flip left if near right edge
    let left = screen.x + 34;
    if (left + cardW > containerSize.w - margin) {
      left = screen.x - cardW - 34;
    }
    left = Math.max(margin, Math.min(containerSize.w - cardW - margin, left));

    let top = screen.y - 78;
    top = Math.max(margin + 42, Math.min(containerSize.h - cardH - margin, top));

    return { left, top };
  }, [isCompact, selectedMission, mapToScreen, containerSize]);

  // Compute compact hover preview position (desktop only)
  const hoverPreviewPos = useMemo(() => {
    if (isCompact || !hoveredMission || hoveredMission.x === undefined || hoveredMission.y === undefined) {
      return null;
    }
    const screen = mapToScreen(hoveredMission.x, hoveredMission.y);
    const cardW = 290;
    const left =
      screen.x + 30 + cardW > containerSize.w - 16
        ? Math.max(16, screen.x - cardW - 30)
        : screen.x + 30;
    const top = Math.max(60, Math.min(containerSize.h - 140, screen.y - 54));
    return { left, top };
  }, [isCompact, hoveredMission, mapToScreen, containerSize]);

  const roomFill = (id: string) => {
    const r = ROOM_BY_ID[id];
    if (!r) return '#eee';
    return hoveredRoomId === id ? r.hoverFill : r.fill;
  };

  // Slightly larger pins on compact mobile screens for easy reading & tapping
  const scaleComp = (isCompact ? 1.12 : 1) / Math.sqrt(Math.max(0.45, view.scale));

  const focusOrder: CameraFocus[] = isCompact
    ? ['ground', 'garage', 'first', 'overview']
    : ['overview', 'ground', 'first', 'garage'];

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden bg-[#2997ca] touch-none ${
        isTargeting ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
      }`}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onClick={handleCanvasClick}
      onDoubleClick={handleCanvasDoubleClick}
    >
      {/* Interactive SVG Map Layer */}
      <div
        className="absolute inset-0 origin-top-left"
        style={{
          transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
          transition: isAnimatingCamera
            ? 'transform 0.38s cubic-bezier(0.22, 1, 0.36, 1)'
            : 'none',
          willChange: 'transform',
        }}
      >
        <svg
          width={MAP_WIDTH}
          height={MAP_HEIGHT}
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          className="overflow-visible select-none"
        >
          <defs>
            {/* Subtle GTA map tactical grid */}
            <pattern id="viceGrid" width="60" height="60" patternUnits="userSpaceOnUse">
              <path
                d="M 60 0 L 0 0 0 60"
                fill="none"
                stroke="#ffffff"
                strokeOpacity="0.11"
                strokeWidth="1"
              />
            </pattern>
            {/* Subtle bathroom tile grid */}
            <pattern id="tileGrid" width="14" height="14" patternUnits="userSpaceOnUse">
              <path
                d="M 14 0 L 0 0 0 14"
                fill="none"
                stroke="#2894c8"
                strokeOpacity="0.14"
                strokeWidth="0.8"
              />
            </pattern>
            {/* Patio paver pattern */}
            <pattern id="patioPavers" width="22" height="22" patternUnits="userSpaceOnUse">
              <rect width="22" height="22" fill="#e6dcbf" />
              <path
                d="M 22 0 L 0 0 0 22"
                fill="none"
                stroke="#c7b994"
                strokeWidth="1"
              />
            </pattern>
            {/* Subtle lawn stripe pattern */}
            <pattern id="lawnStripes" width="28" height="28" patternUnits="userSpaceOnUse">
              <rect width="14" height="28" fill="#84be76" />
              <rect x="14" width="14" height="28" fill="#7cb56f" />
            </pattern>
            {/* Drop shadow for floorplan buildings */}
            <filter id="buildingShadow" x="-12%" y="-12%" width="130%" height="130%">
              <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#0f233c" floodOpacity="0.32" />
            </filter>
            {/* Subtle inner shadow for sector plates */}
            <filter id="islandShadow" x="-10%" y="-10%" width="125%" height="125%">
              <feDropShadow dx="0" dy="12" stdDeviation="14" floodColor="#0e3b5c" floodOpacity="0.28" />
            </filter>
          </defs>

          {/* ================= VICE CITY / GTA VI MAP WORLD BACKDROP ================= */}
          <rect x={-1600} y={-1200} width={4600} height={3400} fill="#2997ca" />
          <rect x={-1600} y={-1200} width={4600} height={3400} fill="url(#viceGrid)" />

          {/* Decorative GTA VI Vice-style surrounding coastal blocks & avenues */}
          <g opacity="0.95">
            {/* Warm Vice Beach sandy shoreline trim along bottom coast */}
            <path
              d="M -1600 886 L 3000 886 L 3000 912 Q 950 924 -1600 908 Z"
              fill="#f0d588"
              opacity="0.92"
            />
            <rect x={-1600} y={908} width={4600} height={1100} fill="#2185b8" opacity="0.45" />

            {/* Main Left Residential Landmass (Ground Floor + Garden + Detached Garage Office) */}
            <rect
              x={36}
              y={22}
              width={764}
              height={858}
              rx={24}
              fill="#b9c8dd"
              stroke="#eef3fa"
              strokeWidth="4"
              filter="url(#islandShadow)"
            />

            {/* Front Road ("HOME AVENUE") cleanly framed inside the property landmass */}
            <path
              d="M 40 818 L 796 818 L 796 858 Q 796 876 778 876 L 58 876 Q 40 876 40 858 Z"
              fill="#d7e1ef"
            />
            <line
              x1={66}
              y1={847}
              x2={770}
              y2={847}
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeDasharray="24 18"
              opacity="0.88"
            />
            <text
              x={418}
              y={852}
              textAnchor="middle"
              fill="#4f6585"
              fontSize="12"
              fontWeight="700"
              className="font-mono-hud"
              letterSpacing="0.28em"
            >
              HOME AVENUE · SECTOR 01
            </text>

            {/* Right Landmass Plate — 1ST FLOOR SECTOR */}
            <rect
              x={826}
              y={56}
              width={506}
              height={578}
              rx={22}
              fill="#c2cfe2"
              stroke="#eef3fa"
              strokeWidth="4"
              filter="url(#islandShadow)"
            />
          </g>

          {/* ================= GARDEN, PATIO & DRIVEWAY (EXTERIOR GROUNDS) ================= */}
          <g>
            {/* Back Garden Property Boundary Lawn */}
            <rect
              x={92}
              y={54}
              width={690}
              height={290}
              rx={10}
              fill="url(#lawnStripes)"
              stroke="#5c8e51"
              strokeWidth="2.5"
              onMouseEnter={() => setHoveredRoomId('garden-patio')}
            />
            {/* Highlight overlay when hovering garden */}
            {hoveredRoomId === 'garden-patio' && (
              <rect
                x={325}
                y={95}
                width={215}
                height={230}
                fill="#ffffff"
                fillOpacity="0.16"
                pointerEvents="none"
              />
            )}

            {/* Paved Patio directly outside Kitchen back door */}
            <rect
              x={328}
              y={236}
              width={185}
              height={90}
              rx={4}
              fill="url(#patioPavers)"
              stroke="#b8a881"
              strokeWidth="1.5"
            />

            {/* Stepping Stone Path from Kitchen Patio to Detached Garage Office side door */}
            <g fill="#ebe2c7" stroke="#b3a47f" strokeWidth="1.2">
              <rect x={476} y={248} width={22} height={15} rx={4} />
              <rect x={505} y={238} width={22} height={15} rx={4} />
              <rect x={524} y={229} width={16} height={16} rx={3} />
            </g>

            {/* Lush Garden Bushes / Trees (top-down GTA park circles) */}
            <g opacity="0.9">
              <circle cx={356} cy={80} r={16} fill="#5e9b52" />
              <circle cx={376} cy={74} r={13} fill="#6db05e" />
              <circle cx={494} cy={82} r={18} fill="#59944d" />
              <circle cx={515} cy={92} r={12} fill="#6db05e" />
              <circle cx={352} cy={132} r={12} fill="#67a65a" />
              <circle cx={482} cy={136} r={14} fill="#5e9b52" />
              <circle cx={506} cy={156} r={10} fill="#72b564" />
            </g>

            {/* Front Garden Strip & Path to Front Door */}
            <rect x={92} y={785} width={445} height={33} fill="#84be76" />
            <rect x={122} y={785} width={46} height={33} fill="#e6dcbf" />

            {/* Paved Driveway leading straight up to the Detached Garage Office */}
            <rect
              x={538}
              y={315}
              width={224}
              height={503}
              fill="#cdd7e6"
              stroke="#9eb0c8"
              strokeWidth="2"
            />
            {/* Subtle driveway paver lines */}
            <g stroke="#b6c3d7" strokeWidth="1.2" opacity="0.7">
              <line x1={538} y1={390} x2={762} y2={390} />
              <line x1={538} y1={465} x2={762} y2={465} />
              <line x1={538} y1={540} x2={762} y2={540} />
              <line x1={538} y1={615} x2={762} y2={615} />
              <line x1={538} y1={690} x2={762} y2={690} />
              <line x1={538} y1={765} x2={762} y2={765} />
            </g>
            <text
              x={650}
              y={584}
              textAnchor="middle"
              fill="#647896"
              fontSize="13"
              fontWeight="700"
              className="font-mono-hud"
              letterSpacing="0.22em"
            >
              DRIVEWAY
            </text>

            {/* Garden Label */}
            <text
              x={426}
              y={170}
              textAnchor="middle"
              fill="#1f3b1b"
              fontSize="14"
              fontWeight="800"
              className="font-gta"
              letterSpacing="0.1em"
              opacity="0.82"
            >
              GARDEN &amp; PATIO
            </text>
          </g>

          {/* ================= GROUND FLOOR MAIN HOUSE + UPDATED RECEPTION WING ================= */}
          <g filter="url(#buildingShadow)">
            {/* Base Floor Polygons per room */}
            {/* Small Bathroom (top-left of reception wing) */}
            <rect
              x={115}
              y={95}
              width={105}
              height={115}
              fill={roomFill('small-bathroom')}
            />
            <rect
              x={115}
              y={95}
              width={105}
              height={115}
              fill="url(#tileGrid)"
              pointerEvents="none"
            />

            {/* Utility Room (top-right of reception wing) */}
            <rect
              x={220}
              y={95}
              width={105}
              height={115}
              fill={roomFill('utility-room')}
            />
            <rect
              x={220}
              y={95}
              width={105}
              height={115}
              fill="url(#tileGrid)"
              pointerEvents="none"
            />

            {/* Reception (lower half of reception wing) */}
            <rect
              x={115}
              y={210}
              width={210}
              height={115}
              fill={roomFill('reception')}
            />

            {/* Kitchen / Diner */}
            <rect
              x={115}
              y={325}
              width={360}
              height={240}
              fill={roomFill('kitchen-diner')}
            />

            {/* Lounge */}
            <rect
              x={197}
              y={565}
              width={278}
              height={220}
              fill={roomFill('lounge')}
            />

            {/* Hall & Stairs Up */}
            <rect
              x={115}
              y={597}
              width={82}
              height={188}
              fill={roomFill('hall')}
            />

            {/* Under-Stairs Store */}
            <rect
              x={115}
              y={545}
              width={72}
              height={52}
              fill={roomFill('store-ground')}
            />

            {/* ---- ARCHITECTURAL FIXTURES: SMALL BATHROOM ---- */}
            <g stroke="#3d526b" strokeWidth="1.4" fill="#ffffff" pointerEvents="none">
              {/* Compact corner shower tray (top-left) */}
              <rect x={121} y={101} width={44} height={44} rx={4} fill="#eef8fc" />
              <path d="M 165 130 A 18 18 0 0 1 150 145" fill="none" stroke="#64839e" strokeDasharray="3 2" />
              <circle cx={133} cy={113} r={3} fill="#93c5db" stroke="none" />
              {/* Toilet (top-right inside small bathroom) */}
              <rect x={182} y={101} width={28} height={11} rx={2} />
              <ellipse cx={196} cy={123} rx={11} ry={13} />
              {/* Small pedestal / vanity basin (left wall) */}
              <rect x={121} y={158} width={20} height={28} rx={6} />
              <circle cx={129} cy={172} r={2.2} fill="#64839e" stroke="none" />
            </g>

            {/* ---- ARCHITECTURAL FIXTURES: UTILITY ROOM ---- */}
            <g stroke="#3d526b" strokeWidth="1.4" fill="#ffffff" pointerEvents="none">
              {/* Utility worktop along top wall */}
              <rect x={224} y={100} width={96} height={36} fill="#f4faf9" />
              {/* Washing Machine */}
              <rect x={229} y={104} width={34} height={28} rx={2} fill="#ffffff" />
              <circle cx={246} cy={119} r={9} fill="#dbeff2" stroke="#47667d" />
              <circle cx={246} cy={119} r={4.5} fill="none" stroke="#85a6ba" />
              {/* Tumble Dryer */}
              <rect x={269} y={104} width={34} height={28} rx={2} fill="#ffffff" />
              <circle cx={286} cy={119} r={9} fill="#e9f2f7" stroke="#47667d" />
              {/* Compact Utility Sink on right wall */}
              <rect x={294} y={145} width={26} height={42} fill="#f4faf9" />
              <rect x={299} y={153} width={16} height={24} rx={3} fill="#d7eef4" />
            </g>

            {/* ---- ARCHITECTURAL FIXTURES: RECEPTION ---- */}
            <g stroke="#8e8268" strokeWidth="1.2" fill="#fbf7ec" pointerEvents="none" opacity="0.9">
              {/* Storage bench / console against left wall */}
              <rect x={122} y={232} width={24} height={62} rx={3} />
              {/* Cozy rug */}
              <rect x={172} y={240} width={88} height={54} rx={4} fill="#e6d9bc" stroke="none" opacity="0.65" />
            </g>

            {/* ---- ARCHITECTURAL FIXTURES: KITCHEN / DINER ---- */}
            <g stroke="#4b5563" strokeWidth="1.3" fill="#ffffff" pointerEvents="none">
              {/* Top worktop + double-drainer sink (under window, matching screenshot) */}
              <rect x={262} y={329} width={144} height={40} fill="#fdfcf9" />
              <rect x={324} y={335} width={54} height={28} rx={2} fill="#e6edf3" />
              {/* Drainer grooves */}
              <line x1={330} y1={341} x2={349} y2={341} stroke="#7c8a99" strokeWidth="1" />
              <line x1={330} y1={346} x2={349} y2={346} stroke="#7c8a99" strokeWidth="1" />
              <line x1={330} y1={351} x2={349} y2={351} stroke="#7c8a99" strokeWidth="1" />
              <line x1={330} y1={356} x2={349} y2={356} stroke="#7c8a99" strokeWidth="1" />
              {/* Sink bowl */}
              <rect x={354} y={339} width={20} height={20} rx={3} fill="#d3e7f2" />
              <circle cx={364} cy={349} r={2.2} fill="#5a7287" stroke="none" />

              {/* Right wall worktop + 4-ring hob/cooker (matching screenshot) */}
              <rect x={432} y={388} width={39} height={173} fill="#fdfcf9" />
              <rect x={434} y={462} width={35} height={44} rx={2} fill="#edf1f7" />
              <circle cx={444} cy={474} r={5.5} fill="none" stroke="#334155" />
              <circle cx={459} cy={474} r={5.5} fill="none" stroke="#334155" />
              <circle cx={444} cy={494} r={5.5} fill="none" stroke="#334155" />
              <circle cx={459} cy={494} r={5.5} fill="none" stroke="#334155" />

              {/* Peninsula L-counter jutting up from chimney breast (matching screenshot) */}
              <path
                d="M 298 460 L 336 460 L 336 516 L 385 516 L 385 552 L 298 552 Z"
                fill="#fdfcf9"
                stroke="#9ca3af"
              />

              {/* Circular Dining Table + 4 Chairs on left side (matching screenshot) */}
              <g transform="translate(192, 444)">
                <circle cx={0} cy={-33} r={10} fill="#f8f5ec" stroke="#857b66" />
                <circle cx={0} cy={33} r={10} fill="#f8f5ec" stroke="#857b66" />
                <circle cx={-33} cy={0} r={10} fill="#f8f5ec" stroke="#857b66" />
                <circle cx={33} cy={0} r={10} fill="#f8f5ec" stroke="#857b66" />
                <circle cx={0} cy={0} r={26} fill="#ffffff" stroke="#6c6556" strokeWidth="1.6" />
              </g>
            </g>

            {/* ---- ARCHITECTURAL FIXTURES: LOUNGE ---- */}
            <g pointerEvents="none">
              {/* Chimney breast & fireplace (matching screenshot terracotta + black hearth) */}
              <rect x={294} y={554} width={92} height={32} fill="#d79b6f" stroke="#1b2136" strokeWidth="3.5" />
              <rect x={294} y={584} width={92} height={18} fill="#1b2136" />
              <rect x={312} y={591} width={56} height={11} fill="#e8ddc2" />
              <rect x={290} y={602} width={100} height={10} fill="#e4d6b7" stroke="#9e9278" strokeWidth="1" />

              {/* Subtle Lounge Sofa & Coffee Table silhouette */}
              <rect
                x={280}
                y={728}
                width={122}
                height={38}
                rx={7}
                fill="#e7dcbf"
                stroke="#9e9278"
                strokeWidth="1.2"
              />
              <rect
                x={424}
                y={640}
                width={36}
                height={76}
                rx={7}
                fill="#e7dcbf"
                stroke="#9e9278"
                strokeWidth="1.2"
              />
              <rect
                x={312}
                y={668}
                width={64}
                height={34}
                rx={4}
                fill="#faf5e8"
                stroke="#9e9278"
                strokeWidth="1.1"
              />
            </g>

            {/* ---- ARCHITECTURAL FIXTURES: GROUND STAIRS UP ---- */}
            <g pointerEvents="none">
              <rect x={119} y={602} width={74} height={82} fill="#ffffff" stroke="#475569" strokeWidth="1.2" />
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <line
                  key={i}
                  x1={119}
                  y1={614 + i * 11.5}
                  x2={193}
                  y2={614 + i * 11.5}
                  stroke="#64748b"
                  strokeWidth="1.1"
                />
              ))}
              {/* Up arrow */}
              <line x1={156} y1={676} x2={156} y2={620} stroke="#1b2136" strokeWidth="2" />
              <polygon points="156,612 150,623 162,623" fill="#1b2136" />
            </g>

            {/* ---- GROUND FLOOR WALLS (CRISP ARCHITECTURAL #1b2136) ---- */}
            <g fill="none" stroke="#1b2136" strokeWidth="6" strokeLinecap="square" strokeLinejoin="miter">
              {/* Outer silhouette of Main House + Reception Extension */}
              <path d="M 115 95 L 325 95 L 325 325 L 475 325 L 475 785 L 115 785 Z" />

              {/* Reception Wing internal partitions */}
              {/* Horizontal divider between Small Bath/Utility and Reception (with 2 door openings) */}
              <line x1={115} y1={210} x2={150} y2={210} strokeWidth="4.5" />
              <line x1={194} y1={210} x2={244} y2={210} strokeWidth="4.5" />
              <line x1={288} y1={210} x2={325} y2={210} strokeWidth="4.5" />
              {/* Vertical divider between Small Bathroom and Utility Room */}
              <line x1={220} y1={95} x2={220} y2={210} strokeWidth="4.5" />

              {/* Divider between Reception and Kitchen/Diner (with double doors opening) */}
              <line x1={115} y1={325} x2={132} y2={325} strokeWidth="5" />
              <line x1={236} y1={325} x2={325} y2={325} strokeWidth="5" />

              {/* Divider between Kitchen/Diner and Lounge (with double doors opening + chimney) */}
              <line x1={187} y1={565} x2={204} y2={565} strokeWidth="4.5" />
              <line x1={294} y1={565} x2={298} y2={565} strokeWidth="4.5" />
              <line x1={386} y1={586} x2={475} y2={586} strokeWidth="4.5" />

              {/* Under-stairs Store & Hall walls */}
              <line x1={115} y1={545} x2={134} y2={545} strokeWidth="4" />
              <line x1={174} y1={545} x2={187} y2={545} strokeWidth="4" />
              <line x1={187} y1={545} x2={187} y2={597} strokeWidth="4" />
              <line x1={115} y1={597} x2={197} y2={597} strokeWidth="4" />
              <line x1={197} y1={597} x2={197} y2={704} strokeWidth="4.5" />
              <line x1={197} y1={756} x2={197} y2={785} strokeWidth="4.5" />
            </g>

            {/* ---- GROUND FLOOR WINDOWS (WHITE ARCHITECTURAL CUTOUTS) ---- */}
            <g stroke="#1b2136" strokeWidth="1.5" fill="#ffffff" pointerEvents="none">
              {/* Small Bathroom top frosted window */}
              <rect x={144} y={92} width={52} height={6} />
              {/* Utility Room right window */}
              <rect x={322} y={132} width={6} height={50} />
              {/* Kitchen top sink window */}
              <rect x={322} y={322} width={76} height={6} />
              {/* Lounge front wide window */}
              <rect x={256} y={782} width={156} height={6} />
              {/* Hall small front window */}
              <rect x={172} y={782} width={28} height={6} />
            </g>

            {/* ---- GROUND FLOOR DOOR SWINGS ---- */}
            <g fill="none" stroke="#1b2136" strokeWidth="1.8" pointerEvents="none">
              {/* Small Bathroom door */}
              <line x1={150} y1={210} x2={184} y2={182} />
              {/* Utility Room door */}
              <line x1={288} y1={210} x2={254} y2={182} />
              {/* Reception <-> Kitchen double doors */}
              <line x1={132} y1={325} x2={166} y2={358} />
              <line x1={236} y1={325} x2={202} y2={358} />
              {/* Kitchen back door to patio */}
              <line x1={414} y1={325} x2={446} y2={355} />
              {/* Under-stairs store door */}
              <line x1={134} y1={545} x2={162} y2={516} />
              {/* Kitchen <-> Lounge double doors */}
              <line x1={204} y1={565} x2={236} y2={598} />
              <line x1={294} y1={565} x2={262} y2={598} />
              {/* Hall -> Lounge door */}
              <line x1={197} y1={704} x2={232} y2={730} />
              {/* Front door into Hall */}
              <line x1={122} y1={785} x2={155} y2={754} />
            </g>
          </g>

          {/* ================= DETACHED GARAGE OFFICE ================= */}
          <g filter="url(#buildingShadow)">
            <rect
              x={540}
              y={95}
              width={220}
              height={220}
              fill={roomFill('garage-office')}
            />
            {/* Subtle neon Vice HQ accent corner stripe */}
            <rect x={543} y={98} width={214} height={5} fill="#f46ea7" opacity="0.72" pointerEvents="none" />

            {/* Interior Office & Garage Studio Fixtures */}
            <g pointerEvents="none">
              {/* L-shaped Executive Desk (top-right) */}
              <path
                d="M 636 112 L 748 112 L 748 228 L 710 228 L 710 148 L 636 148 Z"
                fill="#ffffff"
                stroke="#475569"
                strokeWidth="1.5"
              />
              {/* Dual Ultrawide Monitors */}
              <rect x={654} y={118} width={40} height={8} rx={2} fill="#1d233a" />
              <rect x={700} y={120} width={34} height={8} rx={2} fill="#1d233a" transform="rotate(20 717 124)" />
              {/* Monitor glow */}
              <line x1={658} y1={128} x2={690} y2={128} stroke="#38d9c0" strokeWidth="2" opacity="0.85" />
              {/* Keyboard */}
              <rect x={662} y={134} width={24} height={8} rx={1.5} fill="#cbd5e1" />
              {/* Rolling Ergonomic Chair */}
              <circle cx={676} cy={170} r={14} fill="#1d233a" opacity="0.82" />
              <circle cx={676} cy={170} r={9} fill="#364166" />
              <path d="M 664 176 Q 676 186 688 176" fill="none" stroke="#f46ea7" strokeWidth="2.4" />

              {/* Garage Storage Rack / Workbench (top-left) */}
              <rect x={552} y={112} width={66} height={26} rx={2} fill="#e2e8f0" stroke="#64748b" strokeWidth="1.3" />
              <line x1={574} y1={112} x2={574} y2={138} stroke="#94a3b8" strokeWidth="1" />
              <line x1={596} y1={112} x2={596} y2={138} stroke="#94a3b8" strokeWidth="1" />

              {/* Lounge/Break Chair or Coffee Corner (bottom-left) */}
              <rect x={554} y={268} width={36} height={32} rx={5} fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />

              {/* Subtle rug under office chair */}
              <rect x={630} y={154} width={76} height={64} rx={6} fill="#f46ea7" fillOpacity="0.08" />
            </g>

            {/* Garage Office Outer Walls */}
            <g fill="none" stroke="#1b2136" strokeWidth="6" strokeLinecap="square">
              <path d="M 540 95 L 760 95 L 760 315 L 722 315" />
              <path d="M 578 315 L 540 315 L 540 262" />
              <line x1={540} y1={95} x2={540} y2={216} />
            </g>

            {/* Top Window */}
            <rect x={604} y={92} width={88} height={6} fill="#ffffff" stroke="#1b2136" strokeWidth="1.5" />

            {/* Wide Converted Garage / Bi-Fold Glass Front Door */}
            <g pointerEvents="none">
              <rect x={578} y={311} width={144} height={8} fill="#e0f2fe" stroke="#1b2136" strokeWidth="1.8" />
              <line x1={614} y1={311} x2={614} y2={319} stroke="#1b2136" strokeWidth="1.4" />
              <line x1={650} y1={311} x2={650} y2={319} stroke="#1b2136" strokeWidth="1.4" />
              <line x1={686} y1={311} x2={686} y2={319} stroke="#1b2136" strokeWidth="1.4" />
            </g>

            {/* Side pedestrian door from garden stepping stones */}
            <line x1={540} y1={216} x2={574} y2={244} stroke="#1b2136" strokeWidth="1.8" />
          </g>

          {/* ================= 1ST FLOOR SECTOR ================= */}
          <g filter="url(#buildingShadow)">
            {/* Main Bathroom (top-left) */}
            <rect x={855} y={100} width={170} height={145} fill={roomFill('main-bathroom')} />
            <rect x={855} y={100} width={170} height={145} fill="url(#tileGrid)" pointerEvents="none" />

            {/* Landing & Stairs Down */}
            <rect x={855} y={245} width={170} height={165} fill={roomFill('landing')} />
            {/* Landing Store + Bedroom 2 Built-in Wardrobe strip */}
            <rect x={1025} y={310} width={60} height={45} fill="#c6cddb" />
            <rect x={1085} y={310} width={210} height={45} fill="#c6cddb" />

            {/* Bedroom 2 (top-right) */}
            <rect x={1025} y={100} width={270} height={210} fill={roomFill('bedroom-2')} />

            {/* Bedroom 1 (bottom-right) */}
            <path
              d="M 1025 355 L 1295 355 L 1295 590 L 1045 590 L 1045 410 L 1025 410 Z"
              fill={roomFill('bedroom-1')}
            />

            {/* Bedroom 3 (bottom-left) */}
            <rect x={855} y={410} width={190} height={180} fill={roomFill('bedroom-3')} />

            {/* ---- ARCHITECTURAL FIXTURES: MAIN BATHROOM (matching screenshot!) ---- */}
            <g stroke="#3d526b" strokeWidth="1.4" fill="#ffffff" pointerEvents="none">
              {/* Bathtub along right wall */}
              <rect x={968} y={108} width={50} height={128} rx={16} fill="#f0f9fd" />
              <rect x={975} y={116} width={36} height={110} rx={12} fill="#e0f2fa" />
              <circle cx={993} cy={128} r={3} fill="#64839e" stroke="none" />
              {/* Pedestal Sink top-center */}
              <ellipse cx={936} cy={124} rx={19} ry={15} />
              <circle cx={936} cy={121} r={2.5} fill="#64839e" stroke="none" />
              {/* Toilet top-left */}
              <rect x={866} y={107} width={34} height={12} rx={2} />
              <ellipse cx={883} cy={136} rx={14} ry={17} />
            </g>

            {/* ---- ARCHITECTURAL FIXTURES: 1ST FLOOR STAIRS DOWN ---- */}
            <g pointerEvents="none">
              <rect x={860} y={282} width={82} height={122} fill="#ffffff" stroke="#475569" strokeWidth="1.2" />
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <line
                  key={i}
                  x1={860}
                  y1={296 + i * 14}
                  x2={942}
                  y2={296 + i * 14}
                  stroke="#64748b"
                  strokeWidth="1.1"
                />
              ))}
              {/* Down arrow */}
              <line x1={901} y1={288} x2={901} y2={352} stroke="#1b2136" strokeWidth="2" />
              <polygon points="901,360 895,349 907,349" fill="#1b2136" />
            </g>

            {/* ---- ARCHITECTURAL FIXTURES: BEDROOMS (Subtle bed silhouettes) ---- */}
            <g pointerEvents="none" fill="#faf4dc" stroke="#a69b75" strokeWidth="1.2" opacity="0.88">
              {/* Bedroom 2 Bed */}
              <rect x={1190} y={136} width={96} height={110} rx={5} />
              <rect x={1256} y={145} width={22} height={40} rx={3} fill="#ffffff" />
              <rect x={1256} y={197} width={22} height={40} rx={3} fill="#ffffff" />

              {/* Bedroom 1 Master Bed */}
              <rect x={1175} y={405} width={110} height={126} rx={5} />
              <rect x={1252} y={416} width={24} height={46} rx={3} fill="#ffffff" />
              <rect x={1252} y={474} width={24} height={46} rx={3} fill="#ffffff" />

              {/* Bedroom 3 Single Bed */}
              <rect x={866} y={482} width={66} height={96} rx={4} />
              <rect x={876} y={548} width={46} height={20} rx={3} fill="#ffffff" />
            </g>

            {/* ---- 1ST FLOOR WALLS ---- */}
            <g fill="none" stroke="#1b2136" strokeWidth="6" strokeLinecap="square">
              {/* Outer 1st Floor box */}
              <rect x={855} y={100} width={440} height={490} />

              {/* Main Bathroom walls */}
              <line x1={1025} y1={100} x2={1025} y2={245} strokeWidth="5" />
              <line x1={855} y1={245} x2={870} y2={245} strokeWidth="4.5" />
              <line x1={926} y1={245} x2={1025} y2={245} strokeWidth="4.5" />

              {/* Landing to Bedroom 2 wall */}
              <line x1={1025} y1={245} x2={1025} y2={252} strokeWidth="4.5" />
              <line x1={1025} y1={302} x2={1025} y2={355} strokeWidth="4.5" />

              {/* Store & Wardrobe strip walls */}
              <line x1={1025} y1={310} x2={1295} y2={310} strokeWidth="4.5" />
              <line x1={1085} y1={310} x2={1085} y2={355} strokeWidth="4.5" />
              <line x1={1025} y1={355} x2={1295} y2={355} strokeWidth="5" />

              {/* Landing to Bedroom 3 & Bedroom 1 walls */}
              <line x1={855} y1={410} x2={956} y2={410} strokeWidth="4.5" />
              <line x1={1012} y1={410} x2={1045} y2={410} strokeWidth="4.5" />
              <line x1={1045} y1={410} x2={1045} y2={590} strokeWidth="5" />
              {/* Stairwell guardrail */}
              <line x1={942} y1={282} x2={942} y2={410} strokeWidth="3.5" />
            </g>

            {/* ---- 1ST FLOOR WINDOWS ---- */}
            <g stroke="#1b2136" strokeWidth="1.5" fill="#ffffff" pointerEvents="none">
              {/* Bathroom top window */}
              <rect x={900} y={97} width={62} height={6} />
              {/* Bedroom 2 top window */}
              <rect x={1112} y={97} width={110} height={6} />
              {/* Bedroom 3 bottom window */}
              <rect x={902} y={587} width={96} height={6} />
              {/* Bedroom 1 bottom window */}
              <rect x={1110} y={587} width={112} height={6} />
            </g>

            {/* ---- 1ST FLOOR DOOR SWINGS ---- */}
            <g fill="none" stroke="#1b2136" strokeWidth="1.8" pointerEvents="none">
              {/* Bathroom door */}
              <line x1={926} y1={245} x2={890} y2={212} />
              {/* Bedroom 2 door */}
              <line x1={1025} y1={302} x2={1062} y2={266} />
              {/* Bedroom 1 angled corner door */}
              <line x1={1025} y1={355} x2={1060} y2={390} />
              {/* Bedroom 3 door */}
              <line x1={1012} y1={410} x2={978} y2={444} />
            </g>
          </g>

          {/* ================= CRISP ARCHITECTURAL ROOM LABELS ================= */}
          <g pointerEvents="none" textAnchor="middle">
            {/* Ground Floor Labels */}
            <text x={167} y={196} fill="#1b2136" fontSize="11.5" fontWeight="800" className="font-gta">
              {getRoomName('small-bathroom', customRoomNames).toUpperCase()}
            </text>
            <text x={272} y={196} fill="#1b2136" fontSize="11.5" fontWeight="800" className="font-gta">
              {getRoomName('utility-room', customRoomNames).toUpperCase()}
            </text>
            <text x={220} y={266} fill="#1b2136" fontSize="15" fontWeight="800" className="font-gta">
              {getRoomName('reception', customRoomNames).toUpperCase()}
            </text>
            <text x={220} y={281} fill="#64748b" fontSize="9.5" className="font-mono-hud">
              WC + UTILITY ACCESS
            </text>

            <text x={324} y={412} fill="#1b2136" fontSize="18" fontWeight="800" className="font-gta">
              {getRoomName('kitchen-diner', customRoomNames).toUpperCase()}
            </text>

            <text x={151} y={575} fill="#1b2136" fontSize="11" fontWeight="800" className="font-gta">
              STORE
            </text>
            <text x={156} y={732} fill="#1b2136" fontSize="14" fontWeight="800" className="font-gta">
              {getRoomName('hall', customRoomNames).toUpperCase()}
            </text>

            <text x={342} y={648} fill="#1b2136" fontSize="18" fontWeight="800" className="font-gta">
              {getRoomName('lounge', customRoomNames).toUpperCase()}
            </text>

            {/* Detached Garage Office Label */}
            <text x={645} y={248} fill="#1b2136" fontSize="18" fontWeight="800" className="font-gta">
              {getRoomName('garage-office', customRoomNames).toUpperCase()}
            </text>
            <text x={645} y={263} fill="#d63f83" fontSize="10" fontWeight="700" className="font-mono-hud">
              DETACHED HQ
            </text>

            {/* 1st Floor Labels */}
            <text x={914} y={214} fill="#1b2136" fontSize="12.5" fontWeight="800" className="font-gta">
              {getRoomName('main-bathroom', customRoomNames).toUpperCase()}
            </text>
            <text x={984} y={278} fill="#1b2136" fontSize="13" fontWeight="800" className="font-gta">
              {getRoomName('landing', customRoomNames).toUpperCase()}
            </text>
            <text x={1055} y={337} fill="#1b2136" fontSize="10.5" fontWeight="800" className="font-gta">
              STORE
            </text>
            <text x={1190} y={337} fill="#1b2136" fontSize="12" fontWeight="800" className="font-gta">
              WARDROBE
            </text>
            <text x={1126} y={202} fill="#1b2136" fontSize="17" fontWeight="800" className="font-gta">
              {getRoomName('bedroom-2', customRoomNames).toUpperCase()}
            </text>
            <text x={1120} y={450} fill="#1b2136" fontSize="17" fontWeight="800" className="font-gta">
              {getRoomName('bedroom-1', customRoomNames).toUpperCase()}
            </text>
            <text x={958} y={495} fill="#1b2136" fontSize="15.5" fontWeight="800" className="font-gta">
              {getRoomName('bedroom-3', customRoomNames).toUpperCase()}
            </text>
          </g>

          {/* ================= FLOOR HEADERS & GTA VI COMPASS ROSE ================= */}
          <g pointerEvents="none">
            {/* Ground Floor Sector Tag */}
            <g transform="translate(115, 36)">
              <rect x={0} y={0} width={226} height={24} rx={3} fill="#1b2136" />
              <rect x={0} y={0} width={4} height={24} fill="#f46ea7" />
              <text x={12} y={16} fill="#ffffff" fontSize="12.5" fontWeight="700" className="font-gta" letterSpacing="0.1em">
                GROUND FLOOR + RECEPTION EXT.
              </text>
            </g>

            {/* Detached Office Sector Tag */}
            <g transform="translate(540, 36)">
              <rect x={0} y={0} width={220} height={24} rx={3} fill="#1b2136" />
              <rect x={0} y={0} width={4} height={24} fill="#38d9c0" />
              <text x={12} y={16} fill="#ffffff" fontSize="12.5" fontWeight="700" className="font-gta" letterSpacing="0.1em">
                DETACHED GARAGE OFFICE HQ
              </text>
            </g>

            {/* 1st Floor Sector Tag */}
            <g transform="translate(855, 68)">
              <rect x={0} y={0} width={116} height={24} rx={3} fill="#1b2136" />
              <rect x={0} y={0} width={4} height={24} fill="#ffbe55" />
              <text x={12} y={16} fill="#ffffff" fontSize="12.5" fontWeight="700" className="font-gta" letterSpacing="0.1em">
                1ST FLOOR
              </text>
            </g>

            {/* Stairwell Link Indicator cleanly above driveway / ocean gap */}
            <g>
              <line
                x1={762}
                y1={360}
                x2={852}
                y2={360}
                stroke="#ffffff"
                strokeWidth="2.2"
                strokeDasharray="6 5"
                opacity="0.78"
              />
              <g transform="translate(813, 360)">
                <rect
                  x={-48}
                  y={-13}
                  width={96}
                  height={26}
                  rx={4}
                  fill="#1b2136"
                  stroke="#f46ea7"
                  strokeWidth="1.2"
                />
                <text
                  x={0}
                  y={4}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="700"
                  className="font-mono-hud"
                >
                  STAIRS ▲▼ 1ST
                </text>
              </g>
            </g>

            {/* Compass Rose (rotated ~105° matching screenshot orientation!) */}
            <g transform="translate(946, 718)">
              <circle cx={0} cy={0} r={44} fill="#1b2136" fillOpacity="0.88" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.5" />
              <circle cx={0} cy={0} r={34} fill="none" stroke="#f46ea7" strokeOpacity="0.45" strokeDasharray="4 4" />
              <g transform="rotate(105)">
                {/* Main N-S Star */}
                <polygon points="0,-31 6,-6 0,-11 -6,-6" fill="#f46ea7" />
                <polygon points="0,31 6,6 0,11 -6,6" fill="#e2e8f0" />
                {/* E-W Star */}
                <polygon points="23,0 6,5 10,0 6,-5" fill="#94a3b8" />
                <polygon points="-23,0 -6,5 -10,0 -6,-5" fill="#94a3b8" />
                <circle cx={0} cy={0} r={4} fill="#ffffff" />
              </g>
              <circle cx={44} cy={12} r={10} fill="#f46ea7" stroke="#1b2136" strokeWidth="2" />
              <text
                x={44}
                y={16.5}
                textAnchor="middle"
                fill="#151a2e"
                fontSize="13"
                fontWeight="800"
                className="font-gta"
              >
                N
              </text>
            </g>

            {/* Architectural Telemetry Legend Plate */}
            <g transform="translate(1022, 672)">
              <rect
                x={0}
                y={0}
                width={278}
                height={94}
                rx={4}
                fill="#1b2136"
                fillOpacity="0.88"
                stroke="#ffffff"
                strokeOpacity="0.18"
              />
              <rect x={0} y={0} width={278} height={3} fill="#f46ea7" />
              <text x={14} y={24} fill="#ffffff" fontSize="16" fontWeight="800" className="font-gta" letterSpacing="0.08em">
                HOME VI · PROPERTY BLUEPRINT
              </text>
              <text x={14} y={44} fill="#cbd5e1" fontSize="10.5" className="font-mono-hud">
                GROUND + RECEPTION WC &amp; UTILITY
              </text>
              <text x={14} y={60} fill="#38d9c0" fontSize="10.5" className="font-mono-hud">
                + DETACHED GARAGE OFFICE (HQ)
              </text>
              <text x={14} y={78} fill="#94a3b8" fontSize="10" className="font-mono-hud">
                DOUBLE-CLICK ANY ROOM TO DROP MISSION
              </text>
            </g>
          </g>

          {/* ================= HOVERED ROOM TARGETING OUTLINE ================= */}
          {hoveredRoomId && ROOM_BY_ID[hoveredRoomId] && (
            <rect
              x={ROOM_BY_ID[hoveredRoomId].bounds.x + 2}
              y={ROOM_BY_ID[hoveredRoomId].bounds.y + 2}
              width={ROOM_BY_ID[hoveredRoomId].bounds.w - 4}
              height={ROOM_BY_ID[hoveredRoomId].bounds.h - 4}
              fill="none"
              stroke={isTargeting ? '#ffbe55' : '#f46ea7'}
              strokeWidth={isTargeting ? 3.5 : 2.5}
              strokeDasharray={isTargeting ? '8 5' : 'none'}
              pointerEvents="none"
              opacity={0.9}
            />
          )}

          {/* ================= LIVE MISSION PINS ================= */}
          <g>
            {pinnedMissions.map((mission) => (
              <MissionPin
                key={mission.id}
                mission={mission}
                isSelected={mission.id === selectedMissionId}
                isHovered={mission.id === hoveredPinId}
                isBeingMoved={movingMission?.id === mission.id}
                scaleCompensation={scaleComp}
                onSelect={handleSelectPin}
                onHover={setHoveredPinId}
              />
            ))}
          </g>
        </svg>
      </div>

      {/* ================= TARGETING / MOVE PIN MODE BANNER ================= */}
      {isTargeting && (
        <div
          className="absolute top-15 sm:top-4 left-2 right-2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-20 flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#1b2136]/96 border-t-[3px] border-[#ffbe55] shadow-[0_14px_34px_rgba(8,12,24,0.65)]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Crosshair size={18} className="text-[#ffbe55] animate-pulse shrink-0" />
            <div className="text-left min-w-0">
              <div className="font-gta font-extrabold text-[16px] sm:text-[17px] uppercase tracking-wider text-white leading-tight truncate">
                {movingMission
                  ? `RELOCATE: ${movingMission.title}`
                  : 'DROP MISSION MODE'}
              </div>
              <div className="text-[10.5px] sm:text-[11px] font-mono-hud text-slate-300 truncate">
                {hoveredRoomId
                  ? `TARGET → ${getRoomName(hoveredRoomId, customRoomNames).toUpperCase()}`
                  : isCompact
                  ? 'TAP ANY ROOM TO PLACE PIN'
                  : 'CLICK ANY ROOM ON THE FLOORPLAN TO PLACE PIN'}
              </div>
            </div>
          </div>
          <button
            onClick={onCancelTargeting}
            className="shrink-0 px-2.5 py-1 bg-white/10 hover:bg-white/20 text-xs font-mono-hud text-white cursor-pointer"
          >
            CANCEL
          </button>
        </div>
      )}

      {/* ================= COMPACT HOVER PREVIEW (Desktop only) ================= */}
      {!isCompact && hoveredMission && hoverPreviewPos && !isTargeting && (
        <div
          className="pointer-events-none absolute z-20 w-[290px] bg-[#20263f]/96 shadow-[0_18px_40px_rgba(9,13,28,0.65)] border border-white/10 overflow-hidden"
          style={{ left: hoverPreviewPos.left, top: hoverPreviewPos.top }}
        >
          <div
            className="h-[3px] w-full"
            style={{
              backgroundColor: hoveredMission.priority === 4 ? '#ffbe55' : '#f46ea7',
            }}
          />
          <div className="p-3">
            <div className="flex items-center gap-2.5">
              <div
                className="w-8 h-8 shrink-0 flex items-center justify-center font-gta font-extrabold text-base text-[#171c2f]"
                style={{
                  backgroundColor: hoveredMission.priority === 4 ? '#ffbe55' : '#f46ea7',
                }}
              >
                {hoveredMission.roomId ? ROOM_BY_ID[hoveredMission.roomId]?.shortCode : 'HQ'}
              </div>
              <div className="min-w-0">
                <div className="font-gta font-extrabold text-[19px] uppercase text-white leading-none truncate">
                  {hoveredMission.title}
                </div>
                <div className="text-[11.5px] text-slate-300 mt-1 truncate">
                  <span className="text-[#f46ea7] font-bold">
                    +{'♥'.repeat(hoveredMission.hearts)}
                  </span>{' '}
                  {hoveredMission.appreciationNote || `${appreciationName} will appreciate this`}
                </div>
              </div>
            </div>
            {hoveredMission.description && (
              <p className="mt-2 text-[12px] text-slate-300/90 line-clamp-2">
                {hoveredMission.description}
              </p>
            )}
            {(() => {
              const subStats = getSubMissionStats(hoveredMission);
              if (!subStats.hasSubMissions) return null;
              return (
                <div className="mt-2 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-[10px] font-mono-hud">
                    <span className="text-slate-300 uppercase">SUB-MISSIONS</span>
                    <span
                      className={
                        subStats.canCompleteMain
                          ? 'text-[#38d9c0] font-bold'
                          : 'text-[#ffbe55] font-bold'
                      }
                    >
                      {subStats.completed}/{subStats.total}
                    </span>
                  </div>
                  <div className="mt-1 h-1 bg-[#14192c] overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${subStats.percent}%`,
                        backgroundColor: subStats.canCompleteMain ? '#38d9c0' : '#ffbe55',
                      }}
                    />
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ================= SELECTED MISSION CARD (Floating on Desktop, Bottom Sheet on Mobile!) ================= */}
      {selectedMission && !isTargeting && (isCompact || selectedTooltipPos) && (
        <div
          className={
            isCompact
              ? 'absolute left-2.5 right-2.5 bottom-2.5 z-30 max-h-[75dvh] overflow-y-auto'
              : 'absolute z-20 max-h-[calc(100%-64px)] overflow-y-auto'
          }
          style={
            isCompact
              ? undefined
              : { left: selectedTooltipPos!.left, top: selectedTooltipPos!.top }
          }
          onWheel={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          <MissionTooltipCard
            mission={selectedMission}
            appreciationName={appreciationName}
            customRoomNames={customRoomNames}
            playerMode={playerMode}
            isBusy={busyMissionId === selectedMission.id}
            busySubMissionId={busySubMissionId}
            fullWidth={isCompact}
            onComplete={onCompleteMission}
            onToggleSubMission={onToggleSubMission}
            onAddSubMission={onAddSubMission}
            onDeleteSubMission={onDeleteSubMission}
            onEdit={onEditMission}
            onStartMove={onStartMoveMission}
            onUnpin={onUnpinMission}
            onDelete={onDeleteMission}
            onClose={() => onSelectMission(null)}
          />
        </div>
      )}

      {/* ================= FLOOR / ZONE & OUTSIDE (OSM) SWITCHER PILLS ================= */}
      <div
        className="absolute top-2.5 left-2 right-2 sm:top-4 sm:left-4 sm:right-auto z-10 flex items-center gap-1 bg-[#151a2e]/92 backdrop-blur-md p-1 border border-white/12 shadow-lg overflow-x-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {focusOrder.map((key) => {
          const preset = CAMERA_PRESETS[key];
          const isActive = activeFocus === key;
          const count = focusCounts[key];
          const mobileLabel =
            key === 'garage'
              ? 'OFFICE'
              : key === 'first'
              ? '1ST'
              : preset.shortLabel;
          return (
            <button
              key={key}
              onClick={() => {
                onChangeFocus(key);
                focusCameraOn(key, true);
              }}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 py-2 sm:py-1.5 font-gta font-extrabold text-[13px] sm:text-[14.5px] uppercase tracking-wider transition cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#f46ea7] text-[#151a2e]'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <span>{isCompact ? mobileLabel : preset.shortLabel}</span>
              {key !== 'overview' && count > 0 && (
                <span
                  className={`font-mono-hud text-[10px] px-1 leading-tight ${
                    isActive
                      ? 'bg-[#151a2e]/20 text-[#151a2e] font-bold'
                      : 'bg-white/10 text-[#f46ea7]'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}

        {/* Divider + Switch to Outside OpenStreetMap */}
        <div className="w-px h-5 bg-white/15 shrink-0 mx-0.5" />
        <button
          onClick={onSwitchToWorld}
          title="Switch to Outside Missions (OpenStreetMap)"
          className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 py-2 sm:py-1.5 font-gta font-extrabold text-[13px] sm:text-[14.5px] uppercase tracking-wider text-[#38d9c0] hover:bg-[#38d9c0]/18 transition cursor-pointer whitespace-nowrap"
        >
          <Globe size={13} />
          <span>{isCompact ? 'OUTSIDE' : 'OUTSIDE (OSM)'}</span>
          {worldMissionCount > 0 && (
            <span className="font-mono-hud text-[10px] px-1 leading-tight bg-[#38d9c0]/20 text-[#38d9c0] font-bold">
              {worldMissionCount}
            </span>
          )}
        </button>
      </div>

      {/* ================= BOTTOM-LEFT ROOM RADAR & UNPINNED MISSIONS TRAY ================= */}
      {!(isCompact && selectedMission) && (
        <div
          className="absolute bottom-2.5 left-2.5 sm:bottom-4 sm:left-4 z-10 flex flex-col items-start gap-2 max-w-[calc(100vw-74px)] sm:max-w-[330px]"
          onClick={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          <UnpinnedTray
            unpinnedMissions={unassignedMissions}
            playerMode={playerMode}
            busySubMissionId={busySubMissionId}
            onComplete={onCompleteMission}
            onToggleSubMission={onToggleSubMission}
            onAddSubMission={onAddSubMission}
            onDeleteSubMission={onDeleteSubMission}
            onPinToHome={onStartMoveMission}
            onPinToWorld={onStartMoveToWorld}
            onCreateUnpinned={onCreateUnpinned}
          />

          {/* Live Room Radar / Touch Hint Strip */}
          <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-[#151a2e]/90 backdrop-blur-md border border-white/10 text-[11px] sm:text-xs shadow-lg">
            <Sparkles size={13} className="text-[#f46ea7] shrink-0" />
            {hoveredRoomId && !isCompact ? (
              <div className="flex items-center gap-2 font-mono-hud">
                <span className="text-white font-semibold uppercase">
                  {getRoomName(hoveredRoomId, customRoomNames)}
                </span>
                <span className="text-[#f46ea7]">
                  {roomCounts[hoveredRoomId] || 0}{' '}
                  {(roomCounts[hoveredRoomId] || 0) === 1 ? 'MISSION' : 'MISSIONS'}
                </span>
              </div>
            ) : (
              <span className="font-mono-hud text-slate-300 truncate">
                {isCompact
                  ? `${pinnedMissions.length} HOUSE · ${worldMissionCount} OUTSIDE`
                  : `${pinnedMissions.length} HOUSE · ${worldMissionCount} OUTSIDE · ${ROOMS.length} ZONES`}
              </span>
            )}
          </div>
        </div>
      )}

      {/* ================= BOTTOM-RIGHT ZOOM & RESET CONTROLS ================= */}
      {!(isCompact && selectedMission) && (
        <div
          className="absolute bottom-2.5 right-2.5 sm:bottom-4 sm:right-4 z-10 flex flex-col gap-1 bg-[#151a2e]/90 backdrop-blur-md p-1 border border-white/10 shadow-lg"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => zoomStep(1.25)}
            title="Zoom in"
            className="p-2 text-slate-200 hover:text-white hover:bg-white/12 transition cursor-pointer"
          >
            <Plus size={16} />
          </button>
          <button
            onClick={() => zoomStep(0.8)}
            disabled={isAtMinZoom}
            title={isAtMinZoom ? 'At minimum zoom' : 'Zoom out'}
            className="p-2 text-slate-200 hover:text-white hover:bg-white/12 disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed transition cursor-pointer"
          >
            <Minus size={16} />
          </button>
          <div className="h-px bg-white/10 mx-1" />
          <button
            onClick={() => focusCameraOn(activeFocus, true)}
            title="Re-center current view"
            className="p-2 text-[#f46ea7] hover:bg-white/12 transition cursor-pointer"
          >
            <LocateFixed size={16} />
          </button>
        </div>
      )}
    </div>
  );
};
