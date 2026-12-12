import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Copy, Download, Eye, EyeOff, Gift, ImagePlus, Lock, Sparkles, Trees } from 'lucide-react';
import { GROUPS, LAND, colorOf, tint, type GroupId, type Profile } from '../../lib/collective';
import { inputClass, textareaClass } from '../ui';
import { ProfileCard } from './Profile';

/* The Collective onboarding (/join). Every person is sorted into Arts, Tech,
   Health or The Land from the first tap, so the roster, the retreats and the events
   can be organised around them. Step four is the choice that matters most:
   public (a profile on the roster, after Jordan approves it) or private (we
   keep their details, nobody else sees them). The card they will get is drawn
   live beside the form as they type.

   The Land (since 2026-12-10, Jordan's ask) is for people who bring land:
   owners with land to share, stewards and managers, retreat centers, farms.
   Picking it adds a few land questions. Only a region is asked for, never an
   address, so a public card can say "Hill Country, Texas" and nothing more.

   Sent to /api/onboard with form=collective (api/_lib/collective.ts). A
   half-finished form is kept in this browser so a reload loses nothing. */

const GIVE = ['Teach a class', 'Perform or show work', 'Build tools', 'Host a gathering', 'Mentor someone', 'Volunteer on the land'];
const STEPS = ['Your pillar', 'What you do', 'About you', 'Your profile'];
const KEY = 'gf-collective-join-v1';

type LandState = { place: string; region: string; size: string; hosts: string[]; about: string };
type State = {
  pillars: GroupId[];
  land: LandState;
  business: boolean;
  crafts: string[];
  name: string; email: string; city: string; state: string; country: string;
  make: string; need: string; give: string[];
  public: boolean | null;
  monthly: boolean;
  display_name: string; headline: string; bio: string;
  links: { label: string; url: string }[];
  photo: string;
};

const EMPTY: State = {
  pillars: [], land: { place: '', region: '', size: '', hosts: [], about: '' }, business: false, crafts: [], name: '', email: '', city: '', state: '', country: '',
  make: '', need: '', give: [], public: null, monthly: false, display_name: '', headline: '', bio: '',
  links: [{ label: 'Website', url: '' }, { label: 'Instagram', url: '' }, { label: 'Music or portfolio', url: '' }],
  photo: '',
};

/** Shrink a chosen photo to a square 480px webp (jpeg where webp is not made) before it leaves the phone. */
function shrink(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.width, img.height);
      const c = document.createElement('canvas');
      c.width = c.height = 480;
      c.getContext('2d')!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 480, 480);
      let url = c.toDataURL('image/webp', 0.85);
      if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', 0.85);
      URL.revokeObjectURL(img.src);
      resolve(url);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

