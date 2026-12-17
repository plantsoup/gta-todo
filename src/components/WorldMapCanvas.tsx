import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import L from 'leaflet';
import {
  Crosshair,
  Globe,
  Home,
  LocateFixed,
  MapPin,
  Minus,
  Navigation,
  Palette,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  OsmSearchResult,
  reverseGeocodeOsm,
  searchOsmPlaces,
} from '../services/osm';
import {
  getSubMissionStats,
  HomeBaseCoords,
  Mission,
  MissionIconKey,
  WorldLocation,
} from '../types/mission';
import { MissionTooltipCard } from './MissionTooltipCard';
import { UnpinnedTray } from './UnpinnedTray';

interface WorldMapCanvasProps {
  missions: Mission[];
  selectedMissionId: string | null;
  homeCoords: HomeBaseCoords;
  worldMapStyle: 'vice' | 'classic';
  isDropPinMode: boolean;
  movingMission: Mission | null;
  appreciationName: string;
  customRoomNames?: Record<string, string>;
  playerMode: boolean;
  busyMissionId: string | null;
  busySubMissionId: string | null;
  homeMissionCount: number;
  onSwitchToHome: () => void;
  onSelectMission: (id: string | null) => void;
  onDropWorldPin: (location: WorldLocation) => void;
  onFinishMoveWorldPin: (mission: Mission, location: WorldLocation) => void;
  onCancelTargeting: () => void;
  onCompleteMission: (mission: Mission) => void;
  onToggleSubMission: (mission: Mission, subMissionId: string) => void;
  onAddSubMission: (mission: Mission, title: string) => void | Promise<void>;
  onDeleteSubMission: (mission: Mission, subMissionId: string) => void;
  onEditMission: (mission: Mission) => void;
  onStartMoveToHome: (mission: Mission) => void;
  onStartMoveToWorld: (mission: Mission) => void;
  onUnpinMission: (mission: Mission) => void;
  onDeleteMission: (mission: Mission) => void;
  onCreateUnpinned: () => void;
  onUpdateHomeCoords: (coords: HomeBaseCoords) => void;
  onToggleWorldMapStyle: () => void;
}

function getSvgGlyphForIcon(icon: MissionIconKey): string {
  switch (icon) {
    case 'coffee':
      return '<path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/>';
    case 'shopping':
      return '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>';
    case 'utensils':
      return '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>';
    case 'package':
      return '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>';
    case 'wrench':
      return '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>';
    case 'heart':
      return '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>';
    case 'leaf':
      return '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>';
    case 'monitor':
      return '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>';
    case 'flame':
      return '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>';
    default:
      return '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>';
  }
}

