/* What the site keeps outside its code: the published content, every lead
   and intake (sealed), and a few settings. All of it in R2 (see r2.ts);
   the function names kept their Blob-era shape so the routes did not move. */
import crypto from 'crypto';
import { r2Configured, r2Put, r2GetText, r2List } from './r2.js';

const CONTENT_KEY = 'site-content.json';

/** True when files can be stored. The name is historical: it means R2 now. */
export function isBlobConfigured(): boolean {
  return r2Configured();
}

export async function writeContentToBlob(json: string): Promise<string> {
  return r2Put(CONTENT_KEY, json, 'application/json');
}

export async function readContentFromBlob(): Promise<string | null> {
  try {
    return await r2GetText(CONTENT_KEY);
  } catch {
    return null;
  }
}

/* ---------------------------------------------------------------- leads
   Somebody who asked for something on /start. Stored one file each under
   `leads/`, ENCRYPTED, because the store serves public addresses and a lead
   is a stranger's name, email and words. The key is derived from the admin
   secret, so only the server (and the admin route behind the password) can
   read one back; an address that leaks is unreadable bytes. */
const LEAD_PREFIX = 'leads/';
function leadKey(): Buffer {
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || '';
  if (!secret) throw new Error('ADMIN_PASSWORD is not configured on the server.');
  return crypto.createHash('sha256').update(`greenfire-leads:${secret}`).digest();
}

/* One sealing for everything a stranger sends: leads/ from /start and
   intakes/ from /onboard. Same key, same format, so one reader opens both. */
async function writeSealed(prefix: string, record: Record<string, unknown>): Promise<void> {
  if (!r2Configured()) throw new Error('File storage is not configured.');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', leadKey() as never, iv as never);
  const body = Buffer.concat([cipher.update(JSON.stringify(record), 'utf8'), cipher.final()] as never[]);
  const sealed = [iv, cipher.getAuthTag(), body].map((b) => b.toString('base64')).join('.');
  const name = `${String(record.at).replace(/[^0-9TZ]/g, '')}-${crypto.randomBytes(6).toString('hex')}.txt`;
  await r2Put(`${prefix}${name}`, sealed, 'text/plain');
}

async function readSealed(prefix: string, limit: number): Promise<Record<string, unknown>[]> {
  if (!r2Configured()) return [];
  const files = (await r2List(prefix, limit)).sort((a, b) => (a.key < b.key ? 1 : -1));
  const key = leadKey();
  const out: Record<string, unknown>[] = [];
  for (const f of files) {
    try {
      const sealed = (await r2GetText(f.key)) || '';
      const [iv, tag, body] = sealed.split('.').map((s) => Buffer.from(s, 'base64'));
      const d = crypto.createDecipheriv('aes-256-gcm', key as never, iv as never);
      d.setAuthTag(tag as never);
      out.push({ ...JSON.parse(Buffer.concat([d.update(body as never), d.final()] as never[]).toString('utf8')), id: f.key });
    } catch {
      /* One unreadable file is skipped, never a reason to lose the rest. */
    }
  }
  return out;
}

export const writeLead = (lead: Record<string, unknown>) => writeSealed(LEAD_PREFIX, lead);
export const readLeads = (limit = 500) => readSealed(LEAD_PREFIX, limit);

/* ------------------------------------------------------------- intakes
   The onboarding form at /onboard: everything Jordan needs before a
   workshop or a session. Sealed exactly like a lead. */
const INTAKE_PREFIX = 'intakes/';
export const writeIntake = (intake: Record<string, unknown>) => writeSealed(INTAKE_PREFIX, intake);
export const readIntakes = (limit = 500) => readSealed(INTAKE_PREFIX, limit);

/* ---------------------------------------------------------- ROOTSIGNAL
   /rootsignal: people who want to playtest the game, and what testers say
   after playing. Sealed like a lead, but in their own folders on purpose:
   the operator pulls leads/ into the client funnel, and a playtester must
   never be followed up as a sales lead. */
const PLAYTESTER_PREFIX = 'rootsignal/playtesters/';
const FEEDBACK_PREFIX = 'rootsignal/feedback/';
export const writePlaytester = (p: Record<string, unknown>) => writeSealed(PLAYTESTER_PREFIX, p);
export const readPlaytesters = (limit = 1000) => readSealed(PLAYTESTER_PREFIX, limit);
export const writeFeedback = (f: Record<string, unknown>) => writeSealed(FEEDBACK_PREFIX, f);
export const readFeedback = (limit = 1000) => readSealed(FEEDBACK_PREFIX, limit);
/** How many have signed up, for the public counter. Counts files only, opens none. */
export async function countPlaytesters(): Promise<number> {
  if (!r2Configured()) return 0;
  return (await r2List(PLAYTESTER_PREFIX, 5000)).length;
}

/* ------------------------------------------------------------ settings
   Small values Jordan changes from the operator without a deploy, such as
   the Beginners Kit download link shown on /activate. Public JSON on
   purpose: everything in here is shown on a public page anyway. */
