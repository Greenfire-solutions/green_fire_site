import { useEffect, useState } from 'react';
import shape from '../data/collective.json';

/* The Greenfire Collective, read from src/data/collective.json (the one home
   for pillars, crafts and gatherings) plus the approved public profiles the
   server keeps (/api/onboard?form=roster). */

export type PillarId = 'arts' | 'tech' | 'health';
export type Pillar = (typeof shape.pillars)[number] & { id: PillarId };
export type Profile = {
  id: string;
  name: string;
  role?: string;
  pillars: string[];
  crafts: string[];
  headline: string;
  bio: string;
  where: string;
  links: { label: string; url: string }[];
  photo: string;
};

export const COLLECTIVE = shape;
export const PILLARS = shape.pillars as Pillar[];
export const LAND = shape.land;
export const pillarById = (id: string) => PILLARS.find((p) => p.id === id);
export const colorOf = (id: string) => pillarById(id)?.color || LAND.color;

/** hex + alpha, for glows and tints drawn from a pillar's colour. */
export function tint(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

let cache: Profile[] | null = null;

/** Founders first, then approved members, newest first. Works with no server (local dev). */
export function useRoster(): { profiles: Profile[]; loading: boolean } {
  const founders = shape.founders as Profile[];
  const [members, setMembers] = useState<Profile[] | null>(cache);
  useEffect(() => {
    if (cache) return;
    let off = false;
    fetch('/api/onboard?form=roster')
      .then((r) => (r.ok && (r.headers.get('content-type') || '').includes('json') ? r.json() : { profiles: [] }))
      .then((j) => {
        cache = Array.isArray(j.profiles) ? (j.profiles as Profile[]) : [];
        if (!off) setMembers(cache);
      })
      .catch(() => !off && setMembers([]));
    return () => {
      off = true;
    };
  }, []);
  const seen = new Set(founders.map((f) => f.id));
  return { profiles: [...founders, ...(members || []).filter((m) => !seen.has(m.id))], loading: members === null };
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
