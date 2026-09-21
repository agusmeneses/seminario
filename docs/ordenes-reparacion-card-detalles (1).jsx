import React, { useState } from "react";
import {
  Search,
  Plus,
  X,
  Trash2,
  User,
  Briefcase,
  Layers,
  Monitor,
  Wrench,
  Truck,
  Building2,
  MapPin,
  Building,
  AlertTriangle,
  ClipboardList,
  ChevronLeft,
  FileText,
  ListChecks,
  Snowflake,
  Camera,
  Printer,
  Cog,
  Check,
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
  warmSoft: "rgba(201,117,79,0.16)",
};

const FONT = "'Chillax','Inter',sans-serif";
const FONT_MONO = "'JetBrains Mono', monospace";

const PRIORITY_META = {
  Baja: { color: C.accentLight, soft: "rgba(79,168,159,0.14)" },
  Media: { color: C.accent, soft: C.accentSoft },
  Alta: { color: C.warm, soft: C.warmSoft },
};

const ESTADO_META = {
  Abierta: { label: "Abierta", color: C.accentLight, style: "outline" },
  "En curso": { label: "En curso", color: C.accent, style: "filled" },
  Cerrada: { label: "Cerrada", color: C.muted, style: "muted" },
};

const TIPO_ICON = {
  Notebook: Monitor,
  Impresora: Printer,
  Climatización: Snowflake,
  Maquinaria: Cog,
  Seguridad: Camera,
};

const ORDENES = [
  {
    id: 11, equipo: "Notebook de Fer", tipo: "Notebook", desc: "Pantalla con parpadeo intermitente y apagados aleatorios durante el uso.", prioridad: "Media", estado: "Abierta", plan: "Correctivo", fechaAlta: "19/09/2026", fechaFin: null, tecnicos: ["RF"], tareasTotal: 3, tareasHechas: 0,
    tecnicosFull: [{ initials: "RF", nombre: "Rodrigo Ferreyra" }],
    lineas: [
      { tarea: "Diagnóstico de placa de video", tipo: "Técnico", asignado: "Rodrigo Ferreyra", hecha: false },
      { tarea: "Test de estrés de batería", tipo: "Técnico", asignado: "Rodrigo Ferreyra", hecha: false },
      { tarea: "Reemplazo de flex de pantalla", tipo: "Externa", asignado: "ServiTec S.A.", hecha: false },
    ],
  },
  {
    id: 10, equipo: "Impresora HP LaserJet", tipo: "Impresora", desc: "No responde a la cola de impresión desde el sector administrativo.", prioridad: "Media", estado: "Abierta", plan: "Correctivo", fechaAlta: "19/09/2026", fechaFin: null, tecnicos: ["SC"], tareasTotal: 2, tareasHechas: 1,
    tecnicosFull: [{ initials: "SC", nombre: "Sofía Cardozo" }],
    lineas: [
      { tarea: "Revisión de driver y cola de impresión", tipo: "Técnico", asignado: "Sofía Cardozo", hecha: true },
      { tarea: "Limpieza de cabezal", tipo: "Técnico", asignado: "Sofía Cardozo", hecha: false },
    ],
  },
  {
    id: 9, equipo: "Aire acondicionado — Sala servidores", tipo: "Climatización", desc: "Pérdida de gas refrigerante, temperatura por encima del rango seguro.", prioridad: "Alta", estado: "En curso", plan: "Correctivo", fechaAlta: "17/09/2026", fechaFin: null, tecnicos: ["NG", "LB"], tareasTotal: 4, tareasHechas: 2,
    tecnicosFull: [{ initials: "NG", nombre: "Nahuel Godoy" }, { initials: "LB", nombre: "Lucía Benítez" }],
    lineas: [
      { tarea: "Medición de presión de gas", tipo: "Técnico", asignado: "Nahuel Godoy", hecha: true },
      { tarea: "Detección de fuga", tipo: "Técnico", asignado: "Nahuel Godoy", hecha: true },
      { tarea: "Carga de gas refrigerante", tipo: "Externa", asignado: "ClimaTec S.A.", hecha: false },
      { tarea: "Verificación de temperatura post-carga", tipo: "Técnico", asignado: "Lucía Benítez", hecha: false },
    ],
  },
  {
    id: 8, equipo: "Torno CNC — Línea 2", tipo: "Maquinaria", desc: "Vibración excesiva en el husillo principal durante el mecanizado.", prioridad: "Alta", estado: "Cerrada", plan: "Correctivo", fechaAlta: "12/09/2026", fechaFin: "15/09/2026", tecnicos: ["DA"], tareasTotal: 5, tareasHechas: 5,
    tecnicosFull: [{ initials: "DA", nombre: "Diego Ayala" }],
    lineas: [
      { tarea: "Diagnóstico de rodamientos", tipo: "Técnico", asignado: "Diego Ayala", hecha: true },
      { tarea: "Balanceo de husillo", tipo: "Externa", asignado: "Mecánica Integral", hecha: true },
      { tarea: "Reemplazo de rodamientos", tipo: "Externa", asignado: "Mecánica Integral", hecha: true },
      { tarea: "Lubricación general", tipo: "Técnico", asignado: "Diego Ayala", hecha: true },
      { tarea: "Prueba de mecanizado", tipo: "Técnico", asignado: "Diego Ayala", hecha: true },
    ],
  },
  {
    id: 7, equipo: "Cámara de seguridad — Acceso norte", tipo: "Seguridad", desc: "Imagen distorsionada durante la noche, posible falla del sensor IR.", prioridad: "Baja", estado: "Cerrada", plan: "Correctivo", fechaAlta: "08/09/2026", fechaFin: "10/09/2026", tecnicos: ["CZ"], tareasTotal: 1, tareasHechas: 1,
    tecnicosFull: [{ initials: "CZ", nombre: "Camila Zabala" }],
    lineas: [
      { tarea: "Reemplazo de sensor IR", tipo: "Técnico", asignado: "Camila Zabala", hecha: true },
    ],
  },
];

