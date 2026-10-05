import React, { useState } from "react";
import {
  Search,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronDown,
  SlidersHorizontal,
  CheckSquare,
  X,
  User,
  Wrench,
  Monitor,
  Layers,
  Briefcase,
  Boxes,
  Building,
  ClipboardList,
  MapPin,
  Camera,
  Image,
} from "lucide-react";

// ---- Design tokens ----
const C = {
  bg: "#041012",
  bgPanel: "#081b1d",
  bgField: "#0a2225",
  line: "#124549",
  accent: "#256c66",
  accentLight: "#4fa89f",
  accentSoft: "rgba(37,108,102,0.18)",
  white: "#ffffff",
  mutedStrong: "rgba(255,255,255,0.72)",
  muted: "rgba(255,255,255,0.46)",
  faint: "rgba(255,255,255,0.24)",
  warm: "#c9754f",
  warmSoft: "rgba(201,117,79,0.14)",
  danger: "#b5483f",
  dangerSoft: "rgba(181,72,63,0.14)",
};

const FONT = "'Chillax','Inter',sans-serif";
const FONT_MONO = "'JetBrains Mono', monospace";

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

// ===================== Sidebar — estructura real de la app ===================== */
const NAV_GROUPS = [
  {
    type: "group", label: "Mantenimientos", icon: Wrench, key: "mantenimientos",
    items: [
      { label: "Órdenes de reparación", icon: Wrench, key: "ordenes" },
      { label: "Tickets", icon: ClipboardList, key: "tickets" },
    ],
  },
  {
    type: "group", label: "Usuarios", icon: User, key: "usuarios",
    items: [
      { label: "Administradores", icon: User, key: "administradores" },
      { label: "Técnicos", icon: Wrench, key: "tecnicos" },
      { label: "Usuarios autorizados", icon: User, key: "autorizados" },
    ],
  },
  { type: "single", label: "Especialidades", icon: Briefcase, key: "especialidades" },
  {
    type: "group", label: "Inventario", icon: Boxes, key: "inventario",
    items: [
      { label: "Equipos", icon: Monitor, key: "equipos" },
      { label: "Tipos de equipos", icon: Layers, key: "tipos" },
      { label: "Proveedores", icon: Boxes, key: "proveedores" },
    ],
  },
  { type: "single", label: "Empresas externas", icon: Building, key: "empresas" },
  {
    type: "group", label: "Plantillas", icon: Layers, key: "plantillas",
    items: [
      { label: "Fallas genéricas", icon: ClipboardList, key: "fallas" },
      { label: "Tareas genéricas", icon: ClipboardList, key: "tareasgenericas" },
    ],
  },
];

