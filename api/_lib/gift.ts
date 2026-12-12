import crypto from 'crypto';
import { r2GetText, r2Put, secretName } from './r2.js';

/* THE MEMBER KEY (Jordan, 2026-12-12). Everyone who joins the Greenfire
   Collective gets ONE main app free, the one that fits what they signed up for
   (src/data/collective.json `gifts`). They get a key like GF-7KQM-3XPA-9TRD on
   the done screen and in an email. The key works anywhere the store takes a
   checkout key: /store/account?s=<key> shows the app and its download, and
   api/store.ts entitlement() reads it like a paid purchase of that one app.

   Two small files, both at names nobody can guess (the bucket is public):
     collective/gifts/<secretName gift, key>       { app, at }        the key itself
     collective/gifts/<secretName giftmail, email> { key, app, at }   so joining twice
                                                                      gives the same key
   Neither holds anything about the person beyond what the name hides. */

export const GIFT_KEY = /^GF-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Accepts what a person might type: lower case, spaces, no dashes. */
export function normalKey(v: unknown): string {
  const raw = String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = raw.startsWith('GF') ? raw.slice(2) : raw;
  if (body.length !== 12) return String(v ?? '').trim();
  return `GF-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8)}`;
}

const keyPath = (key: string) => `collective/gifts/${secretName('gift', key)}.json`;
const mailPath = (email: string) => `collective/gifts/${secretName('giftmail', email.trim().toLowerCase())}.json`;

function newKey(): string {
  const b = crypto.randomBytes(12);
  const c = [...b].map((x) => ABC[x % ABC.length]).join('');
  return `GF-${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
}

/** The app a key unlocks, or null for a key that was never given. */
export async function readGift(key: string): Promise<{ app: string; at: string } | null> {
  const k = normalKey(key);
  if (!GIFT_KEY.test(k)) return null;
  try {
    const j = JSON.parse((await r2GetText(keyPath(k))) || 'null');
    return j && typeof j.app === 'string' ? { app: j.app, at: String(j.at || '') } : null;
  } catch {
    return null;
  }
}

/** The member's key for this app: the one they already have, or a new one. */
export async function giftFor(email: string, app: string): Promise<string> {
  try {
    const had = JSON.parse((await r2GetText(mailPath(email))) || 'null');
    if (had && had.app === app && GIFT_KEY.test(String(had.key))) return String(had.key);
  } catch {
    /* No earlier key, or one we cannot read: make a fresh one. */
  }
  const key = newKey();
  const at = new Date().toISOString();
  await r2Put(keyPath(key), JSON.stringify({ app, at }), 'application/json');
  await r2Put(mailPath(email), JSON.stringify({ key, app, at }), 'application/json');
  return key;
}

type Gifts = { by_craft?: Record<string, string | string[]>; by_group?: Record<string, string>; business?: string; fallback?: string };
type CatalogApp = { id: string; title?: string; ready?: boolean };

/** The one app for what they picked: the first craft (in the order they
    picked) whose app is ready, then their first group, then business, then
    the fallback. Free apps are skipped: anyone can already have those. */
export function pickGift(g: Gifts | undefined, pillars: string[], crafts: string[], business: boolean, apps: (CatalogApp & { free?: boolean })[]): CatalogApp | null {
  if (!g) return null;
  const ready = new Map(apps.filter((a) => a.ready && !a.free).map((a) => [a.id, a]));
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []).map((id) => ready.get(id)).find(Boolean) || null;
  for (const c of crafts) {
    const hit = first(g.by_craft?.[c]);
    if (hit) return hit;
  }
  for (const p of pillars) {
    const hit = first(g.by_group?.[p]);
    if (hit) return hit;
  }
  return (business ? first(g.business) : null) || first(g.fallback);
}

export async function storeApps(): Promise<(CatalogApp & { free?: boolean })[]> {
  try {
    return (JSON.parse((await r2GetText('store/catalog.json')) || '{}').apps || []) as CatalogApp[];
  } catch {
    return [];
  }
}
