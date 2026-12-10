import { useEffect, useRef } from 'react';
import { ExternalLink, MapPin, Trees, X } from 'lucide-react';
import { LAND, colorOf, initials, pillarById, tint, type Profile } from '../../lib/collective';

const landLine = (p: Profile) => (p.land ? [p.land.place, p.land.region, p.land.size].filter(Boolean).join(' · ') : '');

/* A member's card on the roster, and the full profile that opens from it.
   The card follows the pointer with a soft light in the member's pillar
   colours; the ring around the face is made of those colours too. */

function ring(p: Profile): string {
  const cs = (p.pillars.length ? p.pillars : ['land']).map(colorOf);
  return cs.length === 1 ? cs[0] : `conic-gradient(from 210deg, ${[...cs, cs[0]].join(', ')})`;
}

export function Avatar({ p, size = 72 }: { p: Profile; size?: number }) {
  const c = colorOf(p.pillars[0] || 'land');
  return (
    <span className="relative inline-flex shrink-0 rounded-full p-[2px]" style={{ background: ring(p), width: size, height: size }}>
      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-neutral-950">
        {p.photo ? (
          <img src={p.photo} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <span className="font-semibold" style={{ color: c, fontSize: size * 0.34 }}>{initials(p.name)}</span>
        )}
      </span>
    </span>
  );
}

export function ProfileCard({ p, onOpen }: { p: Profile; onOpen: (p: Profile) => void }) {
  const el = useRef<HTMLButtonElement>(null);
  const c = colorOf(p.pillars[0] || 'land');
  const move = (e: React.PointerEvent) => {
    const r = el.current?.getBoundingClientRect();
    if (!r || !el.current) return;
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.current.style.setProperty('--mx', `${x * 100}%`);
    el.current.style.setProperty('--my', `${y * 100}%`);
    el.current.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 5}deg) rotateY(${(x - 0.5) * 7}deg)`;
  };
  const leave = () => {
    if (el.current) el.current.style.transform = '';
  };
  return (
    <button
      ref={el}
      type="button"
      onClick={() => onOpen(p)}
      onPointerMove={move}
      onPointerLeave={leave}
      className="group relative flex h-full w-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-neutral-950/80 p-5 text-left transition-[transform,border-color] duration-300 ease-out hover:border-white/25 focus:outline-none focus-visible:ring-2"
      style={{ ['--glow' as string]: tint(c, 0.22) }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: 'radial-gradient(420px circle at var(--mx,50%) var(--my,0%), var(--glow), transparent 55%)' }}
      />
      <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${tint(c, 0.7)}, transparent)` }} />
      <span className="relative flex items-center gap-4">
        <Avatar p={p} size={68} />
        <span className="min-w-0">
          <span className="block truncate text-lg font-semibold text-white">{p.name}</span>
          {p.role && <span className="block text-[11px] font-bold uppercase tracking-[0.18em]" style={{ color: c }}>{p.role}</span>}
          {p.where && (
            <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-stone-500"><MapPin className="h-3 w-3" />{p.where}</span>
          )}
        </span>
      </span>
      {p.headline && <span className="relative mt-4 block text-sm leading-relaxed text-stone-300">{p.headline}</span>}
      {p.land && (
        <span className="relative mt-3 flex items-start gap-1.5 text-xs" style={{ color: LAND.color }}>
          <Trees className="mt-px h-3.5 w-3.5 shrink-0" /><span className="text-stone-300">{landLine(p)}</span>
        </span>
      )}
      <span className="relative mt-4 flex flex-wrap gap-1.5">
        {p.crafts.slice(0, 4).map((cr) => (
          <span key={cr} className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-stone-300">{cr}</span>
        ))}
        {p.crafts.length > 4 && <span className="px-1 py-1 text-[11px] text-stone-500">+{p.crafts.length - 4}</span>}
      </span>
      <span className="relative mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-5">
        {p.pillars.map((id) => (
          <span key={id} className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest" style={{ color: colorOf(id) }}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: colorOf(id), boxShadow: `0 0 8px ${colorOf(id)}` }} />
            {pillarById(id)?.name}
          </span>
        ))}
        <span className="ml-auto text-xs font-semibold text-stone-500 transition-colors group-hover:text-white">Open profile</span>
      </span>
    </button>
  );
}

