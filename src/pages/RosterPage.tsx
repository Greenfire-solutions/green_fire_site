import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowRight, Search, Sparkles } from 'lucide-react';
import { GROUPS, LAND, PILLARS, pillarById, tint, useRoster, type GroupId, type Profile } from '../lib/collective';
import { ProfileCard, ProfileSheet } from '../components/collective/Profile';
import { JoinWizard } from '../components/collective/JoinWizard';

/* /collective and /collective/arts|tech|health|land: the public roster. Members
   show here only if they chose to be public and Jordan approved them. Filter
   by pillar (the tabs) and by craft (the chips), or search a name. */

export function RosterPage() {
  const { pillar } = useParams();
  const active = pillarById(pillar || '') ? (pillar as GroupId) : null;
  const P = active ? pillarById(active)! : null;
  const { profiles, loading } = useRoster();
  const [craft, setCraft] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Profile | null>(null);
  const color = P?.color || LAND.color;
  const { hash } = useLocation();
  /* "Join with your land" links straight to the form: /collective/land#join */
  useEffect(() => {
    if (hash !== '#join') return;
    const t = window.setTimeout(() => document.getElementById('join')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    return () => window.clearTimeout(t);
  }, [hash, active]);

  const crafts = P ? P.crafts : [];
  const shown = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return profiles.filter((p) =>
      (!active || p.pillars.includes(active)) &&
      (!craft || p.crafts.includes(craft)) &&
      (!qq || `${p.name} ${p.headline} ${p.crafts.join(' ')} ${p.where} ${p.land?.place || ''} ${p.land?.region || ''}`.toLowerCase().includes(qq)));
  }, [profiles, active, craft, q]);

  return (
    <>
      <section className="relative overflow-hidden border-b border-white/5">
        <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 20% 0%, ${tint(color, 0.22)}, transparent 45%)` }} />
        <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-14 sm:px-6 md:pt-20">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color }}>{P ? P.roster_title : 'Arts, Tech, Health and The Land'}</p>
          <h1 className="mt-3 text-5xl font-semibold tracking-tight text-white md:text-6xl">{P ? `${P.name} roster` : 'The Collective'}</h1>
          <p className="mt-4 max-w-2xl text-lg text-stone-300">{P ? P.line : 'Everyone in Greenfire who chose to be seen. Open a card to see their work and how to reach them.'}</p>

          <nav className="mt-8 flex flex-wrap gap-2" aria-label="Pillars">
            <Link to="/collective" onClick={() => setCraft('')} className="rounded-full px-4 py-2 text-sm font-semibold transition-colors" style={!active ? { background: 'white', color: '#0a0a0a' } : { color: '#d6d3d1', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.15)' }}>
              Everyone
            </Link>
            {GROUPS.map((p) => (
              <Link key={p.id} to={`/collective/${p.id}`} onClick={() => setCraft('')} className="rounded-full px-4 py-2 text-sm font-semibold transition-colors" style={active === p.id ? { background: p.color, color: '#0a0a0a' } : { color: p.color, boxShadow: `inset 0 0 0 1px ${tint(p.color, 0.4)}` }}>
                {p.name}
              </Link>
            ))}
          </nav>

          <div className="mt-6 flex flex-col gap-4 md:flex-row md:items-center">
            <label className="relative block md:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={active === 'land' ? 'Search names, places and regions' : 'Search names and crafts'} className="w-full rounded-xl border border-white/10 bg-neutral-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-stone-600 focus:border-white/30 focus:outline-none" />
            </label>
            {crafts.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {crafts.map((c) => (
                  <button key={c} type="button" onClick={() => setCraft(craft === c ? '' : c)} className="rounded-full border px-3 py-1.5 text-xs transition-colors" style={craft === c ? { borderColor: color, background: tint(color, 0.18), color: 'white' } : { borderColor: 'rgba(255,255,255,0.1)', color: '#a8a29e' }}>
                    {c}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="px-4 py-12 sm:px-6 md:py-16">
        <div className="mx-auto max-w-7xl">
          <p className="text-sm text-stone-500">{loading ? 'Loading the roster...' : `${shown.length} ${shown.length === 1 ? 'member' : 'members'} shown`}</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((p) => <ProfileCard key={p.id} p={p} onOpen={setOpen} />)}
            <a href="#join" className="group flex min-h-[240px] flex-col items-center justify-center rounded-3xl border border-dashed p-6 text-center transition-colors" style={{ borderColor: tint(color, 0.35) }}>
              <span className="flex h-14 w-14 items-center justify-center rounded-full transition-transform group-hover:scale-110" style={{ background: tint(color, 0.12), boxShadow: `inset 0 0 0 1px ${tint(color, 0.4)}` }}>
                <Sparkles className="h-6 w-6" style={{ color }} />
              </span>
              <span className="mt-4 text-lg font-semibold text-white">{shown.length ? 'Join this roster' : `Be the first ${P ? `in ${P.name}` : 'here'}`}</span>
              <span className="mt-1 text-sm text-stone-500">Four short steps, free.</span>
            </a>
          </div>
        </div>
      </section>

      <section id="join" className="scroll-mt-24 border-t border-white/5 px-4 py-16 sm:px-6 md:py-20">
        <div className="mx-auto max-w-7xl">
          <h2 className="text-3xl font-semibold text-white md:text-4xl">Join the Collective</h2>
          <p className="mt-3 max-w-2xl text-stone-400">Free. Choose to be seen on the roster or stay private.</p>
          <div className="mt-10"><JoinWizard key={active || 'all'} startPillar={active || undefined} /></div>
          <Link to="/" className="mt-10 inline-flex items-center gap-2 text-sm font-semibold text-stone-400 hover:text-white">How Greenfire fits together <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>

      <ProfileSheet p={open} onClose={() => setOpen(null)} />
    </>
  );
}

/** /join: the wizard on its own. */
export function GuildJoinPage() {
  return (
    <section id="join" className="relative overflow-hidden px-4 py-14 sm:px-6 md:py-20">
      <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 15% 0%, ${tint(PILLARS[0].color, 0.12)}, transparent 40%), radial-gradient(circle at 85% 0%, ${tint(PILLARS[1].color, 0.1)}, transparent 40%)` }} />
      <div className="relative mx-auto max-w-7xl">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-400/80">The Greenfire Collective</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight text-white md:text-6xl">Join artists, builders, healers and land stewards.</h1>
        <p className="mt-4 max-w-2xl text-lg text-stone-300">Free. Four short steps. Pick Arts, Tech, Health or The Land, show what you do, and choose to be seen or stay private.</p>
        <div className="mt-10"><JoinWizard /></div>
      </div>
    </section>
  );
}
