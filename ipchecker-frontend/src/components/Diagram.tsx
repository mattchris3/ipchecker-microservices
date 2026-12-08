// Live architecture diagram. Nodes and links are laid out by hand on a fixed
// grid; packets are SVG <animateMotion> dots that travel along a link while a
// request is in flight (outbound) and back once it answers (return).
// Faint packets are the proxy's real health checks, which run every 30 seconds.
import { useEffect, useState } from 'react';
import type { Call } from '../lib/api';
import { LANGUAGES, SERVICES, type ServiceKey } from '../lib/services';

export type Health = 'healthy' | 'unhealthy' | 'unknown';

interface Props {
  pending: Set<ServiceKey>;
  /** Services the proxy is health-checking right now. */
  probing: Set<ServiceKey>;
  last: Partial<Record<ServiceKey, Call>>;
  health: Partial<Record<ServiceKey, Health>>;
  /** Bumps on every run, so the browser → gateway → proxy packets replay. */
  pulse: number;
  monitorOk?: boolean;
}

const W = 420;
const H = 318;
const NODE_W = 184;
const NODE_H = 40;
const COL = [14 + NODE_W / 2, W - 14 - NODE_W / 2];
const ROWS = [148, 196, 244, 292];
const BUS_Y = 112;

// Top row: browser → gateway → proxy, left to right.
const TOP_Y = 30;
const BROWSER = { x: 52, w: 84 };
const GATEWAY = { x: 182, w: 118 };
const PROXY = { x: 336, w: 154 };
const MONITOR = { x: PROXY.x, y: 78, w: 92 };

const PLACE: Record<ServiceKey, [number, number]> = {
  validip: [0, 0],
  classifyip: [1, 0],
  infoip: [0, 1],
  badip: [1, 1],
  totalIPs: [0, 2],
  totalEmptyIPs: [1, 2],
  stateful: [0, 3],
};

const C = {
  bg: '#0b0f14',
  node: '#161c25',
  line: '#2a3442',
  text: '#e6edf3',
  muted: '#8592a0',
  probe: '#5b6675',
  accent: '#22d3ee',
  ok: '#34d399',
  bad: '#f87171',
};

