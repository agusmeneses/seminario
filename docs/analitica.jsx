import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  AreaChart,
  BarChart,
  PieChart,
  Bar,
  Line,
  Area,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  LabelList,
} from "recharts";
import {
  LayoutDashboard,
  Wrench,
  ClipboardList,
  Repeat,
  User,
  Briefcase,
  Boxes,
  Monitor,
  Layers,
  MapPin,
  Truck,
  Building,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Timer,
  Hourglass,
  CheckCircle2,
  Ticket,
  Gauge,
  Clock,
  ShieldAlert,
  Download,
  TrendingUp,
  TrendingDown,
  Lightbulb,
  AlertTriangle,
  Activity,
} from "lucide-react";

/* =====================================================================
   Tokens de diseño (los mismos del resto de Prisma)
   ===================================================================== */
const C = {
  bg: "#041012",
  bgPanel: "#081b1d",
  bgField: "#0a2225",
  line: "#124549",
  accent: "#256c66",
  accentLight: "#4fa89f",
  accentSoft: "rgba(37,108,102,0.18)",
  white: "#ffffff",
  ice: "#e9f3f2",
  mutedStrong: "rgba(255,255,255,0.72)",
  muted: "rgba(255,255,255,0.46)",
  faint: "rgba(255,255,255,0.28)",
  warm: "#c9754f",
  warmSoft: "rgba(201,117,79,0.16)",
};
const FONT = "'Chillax','Inter',sans-serif";
const FONT_MONO = "'JetBrains Mono', monospace";

const META_RESOLUCION_DIAS = 5; // meta de resolución de OR (editable)

const fmt = (n, d = 0) =>
  Number(n).toLocaleString("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d });

/* =====================================================================
   Datos de ejemplo — reemplazar por la respuesta real del backend
   Cada mes: tickets creados, OR finalizadas, días promedio de resolución,
   horas promedio por tarea y tareas completadas por técnicos / externas.
   ===================================================================== */
const MESES = [
  { mes: "Nov", tickets: 22, orFin: 18, resol: 6.4, ejec: 5.1, tec: 31, ext: 11 },
  { mes: "Dic", tickets: 18, orFin: 20, resol: 6.1, ejec: 4.9, tec: 34, ext: 9 },
  { mes: "Ene", tickets: 15, orFin: 14, resol: 6.8, ejec: 5.4, tec: 24, ext: 12 },
  { mes: "Feb", tickets: 19, orFin: 17, resol: 6.5, ejec: 5.2, tec: 29, ext: 13 },
  { mes: "Mar", tickets: 26, orFin: 22, resol: 6.0, ejec: 4.8, tec: 38, ext: 12 },
  { mes: "Abr", tickets: 28, orFin: 25, resol: 5.7, ejec: 4.6, tec: 42, ext: 12 },
  { mes: "May", tickets: 31, orFin: 27, resol: 5.5, ejec: 4.5, tec: 47, ext: 11 },
  { mes: "Jun", tickets: 29, orFin: 30, resol: 5.2, ejec: 4.3, tec: 50, ext: 10 },
  { mes: "Jul", tickets: 24, orFin: 28, resol: 5.0, ejec: 4.2, tec: 46, ext: 9 },
  { mes: "Ago", tickets: 33, orFin: 29, resol: 4.9, ejec: 4.1, tec: 49, ext: 11 },
  { mes: "Sep", tickets: 36, orFin: 31, resol: 4.6, ejec: 4.0, tec: 54, ext: 10 },
  { mes: "Oct", tickets: 30, orFin: 21, resol: 4.4, ejec: 3.9, tec: 40, ext: 9, parcial: true },
];

// Especialidad: participación en la carga y horas base por tarea
const ESPECIALIDADES = [
  { nombre: "Reparación de Hardware", share: 0.27, horas: 4.8 },
  { nombre: "Redes y Conectividad", share: 0.21, horas: 4.2 },
  { nombre: "Soporte de Software", share: 0.19, horas: 3.1 },
  { nombre: "Electrónica y Microelectrónica", share: 0.12, horas: 7.4 },
  { nombre: "Mantenimiento Preventivo", share: 0.21, horas: 3.9 },
];

// Fallas por equipo (base 12 meses)
const EQUIPOS_FALLAS = [
  { nombre: "Servidor de red 1", tipo: "Equipamiento de Red", fallas: 11 },
  { nombre: "PC Administración 01", tipo: "PC de Escritorio", fallas: 9 },
  { nombre: "Notebook de fer", tipo: "Notebook", fallas: 8 },
  { nombre: "Router 12", tipo: "Equipamiento de Red", fallas: 7 },
  { nombre: "PC 45", tipo: "PC de Escritorio", fallas: 6 },
  { nombre: "Aire acondicionado — Servidores", tipo: "Climatización", fallas: 6 },
  { nombre: "Impresora HP LaserJet", tipo: "Impresoras", fallas: 4 },
];

// Fallas genéricas (base 12 meses)
const FALLAS = [
  { nombre: "Sobrecalentamiento / Alta temperatura", short: "Sobrecalent.", n: 34 },
  { nombre: "Falta de arranque / No enciende", short: "No enciende", n: 29 },
  { nombre: "Pérdida de rendimiento / Capacidad reducida", short: "Rendimiento", n: 22 },
  { nombre: "Falla de aislamiento / Cortocircuito", short: "Aislamiento", n: 15 },
  { nombre: "Desgaste / Holgura", short: "Desgaste", n: 12 },
  { nombre: "Fuga / Pérdida de fluido", short: "Fuga", n: 9 },
  { nombre: "Vibración excesiva", short: "Vibración", n: 7 },
  { nombre: "Atasco / Bloqueo mecánico", short: "Atasco", n: 5 },
];

const PALETA_ESPECIALIDAD = ["#4fa89f", "#8fc2bb", "#256c66", "#e9f3f2", "#2f7770"];

/* =====================================================================
   Hooks de animación (sin dependencias; en producción se puede usar `motion`)
   ===================================================================== */
function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(mq.matches);
    const h = (e) => setReduce(e.matches);
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, []);
  return reduce;
}