function Sidebar({ activeKey }) {
  const [openGroups, setOpenGroups] = useState(() => {
    const g = {};
    NAV_GROUPS.forEach((n) => {
      if (n.type === "group") g[n.key] = n.items.some((i) => i.key === activeKey);
    });
    return g;
  });
  const toggle = (key) => setOpenGroups((o) => ({ ...o, [key]: !o[key] }));

  return (
    <aside style={{ width: 240, borderRight: `1px solid ${C.line}`, background: `linear-gradient(180deg, ${C.bgPanel}, ${C.bg})`, padding: "20px 14px", display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 8px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <PrismaLogo size={24} />
          <span style={{ fontFamily: FONT, fontWeight: 400, fontSize: 17 }}>prisma</span>
        </div>
        <ChevronLeft size={15} color={C.muted} />
      </div>

      <nav style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {NAV_GROUPS.map((n) => {
          if (n.type === "single") {
            const active = n.key === activeKey;
            return (
              <div key={n.key} className="nav-item" style={{ display: "flex", alignItems: "center", gap: 11, padding: "9px 11px", borderRadius: 6, fontSize: 13.5, color: active ? C.white : C.muted, background: active ? C.accentSoft : "transparent", borderLeft: active ? `2px solid ${C.accent}` : "2px solid transparent" }}>
                <n.icon size={15} strokeWidth={1.8} />
                {n.label}
              </div>
            );
          }
          const isOpen = openGroups[n.key];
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

function Avatar({ initials, size = 28 }) {
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.38, fontFamily: FONT_MONO, color: C.white, background: `linear-gradient(135deg, ${C.accent}, ${C.line})`, flexShrink: 0, border: `1.5px solid ${C.bgPanel}` }}>
      {initials}
    </div>
  );
}

function Header({ title }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
      <h1 style={{ margin: 0, fontFamily: FONT, fontWeight: 500, fontSize: 26 }}>{title}</h1>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 13, fontWeight: 500 }}>admin</div>
          <div style={{ fontSize: 11.5, color: C.muted }}>Administrador</div>
        </div>
        <Avatar initials="AD" size={32} />
      </div>
    </div>
  );
}

// ===================== Datos ===================== */
const ESTADO_META = {
  Abierta: { color: C.accentLight, style: "outline" },
  "En curso": { color: C.warm, style: "outline" },
  Resuelto: { color: C.accent, style: "filled" },
  Anulado: { color: C.danger, style: "filled" },
};

const TICKETS = [
  { id: 30, equipo: "Servidor de red 1", falla: "Uno de los racks no reconoce el disco", estado: "En curso", creado: "29/09/2026, 11:26 p. m.", fechaISO: "2026-09-29", orVinculada: 36, lineas: 1, reportante: "Emiliano Aguirre", initials: "EA", ubicacion: { edificio: "Central", direccion: "Av. 3 de Abril 1050", piso: "0", oficina: "204" } },
  { id: 29, equipo: "PC Administración 01", falla: "Se apaga después de 30 minutos de uso", estado: "En curso", creado: "29/09/2026, 11:21 p. m.", fechaISO: "2026-09-29", orVinculada: 35, lineas: 2, reportante: "Gonzalo Medina", initials: "GM", ubicacion: { edificio: "Central", direccion: "Av. 3 de Abril 1050", piso: "2", oficina: "1.A" } },
  { id: 28, equipo: "PC 23", falla: "Pc muestra esta imagen y no prende", estado: "En curso", creado: "28/09/2026, 11:04 a. m.", fechaISO: "2026-09-28", orVinculada: 34, lineas: 1, reportante: "Hernán Pereyra", initials: "HP", ubicacion: { edificio: "Anexo", direccion: "Calle falsa 123", piso: "3", oficina: "207" } },
  { id: 26, equipo: "Notebook de Fer", falla: "Falla de prueba", estado: "Abierta", creado: "23/09/2026, 12:49 p. m.", fechaISO: "2026-09-23", orVinculada: null, lineas: 2, reportante: "Paula Herrera", initials: "PH", ubicacion: { edificio: "Central", direccion: "Av. 3 de Abril 1050", piso: "1", oficina: "Sala A" } },
  { id: 25, equipo: "PC 45", falla: "No prende esta PC", estado: "Anulado", creado: "23/09/2026, 11:24 a. m.", fechaISO: "2026-09-23", orVinculada: null, lineas: 1, reportante: "Mariana Varela", initials: "MV", ubicacion: { edificio: "Anexo", direccion: "Calle falsa 123", piso: "4", oficina: "Sala A" } },
  { id: 24, equipo: "Router 12", falla: "No da señal, no prende.", estado: "Resuelto", creado: "23/09/2026, 11:08 a. m.", fechaISO: "2026-09-23", orVinculada: 31, lineas: 1, reportante: "Diego Castillo", initials: "DC", ubicacion: { edificio: "Central", direccion: "Av. 3 de Abril 1050", piso: "1", oficina: "102" } },
];

// ===================== Ticket (talón) ===================== */
function TicketCard({ t, onOpen }) {
  const meta = ESTADO_META[t.estado];
  const filled = meta.style === "filled";
  const puedeBorrar = !t.orVinculada && t.estado === "Abierta";

  return (
    <div onClick={() => onOpen(t)} style={{ display: "flex", border: `1px solid ${C.line}`, borderRadius: 8, overflow: "hidden", background: C.bgPanel, cursor: "pointer" }} className="ticket-row">
      {/* Talón */}
      <div style={{ width: 108, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, padding: "18px 8px", background: `linear-gradient(160deg, ${C.accentSoft}, ${C.bg})` }}>
        <div style={{ fontFamily: FONT_MONO, fontSize: 10, letterSpacing: 1.5, color: C.faint }}>TICKET N.º</div>
        <div style={{ fontFamily: FONT, fontSize: 26, fontWeight: 600, color: C.white, lineHeight: 1 }}>{String(t.id).padStart(3, "0")}</div>
        <div style={{ marginTop: 6, fontSize: 9.5, fontFamily: FONT_MONO, letterSpacing: 1, color: C.warm, border: `1px solid ${C.warm}55`, borderRadius: 20, padding: "3px 9px", textTransform: "uppercase" }}>
          Falla
        </div>
      </div>

      {/* Perforación */}
      <div style={{ position: "relative", width: 0 }}>
        <div style={{ position: "absolute", top: 0, bottom: 0, borderLeft: `2px dashed ${C.line}` }} />
        <div style={{ position: "absolute", top: -1, left: -6, width: 12, height: 12, borderRadius: "50%", background: C.bg, border: `1px solid ${C.line}` }} />
        <div style={{ position: "absolute", bottom: -1, left: -6, width: 12, height: 12, borderRadius: "50%", background: C.bg, border: `1px solid ${C.line}` }} />
      </div>

      {/* Body */}
      <div style={{ flex: 1, padding: "16px 22px 16px 26px", minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, color: C.accentLight, fontSize: 11, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 4 }}>
              <Monitor size={12} strokeWidth={2} />
              {t.equipo.toUpperCase()}
            </div>
            <h3 style={{ margin: 0, fontFamily: FONT, fontWeight: 500, fontSize: 16, color: C.white }}>{t.falla}</h3>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, padding: "5px 12px", borderRadius: 20, border: `1px solid ${meta.color}`, color: filled ? C.white : meta.color, background: filled ? `linear-gradient(135deg, ${meta.color}, #14413d)` : `${meta.color}18`, flexShrink: 0 }}>
            {t.estado}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 26, marginTop: 16, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>CREADO</div>
            <div style={{ fontSize: 12.5, color: C.mutedStrong, marginTop: 2, fontFamily: FONT_MONO }}>{t.creado}</div>
          </div>
          <div>
            <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>OR VINCULADA</div>
            <div style={{ fontSize: 12.5, marginTop: 2, fontFamily: t.orVinculada ? FONT_MONO : FONT, color: t.orVinculada ? C.accentLight : C.faint, fontStyle: t.orVinculada ? "normal" : "italic" }}>
              {t.orVinculada ? `#${t.orVinculada}` : "Ninguna"}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>LÍNEAS</div>
            <div style={{ fontSize: 12.5, color: C.mutedStrong, marginTop: 2 }}>{t.lineas}</div>
          </div>

          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
            <Avatar initials={t.initials} size={26} />
            {puedeBorrar && (
              <div onClick={(e) => e.stopPropagation()} className="icon-btn" style={{ width: 28, height: 28, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${C.line}`, cursor: "pointer" }}>
                <Trash2 size={13} color={C.muted} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ===================== Modal de detalle ===================== */
function TicketDetailModal({ t, onClose }) {
  const meta = ESTADO_META[t.estado];
  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(2,8,9,0.72)", backdropFilter: "blur(5px)", zIndex: 20 }} />
      <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: 520, maxWidth: "94vw", maxHeight: "88vh", overflowY: "auto", background: `linear-gradient(180deg, ${C.bgPanel}, ${C.bg})`, border: `1px solid ${C.line}`, borderRadius: 10, zIndex: 21 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 22px", borderBottom: `1px solid ${C.line}` }}>
          <h2 style={{ margin: 0, fontFamily: FONT, fontWeight: 500, fontSize: 17 }}>
            Ticket <span style={{ color: C.muted, fontFamily: FONT_MONO, fontSize: 15 }}>#{String(t.id).padStart(3, "0")}</span> — {t.equipo}
          </h2>
          <div onClick={onClose} className="icon-btn" style={{ width: 28, height: 28, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${C.line}`, cursor: "pointer" }}>
            <X size={14} color={C.muted} />
          </div>
        </div>

        <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", gap: 24 }}>
            <div>
              <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>ESTADO</div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 5 }}>
                <span style={{ fontSize: 12, padding: "4px 11px", borderRadius: 20, border: `1px solid ${meta.color}`, color: meta.color }}>{t.estado}</span>
                {t.orVinculada && <span style={{ fontSize: 12.5, color: C.accentLight, fontFamily: FONT_MONO }}>OR #{t.orVinculada}</span>}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>REPORTÓ</div>
              <div style={{ display: "flex", alignItems: "center", gap: 7, marginTop: 5 }}>
                <Avatar initials={t.initials} size={22} />
                <span style={{ fontSize: 13, color: C.mutedStrong }}>{t.reportante}</span>
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>FECHA</div>
              <div style={{ fontSize: 12.5, color: C.mutedStrong, marginTop: 7, fontFamily: FONT_MONO }}>{t.creado}</div>
            </div>
          </div>

          <div style={{ border: `1px solid ${C.line}`, borderRadius: 8, padding: "12px 14px", background: C.bgField }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10.5, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 6 }}>
              <MapPin size={11} /> UBICACIÓN DEL EQUIPO
            </div>
            <div style={{ fontSize: 13.5, color: C.white }}>{t.ubicacion.edificio} · {t.ubicacion.direccion}</div>
            <div style={{ fontSize: 12.5, color: C.muted, marginTop: 2 }}>Piso {t.ubicacion.piso} - Of. {t.ubicacion.oficina}</div>
          </div>

          <div>
            <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 8 }}>DESCRIPCIÓN DE LA FALLA</div>
            <div style={{ display: "flex", gap: 9, fontSize: 13.5, color: C.mutedStrong, lineHeight: 1.5 }}>
              <span style={{ color: C.accentLight, marginTop: 1 }}>•</span>
              {t.falla}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 8 }}>CAPTURAS (0)</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", border: `1px dashed ${C.line}`, borderRadius: 7, color: C.accentLight, fontSize: 13, width: "fit-content", cursor: "pointer" }}>
              <Camera size={15} /> Agregar capturas
            </div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", padding: "16px 22px", borderTop: `1px solid ${C.line}` }}>
          <button onClick={onClose} style={{ padding: "10px 18px", borderRadius: 5, border: `1px solid ${C.line}`, background: "transparent", color: C.muted, fontSize: 13.5, fontFamily: FONT, cursor: "pointer" }}>
            Cancelar
          </button>
        </div>
      </div>
    </>
  );
}

