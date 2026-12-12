import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import { readFileSync } from 'fs';
import { join } from 'path';
import { writeIntake, writePendingProfile, savePhoto, readRoster, writeAudience, type PublicProfile } from './storage.js';
import { notify, mailTo } from './notify.js';
import { giftFor, pickGift, storeApps } from './gift.js';

/* The Greenfire Collective join form (/join) and the public roster
   (/collective). Served by api/onboard.ts so no new function is needed
   (Vercel Hobby allows 12).

   POST form=collective: the person's answers are sealed as an intake with
   source 'collective', so the operator pulls them into Everyone and the
   community map like any other form. If they chose to be public, a profile
   with only what they chose to show goes to collective/pending/ and waits
   for Jordan's yes in the operator.

   The Land is a fourth group people join (land owners, stewards, retreat
   centers, land to share). Picking it asks where the land is (a region only,
   never an address), its size and what it could host; the region, place name,
   size and hosting go on a public card, the longer note about the land stays
   private in the intake.

   THE GIFT (2026-12-12). Every new member gets one main app free, the one
   that fits what they picked (collective.json `gifts`, see gift.ts). The key
   comes back to the done screen and is emailed to them. If the key cannot be
   made (storage down) they still join: the gift is never a reason to fail.

   THE MONTHLY FREE DOWNLOAD (2026-12-12). A tick on the form, never ticked for
   them: one free skill, agent or kit a month from Jordan. It is filed as an
   audience record of kind 'monthly', which the operator (audience.mjs
   pullSite) keeps on its own list, apart from the weekly note.

   GET form=roster: the approved profiles, cached for a minute. */

type Group = { id: string; crafts: string[] };
type Shape = { pillars: Group[]; land?: Group & { sizes?: string[]; hosts?: string[] }; gifts?: Parameters<typeof pickGift>[0] };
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

  const groups: Group[] = s.land?.crafts ? [...s.pillars, s.land] : s.pillars;
  const pillarIds = groups.map((p) => p.id);
  const pillars = [...new Set(list(b.pillars).filter((p) => pillarIds.includes(p)))];
  const allCrafts = groups.flatMap((p) => p.crafts);
  const crafts = [...new Set(list(b.crafts).filter((c) => allCrafts.includes(c)))];
  const business = b.business === true;
  if (!pillars.length && !business) return res.status(400).json({ error: 'Please pick Arts, Tech, Health or The Land (or more than one).' });

  let land: { place: string; region: string; size: string; hosts: string[]; about: string } | null = null;
  if (pillars.includes('land')) {
    const l = (b.land || {}) as Record<string, unknown>;
    const sizes = s.land?.sizes || [];
    const hostList = s.land?.hosts || [];
    land = {
      place: line(l.place, 100),
      region: line(l.region, 100),
      size: sizes.includes(String(l.size)) ? String(l.size) : '',
      hosts: [...new Set(list(l.hosts).filter((h) => hostList.includes(h)))],
      about: text(l.about, 1500),
    };
    if (!land.region) return res.status(400).json({ error: 'Please tell us roughly where the land is. A region is enough.' });
  }

  const city = line(b.city, 80);
  const state = line(b.state, 80);
  const country = line(b.country, 80);
  if (!city || !country) return res.status(400).json({ error: 'Please add your city and country.' });

  const make = text(b.make, 2000);
  const need = text(b.need, 2000);
  const give = list(b.give).map((x) => line(x, 60)).slice(0, 8);
  const pub = b.public === true;
  const monthly = b.monthly === true;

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
      ...(land ? { land: { place: land.place, region: land.region, size: land.size, hosts: land.hosts } } : {}),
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
    { id: 'land_place', label: 'Name of the land', value: land?.place || '' },
    { id: 'land_region', label: 'Where the land is', value: land?.region || '' },
    { id: 'land_size', label: 'Size of the land', value: land?.size || '' },
    { id: 'land_hosts', label: 'The land could host', value: land?.hosts.join(', ') || '' },
    { id: 'land_about', label: 'About the land', value: land?.about || '' },
    { id: 'public', label: 'Show me on the public roster', value: pub ? 'Yes' : 'No, keep me private' },
    { id: 'profile_id', label: 'Roster profile', value: profile ? id : '' },
    { id: 'monthly', label: 'Monthly free download', value: monthly ? 'Yes' : '' },
  ].filter((a) => a.value);

  try {
    await writeIntake({
      at: new Date().toISOString(), name, email, offer: 'collective', phone: line(b.phone, 40),
      business: '', site: '', answers, profile, source: 'collective',
    });
    if (profile) await writePendingProfile(profile);

    let gift: { app: string; title: string; key: string } | null = null;
    try {
      const app = pickGift(s.gifts, pillars, crafts, business, await storeApps());
      if (app) gift = { app: app.id, title: app.title || app.id, key: await giftFor(email, app.id) };
    } catch {
      gift = null;
    }
    if (monthly) {
      await writeAudience({ at: new Date().toISOString(), kind: 'monthly', email, name, pillars: pillars.join(', '), source: 'collective' }).catch(() => undefined);
    }
    const first = name.split(/\s+/)[0];
    if (gift) {
      const link = `https://greenfire.earth/store/account?s=${encodeURIComponent(gift.key)}`;
      await mailTo(email, `Your free app from the Greenfire Collective: ${gift.title}`, [
        `Hi ${first},`,
        '',
        `Welcome to the Collective. Your free app is ${gift.title}, picked for what you told us you do.`,
        '',
        `Your member key: ${gift.key}`,
        `Download it here: ${link}`,
        '',
        'Keep this email. The key opens your download any time, on any computer.',
        monthly ? 'You also get one free download a month from me: a skill, an agent or a kit. Every one has a one click stop.' : '',
        '',
        'Jordan',
        'Greenfire',
      ].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n')).catch(() => false);
    }
    await notify(`New Collective member: ${name} (${pillars.join(', ') || 'business'})`, [
      `${name} <${email}>`,
      `Pillars: ${pillars.join(', ') || 'none'}`,
      crafts.length ? `Does: ${crafts.join(', ')}` : '',
      `Lives in: ${[city, state, country].filter(Boolean).join(', ')}`,
      make ? `Makes: ${make.slice(0, 400)}` : '',
      need ? `Wants help with: ${need.slice(0, 400)}` : '',
      give.length ? `Can give: ${give.join(', ')}` : '',
      land ? `Land: ${[land.place, land.region, land.size].filter(Boolean).join(', ')}${land.hosts.length ? `; could host ${land.hosts.join(', ')}` : ''}` : '',
      land?.about ? `About the land: ${land.about.slice(0, 600)}` : '',
      '',
      gift ? `Free app: ${gift.title} (key ${gift.key}, emailed to them)` : 'Free app: none (the store could not be read, so no key was made).',
      monthly ? 'Monthly free download: yes' : 'Monthly free download: no',
      pub ? 'They want to be on the public roster. Approve or hide their profile in the operator (Everyone, their card).' : 'They chose to stay private.',
    ].filter((x) => x !== '').join('\n')).catch(() => undefined);
    return res.status(200).json({ ok: true, public: pub, profile_id: profile?.id || '', gift, monthly });
  } catch {
    return res.status(500).json({ error: 'Could not save that just now. Please try again in a minute.' });
  }
}
