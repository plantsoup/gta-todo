import { Mission, MissionIconKey } from '../types/mission';

export interface SharedMissionPack {
  senderName: string;
  missions: Array<{
    t: string; // title
    d: string; // description
    r: string | null; // roomId
    x?: number;
    y?: number;
    wl?: { lat: number; lng: number; n?: string }; // worldLocation
    h: 1 | 2 | 3; // hearts
    p: 1 | 2 | 3 | 4; // priority
    i: MissionIconKey; // icon
    due?: string;
    sm?: Array<{ t: string; c?: 1 }>; // sub-missions
  }>;
}

export function encodeMissionPack(senderName: string, missions: Mission[]): string {
  const pack: SharedMissionPack = {
    senderName: senderName || 'Home HQ',
    missions: missions
      .filter((m) => !m.isCompleted)
      .slice(0, 24)
      .map((m) => ({
        t: m.title,
        d: m.description,
        r: m.roomId,
        x: m.x !== undefined ? Math.round(m.x) : undefined,
        y: m.y !== undefined ? Math.round(m.y) : undefined,
        wl: m.worldLocation
          ? {
              lat: Number(m.worldLocation.lat.toFixed(5)),
              lng: Number(m.worldLocation.lng.toFixed(5)),
              n: m.worldLocation.placeName,
            }
          : undefined,
        h: m.hearts,
        p: m.priority,
        i: m.icon,
        due: m.dueString,
        sm:
          m.subMissions && m.subMissions.length > 0
            ? m.subMissions.map((s) => (s.isCompleted ? { t: s.title, c: 1 } : { t: s.title }))
            : undefined,
      })),
  };

  const json = JSON.stringify(pack);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeMissionPack(encoded: string): {
  senderName: string;
  missions: Mission[];
} | null {
  try {
    const pad = encoded.length % 4 ? '='.repeat(4 - (encoded.length % 4)) : '';
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/') + pad;
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const pack = JSON.parse(json) as SharedMissionPack;
    if (!pack || !Array.isArray(pack.missions)) return null;

    const now = new Date().toISOString();
    const missions: Mission[] = pack.missions.map((item, idx) => ({
      id: `shared-${idx}-${Date.now()}`,
      title: item.t,
      description: item.d || '',
      roomId: item.r,
      x: item.x,
      y: item.y,
      worldLocation: item.wl
        ? { lat: item.wl.lat, lng: item.wl.lng, placeName: item.wl.n }
        : null,
      hearts: item.h || 1,
      priority: item.p || 2,
      icon: item.i || 'sparkles',
      labels: item.wl ? ['outside'] : item.r ? [item.r] : [],
      dueString: item.due,
      isCompleted: false,
      createdAt: now,
      subMissions:
        Array.isArray(item.sm) && item.sm.length > 0
          ? item.sm
              .filter((s) => s && typeof s.t === 'string' && s.t.trim())
              .map((s, sIdx) => ({
                id: `shared-${idx}-sub-${sIdx}-${Date.now()}`,
                title: s.t,
                isCompleted: Boolean(s.c),
                completedAt: s.c ? now : undefined,
              }))
          : undefined,
    }));

    return {
      senderName: pack.senderName || 'Home HQ',
      missions,
    };
  } catch {
    return null;
  }
}