const NAV = [
  { label: "Usuarios", icon: User },
  { label: "Especialidades", icon: Briefcase },
  { label: "Tipos de equipos", icon: Layers },
  { label: "Equipos", icon: Monitor },
  { label: "Órdenes de reparación", icon: Wrench, active: true },
  { label: "Proveedores", icon: Truck },
  { label: "Edificios", icon: Building2 },
  { label: "Ubicaciones", icon: MapPin },
  { label: "Empresas externas", icon: Building },
  { label: "Fallas genéricas", icon: AlertTriangle },
  { label: "Tareas genéricas", icon: ClipboardList },
];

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

function EstadoBadge({ estado }) {
  const m = ESTADO_META[estado];
  const filled = m.style === "filled";
  const muted = m.style === "muted";
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        padding: "5px 11px",
        borderRadius: 20,
        fontSize: 11.5,
        fontWeight: 500,
        border: `1px solid ${muted ? C.line : m.color}`,
        color: muted ? C.muted : filled ? C.white : m.color,
        background: filled ? `linear-gradient(135deg, ${C.accent}, #14413d)` : muted ? "transparent" : `${m.color}18`,
      }}
    >
      {estado === "En curso" && (
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            background: C.accentLight,
            boxShadow: "none",
            animation: "pulseDot 1.6s ease-in-out infinite",
          }}
        />
      )}
      {m.label}
    </div>
  );
}

function Avatar({ initials, size = 26 }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.4,
        fontFamily: FONT_MONO,
        color: C.white,
        background: `linear-gradient(135deg, ${C.accent}, ${C.line})`,
        border: `1.5px solid ${C.bgPanel}`,
        flexShrink: 0,
      }}
    >
      {initials}
    </div>
  );
}