function useCountUp(target, reduce, duration = 900) {
  const [val, setVal] = useState(reduce ? target : 0);
  const prev = useRef(reduce ? target : 0);
  useEffect(() => {
    if (reduce) {
      setVal(target);
      prev.current = target;
      return;
    }
    const from = prev.current;
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = from + (target - from) * eased;
      setVal(v);
      prev.current = v;
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, reduce, duration]);
  return val;
}

/* =====================================================================
   Logo + Sidebar (estructura real de la app + Analítica como primer ítem)
   ===================================================================== */
function PrismaLogo({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ flexShrink: 0 }}>
      <defs>
        <linearGradient id="lt" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#4fa89f" stopOpacity="0.75" />
        </linearGradient>
        <linearGradient id="ll" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#256c66" />
          <stop offset="100%" stopColor="#03080a" />
        </linearGradient>
        <linearGradient id="lr" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4fa89f" />
          <stop offset="100%" stopColor="#124549" />
        </linearGradient>
      </defs>
      <polygon points="50,6 84,26 50,46 16,26" fill="url(#lt)" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="1.5" />
      <polygon points="16,26 50,46 50,94 16,74" fill="url(#ll)" stroke="#ffffff" strokeOpacity="0.15" strokeWidth="1.5" />
      <polygon points="84,26 50,46 50,94 84,74" fill="url(#lr)" stroke="#ffffff" strokeOpacity="0.15" strokeWidth="1.5" />
    </svg>
  );
}

const NAV = [
  { type: "single", label: "Analítica", icon: LayoutDashboard, key: "analitica" },
  {
    type: "group", label: "Mantenimientos", icon: Wrench, key: "mantenimientos",
    items: [
      { label: "Órdenes de reparación", icon: Wrench, key: "ordenes" },
      { label: "Tickets", icon: Ticket, key: "tickets" },
      { label: "Planes preventivos", icon: Repeat, key: "planes" },
    ],
  },
  {
    type: "group", label: "Usuarios", icon: User, key: "usuarios",
    items: [
      { label: "Administradores", icon: User, key: "administradores" },
      { label: "Técnicos", icon: Wrench, key: "tecnicos" },
      { label: "Usuarios autorizados", icon: User, key: "autorizados" },
      { label: "Especialidades", icon: Briefcase, key: "especialidades" },
    ],
  },
  {
    type: "group", label: "Inventario", icon: Boxes, key: "inventario",
    items: [
      { label: "Equipos", icon: Monitor, key: "equipos" },
      { label: "Tipos de equipos", icon: Layers, key: "tipos" },
      { label: "Ubicaciones", icon: MapPin, key: "ubicaciones" },
      { label: "Proveedores", icon: Truck, key: "proveedores" },
    ],
  },
  { type: "single", label: "Empresas externas", icon: Building, key: "empresas" },
  {
    type: "group", label: "Plantillas", icon: Layers, key: "plantillas",
    items: [
      { label: "Fallas genéricas", icon: AlertTriangle, key: "fallas" },
      { label: "Tareas genéricas", icon: ClipboardList, key: "tareasgenericas" },
    ],
  },
];

