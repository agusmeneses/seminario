import React, { useState, useMemo } from "react";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  SlidersHorizontal,
  Calendar as CalendarIcon,
  List,
  User,
  Wrench,
  Monitor,
  Laptop,
  Router,
  Snowflake,
  Layers,
  Briefcase,
  Boxes,
  Building,
  ClipboardList,
  Repeat,
  ListChecks,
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

// ===================== Sidebar ===================== */
const NAV_GROUPS = [
  {
    type: "group", label: "Mantenimientos", icon: Wrench, key: "mantenimientos",
    items: [
      { label: "Órdenes de reparación", icon: Wrench, key: "ordenes" },
      { label: "Tickets", icon: ClipboardList, key: "tickets" },
      { label: "Planes preventivos", icon: Repeat, key: "planes" },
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

function Avatar({ initials, size = 32 }) {
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.38, fontFamily: FONT_MONO, color: C.white, background: `linear-gradient(135deg, ${C.accent}, ${C.line})`, flexShrink: 0 }}>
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
        <Avatar initials="AD" />
      </div>
    </div>
  );
}

const IconBtn = ({ children, onClick, disabled }) => (
  <div
    className="icon-btn"
    onClick={disabled ? undefined : onClick}
    style={{ width: 30, height: 30, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${C.line}`, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.4 : 1, flexShrink: 0 }}
  >
    {children}
  </div>
);

// ===================== Datos ===================== */
const TIPOS_EQUIPO = [
  { id: 1, nombre: "PC de Escritorio", icon: Monitor },
  { id: 2, nombre: "Notebook", icon: Laptop },
  { id: 4, nombre: "Equipamiento de Red", icon: Router },
  { id: 12, nombre: "Climatización", icon: Snowflake },
];
const EQUIPOS_POR_TIPO = { 1: 5, 2: 4, 4: 0, 12: 3 };
const ADMIN_ACTUAL = "admin";
const TAREAS_DISPONIBLES = ["Limpieza de Filtros", "Reemplazo de Cables pelados", "Chequeo de temperatura", "Revisión de discos", "Carga de gas refrigerante", "Chequeo de firmware", "Actualización de drivers"];
const TECNICOS_DISPONIBLES = ["Rodrigo Ferreyra", "Sofía Cardozo", "Nahuel Godoy", "Lucía Benítez", "Diego Ayala"];
const EMPRESAS_DISPONIBLES = ["ClimaTec S.A.", "ServiTec S.A.", "Mecánica Integral"];

const PLANES_INICIALES = [
  {
    id: 1, teqId: 1, descripcion: "Limpieza interna, cambio de pasta térmica y chequeo de temperatura de CPU y fuente.",
    periodoMeses: 3, inicioPeriodo: "2026-09-01", activo: true, creadoPor: "admin", creadoEl: "20/08/2026",
    tareas: [{ tarea: "Limpieza de Filtros", tipo: "Técnico", asignado: "Rodrigo Ferreyra" }, { tarea: "Chequeo de temperatura", tipo: "Técnico", asignado: "Sofía Cardozo" }],
  },
  {
    id: 2, teqId: 1, descripcion: "Verificación de cableado y conexiones de red en cada puesto de escritorio.",
    periodoMeses: 1, inicioPeriodo: "2026-09-10", activo: true, creadoPor: "Maria Fernanda Sosa", creadoEl: "01/08/2026",
    tareas: [{ tarea: "Reemplazo de Cables pelados", tipo: "Técnico", asignado: "Nahuel Godoy" }],
  },
  {
    id: 3, teqId: 2, descripcion: "Chequeo de batería, ventilación y actualización de drivers.",
    periodoMeses: 2, inicioPeriodo: "2026-09-15", activo: true, creadoPor: "admin", creadoEl: "25/08/2026",
    tareas: [{ tarea: "Actualización de drivers", tipo: "Técnico", asignado: "Lucía Benítez" }, { tarea: "Chequeo de temperatura", tipo: "Técnico", asignado: "Lucía Benítez" }],
  },
  {
    id: 4, teqId: 4, descripcion: "Revisión de firmware, reinicio controlado y verificación de logs de conectividad.",
    periodoMeses: 1, inicioPeriodo: "2026-08-20", activo: false, creadoPor: "admin", creadoEl: "10/07/2026",
    tareas: [{ tarea: "Chequeo de firmware", tipo: "Externa", asignado: "ServiTec S.A." }],
  },
  {
    id: 5, teqId: 12, descripcion: "Carga de gas, limpieza de filtros y medición de presión del sistema.",
    periodoMeses: 6, inicioPeriodo: "2026-09-05", activo: true, creadoPor: "Maria Fernanda Sosa", creadoEl: "15/07/2026",
    tareas: [{ tarea: "Carga de gas refrigerante", tipo: "Externa", asignado: "ClimaTec S.A." }, { tarea: "Limpieza de Filtros", tipo: "Técnico", asignado: "Diego Ayala" }],
  },
];

function tipoInfo(teqId) {
  return TIPOS_EQUIPO.find((t) => t.id === teqId);
}

function formatPeriodo(meses) {
  if (meses % 12 === 0 && meses >= 12) return `cada ${meses / 12} año${meses / 12 > 1 ? "s" : ""}`;
  return `cada ${meses} mes${meses > 1 ? "es" : ""}`;
}

function formatFechaCorta(iso) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

// ===================== Fila de plan ===================== */
function PlanRow({ plan, onOpen, onEdit, onDisable }) {
  const tipo = tipoInfo(plan.teqId);
  const TipoIcon = tipo.icon;
  return (
    <div onClick={() => onOpen(plan)} className="cat-row" style={{ display: "flex", alignItems: "center", gap: 14, padding: "13px 18px", borderBottom: `1px solid ${C.line}`, opacity: plan.activo ? 1 : 0.5, cursor: "pointer" }}>
      <div style={{ width: 32, height: 32, borderRadius: 7, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: C.accentSoft, border: `1px solid ${C.line}` }}>
        <Repeat size={14} color={C.accentLight} />
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: C.faint }}>#{plan.id}</span>
          <p style={{ margin: 0, fontFamily: FONT, fontSize: 14, color: C.white, lineHeight: 1.4 }}>{plan.descripcion}</p>
          {!plan.activo && <span style={{ fontSize: 10.5, color: C.faint, border: `1px solid ${C.line}`, borderRadius: 20, padding: "2px 8px" }}>Inhabilitado</span>}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 5, fontSize: 11.5, color: C.muted }}>
          <User size={11} /> Creado por {plan.creadoPor}
          <span style={{ color: C.faint }}>·</span>
          <ListChecks size={11} /> {plan.tareas.length} tarea{plan.tareas.length !== 1 ? "s" : ""}
        </div>
      </div>

      <div style={{ fontSize: 11.5, color: C.accentLight, border: `1px solid ${C.accent}55`, borderRadius: 20, padding: "5px 12px", flexShrink: 0, display: "flex", alignItems: "center", gap: 5, whiteSpace: "nowrap" }}>
        <Repeat size={11} /> {formatPeriodo(plan.periodoMeses)}
      </div>

      <div style={{ display: "flex", gap: 7, flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
        <IconBtn onClick={() => onEdit(plan)}><Pencil size={13} color={C.muted} /></IconBtn>
        <IconBtn onClick={() => onDisable(plan.id)} disabled={!plan.activo}><Trash2 size={13} color={C.muted} /></IconBtn>
      </div>
    </div>
  );
}

// ===================== Modal: Detalle (solo lectura) ===================== */
function PlanDetailModal({ plan, onClose, onEdit }) {
  const tipo = tipoInfo(plan.teqId);
  const TipoIcon = tipo.icon;
  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(2,8,9,0.72)", backdropFilter: "blur(5px)", zIndex: 20 }} />
      <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: 540, maxWidth: "94vw", maxHeight: "88vh", overflowY: "auto", background: `linear-gradient(180deg, ${C.bgPanel}, ${C.bg})`, border: `1px solid ${C.line}`, borderRadius: 10, zIndex: 21 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14, padding: "18px 22px", borderBottom: `1px solid ${C.line}` }}>
          <div style={{ display: "flex", gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: C.accentSoft, border: `1px solid ${C.line}` }}>
              <TipoIcon size={17} color={C.accentLight} />
            </div>
            <div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, letterSpacing: 2, color: C.accentLight, marginBottom: 4 }}>{tipo.nombre.toUpperCase()} · PLAN #{plan.id}</div>
              <h2 style={{ margin: 0, fontFamily: FONT, fontWeight: 500, fontSize: 16, lineHeight: 1.4, maxWidth: 360 }}>{plan.descripcion}</h2>
            </div>
          </div>
          <div onClick={onClose} className="icon-btn" style={{ width: 28, height: 28, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${C.line}`, cursor: "pointer", flexShrink: 0 }}>
            <X size={14} color={C.muted} />
          </div>
        </div>

        <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16, paddingBottom: 18, borderBottom: `1px solid ${C.line}` }}>
            <div>
              <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>PERÍODO</div>
              <div style={{ fontSize: 13, color: C.mutedStrong, marginTop: 4 }}>{formatPeriodo(plan.periodoMeses)}, desde el {formatFechaCorta(plan.inicioPeriodo)}</div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>EQUIPOS AFECTADOS</div>
              <div style={{ fontSize: 13, color: C.mutedStrong, marginTop: 4 }}>{EQUIPOS_POR_TIPO[plan.teqId] ?? 0} equipos de tipo {tipo.nombre}</div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>CREADO POR</div>
              <div style={{ display: "flex", alignItems: "center", gap: 7, marginTop: 5 }}>
                <Avatar initials={plan.creadoPor.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()} size={20} />
                <span style={{ fontSize: 13, color: C.mutedStrong }}>{plan.creadoPor}</span>
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>CREADO EL</div>
              <div style={{ fontSize: 13, color: C.mutedStrong, marginTop: 4, fontFamily: FONT_MONO }}>{plan.creadoEl}</div>
            </div>
          </div>

          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 10 }}>
              <ListChecks size={12} /> TAREAS ASOCIADAS
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {plan.tareas.map((t, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", borderRadius: 7, background: C.bgField, border: `1px solid ${C.line}` }}>
                  <div style={{ width: 26, height: 26, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", background: C.accentSoft, flexShrink: 0 }}>
                    {t.tipo === "Técnico" ? <Wrench size={13} color={C.accentLight} /> : <Building size={13} color={C.accentLight} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, color: C.white }}>{t.tarea}</div>
                    <div style={{ fontSize: 11.5, color: C.muted, marginTop: 1 }}>{t.tipo} · {t.asignado}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, padding: "16px 22px", borderTop: `1px solid ${C.line}` }}>
          <button onClick={onClose} style={{ padding: "10px 16px", borderRadius: 5, border: `1px solid ${C.line}`, background: "transparent", color: C.muted, fontSize: 13.5, fontFamily: FONT, cursor: "pointer" }}>Cerrar</button>
          <button onClick={() => onEdit(plan)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", borderRadius: 5, border: "none", color: C.white, fontSize: 13.5, fontFamily: FONT, background: C.accent, cursor: "pointer" }}>
            <Pencil size={14} /> Editar plan
          </button>
        </div>
      </div>
    </>
  );
}

// ===================== Modal: Alta / Edición ===================== */
function PlanModal({ plan, onClose, onSave }) {
  const isEdit = !!plan;
  const [form, setForm] = useState(
    plan
      ? { ...plan, duracionMeses: plan.periodoMeses }
      : { teqId: "", descripcion: "", duracionMeses: "", inicioPeriodo: "", activo: true, tareas: [] }
  );
  const [assignType, setAssignType] = useState("Técnico");
  const [tareaSel, setTareaSel] = useState("");
  const [asignadoSel, setAsignadoSel] = useState("");

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const addLinea = () => {
    if (!tareaSel || !asignadoSel) return;
    setForm((f) => ({ ...f, tareas: [...f.tareas, { tarea: tareaSel, tipo: assignType, asignado: asignadoSel }] }));
    setTareaSel("");
    setAsignadoSel("");
  };
  const removeLinea = (i) => setForm((f) => ({ ...f, tareas: f.tareas.filter((_, idx) => idx !== i) }));

  const isValid = form.teqId && form.descripcion.trim() && Number(form.duracionMeses) > 0 && form.inicioPeriodo && form.tareas.length > 0;

  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(2,8,9,0.72)", backdropFilter: "blur(5px)", zIndex: 20 }} />
      <div style={{ position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: 600, maxWidth: "94vw", maxHeight: "88vh", overflowY: "auto", background: `linear-gradient(180deg, ${C.bgPanel}, ${C.bg})`, border: `1px solid ${C.line}`, borderRadius: 10, zIndex: 21 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 22px", borderBottom: `1px solid ${C.line}` }}>
          <div>
            <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, letterSpacing: 2, color: C.accentLight, marginBottom: 4 }}>PLANES PREVENTIVOS</div>
            <h2 style={{ margin: 0, fontFamily: FONT, fontWeight: 500, fontSize: 18 }}>{isEdit ? "Editar plan" : "Nuevo plan preventivo"}</h2>
          </div>
          <div onClick={onClose} className="icon-btn" style={{ width: 28, height: 28, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${C.line}`, cursor: "pointer" }}>
            <X size={14} color={C.muted} />
          </div>
        </div>

        <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 18 }}>
          <div>
            <label style={{ fontSize: 13, color: C.mutedStrong, display: "block", marginBottom: 7 }}>Tipo de equipo <span style={{ color: C.accentLight }}>*</span></label>
            <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "10px 12px", border: `1px solid ${C.line}`, borderRadius: 5, background: C.bgField }}>
              <Layers size={15} color={C.muted} />
              <select value={form.teqId} onChange={(e) => setForm((f) => ({ ...f, teqId: Number(e.target.value) }))} style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: form.teqId ? C.white : C.faint, fontSize: 13.5, fontFamily: FONT, appearance: "none" }}>
                <option value="" disabled>Seleccionar tipo de equipo...</option>
                {TIPOS_EQUIPO.map((t) => <option key={t.id} value={t.id} style={{ background: C.bgPanel }}>{t.nombre}</option>)}
              </select>
              <ChevronDown size={14} color={C.muted} />
            </div>
          </div>

          <div>
            <label style={{ fontSize: 13, color: C.mutedStrong, display: "block", marginBottom: 7 }}>Descripción <span style={{ color: C.accentLight }}>*</span></label>
            <textarea value={form.descripcion} onChange={update("descripcion")} placeholder="Detallá qué incluye este mantenimiento preventivo..." rows={3} style={{ width: "100%", padding: "10px 12px", border: `1px solid ${C.line}`, borderRadius: 5, background: C.bgField, color: C.white, fontSize: 13.5, fontFamily: FONT, resize: "vertical" }} />
          </div>

          <div style={{ display: "flex", gap: 14 }}>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: 13, color: C.mutedStrong, display: "block", marginBottom: 7 }}>Inicio del período <span style={{ color: C.accentLight }}>*</span></label>
              <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "10px 12px", border: `1px solid ${C.line}`, borderRadius: 5, background: C.bgField }}>
                <CalendarIcon size={15} color={C.muted} />
                <input type="date" value={form.inicioPeriodo} onChange={update("inicioPeriodo")} style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: C.white, fontSize: 13, fontFamily: FONT_MONO, colorScheme: "dark" }} />
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: 13, color: C.mutedStrong, display: "block", marginBottom: 7 }}>Duración del período (meses) <span style={{ color: C.accentLight }}>*</span></label>
              <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "10px 12px", border: `1px solid ${C.line}`, borderRadius: 5, background: C.bgField }}>
                <Repeat size={15} color={C.muted} />
                <input type="number" min="1" value={form.duracionMeses} onChange={update("duracionMeses")} placeholder="Ej. 3" style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: C.white, fontSize: 13.5, fontFamily: FONT_MONO }} />
                <span style={{ fontSize: 12, color: C.faint }}>meses</span>
              </div>
            </div>
          </div>

          {/* Línea de tarea — mismo patrón que en Órdenes de reparación */}
          <div>
            <label style={{ fontSize: 13, color: C.mutedStrong, display: "block", marginBottom: 9 }}>Línea de tarea <span style={{ color: C.accentLight }}>*</span></label>

            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              {["Técnico", "Empresa externa"].map((opt) => {
                const value = opt === "Técnico" ? "Técnico" : "Externa";
                const active = assignType === value;
                return (
                  <div
                    key={opt}
                    onClick={() => { setAssignType(value); setAsignadoSel(""); }}
                    style={{ display: "flex", alignItems: "center", gap: 7, padding: "9px 16px", borderRadius: 7, fontSize: 13, cursor: "pointer", border: `1px solid ${active ? C.accent : C.line}`, color: active ? C.white : C.muted, background: active ? C.accent : "transparent", fontWeight: active ? 500 : 400 }}
                  >
                    {value === "Técnico" ? <Wrench size={14} /> : <Building size={14} />}
                    {opt}
                  </div>
                );
              })}
            </div>

            <div style={{ display: "flex", gap: 10, marginBottom: 10 }}>
              <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 9, padding: "10px 12px", border: `1px solid ${C.line}`, borderRadius: 7, background: C.bgField }}>
                <ListChecks size={14} color={C.muted} />
                <select value={tareaSel} onChange={(e) => setTareaSel(e.target.value)} style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: tareaSel ? C.white : C.faint, fontSize: 13, fontFamily: FONT, appearance: "none" }}>
                  <option value="">Buscar tarea genérica...</option>
                  {TAREAS_DISPONIBLES.map((t) => <option key={t} value={t} style={{ background: C.bgPanel }}>{t}</option>)}
                </select>
              </div>
              <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 9, padding: "10px 12px", border: `1px solid ${C.line}`, borderRadius: 7, background: C.bgField }}>
                <User size={14} color={C.muted} />
                <select value={asignadoSel} onChange={(e) => setAsignadoSel(e.target.value)} style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: asignadoSel ? C.white : C.faint, fontSize: 13, fontFamily: FONT, appearance: "none" }}>
                  <option value="">Buscar {assignType === "Técnico" ? "técnico" : "empresa"}...</option>
                  {(assignType === "Técnico" ? TECNICOS_DISPONIBLES : EMPRESAS_DISPONIBLES).map((n) => <option key={n} value={n} style={{ background: C.bgPanel }}>{n}</option>)}
                </select>
              </div>
              <div onClick={addLinea} className="icon-btn" style={{ width: 38, height: 38, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center", background: C.accent, cursor: "pointer", flexShrink: 0 }}>
                <Plus size={17} color={C.white} />
              </div>
            </div>

            <div style={{ border: `1px solid ${C.line}`, borderRadius: 7, padding: form.tareas.length ? "8px" : "20px 12px" }}>
              {form.tareas.length === 0 ? (
                <div style={{ textAlign: "center", fontSize: 12.5, color: C.faint, fontStyle: "italic" }}>No se han agregado líneas de tarea a este plan.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {form.tareas.map((l, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 6, background: C.bgField }}>
                      {l.tipo === "Técnico" ? <Wrench size={13} color={C.accentLight} /> : <Building size={13} color={C.accentLight} />}
                      <span style={{ fontSize: 12.5, color: C.white, flex: 1 }}>{l.tarea}</span>
                      <span style={{ fontSize: 11.5, color: C.muted }}>{l.asignado}</span>
                      <X size={13} color={C.faint} style={{ cursor: "pointer" }} onClick={() => removeLinea(i)} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, padding: "16px 22px", borderTop: `1px solid ${C.line}` }}>
          <button onClick={onClose} style={{ padding: "10px 16px", borderRadius: 5, border: `1px solid ${C.line}`, background: "transparent", color: C.muted, fontSize: 13.5, fontFamily: FONT, cursor: "pointer" }}>Cancelar</button>
          <button
            disabled={!isValid}
            onClick={() => isValid && onSave({ ...form, periodoMeses: Number(form.duracionMeses) })}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", borderRadius: 5, border: "none", color: C.white, fontSize: 13.5, fontFamily: FONT, background: isValid ? C.accent : C.line, cursor: isValid ? "pointer" : "not-allowed", opacity: isValid ? 1 : 0.6 }}
          >
            <Check size={15} /> {isEdit ? "Guardar cambios" : "Crear plan"}
          </button>
        </div>
      </div>
    </>
  );
}

// ===================== Vista calendario ===================== */
function PlanCalendar({ planes, month, setMonth }) {
  const start = new Date(month.getFullYear(), month.getMonth(), 1);
  const totalDays = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const leading = (start.getDay() + 6) % 7; // lunes = 0

  const cells = [];
  for (let i = 0; i < leading; i++) cells.push(null);
  for (let d = 1; d <= totalDays; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  function occurrencesForDay(day) {
    if (!day) return [];
    return planes.filter((p) => {
      if (!p.activo) return false;
      const [anioInicio, mesInicio, diaInicio] = p.inicioPeriodo.split("-").map(Number);
      const anioObjetivo = month.getFullYear();
      const mesObjetivo = month.getMonth();
      const diferenciaMeses = (anioObjetivo - anioInicio) * 12 + mesObjetivo - (mesInicio - 1);
      if (diferenciaMeses < 0 || diferenciaMeses % p.periodoMeses !== 0) return false;
      const ultimoDiaMes = new Date(anioObjetivo, mesObjetivo + 1, 0).getDate();
      const diaProgramado = Math.min(diaInicio, ultimoDiaMes);
      const fechaObjetivo = new Date(anioObjetivo, mesObjetivo, day);
      const fechaInicio = new Date(anioInicio, mesInicio - 1, diaInicio);
      return day === diaProgramado && fechaObjetivo >= fechaInicio;
    });
  }

  const monthLabel = month.toLocaleDateString("es-AR", { month: "long", year: "numeric" });

  return (
    <div style={{ border: `1px solid ${C.line}`, borderRadius: 8, background: C.bgPanel, overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 18px", borderBottom: `1px solid ${C.line}` }}>
        <div onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="icon-btn" style={{ width: 28, height: 28, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${C.line}`, cursor: "pointer" }}>
          <ChevronLeft size={14} color={C.muted} />
        </div>
        <div style={{ fontFamily: FONT, fontSize: 15, fontWeight: 500, textTransform: "capitalize" }}>{monthLabel}</div>
        <div onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="icon-btn" style={{ width: 28, height: 28, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${C.line}`, cursor: "pointer" }}>
          <ChevronRight size={14} color={C.muted} />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)" }}>
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
          <div key={i} style={{ textAlign: "center", fontSize: 11, color: C.faint, fontFamily: FONT_MONO, padding: "8px 0", borderBottom: `1px solid ${C.line}` }}>{d}</div>
        ))}
        {cells.map((day, i) => {
          const occ = occurrencesForDay(day);
          return (
            <div key={i} style={{ minHeight: 84, padding: "8px", borderBottom: `1px solid ${C.line}`, borderRight: (i + 1) % 7 !== 0 ? `1px solid ${C.line}` : "none", opacity: day ? 1 : 0.3 }}>
              {day && <div style={{ fontSize: 12, color: C.muted, fontFamily: FONT_MONO, marginBottom: 6 }}>{day}</div>}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                {occ.map((p) => {
                  const tipo = tipoInfo(p.teqId);
                  const TipoIcon = tipo.icon;
                  return (
                    <div key={p.id} title={`${tipo.nombre} — ${p.descripcion}`} style={{ width: 20, height: 20, borderRadius: 5, display: "flex", alignItems: "center", justifyContent: "center", background: C.accentSoft, border: `1px solid ${C.accent}55` }}>
                      <TipoIcon size={11} color={C.accentLight} />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ===================== Página ===================== */
export default function PlanesMantenimiento() {
  const [planes, setPlanes] = useState(PLANES_INICIALES);
  const [query, setQuery] = useState("");
  const [tipoFiltro, setTipoFiltro] = useState("Todos");
  const [estadoFiltro, setEstadoFiltro] = useState("Activos");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [view, setView] = useState("lista"); // lista | calendario
  const [calMonth, setCalMonth] = useState(new Date(2026, 9, 1));

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [detailPlan, setDetailPlan] = useState(null);

  const q = query.toLowerCase();
  const filtrados = planes.filter((p) => {
    const matchesQuery = p.descripcion.toLowerCase().includes(q) || tipoInfo(p.teqId).nombre.toLowerCase().includes(q);
    const matchesTipo = tipoFiltro === "Todos" || tipoInfo(p.teqId).nombre === tipoFiltro;
    const matchesEstado = estadoFiltro === "Todos" || (estadoFiltro === "Activos" && p.activo) || (estadoFiltro === "Inhabilitados" && !p.activo);
    return matchesQuery && matchesTipo && matchesEstado;
  });

  const grupos = TIPOS_EQUIPO.map((t) => ({ tipo: t, planes: filtrados.filter((p) => p.teqId === t.id) })).filter((g) => g.planes.length > 0);

  const activeFilterCount = (tipoFiltro !== "Todos" ? 1 : 0) + (estadoFiltro !== "Activos" ? 1 : 0);

  const handleDisable = (id) => setPlanes((ps) => ps.map((p) => (p.id === id ? { ...p, activo: false } : p)));

  const handleSave = (form) => {
    if (editingPlan) {
      setPlanes((ps) => ps.map((p) => (p.id === editingPlan.id ? { ...p, teqId: form.teqId, descripcion: form.descripcion, periodoMeses: form.periodoMeses, inicioPeriodo: form.inicioPeriodo, tareas: form.tareas } : p)));
    } else {
      setPlanes((ps) => [...ps, { id: Math.max(...ps.map((p) => p.id)) + 1, teqId: form.teqId, descripcion: form.descripcion, periodoMeses: form.periodoMeses, inicioPeriodo: form.inicioPeriodo, activo: true, creadoPor: ADMIN_ACTUAL, creadoEl: "05/10/2026", tareas: form.tareas }]);
    }
    setModalOpen(false);
    setEditingPlan(null);
  };

  return (
    <div style={{ background: C.bg, minHeight: "100vh", display: "flex", fontFamily: FONT, color: C.white }}>
      <style>{`
        @import url('https://api.fontshare.com/v2/css?f[]=chillax@400,500,600,700&display=swap');
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap');
        * { box-sizing: border-box; }
        .nav-item { transition: background .15s ease, color .15s ease; cursor:pointer; }
        .icon-btn { transition: background .15s ease; }
        .icon-btn:hover { background: rgba(255,255,255,0.06); }
        .cat-row:hover { background: rgba(255,255,255,0.02); }
        .tab-item { transition: color .15s ease, border-color .15s ease; cursor:pointer; }
        .chip { transition: border-color .15s ease, color .15s ease; cursor:pointer; }
        input::placeholder, textarea::placeholder { color: ${C.faint}; }
        select option { color: ${C.white}; }
      `}</style>

      <Sidebar activeKey="planes" />

      <main style={{ flex: 1, padding: "28px 36px", minWidth: 0 }}>
        <Header title="Mantenimientos" />

        <div style={{ display: "flex", gap: 4, borderBottom: `1px solid ${C.line}`, marginBottom: 20 }}>
          <div className="tab-item" style={{ display: "flex", alignItems: "center", gap: 7, padding: "10px 16px", fontSize: 13.5, color: C.muted, borderBottom: "2px solid transparent", marginBottom: -1 }}><Wrench size={14} /> Órdenes de reparación</div>
          <div className="tab-item" style={{ display: "flex", alignItems: "center", gap: 7, padding: "10px 16px", fontSize: 13.5, color: C.muted, borderBottom: "2px solid transparent", marginBottom: -1 }}><ClipboardList size={14} /> Tickets</div>
          <div className="tab-item" style={{ display: "flex", alignItems: "center", gap: 7, padding: "10px 16px", fontSize: 13.5, color: C.white, borderBottom: `2px solid ${C.accent}`, marginBottom: -1 }}><Repeat size={14} /> Planes preventivos</div>
        </div>

        {/* Toolbar */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", border: `1px solid ${C.line}`, borderRadius: 30, background: C.bgPanel, flex: 1, maxWidth: 360 }}>
            <Search size={15} color={C.muted} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por descripción o tipo..." style={{ background: "transparent", border: "none", outline: "none", color: C.white, fontSize: 13.5, width: "100%", fontFamily: FONT }} />
          </div>

          <div
            onClick={() => setFiltersOpen((f) => !f)}
            className="icon-btn"
            style={{ position: "relative", width: 40, height: 40, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${filtersOpen || activeFilterCount > 0 ? C.accent : C.line}`, background: filtersOpen ? C.accentSoft : "transparent", cursor: "pointer", flexShrink: 0 }}
          >
            <SlidersHorizontal size={16} color={filtersOpen || activeFilterCount > 0 ? C.accentLight : C.muted} />
            {activeFilterCount > 0 && (
              <span style={{ position: "absolute", top: -5, right: -5, width: 16, height: 16, borderRadius: "50%", background: C.accent, color: C.white, fontSize: 9.5, fontFamily: FONT_MONO, display: "flex", alignItems: "center", justifyContent: "center", border: `1.5px solid ${C.bg}` }}>{activeFilterCount}</span>
            )}
          </div>

          <div
            onClick={() => setView((v) => (v === "lista" ? "calendario" : "lista"))}
            className="icon-btn"
            style={{ width: 40, height: 40, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${view === "calendario" ? C.accent : C.line}`, background: view === "calendario" ? C.accentSoft : "transparent", cursor: "pointer", flexShrink: 0 }}
          >
            {view === "lista" ? <CalendarIcon size={16} color={C.muted} /> : <List size={16} color={C.accentLight} />}
          </div>

          <div
            onClick={() => { setEditingPlan(null); setModalOpen(true); }}
            style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8, padding: "0 18px", height: 40, borderRadius: 30, border: `1px solid ${C.accent}`, color: C.accentLight, fontSize: 13, cursor: "pointer", flexShrink: 0 }}
          >
            Nuevo plan <Plus size={15} />
          </div>
        </div>

        {/* Panel de filtros */}
        <div style={{ maxHeight: filtersOpen ? 140 : 0, opacity: filtersOpen ? 1 : 0, overflow: "hidden", transition: "max-height .25s ease, opacity .2s ease, margin .25s ease", marginBottom: filtersOpen ? 18 : 0 }}>
          <div style={{ border: `1px solid ${C.line}`, borderRadius: 8, background: C.bgPanel, padding: "16px 20px", display: "flex", gap: 32, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontSize: 10.5, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 9 }}>TIPO DE EQUIPO</div>
              <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
                {["Todos", ...TIPOS_EQUIPO.map((t) => t.nombre)].map((t) => (
                  <div key={t} className="chip" onClick={() => setTipoFiltro(t)} style={{ fontSize: 12, padding: "6px 13px", borderRadius: 20, border: `1px solid ${tipoFiltro === t ? C.accent : C.line}`, color: tipoFiltro === t ? C.white : C.muted, background: tipoFiltro === t ? C.accentSoft : "transparent" }}>{t}</div>
                ))}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10.5, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 9 }}>ESTADO</div>
              <div style={{ display: "flex", gap: 4, padding: 3, border: `1px solid ${C.line}`, borderRadius: 7, background: C.bgField, width: "fit-content" }}>
                {["Activos", "Inhabilitados", "Todos"].map((f) => (
                  <div key={f} onClick={() => setEstadoFiltro(f)} style={{ padding: "6px 12px", borderRadius: 5, fontSize: 12, cursor: "pointer", color: estadoFiltro === f ? C.white : C.muted, background: estadoFiltro === f ? `linear-gradient(135deg, ${C.accent}, #14413d)` : "transparent" }}>{f}</div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {view === "lista" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {grupos.map((g) => (
              <div key={g.tipo.id} style={{ border: `1px solid ${C.line}`, borderRadius: 8, background: C.bgPanel, overflow: "hidden" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "11px 18px", borderBottom: `1px solid ${C.line}`, background: C.bgField }}>
                  <g.tipo.icon size={14} color={C.accentLight} />
                  <span style={{ fontFamily: FONT, fontWeight: 500, fontSize: 13.5, color: C.white }}>{g.tipo.nombre}</span>
                  <span style={{ fontSize: 11, color: C.faint, fontFamily: FONT_MONO }}>{g.planes.length} plan{g.planes.length !== 1 ? "es" : ""}</span>
                </div>
                {g.planes.map((p) => (
                  <PlanRow key={p.id} plan={p} onOpen={setDetailPlan} onEdit={(pl) => { setEditingPlan(pl); setModalOpen(true); }} onDisable={handleDisable} />
                ))}
              </div>
            ))}
            {grupos.length === 0 && <div style={{ padding: 40, textAlign: "center", color: C.muted, border: `1px solid ${C.line}`, borderRadius: 8 }}>Ningún plan coincide con tu búsqueda.</div>}
          </div>
        ) : (
          <PlanCalendar planes={planes} month={calMonth} setMonth={setCalMonth} />
        )}
      </main>

      {modalOpen && <PlanModal plan={editingPlan} onClose={() => { setModalOpen(false); setEditingPlan(null); }} onSave={handleSave} />}
      {detailPlan && (
        <PlanDetailModal
          plan={detailPlan}
          onClose={() => setDetailPlan(null)}
          onEdit={(pl) => { setDetailPlan(null); setEditingPlan(pl); setModalOpen(true); }}
        />
      )}
    </div>
  );
}