function OrderTicket({ o, onClick }) {
  const pMeta = PRIORITY_META[o.prioridad];
  const TipoIcon = TIPO_ICON[o.tipo] || Monitor;
  const progressPct = o.tareasTotal ? Math.round((o.tareasHechas / o.tareasTotal) * 100) : 0;

  return (
    <div
      className="ticket-row"
      onClick={onClick}
      style={{
        display: "flex",
        border: `1px solid ${C.line}`,
        borderRadius: 8,
        overflow: "hidden",
        background: C.bgPanel,
        position: "relative",
        cursor: "pointer",
      }}
    >
      {/* Stub */}
      <div
        style={{
          width: 108,
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 4,
          padding: "18px 8px",
          background: `linear-gradient(160deg, ${pMeta.soft}, ${C.bg})`,
          position: "relative",
        }}
      >
        <div style={{ fontFamily: FONT_MONO, fontSize: 10, letterSpacing: 1.5, color: C.faint }}>ORDEN N.º</div>
        <div style={{ fontFamily: FONT, fontSize: 26, fontWeight: 600, color: C.white, lineHeight: 1 }}>
          {String(o.id).padStart(3, "0")}
        </div>
        <div
          style={{
            marginTop: 6,
            fontSize: 9.5,
            fontFamily: FONT_MONO,
            letterSpacing: 1,
            color: pMeta.color,
            border: `1px solid ${pMeta.color}55`,
            borderRadius: 20,
            padding: "3px 9px",
            textTransform: "uppercase",
          }}
        >
          {o.prioridad}
        </div>
      </div>

      {/* Perforation */}
      <div style={{ position: "relative", width: 0 }}>
        <div style={{ position: "absolute", top: 0, bottom: 0, borderLeft: `2px dashed ${C.line}` }} />
        <div style={{ position: "absolute", top: -1, left: -6, width: 12, height: 12, borderRadius: "50%", background: C.bg, border: `1px solid ${C.line}` }} />
        <div style={{ position: "absolute", bottom: -1, left: -6, width: 12, height: 12, borderRadius: "50%", background: C.bg, border: `1px solid ${C.line}` }} />
      </div>

      {/* Body */}
      <div style={{ flex: 1, padding: "16px 22px 16px 26px", position: "relative", minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, color: C.accentLight, fontSize: 11, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 4 }}>
              <TipoIcon size={12} strokeWidth={2} />
              {o.tipo.toUpperCase()}
            </div>
            <h3 style={{ margin: 0, fontFamily: FONT, fontWeight: 500, fontSize: 17, color: C.white }}>{o.equipo}</h3>
            <p style={{ margin: "5px 0 0", fontSize: 12.5, color: C.muted, maxWidth: 520, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {o.desc}
            </p>
          </div>
          <EstadoBadge estado={o.estado} />
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 26, marginTop: 16, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>PLAN</div>
            <div style={{ fontSize: 12.5, color: C.mutedStrong, marginTop: 2 }}>{o.plan}</div>
          </div>
          <div>
            <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>ALTA</div>
            <div style={{ fontSize: 12.5, color: C.mutedStrong, marginTop: 2, fontFamily: FONT_MONO }}>{o.fechaAlta}</div>
          </div>
          <div>
            <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>FIN</div>
            <div style={{ fontSize: 12.5, marginTop: 2, fontFamily: o.fechaFin ? FONT_MONO : FONT, color: o.fechaFin ? C.mutedStrong : C.accentLight, fontStyle: o.fechaFin ? "normal" : "italic" }}>
              {o.fechaFin || "En curso"}
            </div>
          </div>

          {/* Progreso de líneas de tarea */}
          <div style={{ flex: 1, minWidth: 130, maxWidth: 200 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 5 }}>
              <span>TAREAS</span>
              <span>{o.tareasHechas}/{o.tareasTotal}</span>
            </div>
            <div style={{ height: 4, borderRadius: 3, background: C.line, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${progressPct}%`, borderRadius: 3, background: `linear-gradient(90deg, ${C.accent}, ${C.accentLight})` }} />
            </div>
          </div>

          <div style={{ display: "flex", marginLeft: -6 }}>
            {o.tecnicos.map((t, i) => (
              <div key={t} style={{ marginLeft: i === 0 ? 0 : -8 }}>
                <Avatar initials={t} />
              </div>
            ))}
          </div>

          <div
            className="icon-btn"
            onClick={(e) => e.stopPropagation()}
            style={{
              marginLeft: "auto",
              width: 30,
              height: 30,
              borderRadius: 6,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: `1px solid ${C.line}`,
              cursor: "pointer",
            }}
          >
            <Trash2 size={14} color={C.muted} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ===================== Modal: Nueva Orden =====================
function NuevaOrdenModal({ onClose }) {
  const [lineas, setLineas] = useState([
    { id: 1, tarea: "Diagnóstico de falla eléctrica", tipo: "Técnico", asignado: "Rodrigo Ferreyra" },
    { id: 2, tarea: "Reemplazo de gas refrigerante", tipo: "Externa", asignado: "ClimaTec S.A." },
  ]);
  const [assignType, setAssignType] = useState("Técnico");

  const removeLinea = (id) => setLineas((l) => l.filter((x) => x.id !== id));

  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(2,8,9,0.72)", backdropFilter: "blur(5px)" }} />
      <div
        style={{
          position: "fixed",
          top: "50%",
          left: "50%",
          transform: "translate(-50%,-50%)",
          width: 640,
          maxWidth: "94vw",
          maxHeight: "88vh",
          overflowY: "auto",
          background: `linear-gradient(180deg, ${C.bgPanel}, ${C.bg})`,
          border: `1px solid ${C.line}`,
          borderRadius: 12,
          zIndex: 20,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px 24px", borderBottom: `1px solid ${C.line}` }}>
          <div>
            <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, letterSpacing: 2, color: C.accentLight, marginBottom: 4 }}>ÓRDENES / ALTA</div>
            <h2 style={{ margin: 0, fontFamily: FONT, fontWeight: 500, fontSize: 19 }}>Nueva orden de reparación</h2>
          </div>
          <div onClick={onClose} className="icon-btn" style={{ width: 30, height: 30, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${C.line}`, cursor: "pointer" }}>
            <X size={15} color={C.muted} />
          </div>
        </div>

        <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ display: "flex", gap: 14 }}>
            <div style={{ flex: 2 }}>
              <label style={{ fontSize: 12.5, color: C.mutedStrong, fontWeight: 500, display: "block", marginBottom: 7 }}>
                Equipo a reparar <span style={{ color: C.accentLight }}>*</span>
              </label>
              <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "10px 12px", border: `1px solid ${C.line}`, borderRadius: 7, background: C.bgField }}>
                <Monitor size={15} color={C.muted} />
                <span style={{ fontSize: 13.5, color: C.faint }}>Seleccionar equipo...</span>
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: 12.5, color: C.mutedStrong, fontWeight: 500, display: "block", marginBottom: 7 }}>Prioridad</label>
              <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "10px 12px", border: `1px solid ${C.accent}`, borderRadius: 7, background: C.accentSoft }}>
                <AlertTriangle size={15} color={C.accentLight} />
                <span style={{ fontSize: 13.5, color: C.white }}>Media</span>
              </div>
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12.5, color: C.mutedStrong, fontWeight: 500, display: "block", marginBottom: 7 }}>
              Descripción del problema <span style={{ color: C.accentLight }}>*</span>
            </label>
            <div style={{ display: "flex", gap: 9, padding: "12px", border: `1px solid ${C.line}`, borderRadius: 7, background: C.bgField }}>
              <FileText size={15} color={C.muted} style={{ marginTop: 2, flexShrink: 0 }} />
              <span style={{ fontSize: 13.5, color: C.faint }}>Detalla el desperfecto técnico o trabajo a realizar en el equipo...</span>
            </div>
          </div>

          {/* Líneas de tarea — rediseñado */}
          <div style={{ border: `1px solid ${C.line}`, borderRadius: 9, overflow: "hidden" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 16px", background: C.bgField, borderBottom: `1px solid ${C.line}` }}>
              <ListChecks size={15} color={C.accentLight} />
              <span style={{ fontSize: 13, fontWeight: 500, color: C.white }}>Líneas de tarea</span>
              <span style={{ marginLeft: "auto", fontSize: 11.5, color: C.faint, fontFamily: FONT_MONO }}>{lineas.length} agregadas</span>
            </div>

            <div style={{ padding: lineas.length ? "10px 12px" : "22px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
              {lineas.length === 0 && (
                <div style={{ textAlign: "center", fontSize: 12.5, color: C.faint, fontStyle: "italic" }}>
                  No se han agregado líneas de tarea a esta orden.
                </div>
              )}
              {lineas.map((l) => (
                <div
                  key={l.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "10px 12px",
                    borderRadius: 7,
                    background: C.bgField,
                    border: `1px solid ${C.line}`,
                  }}
                >
                  <div
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 6,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: C.accentSoft,
                      flexShrink: 0,
                    }}
                  >
                    {l.tipo === "Técnico" ? <Wrench size={13} color={C.accentLight} /> : <Building size={13} color={C.accentLight} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, color: C.white }}>{l.tarea}</div>
                    <div style={{ fontSize: 11.5, color: C.muted, marginTop: 1 }}>
                      {l.tipo} · {l.asignado}
                    </div>
                  </div>
                  <div onClick={() => removeLinea(l.id)} className="icon-btn" style={{ width: 24, height: 24, borderRadius: 5, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                    <X size={13} color={C.faint} />
                  </div>
                </div>
              ))}
            </div>

            {/* Composer para agregar línea */}
            <div style={{ padding: "12px", borderTop: `1px dashed ${C.line}`, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "9px 11px", border: `1px solid ${C.line}`, borderRadius: 6, background: C.bg }}>
                <ListChecks size={14} color={C.muted} />
                <span style={{ fontSize: 12.5, color: C.faint }}>Seleccionar tarea...</span>
              </div>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <div style={{ display: "flex", gap: 4, padding: 3, border: `1px solid ${C.line}`, borderRadius: 6, background: C.bg }}>
                  {["Técnico", "Externa"].map((t) => (
                    <div
                      key={t}
                      onClick={() => setAssignType(t)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: 4,
                        fontSize: 12,
                        cursor: "pointer",
                        color: assignType === t ? C.white : C.muted,
                        background: assignType === t ? `linear-gradient(135deg, ${C.accent}, #14413d)` : "transparent",
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      {t === "Técnico" ? <Wrench size={12} /> : <Building size={12} />}
                      {t}
                    </div>
                  ))}
                </div>
                <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 9, padding: "9px 11px", border: `1px solid ${C.line}`, borderRadius: 6, background: C.bg }}>
                  <User size={14} color={C.muted} />
                  <span style={{ fontSize: 12.5, color: C.faint }}>Seleccionar {assignType === "Técnico" ? "técnico" : "empresa"}...</span>
                </div>
                <div
                  className="icon-btn"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 6,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: `linear-gradient(135deg, ${C.accent}, #1a504c)`,
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                >
                  <Plus size={16} color={C.white} />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, padding: "16px 24px", borderTop: `1px solid ${C.line}` }}>
          <button onClick={onClose} style={{ padding: "10px 16px", borderRadius: 6, border: `1px solid ${C.line}`, background: "transparent", color: C.muted, fontSize: 13.5, fontFamily: FONT }}>
            Cancelar
          </button>
          <button
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 18px",
              borderRadius: 6,
              border: "none",
              color: C.white,
              fontSize: 13.5,
              fontWeight: 500,
              fontFamily: FONT,
              background: `linear-gradient(135deg, ${C.accent}, #1a504c)`,
            }}
          >
            <Check size={15} />
            Guardar
          </button>
        </div>
      </div>
    </>
  );
}

