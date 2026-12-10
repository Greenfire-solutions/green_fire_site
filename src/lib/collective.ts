import { useEffect, useState } from 'react';
import shape from '../data/collective.json';

/* The Greenfire Collective, read from src/data/collective.json (the one home
   for pillars, crafts and gatherings) plus the approved public profiles the
   server keeps (/api/onboard?form=roster). */

export type PillarId = 'arts' | 'tech' | 'health';
/** What a person can join and be listed under: the three pillars, plus The Land
    (land owners, stewards, retreat centers, land to share). */
export type GroupId = PillarId | 'land';
export type Pillar = (typeof shape.pillars)[number] & { id: PillarId };
export type Group = { id: GroupId; name: string; color: string; line: string; roster_title: string; crafts: string[] };
/** The land a member brings. Only a region is ever asked for, never an address. */
export type LandInfo = { place?: string; region: string; size?: string; hosts?: string[]; about?: string };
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
  land?: LandInfo;
};

export const COLLECTIVE = shape;
export const PILLARS = shape.pillars as Pillar[];
export const LAND = shape.land;
const LAND_GROUP: Group = { id: 'land', name: LAND.name, color: LAND.color, line: LAND.member_line, roster_title: LAND.roster_title, crafts: LAND.crafts };
export const GROUPS: Group[] = [...(PILLARS as Group[]), LAND_GROUP];
export const pillarById = (id: string): Group | undefined => GROUPS.find((p) => p.id === id);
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