export function JoinWizard({ startPillar }: { startPillar?: GroupId }) {
  const [s, setS] = useState<State>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (saved) {
        const pillars: GroupId[] = startPillar && !saved.pillars?.includes(startPillar) ? [...(saved.pillars || []), startPillar] : saved.pillars || [];
        return { ...EMPTY, ...saved, land: { ...EMPTY.land, ...(saved.land || {}) }, pillars, photo: '' };
      }
    } catch { /* fresh start */ }
    return startPillar ? { ...EMPTY, pillars: [startPillar] } : EMPTY;
  });
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<null | { public: boolean; monthly: boolean; gift: { app: string; title: string; key: string } | null }>(null);
  const [copied, setCopied] = useState(false);

  /* Only what the person actually did is remembered: opening a roster page
     must not save that page's pillar as if they had picked it. */
  const touched = useRef(false);
  useEffect(() => {
    if (!touched.current) return;
    const { photo: _p, ...rest } = s;
    try { localStorage.setItem(KEY, JSON.stringify(rest)); } catch { /* private mode */ }
  }, [s]);

  const set = (patch: Partial<State>) => {
    touched.current = true;
    setS((x) => ({ ...x, ...patch }));
  };
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const shownPillars = GROUPS.filter((p) => s.pillars.includes(p.id));
  const hasLand = s.pillars.includes('land');
  /* Built from the latest state, never this render's copy, so two quick taps
     (a size, then a host) cannot overwrite each other. */
  const setLand = (patch: (l: LandState) => Partial<LandState>) => {
    touched.current = true;
    setS((x) => ({ ...x, land: { ...x.land, ...patch(x.land) } }));
  };
  const preview: Profile = useMemo(() => ({
    id: 'preview',
    name: s.display_name || s.name || 'Your name',
    pillars: s.pillars.length ? s.pillars : ['arts'],
    crafts: s.crafts,
    headline: s.headline || 'One line about what you make.',
    bio: s.bio,
    where: [s.city, s.state, s.country].filter(Boolean).join(', '),
    links: [],
    photo: s.photo,
    land: hasLand && s.land.region.trim() ? { place: s.land.place, region: s.land.region, size: s.land.size, hosts: s.land.hosts } : undefined,
  }), [s, hasLand]);

  const check = (): string => {
    if (step === 0 && !s.pillars.length && !s.business) return 'Pick at least one: Arts, Tech, Health or The Land.';
    if (step === 1 && hasLand && !s.land.region.trim()) return 'Tell us roughly where the land is. A region is enough.';
    if (step === 2) {
      if (!s.name.trim()) return 'Please add your name.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.email.trim())) return 'Please check your email address.';
      if (!s.city.trim() || !s.country.trim()) return 'Please add your city and country.';
    }
    if (step === 3) {
      if (s.public === null) return 'Choose public or private.';
      if (s.public && !s.headline.trim()) return 'Add one line about what you make, for your card.';
    }
    return '';
  };

  const next = async () => {
    const e = check();
    setError(e);
    if (e) return;
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      document.getElementById('join')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setSending(true);
    try {
      const r = await fetch('/api/onboard', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ form: 'collective', ...s, land: hasLand ? s.land : null, links: s.public ? s.links : [], photo: s.public ? s.photo : '' }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || 'That did not go through.');
      localStorage.removeItem(KEY);
      setDone({ public: !!s.public, monthly: !!j.monthly, gift: j.gift && j.gift.key ? j.gift : null });
    } catch (err) {
      setError(`${(err as Error).message} Please try again, or email civilizationexplorer@gmail.com.`);
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <div className="gf-rise mx-auto max-w-xl py-10 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 ring-1 ring-emerald-400/40">
          <Check className="h-7 w-7 text-emerald-300" />
        </span>
        <h3 className="mt-5 text-3xl font-semibold text-white">Welcome to the Collective</h3>
        <p className="mt-3 text-stone-400">
          {done.public
            ? 'Your profile is in. Jordan looks over every new profile before it goes up on the roster, usually within a few days.'
            : 'You are in, and private. Only the Greenfire team sees your details.'}
          {' '}You will hear about gatherings, retreats and tools for {shownPillars.map((p) => p.name).join(', ') || 'members'}.
        </p>
        {done.gift && (
          <div className="mt-8 rounded-2xl border border-emerald-400/40 bg-emerald-500/[0.07] p-6 text-left" data-gift>
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-300"><Gift className="h-4 w-4" /> Your free app</p>
            <p className="mt-2 text-xl font-semibold text-white">{done.gift.title}</p>
            <p className="mt-1 text-sm text-stone-400">Picked for what you told us you do. Your member key opens the download any time, on any computer. We also emailed it to you.</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <code className="rounded-xl border border-white/15 bg-black/40 px-4 py-2.5 font-mono text-base tracking-wider text-white" data-gift-key>{done.gift.key}</code>
              <button
                type="button"
                onClick={() => { navigator.clipboard?.writeText(done.gift?.key || '').then(() => setCopied(true)).catch(() => undefined); }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2.5 text-sm font-semibold text-stone-300 hover:bg-white/5"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy'}
              </button>
              <a href={`/store/account?s=${encodeURIComponent(done.gift.key)}`} className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-bold text-neutral-950 hover:bg-emerald-300">
                <Download className="h-4 w-4" /> Get it now
              </a>
            </div>
          </div>
        )}
        {done.monthly && <p className="mt-4 text-sm text-stone-400">Your first monthly free download is on its way next month.</p>}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/collective" className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">Meet the Collective</Link>
          <Link to="/store" className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">Tools in the store</Link>
          {s.business && <Link to="/start" className="rounded-xl bg-orange-400 px-4 py-2 text-sm font-bold text-neutral-950 hover:bg-orange-300">AI for your business</Link>}
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.25fr_1fr]">
      <div className="rounded-[1.75rem] border border-white/10 bg-neutral-950/80 p-6 md:p-8">
        <ol className="flex gap-2" aria-label="Steps">
          {STEPS.map((t, i) => (
            <li key={t} className="flex-1">
              <span className="block h-1 rounded-full transition-colors duration-500" style={{ background: i <= step ? '#34d399' : 'rgba(255,255,255,0.08)' }} />
              <span className={`mt-2 hidden text-[11px] font-bold uppercase tracking-widest sm:block ${i === step ? 'text-white' : 'text-stone-600'}`}>{t}</span>
            </li>
          ))}
        </ol>

        <div key={step} className="gf-rise mt-8">
          {step === 0 && (
            <>
              <h3 className="text-2xl font-semibold text-white">Where do you fit?</h3>
              <p className="mt-2 text-sm text-stone-400">Pick one or more. This is how we organise the roster, the retreats and the events.</p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {GROUPS.map((p) => {
                  const on = s.pillars.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => set({ pillars: toggle(s.pillars, p.id) })}
                      className="relative overflow-hidden rounded-2xl border p-5 text-left transition-all duration-300"
                      style={{ borderColor: on ? p.color : 'rgba(255,255,255,0.1)', background: on ? tint(p.color, 0.1) : 'rgba(255,255,255,0.02)', boxShadow: on ? `0 0 40px -12px ${p.color}` : 'none' }}
                    >
                      <span className="flex items-center justify-between">
                        <span className="text-xl font-semibold text-white">{p.name}</span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full border" style={{ borderColor: on ? p.color : 'rgba(255,255,255,0.2)', background: on ? p.color : 'transparent' }}>
                          {on && <Check className="h-4 w-4 text-neutral-950" />}
                        </span>
                      </span>
                      <span className="mt-2 block text-xs leading-relaxed text-stone-400">{p.line}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                aria-pressed={s.business}
                onClick={() => set({ business: !s.business })}
                className={`mt-4 flex w-full items-center gap-3 rounded-2xl border px-5 py-4 text-left transition-colors ${s.business ? 'border-orange-300/60 bg-orange-400/10' : 'border-white/10 bg-white/[0.02] hover:border-white/20'}`}
              >
                <Sparkles className="h-5 w-5 shrink-0 text-orange-300" />
                <span>
                  <span className="block text-sm font-semibold text-white">I also want AI working for my business</span>
                  <span className="block text-xs text-stone-500">We will send you the AI services too.</span>
                </span>
              </button>
            </>
          )}

          {step === 1 && (
            <>
              <h3 className="text-2xl font-semibold text-white">What do you do?</h3>
              <p className="mt-2 text-sm text-stone-400">Tap everything that fits. People find each other on the roster by these.</p>
              {[...shownPillars, ...(shownPillars.length ? [] : GROUPS)].map((p) => (
                <div key={p.id} className="mt-6">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: p.color }}>{p.name}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {p.crafts.map((c) => {
                      const on = s.crafts.includes(c);
                      return (
                        <button
                          key={c}
                          type="button"
                          aria-pressed={on}
                          onClick={() => set({ crafts: toggle(s.crafts, c) })}
                          className="rounded-full border px-3.5 py-2 text-sm transition-all duration-200"
                          style={on ? { borderColor: p.color, background: tint(p.color, 0.16), color: 'white' } : { borderColor: 'rgba(255,255,255,0.1)', color: '#d6d3d1' }}
                        >
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {hasLand && (
                <div className="gf-rise mt-8 rounded-2xl border p-5" style={{ borderColor: tint(LAND.color, 0.35), background: tint(LAND.color, 0.05) }}>
                  <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: LAND.color }}><Trees className="h-4 w-4" /> Your land</p>
                  <p className="mt-2 text-sm text-stone-400">So we can plan retreats, hackathons and gatherings with you. We never ask for or show an address.</p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm text-stone-300">Name of the land or place <span className="text-stone-500">(optional)</span>
                      <input className={`${inputClass} mt-1`} placeholder="Cedar Creek Ranch" value={s.land.place} onChange={(e) => setLand(() => ({ place: e.target.value }))} />
                    </label>
                    <label className="block text-sm text-stone-300">Where is it? <span className="text-stone-500">(region only)</span>
                      <input className={`${inputClass} mt-1`} placeholder="Hill Country, Texas" value={s.land.region} onChange={(e) => setLand(() => ({ region: e.target.value }))} />
                    </label>
                  </div>
                  <p className="mt-5 text-sm text-stone-300">About how big?</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {LAND.sizes.map((z) => {
                      const on = s.land.size === z;
                      return (
                        <button key={z} type="button" aria-pressed={on} onClick={() => setLand(() => ({ size: on ? '' : z }))} className="rounded-full border px-3.5 py-2 text-sm transition-colors" style={on ? { borderColor: LAND.color, background: tint(LAND.color, 0.16), color: 'white' } : { borderColor: 'rgba(255,255,255,0.1)', color: '#d6d3d1' }}>
                          {z}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-5 text-sm text-stone-300">What could it host?</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {LAND.hosts.map((h) => {
                      const on = s.land.hosts.includes(h);
                      return (
                        <button key={h} type="button" aria-pressed={on} onClick={() => setLand((l) => ({ hosts: toggle(l.hosts, h) }))} className="rounded-full border px-3.5 py-2 text-sm transition-colors" style={on ? { borderColor: LAND.color, background: tint(LAND.color, 0.16), color: 'white' } : { borderColor: 'rgba(255,255,255,0.1)', color: '#d6d3d1' }}>
                          {h}
                        </button>
                      );
                    })}
                  </div>
                  <label className="mt-5 block text-sm text-stone-300">Tell us about the land <span className="text-stone-500">(optional: water, buildings, kitchen, power, how many people it can hold)</span>
                    <textarea className={`${textareaClass} mt-1`} rows={3} maxLength={1500} value={s.land.about} onChange={(e) => setLand(() => ({ about: e.target.value }))} />
                  </label>
                </div>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <h3 className="text-2xl font-semibold text-white">About you</h3>
              <p className="mt-2 text-sm text-stone-400">This stays with the Greenfire team. Your city puts you on our community map so we can plan gatherings near you.</p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-stone-300">Name
                  <input className={`${inputClass} mt-1`} value={s.name} onChange={(e) => set({ name: e.target.value })} autoComplete="name" />
                </label>
                <label className="block text-sm text-stone-300">Email
                  <input type="email" className={`${inputClass} mt-1`} value={s.email} onChange={(e) => set({ email: e.target.value })} autoComplete="email" />
                </label>
                <label className="block text-sm text-stone-300">City
                  <input className={`${inputClass} mt-1`} value={s.city} onChange={(e) => set({ city: e.target.value })} autoComplete="address-level2" />
                </label>
                <label className="block text-sm text-stone-300">State or region
                  <input className={`${inputClass} mt-1`} value={s.state} onChange={(e) => set({ state: e.target.value })} autoComplete="address-level1" />
                </label>
                <label className="block text-sm text-stone-300 sm:col-span-2">Country
                  <input className={`${inputClass} mt-1`} value={s.country} onChange={(e) => set({ country: e.target.value })} autoComplete="country-name" />
                </label>
              </div>
              <label className="mt-4 block text-sm text-stone-300">What are you making or working on?
                <textarea className={`${textareaClass} mt-1`} rows={3} value={s.make} onChange={(e) => set({ make: e.target.value })} />
              </label>
              <label className="mt-4 block text-sm text-stone-300">What would you love help with?
                <textarea className={`${textareaClass} mt-1`} rows={2} value={s.need} onChange={(e) => set({ need: e.target.value })} />
              </label>
              <p className="mt-5 text-sm text-stone-300">What could you give the Collective? <span className="text-stone-500">(optional)</span></p>
              <div className="mt-2 flex flex-wrap gap-2">
                {GIVE.map((g) => {
                  const on = s.give.includes(g);
                  return (
                    <button key={g} type="button" aria-pressed={on} onClick={() => set({ give: toggle(s.give, g) })} className={`rounded-full border px-3.5 py-2 text-sm transition-colors ${on ? 'border-emerald-400/60 bg-emerald-500/10 text-white' : 'border-white/10 text-stone-300 hover:border-white/25'}`}>
                      {g}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h3 className="text-2xl font-semibold text-white">Be seen, or stay private</h3>
              <p className="mt-2 text-sm text-stone-400">Public members get a profile on the Greenfire roster, so people can find and book them. Private members get everything else and stay off the site.</p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {[
                  { v: true, icon: Eye, t: 'Show me on the roster', d: 'A profile card with your photo, crafts and links.' },
                  { v: false, icon: EyeOff, t: 'Keep me private', d: 'Only the Greenfire team sees your details.' },
                ].map(({ v, icon: Icon, t, d }) => {
                  const on = s.public === v;
                  return (
                    <button key={t} type="button" aria-pressed={on} onClick={() => set({ public: v })} className={`rounded-2xl border p-5 text-left transition-all ${on ? 'border-emerald-400/70 bg-emerald-500/10 shadow-[0_0_40px_-14px_rgba(52,211,153,0.8)]' : 'border-white/10 bg-white/[0.02] hover:border-white/25'}`}>
                      <Icon className={`h-5 w-5 ${on ? 'text-emerald-300' : 'text-stone-400'}`} />
                      <span className="mt-3 block font-semibold text-white">{t}</span>
                      <span className="mt-1 block text-xs text-stone-400">{d}</span>
                    </button>
                  );
                })}
              </div>

              {s.public && (
                <div className="gf-rise mt-6 space-y-4">
                  <div className="flex items-center gap-4">
                    <label className="flex h-20 w-20 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-white/25 bg-white/[0.03] hover:border-white/50">
                      {s.photo ? <img src={s.photo} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-6 w-6 text-stone-400" />}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) set({ photo: await shrink(f).catch(() => '') });
                        }}
                      />
                    </label>
                    <p className="text-sm text-stone-400">Add a photo. A clear face or your work, square works best.</p>
                  </div>
                  <label className="block text-sm text-stone-300">Name on your profile
                    <input className={`${inputClass} mt-1`} placeholder={s.name || 'Your name or artist name'} value={s.display_name} onChange={(e) => set({ display_name: e.target.value })} />
                  </label>
                  <label className="block text-sm text-stone-300">One line about what you make
                    <input className={`${inputClass} mt-1`} maxLength={120} placeholder="Producer and live looper making medicine music." value={s.headline} onChange={(e) => set({ headline: e.target.value })} />
                  </label>
                  <label className="block text-sm text-stone-300">A few lines about you <span className="text-stone-500">(optional)</span>
                    <textarea className={`${textareaClass} mt-1`} rows={3} maxLength={600} value={s.bio} onChange={(e) => set({ bio: e.target.value })} />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {s.links.map((l, i) => (
                      <label key={i} className="block text-sm text-stone-300">{l.label}
                        <input
                          className={`${inputClass} mt-1`}
                          placeholder={i === 1 ? '@yourname' : 'yoursite.com'}
                          value={l.url}
                          onChange={(e) => set({ links: s.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}
              {s.public === false && (
                <p className="gf-rise mt-6 flex items-start gap-2 rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-sm text-stone-400">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" /> You can go public any time later. Just reply to the welcome email.
                </p>
              )}
              <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.02] p-4 hover:border-white/25" data-monthly>
                <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-emerald-400" checked={s.monthly} onChange={(e) => set({ monthly: e.target.checked })} />
                <span>
                  <span className="block font-semibold text-white">Send me a free download every month</span>
                  <span className="mt-1 block text-sm text-stone-400">Once a month Jordan sends one skill, agent or kit, free. Stop any time with one click.</span>
                </span>
              </label>
            </>
          )}
        </div>

        {error && <p className="mt-6 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200" role="alert">{error}</p>}

        <div className="mt-8 flex items-center gap-3">
          {step > 0 && (
            <button type="button" onClick={() => { setError(''); setStep(step - 1); }} className="inline-flex items-center gap-2 rounded-2xl border border-white/10 px-5 py-3.5 text-sm font-semibold text-stone-300 hover:bg-white/5">
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
          )}
          <button type="button" onClick={next} disabled={sending} className="ml-auto inline-flex items-center gap-2 rounded-2xl bg-emerald-400 px-7 py-3.5 text-sm font-bold text-neutral-950 transition-colors hover:bg-emerald-300 disabled:opacity-60">
            {step < STEPS.length - 1 ? <>Continue <ArrowRight className="h-4 w-4" /></> : sending ? 'Joining...' : 'Join the Collective'}
          </button>
        </div>
      </div>

      <aside className="lg:sticky lg:top-28 lg:self-start">
        <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-stone-500">{s.public === false ? 'Private: nobody sees a card' : 'Your card on the roster'}</p>
        <div className={`transition-opacity duration-500 ${s.public === false ? 'opacity-30 grayscale' : ''}`}>
          <ProfileCard p={preview} onOpen={() => undefined} />
        </div>
        <ul className="mt-6 space-y-3 text-sm text-stone-400">
          {['Gatherings, retreats and hackathons near you', 'Tools and AI from the Greenfire store', 'People to build, perform and heal with'].map((t) => (
            <li key={t} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: colorOf(s.pillars[0] || 'tech') }} />{t}</li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