// ===================== Modal: Detalle de orden =====================
function DetailModal({ o, onClose }) {
  const pMeta = PRIORITY_META[o.prioridad];
  const TipoIcon = TIPO_ICON[o.tipo] || Monitor;
  const progressPct = o.tareasTotal ? Math.round((o.tareasHechas / o.tareasTotal) * 100) : 0;

  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(2,8,9,0.72)", backdropFilter: "blur(5px)", zIndex: 15 }} />
      <div
        style={{
          position: "fixed",
          top: "50%",
          left: "50%",
          transform: "translate(-50%,-50%)",
          width: 560,
          maxWidth: "94vw",
          maxHeight: "88vh",
          overflowY: "auto",
          background: `linear-gradient(180deg, ${C.bgPanel}, ${C.bg})`,
          border: `1px solid ${C.line}`,
          borderRadius: 12,
          zIndex: 20,
        }}
      >
        {/* Header estilo talón */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            padding: "22px 24px",
            borderBottom: `1px solid ${C.line}`,
            background: `linear-gradient(160deg, ${pMeta.soft}, transparent)`,
            position: "relative",
          }}
        >
          <div style={{ textAlign: "center" }}>
            <div style={{ fontFamily: FONT_MONO, fontSize: 9.5, letterSpacing: 1.5, color: C.faint }}>ORDEN N.º</div>
            <div style={{ fontFamily: FONT, fontSize: 30, fontWeight: 600, lineHeight: 1.1 }}>{String(o.id).padStart(3, "0")}</div>
          </div>
          <div style={{ width: 1, alignSelf: "stretch", background: C.line }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, color: C.accentLight, fontSize: 11, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 4 }}>
              <TipoIcon size={12} strokeWidth={2} />
              {o.tipo.toUpperCase()}
            </div>
            <h2 style={{ margin: 0, fontFamily: FONT, fontWeight: 500, fontSize: 19 }}>{o.equipo}</h2>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
            <EstadoBadge estado={o.estado} />
            <div
              style={{
                fontSize: 10.5,
                fontFamily: FONT_MONO,
                letterSpacing: 1,
                color: pMeta.color,
                border: `1px solid ${pMeta.color}55`,
                borderRadius: 20,
                padding: "3px 10px",
                textTransform: "uppercase",
              }}
            >
              {o.prioridad}
            </div>
          </div>
          <div onClick={onClose} className="icon-btn" style={{ position: "absolute", top: 16, right: 16, width: 28, height: 28, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${C.line}`, cursor: "pointer", background: C.bg }}>
            <X size={14} color={C.muted} />
          </div>
        </div>

        <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 22 }}>
          {/* Descripción */}
          <div>
            <div style={{ fontSize: 11, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
              <FileText size={12} /> DESCRIPCIÓN DEL PROBLEMA
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: C.mutedStrong, lineHeight: 1.6 }}>{o.desc}</p>
          </div>

          {/* Meta grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, padding: "16px 0", borderTop: `1px solid ${C.line}`, borderBottom: `1px solid ${C.line}` }}>
            <div>
              <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>PLAN MTTO.</div>
              <div style={{ fontSize: 13, color: C.mutedStrong, marginTop: 4 }}>{o.plan}</div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>FECHA ALTA</div>
              <div style={{ fontSize: 13, color: C.mutedStrong, marginTop: 4, fontFamily: FONT_MONO }}>{o.fechaAlta}</div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>FECHA FIN</div>
              <div style={{ fontSize: 13, marginTop: 4, fontFamily: o.fechaFin ? FONT_MONO : FONT, color: o.fechaFin ? C.mutedStrong : C.accentLight, fontStyle: o.fechaFin ? "normal" : "italic" }}>
                {o.fechaFin || "En curso"}
              </div>
            </div>
          </div>

          {/* Técnicos asignados */}
          <div>
            <div style={{ fontSize: 11, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1, marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
              <User size={12} /> ASIGNADOS
            </div>
            <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
              {o.tecnicosFull.map((t) => (
                <div key={t.initials} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Avatar initials={t.initials} size={28} />
                  <span style={{ fontSize: 13, color: C.mutedStrong }}>{t.nombre}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Líneas de tarea */}
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
              <ListChecks size={12} color={C.faint} />
              <span style={{ fontSize: 11, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}>LÍNEAS DE TAREA</span>
              <span style={{ marginLeft: "auto", fontSize: 11.5, color: C.accentLight, fontFamily: FONT_MONO }}>
                {o.tareasHechas}/{o.tareasTotal}
              </span>
            </div>
            <div style={{ height: 4, borderRadius: 3, background: C.line, overflow: "hidden", marginBottom: 14 }}>
              <div style={{ height: "100%", width: `${progressPct}%`, borderRadius: 3, background: `linear-gradient(90deg, ${C.accent}, ${C.accentLight})` }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {o.lineas.map((l, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "10px 12px",
                    borderRadius: 7,
                    background: C.bgField,
                    border: `1px solid ${C.line}`,
                  }}
                >
                  <div
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      border: `1.5px solid ${l.hecha ? C.accentLight : C.line}`,
                      background: l.hecha ? `linear-gradient(135deg, ${C.accentLight}, ${C.accent})` : "transparent",
                    }}
                  >
                    {l.hecha && <Check size={11} color={C.white} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, color: l.hecha ? C.muted : C.white, textDecoration: l.hecha ? "line-through" : "none" }}>{l.tarea}</div>
                    <div style={{ fontSize: 11.5, color: C.muted, marginTop: 1, display: "flex", alignItems: "center", gap: 5 }}>
                      {l.tipo === "Técnico" ? <Wrench size={10} /> : <Building size={10} />}
                      {l.tipo} · {l.asignado}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, padding: "16px 24px", borderTop: `1px solid ${C.line}` }}>
          <button onClick={onClose} style={{ padding: "10px 16px", borderRadius: 6, border: `1px solid ${C.line}`, background: "transparent", color: C.muted, fontSize: 13.5, fontFamily: FONT }}>
            Cerrar
          </button>
        </div>
      </div>
    </>
  );
}

// ===================== Página =====================
export default function OrdenesReparacion() {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [query, setQuery] = useState("");

  const filtered = ORDENES.filter(
    (o) =>
      String(o.id).includes(query) ||
      o.equipo.toLowerCase().includes(query.toLowerCase()) ||
      o.desc.toLowerCase().includes(query.toLowerCase())
  );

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
        @keyframes pulseDot { 0%,100% { opacity:1; } 50% { opacity:.35; } }
        input::placeholder { color: ${C.faint}; }
      `}</style>

      {/* Sidebar */}
      <aside style={{ width: 236, borderRight: `1px solid ${C.line}`, background: `linear-gradient(180deg, ${C.bgPanel}, ${C.bg})`, padding: "20px 14px", display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 8px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <PrismaLogo size={24} />
            <span style={{ fontFamily: FONT, fontWeight: 400, fontSize: 17 }}>prisma</span>
          </div>
          <ChevronLeft size={15} color={C.muted} />
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {NAV.map(({ label, icon: Icon, active }) => (
            <div
              key={label}
              className="nav-item"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 11,
                padding: "9px 11px",
                borderRadius: 6,
                fontSize: 13.5,
                color: active ? C.white : C.muted,
                background: active ? C.accentSoft : "transparent",
                borderLeft: active ? `2px solid ${C.accent}` : "2px solid transparent",
              }}
            >
              <Icon size={15} strokeWidth={1.8} />
              {label}
            </div>
          ))}
        </nav>
      </aside>

      {/* Main */}
      <main style={{ flex: 1, padding: "28px 36px", minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
          <h1 style={{ margin: 0, fontFamily: FONT, fontWeight: 500, fontSize: 26 }}>Órdenes de Reparación</h1>
          <div style={{ textAlign: "right", display: "flex", alignItems: "center", gap: 10 }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 500 }}>Maria Fernanda Sosa</div>
              <div style={{ fontSize: 11.5, color: C.muted }}>Administrador</div>
            </div>
            <Avatar initials="MS" size={32} />
          </div>
        </div>

        <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 13px", border: `1px solid ${C.line}`, borderRadius: 6, background: C.bgPanel, flex: 1, maxWidth: 420 }}>
            <Search size={15} color={C.muted} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por ID, equipo o descripción..."
              style={{ background: "transparent", border: "none", outline: "none", color: C.white, fontSize: 13.5, width: "100%", fontFamily: FONT }}
            />
          </div>
          <div
            onClick={() => setModalOpen(true)}
            className="icon-btn"
            style={{
              width: 40,
              height: 40,
              borderRadius: 6,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: `linear-gradient(135deg, ${C.accent}, #1a504c)`,
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <Plus size={18} color={C.white} />
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filtered.map((o) => (
            <OrderTicket key={o.id} o={o} onClick={() => setSelectedOrder(o)} />
          ))}
          {filtered.length === 0 && (
            <div style={{ padding: 40, textAlign: "center", color: C.muted, border: `1px solid ${C.line}`, borderRadius: 8 }}>
              Ninguna orden coincide con tu búsqueda.
            </div>
          )}
        </div>
      </main>

      {modalOpen && <NuevaOrdenModal onClose={() => setModalOpen(false)} />}
      {selectedOrder && <DetailModal o={selectedOrder} onClose={() => setSelectedOrder(null)} />}
    </div>
  );
}