export function ProfileSheet({ p, onClose }: { p: Profile | null; onClose: () => void }) {
  useEffect(() => {
    if (!p) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', k);
      document.body.style.overflow = prev;
    };
  }, [p, onClose]);
  if (!p) return null;
  const c = colorOf(p.pillars[0] || 'land');
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={p.name}>
      <button type="button" aria-label="Close" onClick={onClose} className="gf-fade absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <article className="gf-rise relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[2rem] border border-white/10 bg-neutral-950 sm:rounded-[2rem]">
        <div className="relative h-40 overflow-hidden sm:h-48">
          {p.photo ? (
            <img src={p.photo} alt="" className="h-full w-full scale-110 object-cover opacity-50 blur-md" />
          ) : null}
          <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 30% 120%, ${tint(c, 0.55)}, transparent 60%), linear-gradient(to top, #0a0a0a, transparent)` }} />
          <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 rounded-full border border-white/15 bg-black/40 p-2 text-white hover:bg-black/70">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="relative -mt-16 px-6 pb-8 sm:px-8">
          <Avatar p={p} size={112} />
          <h2 className="mt-4 text-3xl font-semibold text-white">{p.name}</h2>
          {p.role && <p className="mt-1 text-xs font-bold uppercase tracking-[0.2em]" style={{ color: c }}>{p.role}</p>}
          {p.headline && <p className="mt-3 text-lg text-stone-300">{p.headline}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {p.pillars.map((id) => (
              <span key={id} className="rounded-full px-3 py-1 text-xs font-bold uppercase tracking-widest" style={{ color: colorOf(id), background: tint(colorOf(id), 0.12), boxShadow: `inset 0 0 0 1px ${tint(colorOf(id), 0.4)}` }}>
                {pillarById(id)?.name}
              </span>
            ))}
            {p.where && <span className="flex items-center gap-1 text-sm text-stone-400"><MapPin className="h-4 w-4" />{p.where}</span>}
          </div>
          {p.bio && <p className="mt-6 whitespace-pre-line leading-relaxed text-stone-300">{p.bio}</p>}
          {p.land && (
            <div className="mt-8 rounded-2xl border p-5" style={{ borderColor: tint(LAND.color, 0.3), background: tint(LAND.color, 0.05) }}>
              <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: LAND.color }}><Trees className="h-4 w-4" /> The land</h3>
              <p className="mt-2 text-lg font-semibold text-white">{p.land.place || p.land.region}</p>
              <p className="text-sm text-stone-400">{[p.land.place ? p.land.region : '', p.land.size].filter(Boolean).join(' · ')}</p>
              {!!p.land.hosts?.length && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="py-1 text-xs text-stone-500">Can host:</span>
                  {p.land.hosts.map((h) => (
                    <span key={h} className="rounded-full px-2.5 py-1 text-xs text-stone-200" style={{ background: tint(LAND.color, 0.12), boxShadow: `inset 0 0 0 1px ${tint(LAND.color, 0.35)}` }}>{h}</span>
                  ))}
                </div>
              )}
            </div>
          )}
          {p.crafts.length > 0 && (
            <>
              <h3 className="mt-8 text-[11px] font-bold uppercase tracking-[0.2em] text-stone-500">What they do</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {p.crafts.map((cr) => (
                  <span key={cr} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-stone-200">{cr}</span>
                ))}
              </div>
            </>
          )}
          {p.links.length > 0 && (
            <div className="mt-8 flex flex-wrap gap-2">
              {p.links.map((l) => (
                <a
                  key={l.url}
                  href={l.url}
                  target={l.url.startsWith('/') ? undefined : '_blank'}
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:border-white/30"
                >
                  {l.label} <ExternalLink className="h-3.5 w-3.5 text-stone-400" />
                </a>
              ))}
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