const SETTINGS_KEY = 'settings/onboarding.json';
export type OnboardSettings = { kit_url?: string; kit_updated_at?: string };

export async function readSettings(): Promise<OnboardSettings> {
  try {
    const t = await r2GetText(SETTINGS_KEY);
    return t ? (JSON.parse(t) as OnboardSettings) : {};
  } catch {
    return {};
  }
}

export async function writeSettings(next: OnboardSettings): Promise<OnboardSettings> {
  if (!r2Configured()) throw new Error('File storage is not configured.');
  const merged = { ...(await readSettings()), ...next };
  await r2Put(SETTINGS_KEY, JSON.stringify(merged), 'application/json');
  return merged;
}

/* ------------------------------------------------------------ audience
   The weekly note's list (operator audience.mjs, 2026-11-08). Three kinds of
   record, sealed like a lead: `free` (took a free app and said yes to the
   note), `join` (clicked the invitation's link), `out` (clicked stop). The
   operator pulls them through /api/store?action=audience and is the only
   reader; the site never decides who is on the list, it only files the yes
   and the no. */
const AUDIENCE_PREFIX = 'audience/';
export const writeAudience = (rec: Record<string, unknown>) => writeSealed(AUDIENCE_PREFIX, rec);
export const readAudience = (limit = 5000) => readSealed(AUDIENCE_PREFIX, limit);

/* ---------------------------------------------------------- collective
   The Greenfire Collective roster (2026-12-10). A member who ticks "show me
   on the roster" gets a public profile, written as plain JSON (only what they
   chose to show, never their email) under collective/pending/. Nothing is on
   the site until Jordan approves it from the operator: approving copies the
   profile into collective/roster.json, the one file /api/onboard?form=roster
   serves. Hiding takes it back out. Their private answers stay sealed in
   intakes/ like every other form. */
export type PublicProfile = {
  id: string; name: string; pillars: string[]; crafts: string[]; headline: string; bio: string;
  where: string; links: { label: string; url: string }[]; photo: string; at: string; offer?: string;
  /** Only for members of The Land: a region, never an address. */
  land?: { place: string; region: string; size: string; hosts: string[] };
};
const ROSTER_KEY = 'collective/roster.json';
const PENDING_PREFIX = 'collective/pending/';

export async function readRoster(): Promise<PublicProfile[]> {
  try {
    const t = await r2GetText(ROSTER_KEY);
    const j = t ? JSON.parse(t) : null;
    return Array.isArray(j?.profiles) ? (j.profiles as PublicProfile[]) : [];
  } catch {
    return [];
  }
}

async function writeRoster(profiles: PublicProfile[]): Promise<void> {
  await r2Put(ROSTER_KEY, JSON.stringify({ updated_at: new Date().toISOString(), profiles }), 'application/json');
}

export async function writePendingProfile(p: PublicProfile): Promise<void> {
  if (!r2Configured()) throw new Error('File storage is not configured.');
  await r2Put(`${PENDING_PREFIX}${p.id}.json`, JSON.stringify(p), 'application/json');
}

export async function savePhoto(id: string, bytes: Buffer, type: string): Promise<string> {
  const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  return r2Put(`collective/photos/${id}.${ext}`, bytes, type, 31536000);
}

/** Everything waiting or shown, for the operator: each pending profile with whether it is live. */
export async function readPending(limit = 500): Promise<(PublicProfile & { live: boolean })[]> {
  if (!r2Configured()) return [];
  const live = new Set((await readRoster()).map((p) => p.id));
  const files = (await r2List(PENDING_PREFIX, limit)).sort((a, b) => (a.key < b.key ? 1 : -1));
  const out: (PublicProfile & { live: boolean })[] = [];
  for (const f of files) {
    try {
      const p = JSON.parse((await r2GetText(f.key)) || 'null') as PublicProfile | null;
      if (p?.id) out.push({ ...p, live: live.has(p.id) });
    } catch {
      /* skip one bad file, keep the rest */
    }
  }
  return out;
}

/** Dismiss a profile for good (spam, a test): off the roster and out of the waiting list. */
export async function dismissProfile(id: string): Promise<void> {
  if (!/^[a-z0-9-]{1,60}$/.test(id)) throw new Error('No profile with that id.');
  await setRosterShown(id, false);
  await r2Put(`${PENDING_PREFIX}${id}.json`, 'null', 'application/json');
}

/** Approve (show) or hide one profile. Approving an edited profile replaces the old copy. */
export async function setRosterShown(id: string, show: boolean): Promise<PublicProfile[]> {
  const roster = (await readRoster()).filter((p) => p.id !== id);
  if (show) {
    const t = await r2GetText(`${PENDING_PREFIX}${id}.json`);
    if (!t) throw new Error('No profile with that id.');
    roster.unshift(JSON.parse(t) as PublicProfile);
  }
  await writeRoster(roster);
  return roster;
}
