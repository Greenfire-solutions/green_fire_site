import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { LAND, PILLARS, tint, type PillarId } from '../../lib/collective';

/* Jordan's sketch as a living map: Arts, Tech and Health around The Land
   (Media is part of Arts since 2026-12-10). Light runs along the lines into the centre. Pointing at a
   pillar (or waiting: it turns by itself) opens its crafts beside the map. The Land's panel leads to its
   own roster (land owners, stewards, retreat centers). */

const W = 1000;
const H = 820;
const CX = 500;
const CY = 440;
const POS: Record<PillarId, { x: number; y: number }> = {
  arts: { x: 250, y: 205 },
  tech: { x: 750, y: 205 },
  health: { x: 500, y: 715 },
};

type Focus = PillarId | 'land';

function satellites(id: PillarId, n: number) {
  const p = POS[id];
  const out = Math.atan2(p.y - CY, p.x - CX);
  const spread = Math.min(Math.PI * 1.15, 0.24 * n);
  return Array.from({ length: n }, (_, i) => {
    const a = out - spread / 2 + (spread * i) / Math.max(1, n - 1);
    return { x: p.x + Math.cos(a) * 128, y: p.y + Math.sin(a) * 128 };
  });
}

export function Constellation() {
  const [focus, setFocus] = useState<Focus>('arts');
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (held || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const order: Focus[] = ['arts', 'tech', 'health', 'land'];
    const t = window.setInterval(() => setFocus((f) => order[(order.indexOf(f) + 1) % order.length]), 4200);
    return () => window.clearInterval(t);
  }, [held]);

  const pick = (f: Focus) => {
    setHeld(true);
    setFocus(f);
  };

  const active = PILLARS.find((p) => p.id === focus);
  const panel =
    focus === 'land'
      ? { name: LAND.name, color: LAND.color, line: `${LAND.line} Land owners, stewards and retreat centers join here too.`, chips: LAND.gatherings.map((g) => g.name), to: '/collective/land', cta: 'Meet the land and its stewards' }
      : { name: active!.name, color: active!.color, line: active!.line, chips: active!.crafts, to: `/collective/${active!.id}`, cta: `Meet the ${active!.name} roster` };

  return (
    <div className="grid items-center gap-8 lg:grid-cols-[1.35fr_1fr]">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full select-none" role="img" aria-label="Arts, Tech and Health around The Land" onMouseLeave={() => setHeld(false)}>
        <defs>
          <radialGradient id="gf-core" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={LAND.color} stopOpacity="0.55" />
            <stop offset="70%" stopColor={LAND.color} stopOpacity="0.08" />
            <stop offset="100%" stopColor={LAND.color} stopOpacity="0" />
          </radialGradient>
          {PILLARS.map((p) => (
            <radialGradient key={p.id} id={`gf-node-${p.id}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={p.color} stopOpacity="0.5" />
              <stop offset="100%" stopColor={p.color} stopOpacity="0" />
            </radialGradient>
          ))}
          <filter id="gf-soft" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>

        {/* the triangle between the pillars */}
        <path d={`M ${POS.arts.x} ${POS.arts.y} L ${POS.tech.x} ${POS.tech.y} L ${POS.health.x} ${POS.health.y} Z`} fill="none" stroke="white" strokeOpacity="0.06" strokeWidth="1" />

        {/* each pillar feeds the land, with light running in */}
        {PILLARS.map((p) => {
          const on = focus === p.id || focus === 'land';
          const d = `M ${POS[p.id].x} ${POS[p.id].y} L ${CX} ${CY}`;
          return (
            <g key={`l-${p.id}`}>
              <path d={d} stroke={p.color} strokeOpacity={on ? 0.55 : 0.18} strokeWidth={on ? 2 : 1.2} className="transition-all duration-500" />
              <circle r="3.5" fill={p.color} className="gf-pulse" style={{ offsetPath: `path("${d}")`, opacity: on ? 1 : 0.5 } as React.CSSProperties} />
              <circle r="2.5" fill={p.color} className="gf-pulse gf-pulse-late" style={{ offsetPath: `path("${d}")`, opacity: on ? 0.8 : 0.35 } as React.CSSProperties} />
            </g>
          );
        })}

        {/* crafts fanned out around the pillar in focus */}
        {PILLARS.map((p) => {
          const sats = satellites(p.id, p.crafts.length);
          const on = focus === p.id;
          return (
            <g key={`s-${p.id}`} style={{ opacity: on ? 1 : 0, transition: 'opacity 500ms ease' }} aria-hidden>
              {sats.map((s, i) => (
                <g key={i}>
                  <line x1={POS[p.id].x} y1={POS[p.id].y} x2={s.x} y2={s.y} stroke={p.color} strokeOpacity="0.25" />
                  <circle cx={s.x} cy={s.y} r="5" fill={p.color} style={{ transformOrigin: `${s.x}px ${s.y}px`, transform: on ? 'scale(1)' : 'scale(0.2)', transition: `transform 500ms cubic-bezier(.2,.8,.2,1) ${i * 30}ms` }} />
                </g>
              ))}
            </g>
          );
        })}

        {/* The Land, at the centre */}
        <g className="cursor-pointer" onMouseEnter={() => pick('land')} onClick={() => pick('land')}>
          <circle cx={CX} cy={CY} r="170" fill="url(#gf-core)" className="gf-breathe" />
          <circle cx={CX} cy={CY} r="96" fill="#07110d" stroke={LAND.color} strokeOpacity={focus === 'land' ? 0.9 : 0.5} strokeWidth="2" />
          <circle cx={CX} cy={CY} r="112" fill="none" stroke={LAND.color} strokeOpacity="0.25" strokeDasharray="1 7" strokeLinecap="round" className="gf-spin" />
          <text x={CX} y={CY - 18} textAnchor="middle" fontSize="11" fontWeight="700" letterSpacing="3" fill={LAND.color} fillOpacity="0.8">THE</text>
          <text x={CX} y={CY + 12} textAnchor="middle" fontSize="30" fontWeight="600" fill="white">Land</text>
          <text x={CX} y={CY + 36} textAnchor="middle" fontSize="11" fill="white" fillOpacity="0.5">collective · retreats</text>
        </g>

        {/* the three pillars */}
        {PILLARS.map((p) => {
          const on = focus === p.id;
          const { x, y } = POS[p.id];
          return (
            <Link key={p.id} to={`/collective/${p.id}`} aria-label={`${p.name}: meet the roster`}>
              <g className="cursor-pointer" onMouseEnter={() => pick(p.id)} onFocus={() => pick(p.id)}>
                <circle cx={x} cy={y} r={on ? 120 : 90} fill={`url(#gf-node-${p.id})`} className="transition-all duration-700" />
                <circle cx={x} cy={y} r={on ? 66 : 58} fill="#0a0a0a" stroke={p.color} strokeWidth={on ? 2.5 : 1.5} className="transition-all duration-500" />
                <circle cx={x} cy={y} r={on ? 66 : 58} fill="none" stroke={p.color} strokeOpacity="0.6" filter="url(#gf-soft)" style={{ opacity: on ? 1 : 0 }} className="transition-opacity duration-500" />
                <text x={x} y={y + 9} textAnchor="middle" fontSize="27" fontWeight="600" fill="white">{p.name}</text>
                <text x={x} y={y + 30} textAnchor="middle" fontSize="10" fontWeight="700" letterSpacing="2" fill={p.color}>{p.crafts.length} CRAFTS</text>
              </g>
            </Link>
          );
        })}
      </svg>

      <div key={focus} className="gf-rise rounded-[1.75rem] border border-white/10 bg-neutral-950/70 p-6 backdrop-blur md:p-8" style={{ boxShadow: `0 0 60px -20px ${tint(panel.color, 0.5)}` }}>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Parts of the collective">
          {(['arts', 'tech', 'health', 'land'] as Focus[]).map((f) => {
            const c = f === 'land' ? LAND.color : PILLARS.find((p) => p.id === f)!.color;
            const label = f === 'land' ? 'The Land' : PILLARS.find((p) => p.id === f)!.name;
            return (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={focus === f}
                onClick={() => pick(f)}
                className="rounded-full px-3 py-1 text-xs font-bold uppercase tracking-widest transition-colors"
                style={focus === f ? { color: '#0a0a0a', background: c } : { color: c, boxShadow: `inset 0 0 0 1px ${tint(c, 0.35)}` }}
              >
                {label}
              </button>
            );
          })}
        </div>
        <h3 className="mt-6 text-4xl font-semibold text-white">{panel.name}</h3>
        <p className="mt-3 text-stone-300">{panel.line}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {panel.chips.map((c, i) => (
            <span key={c} className="gf-chip rounded-full border px-3 py-1.5 text-sm text-stone-200" style={{ borderColor: tint(panel.color, 0.3), background: tint(panel.color, 0.06), animationDelay: `${i * 35}ms` }}>
              {c}
            </span>
          ))}
        </div>
        {panel.to.startsWith('#') ? (
          <a href={panel.to} className="mt-8 inline-flex items-center gap-2 text-sm font-bold" style={{ color: panel.color }}>
            {panel.cta} <ArrowRight className="h-4 w-4" />
          </a>
        ) : (
          <Link to={panel.to} className="mt-8 inline-flex items-center gap-2 text-sm font-bold" style={{ color: panel.color }}>
            {panel.cta} <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </div>
  );
}
