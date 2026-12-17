import React from 'react';
import { getSubMissionStats, Mission } from '../types/mission';
import { MissionIcon } from './MissionIcon';

interface MissionPinProps {
  mission: Mission;
  isSelected: boolean;
  isHovered: boolean;
  isBeingMoved: boolean;
  scaleCompensation: number;
  onSelect: (mission: Mission, e: React.MouseEvent) => void;
  onHover: (id: string | null) => void;
}

export const MissionPin: React.FC<MissionPinProps> = ({
  mission,
  isSelected,
  isHovered,
  isBeingMoved,
  scaleCompensation,
  onSelect,
  onHover,
}) => {
  if (mission.x === undefined || mission.y === undefined) return null;

  const isUrgent = mission.priority === 4;
  const active = isSelected || isHovered || isBeingMoved;
  const accentColor = isUrgent ? '#ffbe55' : '#f46ea7';
  const heartColor = '#f46ea7';
  const subStats = getSubMissionStats(mission);

  // Keep pin crisp across zoom levels (gentle scaling)
  const pinScale = Math.max(0.72, Math.min(1.15, scaleCompensation)) * (active ? 1.13 : 1);

  return (
    <g
      transform={`translate(${mission.x}, ${mission.y})`}
      className="cursor-pointer"
      style={{
        transition: 'opacity 0.2s ease',
        opacity: isBeingMoved ? 0.55 : 1,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(mission, e);
      }}
      onMouseEnter={() => onHover(mission.id)}
      onMouseLeave={() => onHover(null)}
    >
      <g
        transform={`scale(${pinScale})`}
        style={{ transition: 'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1)' }}
      >
        {/* Generous invisible touch hit target for effortless mobile tapping */}
        <circle cx={0} cy={-8} r={26} fill="transparent" />

        {/* Ground shadow */}
        <ellipse cx={0} cy={14} rx={11} ry={4.2} fill="rgba(16, 22, 42, 0.38)" />

        {/* Iconic GTA VI white segmented targeting reticle ring */}
        <g
          transform="translate(0, -10)"
          className={active ? 'animate-reticle-spin-fast' : 'animate-reticle-spin'}
        >
          {/* Upper-left & lower-right crisp white curved arcs matching Send Him GTA Missions */}
          <path
            d="M -20 -6 A 21 21 0 0 1 11 -18"
            fill="none"
            stroke="#ffffff"
            strokeWidth={active ? 3.2 : 2.6}
            strokeLinecap="round"
            opacity={active ? 0.98 : 0.85}
          />
          <path
            d="M 20 6 A 21 21 0 0 1 -11 18"
            fill="none"
            stroke="#ffffff"
            strokeWidth={active ? 3.2 : 2.6}
            strokeLinecap="round"
            opacity={active ? 0.98 : 0.85}
          />
          {active && (
            <circle
              cx={0}
              cy={0}
              r={25}
              fill="none"
              stroke={accentColor}
              strokeWidth={1.6}
              strokeDasharray="5 6"
              opacity={0.9}
            />
          )}
        </g>

        {/* Dark navy teardrop marker body */}
        <path
          d="M 0 12 C -2.2 6.5 -14 -1.5 -14 -11 A 14 14 0 1 1 14 -11 C 14 -1.5 2.2 6.5 0 12 Z"
          fill="#1b2136"
          stroke={active ? '#ffffff' : 'rgba(255,255,255,0.28)'}
          strokeWidth={active ? 2 : 1.3}
        />

        {/* Subtle inner glow ring */}
        <circle
          cx={0}
          cy={-11}
          r={10.5}
          fill="rgba(255,255,255,0.03)"
          stroke={accentColor}
          strokeOpacity={0.35}
          strokeWidth={1}
        />

        {/* Center icon inside teardrop */}
        <g transform="translate(-7.5, -18.5)" style={{ color: accentColor }}>
          <MissionIcon icon={mission.icon} size={15} strokeWidth={2.3} />
        </g>

        {/* Perched pink heart badge on top-right (signature Send Him GTA Missions motif!) */}
        <g transform="translate(12, -22)">
          <path
            d="M 0 6.5 C -0.4 6.2 -7 2.2 -7 -2.1 C -7 -4.6 -5 -6.4 -2.8 -6.4 C -1.4 -6.4 -0.4 -5.7 0 -4.8 C 0.4 -5.7 1.4 -6.4 2.8 -6.4 C 5 -6.4 7 -4.6 7 -2.1 C 7 2.2 0.4 6.2 0 6.5 Z"
            fill={heartColor}
            stroke="#1b2136"
            strokeWidth={1.6}
          />
          {mission.hearts > 1 && (
            <text
              x={0}
              y={1.6}
              textAnchor="middle"
              fill="#ffffff"
              fontSize="7.2"
              fontWeight="800"
              className="font-mono-hud pointer-events-none"
            >
              {mission.hearts}
            </text>
          )}
        </g>

        {/* Subtle urgent exclamation beacon for P1 tasks */}
        {isUrgent && (
          <g transform="translate(-12, -22)">
            <circle cx={0} cy={0} r={5.8} fill="#ffbe55" stroke="#1b2136" strokeWidth={1.5} />
            <text
              x={0}
              y={2.7}
              textAnchor="middle"
              fill="#1b2136"
              fontSize="8.5"
              fontWeight="900"
              className="font-gta pointer-events-none"
            >
              !
            </text>
          </g>
        )}

        {/* Sub-mission progress pill below teardrop */}
        {subStats.hasSubMissions && (
          <g transform="translate(0, 19)">
            <rect
              x={-13}
              y={-6}
              width={26}
              height={12}
              rx={2.5}
              fill="#151a2e"
              stroke={subStats.canCompleteMain ? '#38d9c0' : '#ffbe55'}
              strokeWidth={1.3}
            />
            <text
              x={0}
              y={2.4}
              textAnchor="middle"
              fill={subStats.canCompleteMain ? '#38d9c0' : '#ffbe55'}
              fontSize="7.4"
              fontWeight="800"
              className="font-mono-hud pointer-events-none"
            >
              {subStats.completed}/{subStats.total}
            </text>
          </g>
        )}
      </g>
    </g>
  );
};