function Sidebar({ activeKey }) {
  const [open, setOpen] = useState(() => {
    const g = {};
    NAV.forEach((n) => {
      if (n.type === "group") g[n.key] = n.items.some((i) => i.key === activeKey);
    });
    return g;
  });
  const toggle = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));

  return (
    <aside className="side" style={{ width: 240, flexShrink: 0, borderRight: `1px solid ${C.line}`, background: `linear-gradient(180deg, ${C.bgPanel}, ${C.bg})`, padding: "20px 14px", display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 8px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <PrismaLogo size={24} />
          <span style={{ fontFamily: FONT, fontWeight: 400, fontSize: 17 }}>prisma</span>
        </div>
        <ChevronLeft size={15} color={C.muted} />
      </div>

      <nav style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {NAV.map((n) => {
          if (n.type === "single") {
            const active = n.key === activeKey;
            return (
              <div key={n.key} className="nav-item" style={{ display: "flex", alignItems: "center", gap: 11, padding: "9px 11px", borderRadius: 6, fontSize: 13.5, color: active ? C.white : C.muted, background: active ? C.accentSoft : "transparent", borderLeft: active ? `2px solid ${C.accent}` : "2px solid transparent" }}>
                <n.icon size={15} strokeWidth={1.8} />
                {n.label}
              </div>
            );
          }
          const isOpen = open[n.key];
          return (
            <div key={n.key}>
              <div className="nav-item" onClick={() => toggle(n.key)} style={{ display: "flex", alignItems: "center", gap: 11, padding: "9px 11px", borderRadius: 6, fontSize: 12, color: C.faint, letterSpacing: 0.6, fontFamily: FONT_MONO, textTransform: "uppercase" }}>
                <n.icon size={13} strokeWidth={1.8} />
                {n.label}
                <ChevronDown size={12} style={{ marginLeft: "auto", transform: isOpen ? "rotate(0deg)" : "rotate(-90deg)", transition: "transform .15s ease" }} />
              </div>
              {isOpen && (
                <div style={{ display: "flex", flexDirection: "column", gap: 1, marginTop: 2 }}>
                  {n.items.map((it) => {
                    const active = it.key === activeKey;
                    return (
                      <div key={it.key} className="nav-item" style={{ display: "flex", alignItems: "center", gap: 11, padding: "9px 11px 9px 24px", borderRadius: 6, fontSize: 13.5, color: active ? C.white : C.muted, background: active ? C.accentSoft : "transparent", borderLeft: active ? `2px solid ${C.accent}` : "2px solid transparent" }}>
                        <it.icon size={14} strokeWidth={1.8} />
                        {it.label}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}

/* =====================================================================
   Piezas reutilizables
   ===================================================================== */
function Avatar({ initials, size = 32 }) {
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.38, fontFamily: FONT_MONO, color: C.white, background: `linear-gradient(135deg, ${C.accent}, ${C.line})`, flexShrink: 0 }}>
      {initials}
    </div>
  );
}

function Card({ title, subtitle, icon: Icon, right, children, insight, delay = 0, className = "" }) {
  return (
    <section
      className={`card-in ${className}`}
      style={{ animationDelay: `${delay}ms`, border: `1px solid ${C.line}`, borderRadius: 8, background: `linear-gradient(180deg, ${C.bgPanel}, ${C.bg})`, padding: "18px 18px 14px", display: "flex", flexDirection: "column", minWidth: 0 }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 14 }}>
        <div style={{ display: "flex", gap: 10, minWidth: 0 }}>
          {Icon && (
            <div style={{ width: 28, height: 28, borderRadius: 7, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: C.accentSoft, border: `1px solid ${C.line}` }}>
              <Icon size={14} color={C.accentLight} />
            </div>
          )}
          <div style={{ minWidth: 0 }}>
            <h3 style={{ margin: 0, fontFamily: FONT, fontWeight: 500, fontSize: 15, color: C.white }}>{title}</h3>
            {subtitle && <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{subtitle}</div>}
          </div>
        </div>
        {right}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
      {insight && (
        <div style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.line}`, fontSize: 12.5, color: C.mutedStrong, lineHeight: 1.5 }}>
          <Lightbulb size={14} color={C.accentLight} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{insight}</span>
        </div>
      )}
    </section>
  );
}

function ChartTooltip({ active, payload, label, formatter, swatch = {}, title }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div style={{ background: C.bg, border: `1px solid ${C.line}`, borderRadius: 8, padding: "9px 12px", fontFamily: FONT, minWidth: 130 }}>
      <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: C.faint, letterSpacing: 1, marginBottom: 6 }}>
        {title ? title(label, payload) : label}
      </div>
      {payload.filter((p) => p.value != null).map((p) => (
        <div key={p.dataKey} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: C.white, marginTop: 3 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, background: swatch[p.dataKey] || p.stroke || C.accentLight, flexShrink: 0 }} />
          <span style={{ color: C.muted, flex: 1 }}>{p.name}</span>
          <span style={{ fontFamily: FONT_MONO }}>{formatter ? formatter(p.value, p) : p.value}</span>
        </div>
      ))}
    </div>
  );
}

const axisTick = { fill: C.muted, fontSize: 11, fontFamily: FONT_MONO };

/* ---------- KPI ---------- */
function KpiCard({ gid, label, icon: Icon, value, decimals = 0, unit, delta, lowerIsBetter, neutral, spark, sparkKey, delay, reduce }) {
  const shown = useCountUp(value, reduce);
  const hasDelta = delta !== null && delta !== undefined && !Number.isNaN(delta);
  const good = neutral ? null : lowerIsBetter ? delta < 0 : delta > 0;
  const deltaColor = neutral ? C.mutedStrong : good ? C.accentLight : C.warm;
  const DeltaIcon = delta >= 0 ? TrendingUp : TrendingDown;

  return (
    <div className="card-in" style={{ animationDelay: `${delay}ms`, border: `1px solid ${C.line}`, borderRadius: 8, background: `linear-gradient(180deg, ${C.bgPanel}, ${C.bg})`, padding: "16px 16px 8px", minWidth: 0, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 10.5, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1, textTransform: "uppercase" }}>{label}</div>
        <Icon size={15} color={C.accentLight} />
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 10 }}>
        <span style={{ fontFamily: FONT, fontSize: 32, fontWeight: 500, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{fmt(shown, decimals)}</span>
        <span style={{ fontSize: 13, color: C.muted }}>{unit}</span>
      </div>
      <div style={{ minHeight: 22, marginTop: 8 }}>
        {hasDelta ? (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5, color: deltaColor, border: `1px solid ${deltaColor}44`, borderRadius: 20, padding: "2px 8px", fontFamily: FONT_MONO }}>
            <DeltaIcon size={11} /> {delta > 0 ? "+" : ""}{fmt(delta, 1)}% <span style={{ color: C.faint }}>vs. anterior</span>
          </span>
        ) : (
          <span style={{ fontSize: 11.5, color: C.faint }}>Sin período previo para comparar</span>
        )}
      </div>
      <div style={{ height: 38, marginTop: 6, marginLeft: -16, marginRight: -16 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={spark} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={C.accentLight} stopOpacity={0.35} />
                <stop offset="100%" stopColor={C.accentLight} stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area type="monotone" dataKey={sparkKey} stroke={C.accentLight} strokeWidth={1.6} fill={`url(#${gid})`} isAnimationActive={!reduce} animationDuration={900} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ---------- Tick personalizado: equipo + tipo ---------- */
function EquipoTick({ x, y, payload, items }) {
  const it = items.find((i) => i.nombre === payload.value);
  const name = payload.value.length > 25 ? payload.value.slice(0, 24) + "…" : payload.value;
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={-10} y={-2} textAnchor="end" fill={C.white} fontSize={12.5} fontFamily={FONT}>{name}</text>
      <text x={-10} y={12} textAnchor="end" fill={C.faint} fontSize={10} fontFamily={FONT_MONO}>{it ? it.tipo : ""}</text>
    </g>
  );
}

/* =====================================================================
   Página
   ===================================================================== */
export default function Analitica() {
  const reduce = useReducedMotion();
  const [period, setPeriod] = useState(6);
  const [hidden, setHidden] = useState({ tickets: false, orFin: false });
  const [hoverEsp, setHoverEsp] = useState(null);

  const d = useMemo(() => {
    const n = period;
    const cur = MESES.slice(-n);
    const prev = MESES.slice(-2 * n, -n);
    const hasPrev = prev.length === n;
    const sum = (arr, k) => arr.reduce((a, m) => a + m[k], 0);
    const wavg = (arr, k, w) => {
      const wf = typeof w === "function" ? w : (m) => m[w];
      const tw = arr.reduce((a, m) => a + wf(m), 0);
      return arr.reduce((a, m) => a + m[k] * wf(m), 0) / tw;
    };
    const pct = (a, b) => (b ? ((a - b) / b) * 100 : null);

    const resol = wavg(cur, "resol", "orFin");
    const ejec = wavg(cur, "ejec", (m) => m.tec + m.ext);
    const orFin = sum(cur, "orFin");
    const tickets = sum(cur, "tickets");
    const cierre = (orFin / tickets) * 100;
    const tec = sum(cur, "tec");
    const ext = sum(cur, "ext");
    const tareas = tec + ext;

    const prevVals = hasPrev
      ? {
          resol: wavg(prev, "resol", "orFin"),
          ejec: wavg(prev, "ejec", (m) => m.tec + m.ext),
          orFin: sum(prev, "orFin"),
          tickets: sum(prev, "tickets"),
          cierre: (sum(prev, "orFin") / sum(prev, "tickets")) * 100,
        }
      : null;

    const series = cur.map((m) => ({
      ...m,
      cierre: (m.orFin / m.tickets) * 100,
      pctExt: (m.ext / (m.tec + m.ext)) * 100,
      label: m.parcial ? `${m.mes}*` : m.mes,
    }));

    // Especialidades: carga y horas (escaladas para coincidir con el promedio del período)
    const baseAvg = ESPECIALIDADES.reduce((a, e) => a + e.share * e.horas, 0);
    let acc = 0;
    const espData = ESPECIALIDADES.map((e, i) => {
      const value = i === ESPECIALIDADES.length - 1 ? tareas - acc : Math.round(tareas * e.share);
      acc += value;
      return { name: e.nombre, value, horas: e.horas * (ejec / baseAvg), pct: (value / tareas) * 100 };
    });
    const ejecEsp = [...espData].sort((a, b) => b.horas - a.horas);

    // Equipos y fallas escalados por período
    const factor = n / 12;
    const equipos = EQUIPOS_FALLAS.map((e) => ({ ...e, fallas: Math.round(e.fallas * factor) }))
      .filter((e) => e.fallas > 0)
      .sort((a, b) => b.fallas - a.fallas)
      .slice(0, 6);

    const fallasScaled = FALLAS.map((f) => ({ ...f, n: Math.max(1, Math.round(f.n * factor)) })).sort((a, b) => b.n - a.n);
    const totalFallas = fallasScaled.reduce((a, f) => a + f.n, 0);
    let run = 0;
    const pareto = fallasScaled.map((f) => {
      const prevAcum = (run / totalFallas) * 100;
      run += f.n;
      return { ...f, acum: (run / totalFallas) * 100, vital: prevAcum < 80 };
    });

    return {
      series, hasPrev, resol, ejec, orFin, tickets, cierre, tec, ext, tareas,
      deltas: prevVals && {
        resol: pct(resol, prevVals.resol),
        ejec: pct(ejec, prevVals.ejec),
        orFin: pct(orFin, prevVals.orFin),
        tickets: pct(tickets, prevVals.tickets),
        cierre: pct(cierre, prevVals.cierre),
      },
      espData, ejecEsp, equipos, pareto,
    };
  }, [period]);

  /* ---------- Lecturas automáticas (insights) ---------- */
  const last = d.series[d.series.length - 1];
  const diffDemanda = d.tickets - d.orFin;
  const insightDemanda =
    diffDemanda > 0
      ? `Entraron ${fmt(diffDemanda)} tickets más de los que se cerraron como OR en el período (octubre es parcial): conviene priorizar el backlog.`
      : `Se finalizaron ${fmt(-diffDemanda)} OR más que tickets recibidos: el backlog se está reduciendo.`;

  const insightResol = `${d.deltas && d.deltas.resol !== null ? `${fmt(Math.abs(d.deltas.resol), 1)}% ${d.deltas.resol < 0 ? "más rápido" : "más lento"} que el período anterior. ` : ""}En ${last.mes} el promedio fue de ${fmt(last.resol, 1)} días, ${last.resol <= META_RESOLUCION_DIAS ? "dentro" : "por encima"} de la meta de ${META_RESOLUCION_DIAS}.`;

  const lenta = d.ejecEsp[0];
  const insightEjec = `${lenta.name} demora ${fmt(lenta.horas, 1)} h por tarea (${fmt(lenta.horas / d.ejec, 1)}× el promedio): ahí está la principal demora a investigar.`;

  const topEq = d.equipos[0];
  const totalEq = d.equipos.reduce((a, e) => a + e.fallas, 0);
  const insightEquipos = `${topEq.nombre} acumula ${topEq.fallas} fallas (${fmt((topEq.fallas / totalEq) * 100)}% del top ${d.equipos.length}): principal candidato a reemplazo o mejora.`;

  const vitales = d.pareto.filter((f) => f.vital);
  const insightPareto = `${vitales.length} de ${d.pareto.length} tipos de falla explican ${fmt(vitales[vitales.length - 1].acum)}% de los casos: es la base ideal para definir planes preventivos.`;

  const pctExt = (d.ext / d.tareas) * 100;
  const pctTec = 100 - pctExt;
  const nivelDep = pctExt < 15 ? "baja" : pctExt < 25 ? "moderada" : "alta";
  const insightTerc = `Las empresas externas completaron el ${fmt(pctExt, 1)}% de las tareas: dependencia ${nivelDep} de servicios tercerizados.`;

  const topEsp = [...d.espData].sort((a, b) => b.value - a.value)[0];
  const insightEsp = `${topEsp.name} concentra el ${fmt(topEsp.pct)}% de la carga de trabajo del período.`;

  const exportCsv = () => {
    try {
      const rows = [["Mes", "Tickets creados", "OR finalizadas", "Resolución (días)", "Ejecución tareas (h)", "Tareas técnicos", "Tareas externas"]];
      d.series.forEach((m) => rows.push([m.mes, m.tickets, m.orFin, m.resol, m.ejec, m.tec, m.ext]));
      const csv = rows.map((r) => r.join(";")).join("\n");
      const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `analitica-prisma-${period}m.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
    }
  };

  const anim = !reduce;

  return (
    <div style={{ background: C.bg, minHeight: "100vh", display: "flex", fontFamily: FONT, color: C.white }}>
      <style>{`
        @import url('https://api.fontshare.com/v2/css?f[]=chillax@400,500,600,700&display=swap');
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap');
        * { box-sizing: border-box; }
        .nav-item { transition: background .15s ease, color .15s ease; cursor: pointer; }
        .seg-item { transition: background .15s ease, color .15s ease; cursor: pointer; }
        .btn-outline { transition: background .15s ease; cursor: pointer; }
        .btn-outline:hover { background: rgba(37,108,102,0.18); }
        .legend-chip { transition: opacity .15s ease, border-color .15s ease; cursor: pointer; user-select: none; }
        .att-row { transition: background .15s ease; cursor: pointer; }
        .att-row:hover { background: rgba(255,255,255,0.03); }
        .esp-row { transition: background .15s ease, opacity .15s ease; }
        .card-in { animation: fadeUp .55s cubic-bezier(.2,.7,.2,1) both; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes growX { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        .bar-grow { transform-origin: left; animation: growX .9s cubic-bezier(.2,.7,.2,1) both; }
        .grid12 { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 16px; }
        .s4 { grid-column: span 4; } .s5 { grid-column: span 5; } .s6 { grid-column: span 6; }
        .s7 { grid-column: span 7; } .s8 { grid-column: span 8; }
        .kpis { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 16px; margin-bottom: 16px; }
        @media (max-width: 1280px) { .kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
        @media (max-width: 1100px) { .s4, .s5, .s6, .s7, .s8 { grid-column: span 12; } .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        @media (max-width: 860px) { .side { display: none !important; } }
        @media (prefers-reduced-motion: reduce) { .card-in, .bar-grow { animation: none !important; } }
        .recharts-surface:focus, .recharts-wrapper:focus { outline: none; }
      `}</style>

      <Sidebar activeKey="analitica" />

      <main style={{ flex: 1, padding: "28px 36px 40px", minWidth: 0 }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6, gap: 16 }}>
          <div>
            <h1 style={{ margin: 0, fontFamily: FONT, fontWeight: 500, fontSize: 26 }}>Analítica</h1>
            <div style={{ fontSize: 12.5, color: C.muted, marginTop: 4, display: "flex", alignItems: "center", gap: 7 }}>
              <Activity size={13} color={C.accentLight} /> Panorama del mantenimiento · actualizado el 24/10/2026
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 13, fontWeight: 500 }}>admin</div>
              <div style={{ fontSize: 11.5, color: C.muted }}>Administrador</div>
            </div>
            <Avatar initials="AD" />
          </div>
        </div>

        {/* Controles */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "18px 0 18px", flexWrap: "wrap" }}>
          <div style={{ display: "flex", gap: 4, padding: 3, border: `1px solid ${C.line}`, borderRadius: 30, background: C.bgPanel }}>
            {[[3, "3 meses"], [6, "6 meses"], [12, "12 meses"]].map(([k, l]) => (
              <div key={k} className="seg-item" onClick={() => setPeriod(k)} style={{ padding: "7px 16px", borderRadius: 30, fontSize: 12.5, color: period === k ? C.white : C.muted, background: period === k ? `linear-gradient(135deg, ${C.accent}, #14413d)` : "transparent" }}>
                {l}
              </div>
            ))}
          </div>
          <span style={{ fontSize: 11.5, color: C.faint, fontStyle: "italic" }}>* octubre en curso: datos parciales al 24/10</span>
          <div className="btn-outline" onClick={exportCsv} style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8, padding: "0 18px", height: 38, borderRadius: 30, border: `1px solid ${C.accent}`, color: C.accentLight, fontSize: 13 }}>
            <Download size={14} /> Exportar CSV
          </div>
        </div>

        {/* KPIs */}
        <div className="kpis">
          <KpiCard gid="gk1" label="Resolución de OR" icon={Timer} value={d.resol} decimals={1} unit="días" delta={d.deltas ? d.deltas.resol : null} lowerIsBetter spark={d.series} sparkKey="resol" delay={0} reduce={reduce} />
          <KpiCard gid="gk2" label="Ejecución de tareas" icon={Hourglass} value={d.ejec} decimals={1} unit="h / tarea" delta={d.deltas ? d.deltas.ejec : null} lowerIsBetter spark={d.series} sparkKey="ejec" delay={60} reduce={reduce} />
          <KpiCard gid="gk3" label="OR finalizadas" icon={CheckCircle2} value={d.orFin} unit="en el período" delta={d.deltas ? d.deltas.orFin : null} spark={d.series} sparkKey="orFin" delay={120} reduce={reduce} />
          <KpiCard gid="gk4" label="Tickets creados" icon={Ticket} value={d.tickets} unit="en el período" delta={d.deltas ? d.deltas.tickets : null} neutral spark={d.series} sparkKey="tickets" delay={180} reduce={reduce} />
          <KpiCard gid="gk5" label="Cierre vs. demanda" icon={Gauge} value={d.cierre} decimals={0} unit="%" delta={d.deltas ? d.deltas.cierre : null} spark={d.series} sparkKey="cierre" delay={240} reduce={reduce} />
        </div>

        <div className="grid12">
          {/* Demanda vs productividad (HU: tickets por mes + OR finalizadas por mes) */}
          <Card
            className="s8"
            delay={280}
            icon={Activity}
            title="Demanda vs. productividad"
            subtitle="Tickets creados y OR finalizadas por mes"
            insight={insightDemanda}
            right={
              <div style={{ display: "flex", gap: 8 }}>
                {[["tickets", "Tickets creados", C.accent], ["orFin", "OR finalizadas", C.white]].map(([k, l, col]) => (
                  <div key={k} className="legend-chip" onClick={() => setHidden((h) => ({ ...h, [k]: !h[k] }))} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, color: hidden[k] ? C.faint : C.mutedStrong, border: `1px solid ${hidden[k] ? C.line : col === C.white ? "rgba(255,255,255,0.4)" : C.accent}`, borderRadius: 20, padding: "4px 10px", opacity: hidden[k] ? 0.55 : 1 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: col }} /> {l}
                  </div>
                ))}
              </div>
            }
          >
            <div style={{ width: "100%", height: 290 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={d.series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gDemand" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={C.accentLight} stopOpacity={0.95} />
                      <stop offset="100%" stopColor={C.accent} stopOpacity={0.55} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={C.line} strokeDasharray="3 3" vertical={false} opacity={0.6} />
                  <XAxis dataKey="label" tick={axisTick} axisLine={{ stroke: C.line }} tickLine={false} />
                  <YAxis tick={axisTick} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: "rgba(79,168,159,0.08)" }} content={<ChartTooltip swatch={{ tickets: C.accentLight, orFin: C.white }} />} />
                  <Bar dataKey="tickets" name="Tickets creados" fill="url(#gDemand)" radius={[4, 4, 0, 0]} maxBarSize={30} hide={hidden.tickets} isAnimationActive={anim} animationDuration={900} />
                  <Line type="monotone" dataKey="orFin" name="OR finalizadas" stroke={C.white} strokeWidth={2} dot={{ r: 3.5, fill: C.bg, stroke: C.white, strokeWidth: 2 }} activeDot={{ r: 5 }} hide={hidden.orFin} isAnimationActive={anim} animationDuration={1100} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Atención requerida */}
          <Card className="s4" delay={320} icon={AlertTriangle} title="Atención requerida" subtitle="Lo que conviene revisar hoy">
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {[
                { icon: Ticket, label: "Tickets sin OR vinculada", n: 3, tone: "warn" },
                { icon: Clock, label: "OR abiertas hace más de 7 días", n: 4, tone: "warn" },
                { icon: Repeat, label: "Planes preventivos en los próximos 7 días", n: 2, tone: "ok" },
                { icon: ShieldAlert, label: "Equipos con garantía vencida", n: 3, tone: "info" },
              ].map((r) => {
                const col = r.tone === "warn" ? C.warm : r.tone === "ok" ? C.accentLight : C.mutedStrong;
                return (
                  <div key={r.label} className="att-row" style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 8px", borderRadius: 6, borderBottom: `1px solid ${C.line}` }}>
                    <div style={{ width: 28, height: 28, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center", background: r.tone === "warn" ? C.warmSoft : C.accentSoft, flexShrink: 0 }}>
                      <r.icon size={14} color={col} />
                    </div>
                    <span style={{ flex: 1, fontSize: 13, color: C.mutedStrong, lineHeight: 1.35 }}>{r.label}</span>
                    <span style={{ fontFamily: FONT_MONO, fontSize: 14, color: col, minWidth: 18, textAlign: "right" }}>{r.n}</span>
                    <ChevronRight size={14} color={C.faint} />
                  </div>
                );
              })}
            </div>
            <div style={{ marginTop: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 7 }}>
                <span>CUMPLIMIENTO PREVENTIVO</span>
                <span style={{ color: C.accentLight }}>86%</span>
              </div>
              <div style={{ height: 6, borderRadius: 4, background: C.line, overflow: "hidden" }}>
                <div className="bar-grow" style={{ width: "86%", height: "100%", borderRadius: 4, background: `linear-gradient(90deg, ${C.accent}, ${C.accentLight})` }} />
              </div>
              <div style={{ fontSize: 11.5, color: C.muted, marginTop: 7 }}>Planes ejecutados en fecha sobre el total programado.</div>
            </div>
          </Card>

          {/* Resolución de OR (HU: tiempo promedio de resolución) */}
          <Card className="s6" delay={360} icon={Timer} title="Tiempo promedio de resolución de OR" subtitle="Días entre el alta y la finalización, por mes" insight={insightResol}>
            <div style={{ width: "100%", height: 250 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={d.series} margin={{ top: 12, right: 12, left: -14, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gResol" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={C.accentLight} stopOpacity={0.4} />
                      <stop offset="100%" stopColor={C.accentLight} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={C.line} strokeDasharray="3 3" vertical={false} opacity={0.6} />
                  <XAxis dataKey="label" tick={axisTick} axisLine={{ stroke: C.line }} tickLine={false} />
                  <YAxis tick={axisTick} axisLine={false} tickLine={false} domain={[0, (max) => Math.ceil(max + 1)]} unit=" d" />
                  <Tooltip content={<ChartTooltip swatch={{ resol: C.accentLight }} formatter={(v) => `${fmt(v, 1)} días`} />} />
                  <ReferenceLine y={META_RESOLUCION_DIAS} stroke={C.warm} strokeDasharray="5 4" label={{ value: `Meta ${META_RESOLUCION_DIAS} d`, position: "insideTopRight", fill: C.warm, fontSize: 10.5, fontFamily: FONT_MONO }} />
                  <Area type="monotone" dataKey="resol" name="Resolución" stroke={C.accentLight} strokeWidth={2.2} fill="url(#gResol)" dot={{ r: 3, fill: C.bg, stroke: C.accentLight, strokeWidth: 2 }} activeDot={{ r: 5 }} isAnimationActive={anim} animationDuration={1000} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Ejecución de tareas (HU: tiempo promedio de ejecución) */}
          <Card className="s6" delay={400} icon={Hourglass} title="Tiempo promedio de ejecución de tareas" subtitle="Horas por tarea según especialidad" insight={insightEjec}>
            <div style={{ width: "100%", height: 250 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.ejecEsp} layout="vertical" margin={{ top: 8, right: 54, left: 4, bottom: 0 }}>
                  <CartesianGrid stroke={C.line} strokeDasharray="3 3" horizontal={false} opacity={0.6} />
                  <XAxis type="number" hide domain={[0, (max) => Math.ceil(max * 1.15)]} />
                  <YAxis type="category" dataKey="name" width={170} tick={{ fill: C.mutedStrong, fontSize: 12, fontFamily: FONT }} axisLine={false} tickLine={false} tickFormatter={(v) => (v.length > 26 ? v.slice(0, 25) + "…" : v)} />
                  <Tooltip cursor={{ fill: "rgba(79,168,159,0.08)" }} content={<ChartTooltip swatch={{ horas: C.accentLight }} formatter={(v) => `${fmt(v, 1)} h`} />} />
                  <ReferenceLine x={d.ejec} stroke={C.white} strokeOpacity={0.5} strokeDasharray="4 4" label={{ value: `Prom. ${fmt(d.ejec, 1)} h`, position: "top", fill: C.mutedStrong, fontSize: 10.5, fontFamily: FONT_MONO }} />
                  <Bar dataKey="horas" name="Horas por tarea" radius={[0, 5, 5, 0]} barSize={18} isAnimationActive={anim} animationDuration={900}>
                    {d.ejecEsp.map((e) => (
                      <Cell key={e.name} fill={e.horas > d.ejec * 1.25 ? C.warm : C.accentLight} fillOpacity={e.horas > d.ejec * 1.25 ? 0.95 : 0.8} />
                    ))}
                    <LabelList dataKey="horas" position="right" formatter={(v) => `${fmt(v, 1)} h`} fill={C.white} fontSize={11.5} fontFamily={FONT_MONO} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Equipos con más fallas */}
          <Card className="s5" delay={440} icon={Monitor} title="Equipos con más fallas" subtitle="Activos críticos del período" insight={insightEquipos}>
            <div style={{ width: "100%", height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.equipos} layout="vertical" margin={{ top: 4, right: 36, left: 0, bottom: 0 }}>
                  <XAxis type="number" hide domain={[0, (max) => Math.ceil(max * 1.15)]} />
                  <YAxis type="category" dataKey="nombre" width={190} axisLine={false} tickLine={false} tick={<EquipoTick items={d.equipos} />} />
                  <Tooltip cursor={{ fill: "rgba(79,168,159,0.08)" }} content={<ChartTooltip swatch={{ fallas: C.accentLight }} formatter={(v) => `${v} fallas`} />} />
                  <Bar dataKey="fallas" name="Fallas" radius={[0, 5, 5, 0]} barSize={16} isAnimationActive={anim} animationDuration={900}>
                    {d.equipos.map((e, i) => (
                      <Cell key={e.nombre} fill={i < 2 ? C.warm : C.accentLight} fillOpacity={i < 2 ? 0.95 : 0.75} />
                    ))}
                    <LabelList dataKey="fallas" position="right" fill={C.white} fontSize={12} fontFamily={FONT_MONO} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Pareto de fallas frecuentes */}
          <Card className="s7" delay={480} icon={AlertTriangle} title="Fallas más frecuentes" subtitle="Pareto: las barras claras explican el 80% de los casos" insight={insightPareto}>
            <div style={{ width: "100%", height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={d.pareto} margin={{ top: 10, right: 6, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gVital" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={C.accentLight} stopOpacity={0.95} />
                      <stop offset="100%" stopColor={C.accent} stopOpacity={0.6} />
                    </linearGradient>
                    <linearGradient id="gTrivial" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={C.accent} stopOpacity={0.55} />
                      <stop offset="100%" stopColor={C.line} stopOpacity={0.5} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={C.line} strokeDasharray="3 3" vertical={false} opacity={0.6} />
                  <XAxis dataKey="short" interval={0} angle={-24} textAnchor="end" height={56} tick={{ ...axisTick, fontSize: 10 }} axisLine={{ stroke: C.line }} tickLine={false} />
                  <YAxis yAxisId="l" tick={axisTick} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="r" orientation="right" domain={[0, 100]} tick={axisTick} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip
                    cursor={{ fill: "rgba(79,168,159,0.08)" }}
                    content={<ChartTooltip swatch={{ n: C.accentLight, acum: C.white }} title={(l, p) => (p[0] ? p[0].payload.nombre : l)} formatter={(v, p) => (p.dataKey === "acum" ? `${fmt(v, 1)}%` : `${v} casos`)} />}
                  />
                  <ReferenceLine yAxisId="r" y={80} stroke={C.warm} strokeDasharray="5 4" strokeOpacity={0.8} />
                  <Bar yAxisId="l" dataKey="n" name="Casos" radius={[4, 4, 0, 0]} maxBarSize={34} isAnimationActive={anim} animationDuration={900}>
                    {d.pareto.map((f) => (
                      <Cell key={f.nombre} fill={f.vital ? "url(#gVital)" : "url(#gTrivial)"} />
                    ))}
                  </Bar>
                  <Line yAxisId="r" type="monotone" dataKey="acum" name="Acumulado" stroke={C.white} strokeWidth={2} dot={{ r: 3, fill: C.bg, stroke: C.white, strokeWidth: 2 }} isAnimationActive={anim} animationDuration={1100} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Técnicos vs externas */}
          <Card className="s6" delay={520} icon={Wrench} title="Técnicos internos vs. empresas externas" subtitle="% de tareas terminadas en el período" insight={insightTerc}>
            <div style={{ display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ position: "relative", width: 200, height: 200, flexShrink: 0 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={[{ name: "Técnicos internos", value: d.tec }, { name: "Empresas externas", value: d.ext }]} dataKey="value" nameKey="name" innerRadius={64} outerRadius={90} paddingAngle={3} stroke="none" startAngle={90} endAngle={-270} isAnimationActive={anim} animationDuration={1000}>
                      <Cell fill={C.accentLight} />
                      <Cell fill={C.ice} />
                    </Pie>
                    <Tooltip content={<ChartTooltip swatch={{ value: C.accentLight }} formatter={(v) => `${fmt(v)} tareas`} />} />
                  </PieChart>
                </ResponsiveContainer>
                <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
                  <span style={{ fontFamily: FONT, fontSize: 30, fontWeight: 500, lineHeight: 1 }}>{fmt(pctTec, 0)}%</span>
                  <span style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>técnicos</span>
                </div>
              </div>

              <div style={{ flex: 1, minWidth: 190, display: "flex", flexDirection: "column", gap: 12 }}>
                {[
                  { n: "Técnicos internos", v: d.tec, p: pctTec, c: C.accentLight },
                  { n: "Empresas externas", v: d.ext, p: pctExt, c: C.ice },
                ].map((r) => (
                  <div key={r.n}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: C.mutedStrong }}>
                      <span style={{ width: 9, height: 9, borderRadius: 3, background: r.c }} />
                      <span style={{ flex: 1 }}>{r.n}</span>
                      <span style={{ fontFamily: FONT_MONO, color: C.white }}>{fmt(r.p, 1)}%</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: C.faint, marginLeft: 17, marginTop: 2 }}>{fmt(r.v)} tareas</div>
                  </div>
                ))}
                <div style={{ marginTop: 2 }}>
                  <div style={{ fontSize: 10.5, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 2 }}>% EXTERNAS POR MES</div>
                  <div style={{ height: 52, marginLeft: -4, marginRight: -4 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={d.series} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
                        <defs>
                          <linearGradient id="gExt" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={C.ice} stopOpacity={0.35} />
                            <stop offset="100%" stopColor={C.ice} stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <Tooltip content={<ChartTooltip swatch={{ pctExt: C.ice }} formatter={(v) => `${fmt(v, 1)}%`} />} />
                        <Area type="monotone" dataKey="pctExt" name="Externas" stroke={C.ice} strokeWidth={1.6} fill="url(#gExt)" isAnimationActive={anim} animationDuration={900} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Carga por especialidad */}
          <Card className="s6" delay={560} icon={Briefcase} title="Distribución de tareas por especialidad" subtitle="Dónde se concentra la carga de trabajo" insight={insightEsp}>
            <div style={{ display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ position: "relative", width: 200, height: 200, flexShrink: 0 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={d.espData} dataKey="value" nameKey="name" innerRadius={64} outerRadius={90} paddingAngle={3} stroke="none" onMouseEnter={(_, i) => setHoverEsp(i)} onMouseLeave={() => setHoverEsp(null)} isAnimationActive={anim} animationDuration={1000}>
                      {d.espData.map((e, i) => (
                        <Cell key={e.name} fill={PALETA_ESPECIALIDAD[i % PALETA_ESPECIALIDAD.length]} fillOpacity={hoverEsp === null || hoverEsp === i ? 1 : 0.3} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
                  <span style={{ fontFamily: FONT, fontSize: 30, fontWeight: 500, lineHeight: 1 }}>{fmt(d.tareas)}</span>
                  <span style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>tareas</span>
                </div>
              </div>

              <div style={{ flex: 1, minWidth: 220, display: "flex", flexDirection: "column", gap: 2 }}>
                {d.espData.map((e, i) => (
                  <div key={e.name} className="esp-row" onMouseEnter={() => setHoverEsp(i)} onMouseLeave={() => setHoverEsp(null)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 8px", borderRadius: 6, opacity: hoverEsp === null || hoverEsp === i ? 1 : 0.45, background: hoverEsp === i ? "rgba(255,255,255,0.03)" : "transparent" }}>
                    <span style={{ width: 9, height: 9, borderRadius: 3, background: PALETA_ESPECIALIDAD[i % PALETA_ESPECIALIDAD.length], flexShrink: 0 }} />
                    <span style={{ flex: 1, fontSize: 12.5, color: C.mutedStrong, lineHeight: 1.3 }}>{e.name}</span>
                    <span style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: C.faint }}>{fmt(e.value)}</span>
                    <span style={{ fontFamily: FONT_MONO, fontSize: 12.5, color: C.white, minWidth: 40, textAlign: "right" }}>{fmt(e.pct, 1)}%</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