function buildMissionDivIcon(mission: Mission, isSelected: boolean): L.DivIcon {
  const isUrgent = mission.priority === 4;
  const accent = isUrgent ? '#ffbe55' : '#f46ea7';
  const ringClass = isSelected ? 'animate-reticle-spin-fast' : 'animate-reticle-spin';
  const scale = isSelected ? 1.15 : 1;
  const glyph = getSvgGlyphForIcon(mission.icon);
  const subStats = getSubMissionStats(mission);
  const subColor = subStats.canCompleteMain ? '#38d9c0' : '#ffbe55';

  const html = `
    <div style="width:60px;height:64px;display:flex;align-items:center;justify-content:center;transform:scale(${scale});transition:transform 0.18s ease;">
      <svg width="60" height="64" viewBox="-30 -36 60 64" style="overflow:visible;">
        <ellipse cx="0" cy="14" rx="11" ry="4.2" fill="rgba(16, 22, 42, 0.42)" />
        <g transform="translate(0, -10)" class="${ringClass}">
          <path d="M -20 -6 A 21 21 0 0 1 11 -18" fill="none" stroke="#ffffff" stroke-width="${isSelected ? 3.2 : 2.6}" stroke-linecap="round" opacity="0.95" />
          <path d="M 20 6 A 21 21 0 0 1 -11 18" fill="none" stroke="#ffffff" stroke-width="${isSelected ? 3.2 : 2.6}" stroke-linecap="round" opacity="0.95" />
          ${isSelected ? `<circle cx="0" cy="0" r="25" fill="none" stroke="${accent}" stroke-width="1.8" stroke-dasharray="5 6" />` : ''}
        </g>
        <path d="M 0 12 C -2.2 6.5 -14 -1.5 -14 -11 A 14 14 0 1 1 14 -11 C 14 -1.5 2.2 6.5 0 12 Z" fill="#1b2136" stroke="${isSelected ? '#ffffff' : 'rgba(255,255,255,0.45)'}" stroke-width="${isSelected ? 2 : 1.4}" />
        <g transform="translate(-7.5, -18.5) scale(0.625)" fill="none" stroke="${accent}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
          ${glyph}
        </g>
        <g transform="translate(12, -22)">
          <path d="M 0 6.5 C -0.4 6.2 -7 2.2 -7 -2.1 C -7 -4.6 -5 -6.4 -2.8 -6.4 C -1.4 -6.4 -0.4 -5.7 0 -4.8 C 0.4 -5.7 1.4 -6.4 2.8 -6.4 C 5 -6.4 7 -4.6 7 -2.1 C 7 2.2 0.4 6.2 0 6.5 Z" fill="#f46ea7" stroke="#1b2136" stroke-width="1.6" />
          ${mission.hearts > 1 ? `<text x="0" y="1.8" text-anchor="middle" fill="#ffffff" font-size="7.5" font-weight="800" font-family="JetBrains Mono, monospace">${mission.hearts}</text>` : ''}
        </g>
        ${isUrgent ? `
          <g transform="translate(-12, -22)">
            <circle cx="0" cy="0" r="5.8" fill="#ffbe55" stroke="#1b2136" stroke-width="1.5" />
            <text x="0" y="2.8" text-anchor="middle" fill="#1b2136" font-size="8.5" font-weight="900" font-family="Barlow Condensed, sans-serif">!</text>
          </g>
        ` : ''}
        ${subStats.hasSubMissions ? `
          <g transform="translate(0, 19)">
            <rect x="-13" y="-6" width="26" height="12" rx="2.5" fill="#151a2e" stroke="${subColor}" stroke-width="1.3" />
            <text x="0" y="2.5" text-anchor="middle" fill="${subColor}" font-size="7.4" font-weight="800" font-family="JetBrains Mono, monospace">${subStats.completed}/${subStats.total}</text>
          </g>
        ` : ''}
      </svg>
    </div>
  `;

  return L.divIcon({
    className: 'gta-osm-marker',
    html,
    iconSize: [60, 64],
    iconAnchor: [30, 50],
  });
}