/** Proxy → down the bus → out to the column's rail → down → into the node. */
function linkPath(key: ServiceKey) {
  const [col, row] = PLACE[key];
  const y = ROWS[row];
  const rail = col === 0 ? 6 : W - 6;
  const edge = col === 0 ? COL[0] - NODE_W / 2 : COL[1] + NODE_W / 2;
  return `M ${PROXY.x - 30} ${TOP_Y + 18} V ${BUS_Y} H ${rail} V ${y} H ${edge}`;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(m.matches);
    const on = () => setReduced(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return reduced;
}

function Packet({
  path,
  back = false,
  color,
  dur = 0.55,
  loop = false,
  r = 3.5,
}: {
  path: string;
  back?: boolean;
  color: string;
  dur?: number;
  loop?: boolean;
  r?: number;
}) {
  return (
    <circle r={r} fill={color}>
      <animateMotion
        dur={`${dur}s`}
        path={path}
        repeatCount={loop ? 'indefinite' : '1'}
        fill="freeze"
        keyPoints={back ? '1;0' : '0;1'}
        keyTimes="0;1"
        calcMode="linear"
      />
    </circle>
  );
}

function Node({
  x,
  y,
  w,
  title,
  sub,
  status,
  right,
  active,
  tip,
}: {
  x: number;
  y: number;
  w: number;
  title: string;
  sub?: string;
  status?: Health;
  right?: string;
  active?: boolean;
  tip?: string;
}) {
  const dot = status === 'healthy' ? C.ok : status === 'unhealthy' ? C.bad : '#4b5563';
  const h = NODE_H;
  return (
    <g transform={`translate(${x - w / 2} ${y - h / 2})`}>
      {tip && <title>{tip}</title>}
      <rect width={w} height={h} rx={4} fill={C.node} stroke={active ? C.accent : C.line} strokeWidth={active ? 1.5 : 1} style={{ transition: 'stroke 150ms' }} />
      <text x={10} y={sub ? 17 : 24} fontSize={12} fontWeight={600} fill={C.text}>
        {title}
      </text>
      {sub && (
        <text x={10} y={31} fontSize={10} fill={C.muted} fontFamily="'Geist Mono Variable', monospace">
          {sub}
        </text>
      )}
      {status && <circle cx={w - 11} cy={12} r={3.5} fill={dot} />}
      {right && (
        <text x={w - 9} y={32} fontSize={10} textAnchor="end" fill={right === 'failed' ? C.bad : C.ok} fontFamily="'Geist Mono Variable', monospace">
          {right}
        </text>
      )}
    </g>
  );
}

export default function Diagram({ pending, probing, last, health, pulse, monitorOk }: Props) {
  const reduced = useReducedMotion();
  const busy = pending.size > 0;
  const topPath = `M ${BROWSER.x + BROWSER.w / 2} ${TOP_Y} H ${GATEWAY.x - GATEWAY.w / 2}`;
  const topPath2 = `M ${GATEWAY.x + GATEWAY.w / 2} ${TOP_Y} H ${PROXY.x - PROXY.w / 2}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-labelledby="diagram-title diagram-desc">
      <title id="diagram-title">Live architecture</title>
      <desc id="diagram-desc">
        The browser calls the Nginx gateway, which forwards API requests to the reverse proxy. The proxy routes each
        request to one of seven services: two in C#, two in Node.js, one in Python and two in PHP. A monitor checks
        every service through the proxy every five minutes.
      </desc>

      <defs>
        <marker id="arrow" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 0 L6 3 L0 6 z" fill={C.line} />
        </marker>
      </defs>

      {/* Links */}
      <g fill="none" strokeWidth={1.25}>
        <path d={topPath} stroke={busy ? C.accent : C.line} markerEnd="url(#arrow)" />
        <path d={topPath2} stroke={busy ? C.accent : C.line} markerEnd="url(#arrow)" />
        <path d={`M ${MONITOR.x} ${MONITOR.y - NODE_H / 2 + 6} V ${TOP_Y + NODE_H / 2}`} stroke={C.line} strokeDasharray="3 3" />
        {SERVICES.map((s) => (
          <path
            key={s.key}
            d={linkPath(s.key)}
            stroke={pending.has(s.key) ? C.accent : C.line}
            strokeOpacity={pending.has(s.key) ? 0.8 : 1}
            style={{ transition: 'stroke 150ms' }}
          />
        ))}
        {/* stateful ↔ its volume */}
        <path d={`M ${COL[0] + NODE_W / 2} ${ROWS[3]} H ${COL[1] - 58}`} stroke={C.line} strokeDasharray="3 3" />
      </g>

      {/* Top row */}
      <g transform={`translate(${BROWSER.x - BROWSER.w / 2} ${TOP_Y - 16})`}>
        <rect width={BROWSER.w} height={32} rx={4} fill={C.bg} stroke={C.line} />
        <text x={BROWSER.w / 2} y={20} textAnchor="middle" fontSize={11.5} fontWeight={600} fill={C.text}>
          Browser
        </text>
      </g>
      <Node x={GATEWAY.x} y={TOP_Y} w={GATEWAY.w} title="Gateway" sub="nginx · public port" active={busy} tip="Serves the UI and forwards /api to the proxy. The only container with a published port." />
      <Node x={PROXY.x} y={TOP_Y} w={PROXY.w} title="Reverse proxy" sub="revproxy:3000 · Node.js" active={busy} tip="Routes by config.json, fails over between instances, runs health checks." />

      {/* Monitor */}
      <g transform={`translate(${MONITOR.x - MONITOR.w / 2} ${MONITOR.y - 13})`}>
        <title>Calls every service through the proxy every 5 minutes.</title>
        <rect width={MONITOR.w} height={26} rx={4} fill={C.bg} stroke={C.line} strokeDasharray="3 3" />
        <circle cx={10} cy={13} r={3} fill={monitorOk === false ? C.bad : C.ok} />
        <text x={18} y={17} fontSize={10.5} fill={C.muted}>
          Monitor · 5 min
        </text>
      </g>

      <text x={10} y={BUS_Y - 6} fontSize={10} fill={C.muted}>
        Internal Docker network
      </text>

      {/* Services */}
      {SERVICES.map((s) => {
        const [col, row] = PLACE[s.key];
        const call = last[s.key];
        const right = pending.has(s.key) ? '…' : call ? (call.ok ? `${call.upstreamMs ?? call.totalMs}ms` : 'failed') : undefined;
        return (
          <Node
            key={s.key}
            x={COL[col]}
            y={ROWS[row]}
            w={NODE_W}
            title={s.label}
            sub={`${s.host}:${s.port} · ${LANGUAGES[s.language].label.split(' · ')[0]}`}
            status={health[s.key] ?? 'unknown'}
            right={right}
            active={pending.has(s.key)}
            tip={`${s.does} (${LANGUAGES[s.language].label})`}
          />
        );
      })}

      {/* Volume */}
      <g transform={`translate(${COL[1] - 56} ${ROWS[3] - 15})`}>
        <title>The saved-lists Docker volume: saved lists survive restarts.</title>
        <ellipse cx={18} cy={4} rx={18} ry={4} fill={C.bg} stroke={C.line} />
        <path d="M0 4 V 24 A 18 4 0 0 0 36 24 V 4" fill={C.bg} stroke={C.line} />
        <text x={44} y={18} fontSize={10} fill={C.muted}>
          saved-lists
        </text>
      </g>

      {/* Packets */}
      {!reduced && (
        <g>
          {pulse > 0 && (
            <g key={`pulse-${pulse}`}>
              <Packet path={topPath} color={C.accent} dur={0.25} />
              <Packet path={topPath2} color={C.accent} dur={0.25} />
            </g>
          )}
          {SERVICES.map((s) => {
            if (pending.has(s.key)) return <Packet key={`out-${s.key}`} path={linkPath(s.key)} color={C.accent} loop />;
            if (probing.has(s.key)) return <Packet key={`probe-${s.key}`} path={linkPath(s.key)} color={C.probe} r={2.5} dur={0.8} loop />;
            const call = last[s.key];
            return call ? <Packet key={`back-${s.key}-${call.id}`} path={linkPath(s.key)} back color={call.ok ? C.ok : C.bad} /> : null;
          })}
        </g>
      )}

    </svg>
  );
}