// ===================== Página ===================== */
const ESTADOS = ["Abierta", "En curso", "Resuelto", "Anulado"];

export default function Tickets() {
  const [query, setQuery] = useState("");
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState([]);
  const [openTicket, setOpenTicket] = useState(null);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [estadoFilters, setEstadoFilters] = useState([]);
  const [orFilter, setOrFilter] = useState("todas"); // todas | con | sin
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");

  const toggleEstado = (estado) =>
    setEstadoFilters((f) => (f.includes(estado) ? f.filter((e) => e !== estado) : [...f, estado]));

  const limpiarFiltros = () => {
    setEstadoFilters([]);
    setOrFilter("todas");
    setFechaDesde("");
    setFechaHasta("");
  };

  const activeFilterCount = (estadoFilters.length > 0 ? 1 : 0) + (orFilter !== "todas" ? 1 : 0) + (fechaDesde || fechaHasta ? 1 : 0);

  const q = query.toLowerCase();
  const filtered = TICKETS.filter((t) => {
    const matchesQuery = t.equipo.toLowerCase().includes(q) || t.falla.toLowerCase().includes(q) || t.estado.toLowerCase().includes(q);
    const matchesEstado = estadoFilters.length === 0 || estadoFilters.includes(t.estado);
    const matchesOr = orFilter === "todas" || (orFilter === "con" && t.orVinculada) || (orFilter === "sin" && !t.orVinculada);
    const matchesDesde = !fechaDesde || t.fechaISO >= fechaDesde;
    const matchesHasta = !fechaHasta || t.fechaISO <= fechaHasta;
    return matchesQuery && matchesEstado && matchesOr && matchesDesde && matchesHasta;
  });

  return (
    <div style={{ background: C.bg, minHeight: "100vh", display: "flex", fontFamily: FONT, color: C.white }}>
      <style>{`
        @import url('https://api.fontshare.com/v2/css?f[]=chillax@400,500,600,700&display=swap');
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap');
        * { box-sizing: border-box; }
        .nav-item { transition: background .15s ease, color .15s ease; cursor:pointer; }
        .icon-btn { transition: background .15s ease; }
        .icon-btn:hover { background: rgba(255,255,255,0.06); }
        .ticket-row { transition: border-color .15s ease; }
        .ticket-row:hover { border-color: ${C.accent}; }
        .tab-item { transition: color .15s ease, border-color .15s ease; cursor:pointer; }
        input::placeholder { color: ${C.faint}; }
      `}</style>

      <Sidebar activeKey="tickets" />

      <main style={{ flex: 1, padding: "28px 36px", minWidth: 0 }}>
        <Header title="Mantenimientos" />

        {/* Tabs Mantenimientos > Órdenes / Tickets */}
        <div style={{ display: "flex", gap: 4, borderBottom: `1px solid ${C.line}`, marginBottom: 20 }}>
          <div className="tab-item" style={{ display: "flex", alignItems: "center", gap: 7, padding: "10px 16px", fontSize: 13.5, color: C.muted, borderBottom: "2px solid transparent", marginBottom: -1 }}>
            <Wrench size={14} /> Órdenes de reparación
          </div>
          <div className="tab-item" style={{ display: "flex", alignItems: "center", gap: 7, padding: "10px 16px", fontSize: 13.5, color: C.white, borderBottom: `2px solid ${C.accent}`, marginBottom: -1 }}>
            <ClipboardList size={14} /> Tickets
          </div>
        </div>

        {/* Toolbar */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 13px", border: `1px solid ${C.line}`, borderRadius: 6, background: C.bgPanel, flex: 1, maxWidth: 380 }}>
            <Search size={15} color={C.muted} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por equipo, detalle, estado..." style={{ background: "transparent", border: "none", outline: "none", color: C.white, fontSize: 13.5, width: "100%", fontFamily: FONT }} />
          </div>

          <div
            onClick={() => setFiltersOpen((f) => !f)}
            className="icon-btn"
            style={{ position: "relative", width: 40, height: 40, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${filtersOpen || activeFilterCount > 0 ? C.accent : C.line}`, background: filtersOpen ? C.accentSoft : "transparent", cursor: "pointer", flexShrink: 0 }}
          >
            <SlidersHorizontal size={16} color={filtersOpen || activeFilterCount > 0 ? C.accentLight : C.muted} />
            {activeFilterCount > 0 && (
              <span style={{ position: "absolute", top: -5, right: -5, width: 16, height: 16, borderRadius: "50%", background: C.accent, color: C.white, fontSize: 9.5, fontFamily: FONT_MONO, display: "flex", alignItems: "center", justifyContent: "center", border: `1.5px solid ${C.bg}` }}>
                {activeFilterCount}
              </span>
            )}
          </div>

          <div
            onClick={() => setSelectMode((s) => !s)}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 16px", height: 40, borderRadius: 6, border: `1px solid ${selectMode ? C.accent : C.line}`, background: selectMode ? C.accentSoft : "transparent", color: selectMode ? C.white : C.mutedStrong, fontSize: 13, cursor: "pointer", flexShrink: 0 }}
          >
            <CheckSquare size={15} /> Seleccionar para OR
          </div>

          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8, padding: "0 16px", height: 40, borderRadius: 6, background: C.accent, color: C.white, fontSize: 13, cursor: "pointer", flexShrink: 0 }}>
            <Plus size={15} /> Nuevo ticket
          </div>
        </div>

        {/* Panel de filtros */}
        <div
          style={{
            maxHeight: filtersOpen ? 220 : 0,
            opacity: filtersOpen ? 1 : 0,
            overflow: "hidden",
            transition: "max-height .25s ease, opacity .2s ease, margin .25s ease",
            marginBottom: filtersOpen ? 18 : 0,
          }}
        >
          <div style={{ border: `1px solid ${C.line}`, borderRadius: 8, background: C.bgPanel, padding: "18px 20px", display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", gap: 32, flexWrap: "wrap" }}>
              {/* Estado */}
              <div>
                <div style={{ fontSize: 10.5, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 9 }}>ESTADO</div>
                <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                  {ESTADOS.map((e) => {
                    const active = estadoFilters.includes(e);
                    const color = ESTADO_META[e].color;
                    return (
                      <div
                        key={e}
                        onClick={() => toggleEstado(e)}
                        style={{ fontSize: 12, padding: "6px 13px", borderRadius: 20, cursor: "pointer", border: `1px solid ${active ? color : C.line}`, color: active ? color : C.muted, background: active ? `${color}18` : "transparent" }}
                      >
                        {e}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* OR vinculada */}
              <div>
                <div style={{ fontSize: 10.5, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 9 }}>OR VINCULADA</div>
                <div style={{ display: "flex", gap: 4, padding: 3, border: `1px solid ${C.line}`, borderRadius: 7, background: C.bgField, width: "fit-content" }}>
                  {[["todas", "Todas"], ["con", "Con OR"], ["sin", "Sin OR"]].map(([val, label]) => (
                    <div
                      key={val}
                      onClick={() => setOrFilter(val)}
                      style={{ padding: "6px 12px", borderRadius: 5, fontSize: 12, cursor: "pointer", color: orFilter === val ? C.white : C.muted, background: orFilter === val ? `linear-gradient(135deg, ${C.accent}, #14413d)` : "transparent" }}
                    >
                      {label}
                    </div>
                  ))}
                </div>
              </div>

              {/* Rango de fechas */}
              <div>
                <div style={{ fontSize: 10.5, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 9 }}>RANGO DE FECHAS</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    type="date"
                    value={fechaDesde}
                    onChange={(e) => setFechaDesde(e.target.value)}
                    style={{ background: C.bgField, border: `1px solid ${C.line}`, borderRadius: 6, padding: "7px 10px", color: C.white, fontSize: 12.5, fontFamily: FONT_MONO, colorScheme: "dark" }}
                  />
                  <span style={{ color: C.faint, fontSize: 12 }}>—</span>
                  <input
                    type="date"
                    value={fechaHasta}
                    onChange={(e) => setFechaHasta(e.target.value)}
                    style={{ background: C.bgField, border: `1px solid ${C.line}`, borderRadius: 6, padding: "7px 10px", color: C.white, fontSize: 12.5, fontFamily: FONT_MONO, colorScheme: "dark" }}
                  />
                </div>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 14, borderTop: `1px solid ${C.line}` }}>
              <span style={{ fontSize: 12, color: C.muted }}>{filtered.length} ticket{filtered.length !== 1 ? "s" : ""} con estos filtros</span>
              {activeFilterCount > 0 && (
                <span onClick={limpiarFiltros} style={{ fontSize: 12.5, color: C.accentLight, cursor: "pointer" }}>
                  Limpiar filtros
                </span>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filtered.map((t) => (
            <TicketCard key={t.id} t={t} onOpen={setOpenTicket} />
          ))}
          {filtered.length === 0 && (
            <div style={{ padding: 40, textAlign: "center", color: C.muted, border: `1px solid ${C.line}`, borderRadius: 8 }}>Ningún ticket coincide con tu búsqueda.</div>
          )}
        </div>
      </main>

      {openTicket && <TicketDetailModal t={openTicket} onClose={() => setOpenTicket(null)} />}
    </div>
  );
}
