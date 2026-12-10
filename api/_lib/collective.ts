import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import { readFileSync } from 'fs';
import { join } from 'path';
import { writeIntake, writePendingProfile, savePhoto, readRoster, type PublicProfile } from './storage.js';
import { notify } from './notify.js';

/* The Greenfire Collective join form (/join) and the public roster
   (/collective). Served by api/onboard.ts so no new function is needed
   (Vercel Hobby allows 12).

   POST form=collective: the person's answers are sealed as an intake with
   source 'collective', so the operator pulls them into Everyone and the
   community map like any other form. If they chose to be public, a profile
   with only what they chose to show goes to collective/pending/ and waits
   for Jordan's yes in the operator.

   GET form=roster: the approved profiles, cached for a minute. */

type Shape = { pillars: { id: string; crafts: string[] }[] };
function shape(): Shape {
  try {
    return JSON.parse(readFileSync(join(process.cwd(), 'src/data/collective.json'), 'utf8')) as Shape;
  } catch {
    return { pillars: [] };
  }
}

const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
const line = (v: unknown, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const text = (v: unknown, n: number) => String(v ?? '').replace(/\r/g, '').trim().slice(0, n);
const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);

/** A link is kept only if it is a plain https address (or a bare domain, which gets https). */
function cleanUrl(v: unknown): string {
  let u = line(v, 300);
  if (!u) return '';
  if (/^@[\w.]{1,40}$/.test(u)) u = `https://instagram.com/${u.slice(1)}`;
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  try {
    const x = new URL(u);
    return x.protocol === 'https:' || x.protocol === 'http:' ? x.toString() : '';
  } catch {
    return '';
  }
}

export async function rosterJson(res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
  const profiles = await readRoster();
  return res.status(200).json({ profiles });
}

export async function joinCollective(b: Record<string, unknown>, res: VercelResponse, _req?: VercelRequest) {
  const s = shape();
  const name = line(b.name, 120);
  const email = line(b.email, 160).toLowerCase();
  if (!name) return res.status(400).json({ error: 'Please add your name.' });
  if (!EMAIL.test(email)) return res.status(400).json({ error: 'Please check your email address.' });

  const pillarIds = s.pillars.map((p) => p.id);
  const pillars = list(b.pillars).filter((p) => pillarIds.includes(p));
  const allCrafts = s.pillars.flatMap((p) => p.crafts);
  const crafts = [...new Set(list(b.crafts).filter((c) => allCrafts.includes(c)))];
  const business = b.business === true;
  if (!pillars.length && !business) return res.status(400).json({ error: 'Please pick Arts, Tech or Health (or more than one).' });

  const city = line(b.city, 80);
  const state = line(b.state, 80);
  const country = line(b.country, 80);
  if (!city || !country) return res.status(400).json({ error: 'Please add your city and country.' });

  const make = text(b.make, 2000);
  const need = text(b.need, 2000);
  const give = list(b.give).map((x) => line(x, 60)).slice(0, 8);
  const pub = b.public === true;

  const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'member'}-${crypto.randomBytes(4).toString('hex')}`;
  let photo = '';
  let profile: PublicProfile | null = null;

  if (pub) {
    /* The photo arrives already shrunk by the page (a data URL). Anything that
       is not a small jpeg, png or webp is dropped, never stored. */
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(b.photo || ''));
    if (m) {
      const bytes = Buffer.from(m[2], 'base64');
      if (bytes.length > 0 && bytes.length <= 600_000) {
        try { photo = await savePhoto(id, bytes, m[1]); } catch { photo = ''; }
      }
    }
    const links = (Array.isArray(b.links) ? b.links : []).slice(0, 4).map((l) => {
      const o = (l || {}) as Record<string, unknown>;
      return { label: line(o.label, 40), url: cleanUrl(o.url) };
    }).filter((l) => l.url).map((l) => ({ label: l.label || new URL(l.url).hostname.replace(/^www\./, ''), url: l.url }));
    profile = {
      id,
      name: line(b.display_name, 80) || name,
      pillars,
      crafts,
      headline: line(b.headline, 120),
      bio: text(b.bio, 600),
      where: [city, state, country].filter(Boolean).join(', '),
      links,
      photo,
      at: new Date().toISOString(),
    };
  }

  const answers = [
    { id: 'pillars', label: 'Pillars', value: pillars.join(', ') },
    { id: 'crafts', label: 'What I do', value: crafts.join(', ') },
    { id: 'business', label: 'Wants AI help for a business', value: business ? 'Yes' : '' },
    { id: 'city', label: 'City', value: city },
    { id: 'state', label: 'State, province or region', value: state },
    { id: 'country', label: 'Country', value: country },
    { id: 'make', label: 'What I make or do', value: make },
    { id: 'need', label: 'What I would love help with', value: need },
    { id: 'give', label: 'I can give the Collective', value: give.join(', ') },
    { id: 'public', label: 'Show me on the public roster', value: pub ? 'Yes' : 'No, keep me private' },
    { id: 'profile_id', label: 'Roster profile', value: profile ? id : '' },
  ].filter((a) => a.value);

  try {
    await writeIntake({
      at: new Date().toISOString(), name, email, offer: 'collective', phone: line(b.phone, 40),
      business: '', site: '', answers, profile, source: 'collective',
    });
    if (profile) await writePendingProfile(profile);
    await notify(`New Collective member: ${name} (${pillars.join(', ') || 'business'})`, [
      `${name} <${email}>`,
      `Pillars: ${pillars.join(', ') || 'none'}`,
      crafts.length ? `Does: ${crafts.join(', ')}` : '',
      `Lives in: ${[city, state, country].filter(Boolean).join(', ')}`,
      make ? `Makes: ${make.slice(0, 400)}` : '',
      need ? `Wants help with: ${need.slice(0, 400)}` : '',
      give.length ? `Can give: ${give.join(', ')}` : '',
      '',
      pub ? 'They want to be on the public roster. Approve or hide their profile in the operator (Everyone, their card).' : 'They chose to stay private.',
    ].filter((x) => x !== '').join('\n')).catch(() => undefined);
    return res.status(200).json({ ok: true, public: pub, profile_id: profile?.id || '' });
  } catch {
    return res.status(500).json({ error: 'Could not save that just now. Please try again in a minute.' });
  }
}