function buildHomeBaseDivIcon(): L.DivIcon {
  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;">
      <div style="background:#151a2e;border:2px solid #38d9c0;padding:4px 8px;display:flex;align-items:center;gap:5px;box-shadow:0 8px 22px rgba(9,13,28,0.65);white-space:nowrap;">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#38d9c0" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
          <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
          <polyline points="9 22 9 12 15 12 15 22"/>
        </svg>
        <span style="font-family:'Barlow Condensed',sans-serif;font-weight:800;font-size:13px;letter-spacing:0.06em;color:#ffffff;">HOME HQ</span>
      </div>
      <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:7px solid #38d9c0;"></div>
    </div>
  `;
  return L.divIcon({
    className: 'gta-osm-marker',
    html,
    iconSize: [94, 34],
    iconAnchor: [47, 34],
  });
}

export const WorldMapCanvas: React.FC<WorldMapCanvasProps> = ({
  missions,
  selectedMissionId,
  homeCoords,
  worldMapStyle,
  isDropPinMode,
  movingMission,
  appreciationName,
  customRoomNames,
  playerMode,
  busyMissionId,
  busySubMissionId,
  homeMissionCount,
  onSwitchToHome,
  onSelectMission,
  onDropWorldPin,
  onFinishMoveWorldPin,
  onCancelTargeting,
  onCompleteMission,
  onToggleSubMission,
  onAddSubMission,
  onDeleteSubMission,
  onEditMission,
  onStartMoveToHome,
  onStartMoveToWorld,
  onUnpinMission,
  onDeleteMission,
  onCreateUnpinned,
  onUpdateHomeCoords,
  onToggleWorldMapStyle,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const homeMarkerRef = useRef<L.Marker | null>(null);

  const [containerSize, setContainerSize] = useState({ w: 1200, h: 760 });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<OsmSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [focusedPlace, setFocusedPlace] = useState<OsmSearchResult | null>(null);
  const [isSettingHome, setIsSettingHome] = useState(false);
  const [isResolvingClick, setIsResolvingClick] = useState(false);

  const isCompact = containerSize.w < 640;
  const isTargeting = isDropPinMode || Boolean(movingMission) || isSettingHome;

  // Keep latest callbacks in refs for Leaflet event listeners
  const stateRef = useRef({
    isDropPinMode,
    movingMission,
    isSettingHome,
    selectedMissionId,
    onDropWorldPin,
    onFinishMoveWorldPin,
    onUpdateHomeCoords,
    onSelectMission,
  });
  stateRef.current = {
    isDropPinMode,
    movingMission,
    isSettingHome,
    selectedMissionId,
    onDropWorldPin,
    onFinishMoveWorldPin,
    onUpdateHomeCoords,
    onSelectMission,
  };

  // Measure container
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setContainerSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const activeMissions = useMemo(
    () => missions.filter((m) => !m.isCompleted),
    [missions]
  );

  const worldMissions = useMemo(
    () => activeMissions.filter((m) => Boolean(m.worldLocation)),
    [activeMissions]
  );

  const unpinnedMissions = useMemo(
    () =>
      activeMissions.filter(
        (m) => !m.worldLocation && (m.roomId === null || m.x === undefined || m.y === undefined)
      ),
    [activeMissions]
  );

  const selectedMission = useMemo(
    () => worldMissions.find((m) => m.id === selectedMissionId) || null,
    [worldMissions, selectedMissionId]
  );

  // Initialize Leaflet + OpenStreetMap once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;

    const map = L.map(mapElRef.current, {
      center: [homeCoords.lat, homeCoords.lng],
      zoom: 14,
      zoomControl: false,
      doubleClickZoom: false,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    markersLayerRef.current = markersLayer;
    mapRef.current = map;

    map.on('click', async (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      const cur = stateRef.current;

      if (cur.isSettingHome) {
        setIsResolvingClick(true);
        const label = await reverseGeocodeOsm(lat, lng);
        setIsResolvingClick(false);
        setIsSettingHome(false);
        cur.onUpdateHomeCoords({ lat, lng, label });
        return;
      }

      if (cur.movingMission) {
        const target = cur.movingMission;
        setIsResolvingClick(true);
        const placeName = await reverseGeocodeOsm(lat, lng);
        setIsResolvingClick(false);
        cur.onFinishMoveWorldPin(target, { lat, lng, placeName });
        return;
      }

      if (cur.isDropPinMode) {
        setIsResolvingClick(true);
        const placeName = await reverseGeocodeOsm(lat, lng);
        setIsResolvingClick(false);
        cur.onDropWorldPin({ lat, lng, placeName });
        return;
      }

      if (cur.selectedMissionId) {
        cur.onSelectMission(null);
      }
      setFocusedPlace(null);
    });

    map.on('dblclick', async (e: L.LeafletMouseEvent) => {
      if (playerMode) return;
      const { lat, lng } = e.latlng;
      setIsResolvingClick(true);
      const placeName = await reverseGeocodeOsm(lat, lng);
      setIsResolvingClick(false);
      stateRef.current.onDropWorldPin({ lat, lng, placeName });
    });

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      homeMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Invalidate Leaflet size on resize
  useEffect(() => {
    mapRef.current?.invalidateSize();
  }, [containerSize.w, containerSize.h]);

  // Render Home Base marker on OpenStreetMap
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (homeMarkerRef.current) {
      homeMarkerRef.current.remove();
    }

    const marker = L.marker([homeCoords.lat, homeCoords.lng], {
      icon: buildHomeBaseDivIcon(),
      zIndexOffset: 200,
    }).addTo(map);

    marker.on('click', (e) => {
      L.DomEvent.stopPropagation(e);
      onSwitchToHome();
    });

    homeMarkerRef.current = marker;
  }, [homeCoords.lat, homeCoords.lng, onSwitchToHome]);

  // Render Outside Mission markers
  useEffect(() => {
    const layer = markersLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;

    layer.clearLayers();

    for (const mission of worldMissions) {
      if (!mission.worldLocation) continue;
      const isSelected = mission.id === selectedMissionId;
      const marker = L.marker([mission.worldLocation.lat, mission.worldLocation.lng], {
        icon: buildMissionDivIcon(mission, isSelected),
        zIndexOffset: isSelected ? 500 : 300,
      }).addTo(layer);

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        const nextId = isSelected ? null : mission.id;
        onSelectMission(nextId);
        if (nextId && mission.worldLocation) {
          map.panTo([mission.worldLocation.lat, mission.worldLocation.lng], {
            animate: true,
            duration: 0.35,
          });
        }
      });
    }
  }, [worldMissions, selectedMissionId, onSelectMission]);

  // Fly to selected mission if opened from Brief tab
  useEffect(() => {
    if (!selectedMission?.worldLocation || !mapRef.current) return;
    mapRef.current.flyTo(
      [selectedMission.worldLocation.lat, selectedMission.worldLocation.lng],
      Math.max(mapRef.current.getZoom(), 15),
      { duration: 0.55 }
    );
  }, [selectedMission?.id]);

  // OpenStreetMap Nominatim place search
  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    setSearchError(null);
    try {
      const center = mapRef.current?.getCenter();
      const results = await searchOsmPlaces(
        searchQuery,
        center ? { lat: center.lat, lng: center.lng } : homeCoords
      );
      setSearchResults(results);
      if (results.length === 0) {
        setSearchError('No OpenStreetMap places found. Try a broader street or town name.');
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleChooseSearchResult = (result: OsmSearchResult) => {
    setSearchResults([]);
    setFocusedPlace(result);
    mapRef.current?.flyTo([result.lat, result.lng], 16, { duration: 0.7 });
  };

  const handleUseMyLocation = async () => {
    const focusOnCoords = async (lat: number, lng: number) => {
      mapRef.current?.flyTo([lat, lng], 15, { duration: 0.7 });
      const label = await reverseGeocodeOsm(lat, lng);
      setFocusedPlace({
        placeId: 'gps',
        name: label,
        displayName: label,
        lat,
        lng,
      });
    };

    if (Capacitor.isNativePlatform()) {
      try {
        const perm = await Geolocation.checkPermissions();
        if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
          const requested = await Geolocation.requestPermissions();
          if (requested.location !== 'granted' && requested.coarseLocation !== 'granted') {
            return;
          }
        }
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 10000,
        });
        await focusOnCoords(pos.coords.latitude, pos.coords.longitude);
      } catch {
        // Location unavailable or permission denied
      }
      return;
    }

    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        focusOnCoords(pos.coords.latitude, pos.coords.longitude);
      },
      () => {},
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden bg-[#2997ca] ${
        worldMapStyle === 'vice' ? 'osm-vice-theme' : ''
      }`}
    >
      {/* Leaflet OpenStreetMap Canvas */}
      <div
        ref={mapElRef}
        className={`w-full h-full z-0 ${isTargeting ? 'cursor-crosshair' : ''}`}
      />

      {/* ================= TOP SWITCHER + OSM SEARCH BAR ================= */}
      <div
        className="absolute top-2.5 left-2 right-2 sm:top-4 sm:left-4 sm:right-4 z-[450] flex flex-col sm:flex-row sm:items-center justify-between gap-2 pointer-events-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Map Mode Switcher: HOUSE <-> OUTSIDE (OSM) */}
        <div className="pointer-events-auto grid grid-cols-2 sm:flex items-center gap-1 bg-[#151a2e]/94 backdrop-blur-md p-1 border border-white/12 shadow-lg">
          <button
            onClick={onSwitchToHome}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 font-gta font-extrabold text-[14.5px] uppercase tracking-wider text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <Home size={14} className="text-[#f46ea7]" />
            <span>HOUSE</span>
            {homeMissionCount > 0 && (
              <span className="font-mono-hud text-[10px] px-1 bg-white/10 text-[#f46ea7]">
                {homeMissionCount}
              </span>
            )}
          </button>

          <button
            onClick={() => mapRef.current?.flyTo([homeCoords.lat, homeCoords.lng], 14, { duration: 0.5 })}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 font-gta font-extrabold text-[14.5px] uppercase tracking-wider bg-[#38d9c0] text-[#151a2e] transition cursor-pointer"
          >
            <Globe size={14} />
            <span>OUTSIDE (OSM)</span>
            {worldMissions.length > 0 && (
              <span className="font-mono-hud text-[10px] px-1 bg-[#151a2e]/20 text-[#151a2e] font-bold">
                {worldMissions.length}
              </span>
            )}
          </button>
        </div>

        {/* OpenStreetMap Place Search */}
        <div className="pointer-events-auto relative w-full sm:w-80">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center bg-[#151a2e]/94 backdrop-blur-md border border-white/15 shadow-lg"
          >
            <Search size={14} className="ml-3 text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search OpenStreetMap (shop, street, postcode)..."
              className="flex-1 min-w-0 px-2.5 py-2 bg-transparent text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                  setSearchError(null);
                }}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
            <button
              type="submit"
              disabled={isSearching}
              className="px-3 py-2 bg-[#f46ea7] hover:bg-[#ff7eb6] text-[#151a2e] font-gta font-extrabold text-[14px] uppercase tracking-wider cursor-pointer shrink-0"
            >
              {isSearching ? '...' : 'GO'}
            </button>
          </form>

          {/* Search Results Dropdown */}
          {(searchResults.length > 0 || searchError) && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-[#1a2037]/98 border border-white/15 border-t-[2px] border-t-[#38d9c0] shadow-2xl max-h-60 overflow-y-auto">
              {searchError ? (
                <div className="p-3 text-xs text-rose-300">{searchError}</div>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={res.placeId}
                    onClick={() => handleChooseSearchResult(res)}
                    className="w-full text-left px-3 py-2.5 hover:bg-white/8 border-b border-white/6 last:border-b-0 cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-white truncate">{res.name}</div>
                    <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                      {res.displayName}
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* ================= FOCUSED SEARCH PLACE QUICK ACTION BAR ================= */}
      {focusedPlace && !selectedMission && !isTargeting && (
        <div
          className="absolute top-28 sm:top-18 left-2 right-2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-[450] bg-[#1b2136]/96 border border-white/12 border-t-[3px] border-t-[#38d9c0] px-3.5 py-2.5 shadow-2xl flex flex-col sm:flex-row sm:items-center gap-2.5 max-w-lg"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-mono-hud text-[#38d9c0] uppercase">
              OPENSTREETMAP LOCATION
            </div>
            <div className="font-gta font-bold text-lg uppercase text-white truncate">
              {focusedPlace.name}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!playerMode && (
              <button
                onClick={() => {
                  const loc: WorldLocation = {
                    lat: focusedPlace.lat,
                    lng: focusedPlace.lng,
                    placeName: focusedPlace.name,
                  };
                  setFocusedPlace(null);
                  onDropWorldPin(loc);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#f46ea7] hover:bg-[#ff7eb6] text-[#151a2e] font-gta font-extrabold text-[14px] uppercase cursor-pointer"
              >
                <MapPin size={13} />
                DROP MISSION
              </button>
            )}
            <button
              onClick={() => {
                onUpdateHomeCoords({
                  lat: focusedPlace.lat,
                  lng: focusedPlace.lng,
                  label: focusedPlace.name,
                });
                setFocusedPlace(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white/10 hover:bg-white/20 text-white font-gta font-bold text-[13.5px] uppercase cursor-pointer"
            >
              <Home size={13} className="text-[#38d9c0]" />
              SET HOME
            </button>
            <button
              onClick={() => setFocusedPlace(null)}
              className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ================= TARGETING / MOVE PIN / SET HOME BANNER ================= */}
      {isTargeting && (
        <div
          className="absolute top-28 sm:top-18 left-2 right-2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-[460] flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#1b2136]/96 border-t-[3px] border-[#ffbe55] shadow-2xl max-w-md"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Crosshair size={18} className="text-[#ffbe55] animate-pulse shrink-0" />
            <div className="min-w-0">
              <div className="font-gta font-extrabold text-[16px] uppercase tracking-wider text-white leading-tight truncate">
                {isSettingHome
                  ? 'SET HOME HQ LOCATION'
                  : movingMission
                  ? `PIN OUTSIDE: ${movingMission.title}`
                  : 'DROP OUTSIDE MISSION'}
              </div>
              <div className="text-[10.5px] font-mono-hud text-slate-300 truncate">
                {isResolvingClick
                  ? 'LOOKING UP ADDRESS ON OPENSTREETMAP...'
                  : 'TAP ANYWHERE ON THE MAP TO PLACE PIN'}
              </div>
            </div>
          </div>
          <button
            onClick={() => {
              setIsSettingHome(false);
              onCancelTargeting();
            }}
            className="shrink-0 px-2.5 py-1 bg-white/10 hover:bg-white/20 text-xs font-mono-hud text-white cursor-pointer"
          >
            CANCEL
          </button>
        </div>
      )}

      {/* ================= SELECTED OUTSIDE MISSION CARD ================= */}
      {selectedMission && !isTargeting && (
        <div
          className={
            isCompact
              ? 'absolute left-2.5 right-2.5 bottom-2.5 z-[470] max-h-[75dvh] overflow-y-auto'
              : 'absolute right-16 bottom-6 z-[470] max-h-[calc(100%-88px)] overflow-y-auto'
          }
          onClick={(e) => e.stopPropagation()}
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
            onStartMove={onStartMoveToWorld}
            onUnpin={onUnpinMission}
            onDelete={onDeleteMission}
            onClose={() => onSelectMission(null)}
          />
        </div>
      )}

      {/* ================= BOTTOM-LEFT UNPINNED TRAY & HOME BASE CONTROLS ================= */}
      {!(isCompact && selectedMission) && (
        <div
          className="absolute bottom-6 left-2.5 sm:bottom-6 sm:left-4 z-[450] flex flex-col items-start gap-2 max-w-[calc(100vw-74px)] sm:max-w-[330px]"
          onClick={(e) => e.stopPropagation()}
        >
          <UnpinnedTray
            unpinnedMissions={unpinnedMissions}
            playerMode={playerMode}
            busySubMissionId={busySubMissionId}
            onComplete={onCompleteMission}
            onToggleSubMission={onToggleSubMission}
            onAddSubMission={onAddSubMission}
            onDeleteSubMission={onDeleteSubMission}
            onPinToHome={onStartMoveToHome}
            onPinToWorld={onStartMoveToWorld}
            onCreateUnpinned={onCreateUnpinned}
          />

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setIsSettingHome((v) => !v)}
              title="Tap map to set your Home HQ pin"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono-hud border shadow-lg transition cursor-pointer ${
                isSettingHome
                  ? 'bg-[#ffbe55] text-[#151a2e] border-[#ffbe55] font-bold'
                  : 'bg-[#151a2e]/90 border-white/12 text-slate-200 hover:text-white'
              }`}
            >
              <Home size={12} className={isSettingHome ? 'text-[#151a2e]' : 'text-[#38d9c0]'} />
              <span>{isSettingHome ? 'TAP HOME ON MAP' : 'MOVE HOME HQ'}</span>
            </button>

            <button
              onClick={onToggleWorldMapStyle}
              title="Toggle GTA Vice color style vs Classic OpenStreetMap"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono-hud bg-[#151a2e]/90 border border-white/12 text-slate-200 hover:text-white shadow-lg transition cursor-pointer"
            >
              <Palette size={12} className="text-[#f46ea7]" />
              <span>{worldMapStyle === 'vice' ? 'VICE THEME' : 'CLASSIC OSM'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= BOTTOM-RIGHT LEAFLET ZOOM & GPS CONTROLS ================= */}
      {!(isCompact && selectedMission) && (
        <div
          className="absolute bottom-7 right-2.5 sm:bottom-7 sm:right-4 z-[450] flex flex-col gap-1 bg-[#151a2e]/92 backdrop-blur-md p-1 border border-white/12 shadow-lg"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => mapRef.current?.zoomIn()}
            title="Zoom in"
            className="p-2 text-slate-200 hover:text-white hover:bg-white/12 transition cursor-pointer"
          >
            <Plus size={16} />
          </button>
          <button
            onClick={() => mapRef.current?.zoomOut()}
            title="Zoom out"
            className="p-2 text-slate-200 hover:text-white hover:bg-white/12 transition cursor-pointer"
          >
            <Minus size={16} />
          </button>
          <div className="h-px bg-white/10 mx-1" />
          <button
            onClick={handleUseMyLocation}
            title="Find my current location"
            className="p-2 text-[#38d9c0] hover:bg-white/12 transition cursor-pointer"
          >
            <Navigation size={15} />
          </button>
          <button
            onClick={() =>
              mapRef.current?.flyTo([homeCoords.lat, homeCoords.lng], 14, { duration: 0.6 })
            }
            title="Center on Home HQ"
            className="p-2 text-[#f46ea7] hover:bg-white/12 transition cursor-pointer"
          >
            <LocateFixed size={16} />
          </button>
        </div>
      )}
    </div>
  );
};
