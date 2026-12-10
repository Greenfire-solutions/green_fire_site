import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Flame, Sparkles, Tent, Trees, Wrench, Users } from 'lucide-react';
import offers from '../data/startOffers.json';
import { NAV_GROUPS, ROUTES, isStaticPath } from '../lib/routes';
import { COLLECTIVE, LAND, PILLARS, colorOf, tint, useRoster, type Profile } from '../lib/collective';
import { Constellation } from '../components/collective/Constellation';
import { ProfileCard, ProfileSheet, Avatar } from '../components/collective/Profile';
import { JoinWizard } from '../components/collective/JoinWizard';

/* The home page since 2026-12-10, built from Jordan's sketch: Greenfire is an
   incubator and artisan guild in three pillars, Arts, Tech and Health, meeting
   on The Land, with Media carrying them all. The page's job is to get people
   to join the Collective (the roster, tools and gatherings). Everything the
   site had before is still in the menus; the 2025 AI-first home lives at /hire
   and the original vision at /vision. */

function AnyLink({ to, className, children }: { to: string; className?: string; children: React.ReactNode }) {
  return isStaticPath(to) ? <a href={to} className={className}>{children}</a> : <Link to={to} className={className}>{children}</Link>;
}

export function GuildHomePage() {
  const { profiles } = useRoster();
  const [open, setOpen] = useState<Profile | null>(null);

  return (
    <>
      {/* ——— Hero ——— */}
      <section className="relative overflow-hidden border-b border-white/5">
        <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 12% 10%, ${tint(PILLARS[0].color, 0.16)}, transparent 40%), radial-gradient(circle at 88% 12%, ${tint(PILLARS[1].color, 0.14)}, transparent 40%), radial-gradient(circle at 50% 100%, ${tint(PILLARS[2].color, 0.14)}, transparent 45%)` }} />
        <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-16 sm:px-6 md:pt-24">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-stone-300">
            <Flame className="h-3.5 w-3.5 text-emerald-300" /> {COLLECTIVE.kicker}
          </p>
          <h1 className="mt-6 max-w-5xl text-5xl font-semibold leading-[1.02] tracking-tight text-white md:text-7xl">
            <span style={{ color: PILLARS[0].color }}>Arts</span>, <span style={{ color: PILLARS[1].color }}>Tech</span> and <span style={{ color: PILLARS[2].color }}>Health</span>, on one land.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-stone-300 md:text-xl">
            {COLLECTIVE.tagline} Greenfire is a collective of artists, builders and healers. Join, get seen, get the tools, and gather with us at retreats, hackathons and shows.
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <a href="#join" className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-8 py-4 text-base font-bold text-neutral-950 shadow-[0_0_30px_rgba(52,211,153,0.3)] transition-colors hover:bg-emerald-300">
              Join the Collective <ArrowRight className="h-4 w-4" />
            </a>
            <Link to="/collective" className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-8 py-4 text-base font-semibold text-white transition-colors hover:bg-white/10">
              <Users className="h-4 w-4" /> Meet the Collective
            </Link>
          </div>
        </div>
        <div className="relative mx-auto max-w-7xl px-4 pb-16 sm:px-6">
          <Constellation />
        </div>
      </section>

      {/* ——— The three pillars ——— */}
      <section className="border-b border-white/5 px-4 py-16 sm:px-6 md:py-24">
        <div className="mx-auto max-w-7xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-stone-500">Three pillars</p>
          <h2 className="mt-2 max-w-3xl text-3xl font-semibold text-white md:text-5xl">Find your people.</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {PILLARS.map((p) => {
              const people = profiles.filter((x) => x.pillars.includes(p.id));
              return (
                <Link key={p.id} to={`/collective/${p.id}`} className="group relative flex flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-neutral-950 p-7 transition-all duration-300 hover:-translate-y-1" style={{ boxShadow: `inset 0 1px 0 ${tint(p.color, 0.25)}` }}>
                  <span aria-hidden className="absolute -right-16 -top-16 h-48 w-48 rounded-full opacity-40 blur-3xl transition-opacity duration-500 group-hover:opacity-80" style={{ background: p.color }} />
                  <span className="relative text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: p.color }}>{p.roster_title}</span>
                  <span className="relative mt-3 text-4xl font-semibold text-white">{p.name}</span>
                  <span className="relative mt-3 text-sm leading-relaxed text-stone-400">{p.line}</span>
                  <span className="relative mt-6 flex flex-wrap gap-1.5">
                    {p.crafts.slice(0, 6).map((c) => (
                      <span key={c} className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-stone-300">{c}</span>
                    ))}
                  </span>
                  <span className="relative mt-auto flex items-center justify-between pt-8">
                    <span className="flex -space-x-3">
                      {people.slice(0, 5).map((x) => <Avatar key={x.id} p={x} size={38} />)}
                      {!people.length && <span className="text-xs text-stone-500">Be the first on this roster</span>}
                    </span>
                    <span className="inline-flex items-center gap-1 text-sm font-bold transition-all group-hover:gap-2" style={{ color: p.color }}>
                      Roster <ArrowRight className="h-4 w-4" />
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ——— The roster ——— */}
      <section className="border-b border-white/5 bg-neutral-900/30 px-4 py-16 sm:px-6 md:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-stone-500">Our team</p>
              <h2 className="mt-2 text-3xl font-semibold text-white md:text-5xl">The Collective</h2>
              <p className="mt-3 max-w-xl text-stone-400">Members who chose to be seen. Open a card to see what they make and how to reach them.</p>
            </div>
            <Link to="/collective" className="inline-flex items-center gap-2 text-sm font-bold text-emerald-300 hover:text-emerald-200">See everyone <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {profiles.slice(0, 5).map((p) => <ProfileCard key={p.id} p={p} onOpen={setOpen} />)}
            <a href="#join" className="group flex min-h-[240px] flex-col items-center justify-center rounded-3xl border border-dashed border-white/15 p-6 text-center transition-colors hover:border-emerald-400/50">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10 ring-1 ring-emerald-400/30 transition-transform group-hover:scale-110">
                <Sparkles className="h-6 w-6 text-emerald-300" />
              </span>
              <span className="mt-4 text-lg font-semibold text-white">Your card goes here</span>
              <span className="mt-1 text-sm text-stone-500">Join and choose to be seen.</span>
            </a>
          </div>
        </div>
      </section>

      {/* ——— Gatherings on the land ——— */}
      <section id="gatherings" className="relative scroll-mt-24 overflow-hidden border-b border-white/5 px-4 py-16 sm:px-6 md:py-24">
        <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 0%, ${tint(LAND.color, 0.14)}, transparent 50%)` }} />
        <div className="relative mx-auto max-w-7xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: LAND.color }}>The Land</p>
          <h2 className="mt-2 max-w-3xl text-3xl font-semibold text-white md:text-5xl">Where the pillars meet.</h2>
          <p className="mt-4 max-w-2xl text-stone-400">{LAND.line}</p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {LAND.gatherings.map((g) => (
              <article key={g.name} className="rounded-[1.75rem] border border-white/10 bg-neutral-950/80 p-6">
                <Tent className="h-6 w-6" style={{ color: LAND.color }} />
                <h3 className="mt-4 text-xl font-semibold text-white">{g.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-400">{g.line}</p>
                <div className="mt-5 flex gap-2">
                  {g.pillars.map((id) => (
                    <span key={id} className="h-1.5 flex-1 rounded-full" style={{ background: colorOf(id) }} title={id} />
                  ))}
                </div>
              </article>
            ))}
          </div>
          <div className="mt-8 flex flex-col gap-6 rounded-[2rem] border p-7 md:flex-row md:items-center md:justify-between md:p-9" style={{ borderColor: tint(LAND.color, 0.35), background: `linear-gradient(120deg, ${tint(LAND.color, 0.12)}, transparent 70%)` }}>
            <div className="flex items-start gap-4">
              <Trees className="mt-1 h-8 w-8 shrink-0" style={{ color: LAND.color }} />
              <div>
                <h3 className="text-2xl font-semibold text-white">Have land, or care for some?</h3>
                <p className="mt-2 max-w-2xl text-stone-400">Land owners with land to share, land stewards and managers, retreat centers and farms join the Collective too, and are listed under The Land. Host a retreat, a hackathon or a residency with us.</p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link to="/collective/land" className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/5">The Land roster</Link>
              <Link to="/collective/land#join" className="rounded-xl px-4 py-2.5 text-sm font-bold text-neutral-950" style={{ background: LAND.color }}>Join with your land</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ——— What members get ——— */}
      <section className="border-b border-white/5 px-4 py-16 sm:px-6 md:py-20">
        <div className="mx-auto grid max-w-7xl gap-5 md:grid-cols-3">
          {[
            { icon: Users, t: 'A place on the roster', d: 'A profile people can find, by pillar and by craft. Or stay private, your choice.' },
            { icon: Wrench, t: 'Tools and AI', d: 'Apps, agents and setups from the Greenfire store, and help using them in your own work.' },
            { icon: Tent, t: 'Gatherings', d: 'First word on retreats, hackathons, shows and incubator spots, sorted by your pillar.' },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="rounded-[1.75rem] border border-white/10 bg-neutral-950 p-7">
              <Icon className="h-6 w-6 text-emerald-300" />
              <h3 className="mt-4 text-xl font-semibold text-white">{t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-400">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ——— Join ——— */}
      <section id="join" className="scroll-mt-24 border-b border-white/5 px-4 py-16 sm:px-6 md:py-24">
        <div className="mx-auto max-w-7xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-400/80">Join the Collective</p>
          <h2 className="mt-2 text-3xl font-semibold text-white md:text-5xl">Free to join. Four short steps.</h2>
          <p className="mt-4 max-w-2xl text-stone-400">
            Rather give your time than money? Say so in the form. Want more? The {offers.membership.title} is {offers.membership.price_label}.
          </p>
          <div className="mt-10">
            <JoinWizard />
          </div>
        </div>
      </section>

      {/* ——— AI services, still here ——— */}
      <section className="border-b border-white/5 px-4 py-12 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 rounded-[2rem] border border-orange-400/20 bg-orange-400/[0.04] p-8 md:flex-row md:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-orange-300/80">AI services</p>
            <h2 className="mt-2 text-2xl font-semibold text-white">Need AI built into your business?</h2>
            <p className="mt-2 max-w-xl text-sm text-stone-400">Learn it, have it built, or build it together. Agents, dashboards and your tools hooked up and working.</p>
          </div>
          <Link to={ROUTES.start} className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-orange-400 px-6 py-3.5 text-sm font-bold text-neutral-950 hover:bg-orange-300">
            See the AI services <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* ——— Everything else ——— */}
      <section className="px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-stone-500">Everything in one place</p>
          <h2 className="mt-2 text-3xl font-semibold text-white">Find your way around</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {NAV_GROUPS.map((g) => (
              <div key={g.label} className="rounded-2xl border border-white/10 bg-neutral-950 p-5">
                <h3 className="text-sm font-bold uppercase tracking-widest text-stone-400">{g.label}</h3>
                <ul className="mt-3 space-y-1">
                  {g.items.map((item) => (
                    <li key={item.path + item.label}>
                      <AnyLink to={item.path} className="group block rounded-lg px-2 py-2 hover:bg-white/5">
                        <span className="block text-sm font-semibold text-white group-hover:text-emerald-300">{item.label}</span>
                        {item.note && <span className="block text-xs text-stone-500">{item.note}</span>}
                      </AnyLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ProfileSheet p={open} onClose={() => setOpen(null)} />
    </>
  );
}
