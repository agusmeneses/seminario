import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Search,
  SlidersHorizontal,
  ScanLine,
  Plus,
  X,
  Download,
  LogOut,
  Ticket,
  User,
  Check,
  Camera,
  MapPin,
  Wrench,
  Monitor,
  Laptop,
  Router,
  Server,
  Printer,
  ChevronRight,
  FileText,
  Inbox,
  Ban,
} from "lucide-react";

/* =====================================================================
   Tokens (idénticos al resto de Prisma)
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
  mutedStrong: "rgba(255,255,255,0.74)",
  muted: "rgba(255,255,255,0.5)",
  faint: "rgba(255,255,255,0.3)",
  warm: "#c9754f",
  danger: "#d0594c",
};
const FONT = "'Chillax','Inter',sans-serif";
const FONT_MONO = "'JetBrains Mono', monospace";

const USUARIO = { nombre: "Maria Fernanda Sosa", corto: "María", iniciales: "MF", rol: "Usuario autorizado", legajo: "0210" };
const AHORA = new Date("2026-10-25T14:00:00");

/* =====================================================================
   Datos de ejemplo
   ===================================================================== */
const TICKETS_INICIALES = [
  { id: 49, tipo: "Impresoras", equipo: "Impresora HP LaserJet", falla: "No imprime desde el sector administrativo y muestra un error de papel.", estado: "Abierta", creado: "2026-10-25T13:20:00", tecnico: null, ubicacion: "Central · Piso 1 · Sala A", or: null, capturas: 0 },
  { id: 48, tipo: "Servidor Ecom", equipo: "Servidor Frontend", falla: "El servidor responde muy lento y se corta la conexión por momentos.", estado: "En curso", creado: "2026-10-25T10:14:00", enCursoEl: "2026-10-25T11:02:00", tecnico: "Rodrigo Ferreyra", ubicacion: "Central · Piso 0 · Of. 204", or: 61, capturas: 2 },
  { id: 33, tipo: "Notebook", equipo: "Notebook de fer", falla: "No carga la batería y se apaga sola a los 10 minutos de uso.", estado: "En curso", creado: "2026-10-05T09:30:00", enCursoEl: "2026-10-05T12:10:00", tecnico: "Sofía Cardozo", ubicacion: "Anexo · Piso 1 · Sala A", or: 54, capturas: 0 },
  { id: 32, tipo: "Equipamiento de red", equipo: "Servidor de red 1", falla: "Uno de los racks no reconoce el disco.", estado: "En curso", creado: "2026-10-05T09:12:00", enCursoEl: "2026-10-05T10:00:00", tecnico: "Nahuel Godoy", ubicacion: "Central · Piso 0 · Of. 204", or: 53, capturas: 1 },
  { id: 29, tipo: "Equipamiento de red", equipo: "Router 12", falla: "No da señal, no prende.", estado: "Resuelto", creado: "2026-09-23T11:08:00", enCursoEl: "2026-09-23T15:00:00", resueltoEl: "2026-09-26T16:00:00", tecnico: "Lucía Benítez", ubicacion: "Central · Piso 1 · Of. 102", or: 31, capturas: 1 },
  { id: 25, tipo: "PC de escritorio", equipo: "PC 45", falla: "No prende esta PC.", estado: "Anulado", creado: "2026-09-23T11:24:00", tecnico: null, ubicacion: "Anexo · Piso 4 · Sala A", or: null, capturas: 0 },
];

const EQUIPOS_REPORTABLES = [
  { nombre: "Servidor Frontend", tipo: "Servidor Ecom", ubic: "Central · Piso 0" },
  { nombre: "Servidor de red 1", tipo: "Equipamiento de red", ubic: "Central · Piso 0" },
  { nombre: "Notebook de fer", tipo: "Notebook", ubic: "Anexo · Piso 1" },
  { nombre: "PC Administración 01", tipo: "PC de escritorio", ubic: "Central · Piso 2" },
  { nombre: "Impresora HP LaserJet", tipo: "Impresoras", ubic: "Central · Piso 1" },
  { nombre: "Router 12", tipo: "Equipamiento de red", ubic: "Central · Piso 1" },
];
const FALLAS_RAPIDAS = ["No enciende", "Se apaga sola", "Muy lento", "Ruido extraño", "Sin conexión"];

const ESTADO = {
  Abierta: { color: C.accentLight, paso: 0, filled: false },
  "En curso": { color: C.warm, paso: 1, filled: false },
  Resuelto: { color: C.accent, paso: 2, filled: true },
  Anulado: { color: C.danger, paso: -1, filled: false },
};

/* =====================================================================
   Utilidades
   ===================================================================== */
function relTime(iso) {
  const min = Math.round((AHORA - new Date(iso)) / 60000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  if (d < 30) return `hace ${d} d`;
  return new Date(iso).toLocaleDateString("es-AR");
}
function fechaHora(iso) {
  const d = new Date(iso);
  return `${d.toLocaleDateString("es-AR")} · ${d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}`;
}
function iconoDeTipo(tipo) {
  const t = tipo.toLowerCase();
  if (t.includes("notebook")) return Laptop;
  if (t.includes("red")) return Router;
  if (t.includes("servidor")) return Server;
  if (t.includes("impres")) return Printer;
  return Monitor;
}
const pad3 = (n) => String(n).padStart(3, "0");

/* =====================================================================
   Piezas
   ===================================================================== */
function PrismaLogo({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ flexShrink: 0 }}>
      <defs>
        <linearGradient id="mt" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#fff" stopOpacity="0.9" /><stop offset="100%" stopColor="#4fa89f" stopOpacity="0.75" /></linearGradient>
        <linearGradient id="ml" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#256c66" /><stop offset="100%" stopColor="#03080a" /></linearGradient>
        <linearGradient id="mr" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#4fa89f" /><stop offset="100%" stopColor="#124549" /></linearGradient>
      </defs>
      <polygon points="50,6 84,26 50,46 16,26" fill="url(#mt)" stroke="#fff" strokeOpacity="0.4" strokeWidth="1.5" />
      <polygon points="16,26 50,46 50,94 16,74" fill="url(#ml)" stroke="#fff" strokeOpacity="0.15" strokeWidth="1.5" />
      <polygon points="84,26 50,46 50,94 84,74" fill="url(#mr)" stroke="#fff" strokeOpacity="0.15" strokeWidth="1.5" />
    </svg>
  );
}

function Avatar({ initials, size = 36 }) {
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.36, fontFamily: FONT_MONO, color: C.white, background: `linear-gradient(135deg, ${C.accentLight}, ${C.accent} 60%, ${C.line})`, flexShrink: 0 }}>
      {initials}
    </div>
  );
}

function EstadoChip({ estado, small }) {
  const m = ESTADO[estado];
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, whiteSpace: "nowrap", fontSize: small ? 11.5 : 12.5, padding: small ? "4px 10px" : "5px 12px", borderRadius: 20, border: `1px solid ${m.color}`, color: m.filled ? C.white : m.color, background: m.filled ? `linear-gradient(135deg, ${m.color}, #14413d)` : `${m.color}1c` }}>
      {estado === "En curso" && <span className="pulse-dot" style={{ width: 6, height: 6, borderRadius: "50%", background: m.color }} />}
      {estado}
    </span>
  );
}

/* Progreso: Recibido → En curso → Resuelto */
function Stepper({ estado }) {
  const paso = ESTADO[estado].paso;
  if (estado === "Anulado") {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: C.danger }}>
        <Ban size={14} /> Este ticket fue anulado
      </div>
    );
  }
  const labels = ["Recibido", "En curso", "Resuelto"];
  return (
    <div style={{ position: "relative" }}>
      <div style={{ position: "absolute", top: 6, left: "16.66%", right: "16.66%", height: 2, background: C.line, borderRadius: 2 }}>
        <div style={{ width: `${(paso / 2) * 100}%`, height: "100%", background: `linear-gradient(90deg, ${C.accent}, ${C.accentLight})`, borderRadius: 2, transition: "width .6s ease" }} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)" }}>
        {labels.map((l, i) => {
          const hecho = i < paso;
          const actual = i === paso;
          return (
            <div key={l} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, position: "relative", zIndex: 1 }}>
              <div className={actual ? "step-now" : ""} style={{ width: 14, height: 14, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: hecho || actual ? (actual && estado === "En curso" ? C.warm : C.accentLight) : C.bg, border: `2px solid ${hecho || actual ? (actual && estado === "En curso" ? C.warm : C.accentLight) : C.line}` }}>
                {hecho && <Check size={8} color={C.bg} strokeWidth={4} />}
              </div>
              <span style={{ fontSize: 11, color: actual ? C.white : hecho ? C.mutedStrong : C.faint }}>{l}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* Ticket (mismo lenguaje de talón, pero en horizontal para el celular) */
function TicketCard({ t, onOpen, delay }) {
  const Icon = iconoDeTipo(t.tipo);
  const m = ESTADO[t.estado];
  const apagado = t.estado === "Anulado";
  return (
    <button
      className="tk fade-up"
      onClick={() => onOpen(t.id)}
      style={{ animationDelay: `${delay}ms`, width: "100%", textAlign: "left", display: "block", border: `1px solid ${C.line}`, borderRadius: 16, overflow: "hidden", background: C.bgPanel, padding: 0, color: C.white, fontFamily: FONT, opacity: apagado ? 0.6 : 1, position: "relative" }}
    >
      {/* Talón */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px", background: `linear-gradient(120deg, ${m.color}26, ${C.bg} 70%)` }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <span style={{ fontFamily: FONT_MONO, fontSize: 10, letterSpacing: 1.4, color: C.faint }}>TICKET</span>
          <span style={{ fontSize: 20, fontWeight: 600, letterSpacing: 0.3 }}>{pad3(t.id)}</span>
          <span style={{ fontSize: 12, color: C.muted }}>· {relTime(t.creado)}</span>
        </div>
        <EstadoChip estado={t.estado} small />
      </div>

      {/* Perforación */}
      <div style={{ position: "relative", height: 0, borderTop: `1.5px dashed ${C.line}` }}>
        <span style={{ position: "absolute", left: -8, top: -8, width: 14, height: 14, borderRadius: "50%", background: C.bg, border: `1px solid ${C.line}` }} />
        <span style={{ position: "absolute", right: -8, top: -8, width: 14, height: 14, borderRadius: "50%", background: C.bg, border: `1px solid ${C.line}` }} />
      </div>

      {/* Cuerpo */}
      <div style={{ padding: "13px 14px 14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, letterSpacing: 1, color: C.accentLight, fontFamily: FONT_MONO, textTransform: "uppercase" }}>
          <Icon size={13} /> {t.tipo}
        </div>
        <div style={{ fontSize: 18, fontWeight: 500, marginTop: 4, lineHeight: 1.25 }}>{t.equipo}</div>
        <div style={{ fontSize: 13.5, color: C.muted, marginTop: 5, lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{t.falla}</div>

        <div style={{ marginTop: 14 }}>
          <Stepper estado={t.estado} />
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 14, paddingTop: 11, borderTop: `1px solid ${C.line}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12.5, color: t.tecnico ? C.mutedStrong : C.faint }}>
            <Wrench size={13} color={t.tecnico ? C.accentLight : C.faint} />
            {t.tecnico ? t.tecnico : "Sin técnico asignado"}
          </div>
          <ChevronRight size={16} color={C.faint} />
        </div>
      </div>
    </button>
  );
}

/* Bottom sheet genérico */
function Sheet({ title, kicker, onClose, children, footer }) {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 50, display: "flex", justifyContent: "center", alignItems: "flex-end" }}>
      <div className="fade-in" onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(2,8,9,0.72)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }} />
      <div className="sheet-up" style={{ position: "relative", width: "100%", maxWidth: 480, maxHeight: "90dvh", display: "flex", flexDirection: "column", background: `linear-gradient(180deg, ${C.bgPanel}, ${C.bg})`, border: `1px solid ${C.line}`, borderBottom: "none", borderRadius: "22px 22px 0 0" }}>
        <div style={{ display: "flex", justifyContent: "center", padding: "9px 0 2px" }}>
          <div style={{ width: 38, height: 4, borderRadius: 4, background: C.line }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 20px 12px" }}>
          <div>
            {kicker && <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, letterSpacing: 1.8, color: C.accentLight, marginBottom: 3 }}>{kicker}</div>}
            <h2 style={{ margin: 0, fontFamily: FONT, fontWeight: 500, fontSize: 20 }}>{title}</h2>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="tap" style={{ width: 40, height: 40, borderRadius: 12, border: `1px solid ${C.line}`, background: "transparent", display: "flex", alignItems: "center", justifyContent: "center", color: C.muted }}>
            <X size={18} />
          </button>
        </div>
        <div style={{ overflowY: "auto", padding: "4px 20px 20px", flex: 1 }}>{children}</div>
        {footer && <div style={{ padding: "12px 20px calc(14px + env(safe-area-inset-bottom))", borderTop: `1px solid ${C.line}` }}>{footer}</div>}
      </div>
    </div>
  );
}

const PrimaryBtn = ({ children, onClick, disabled, icon: Icon }) => (
  <button onClick={onClick} disabled={disabled} className="tap" style={{ width: "100%", height: 50, borderRadius: 14, border: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: 9, fontFamily: FONT, fontSize: 15.5, fontWeight: 500, color: C.white, background: disabled ? C.line : `linear-gradient(135deg, ${C.accentLight}, ${C.accent} 55%, #14413d)`, opacity: disabled ? 0.55 : 1, cursor: disabled ? "not-allowed" : "pointer" }}>
    {Icon && <Icon size={18} />} {children}
  </button>
);

/* =====================================================================
   Sheets de contenido
   ===================================================================== */
function DetalleSheet({ t, onClose, onAnular }) {
  const Icon = iconoDeTipo(t.tipo);
  const eventos = [
    { l: "Recibido", f: t.creado, on: true },
    { l: "En curso", f: t.enCursoEl, on: ESTADO[t.estado].paso >= 1 },
    { l: "Resuelto", f: t.resueltoEl, on: ESTADO[t.estado].paso >= 2 },
  ];
  return (
    <Sheet
      kicker={`TICKET ${pad3(t.id)}`}
      title={t.equipo}
      onClose={onClose}
      footer={t.estado === "Abierta" ? (
        <button onClick={() => onAnular(t.id)} className="tap" style={{ width: "100%", height: 48, borderRadius: 14, border: `1px solid ${C.danger}66`, background: "transparent", color: C.danger, fontFamily: FONT, fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
          <Ban size={16} /> Anular este ticket
        </button>
      ) : null}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <EstadoChip estado={t.estado} />
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: C.accentLight, fontFamily: FONT_MONO, textTransform: "uppercase", letterSpacing: 1 }}><Icon size={13} /> {t.tipo}</span>
      </div>

      <div style={{ fontSize: 15, color: C.mutedStrong, lineHeight: 1.5, padding: "14px 14px", background: C.bgField, border: `1px solid ${C.line}`, borderRadius: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10.5, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1.2, marginBottom: 6 }}><FileText size={12} /> LO QUE REPORTASTE</div>
        {t.falla}
      </div>

      {/* Línea de tiempo */}
      <div style={{ marginTop: 20 }}>
        <div style={{ fontSize: 10.5, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1.2, marginBottom: 12 }}>SEGUIMIENTO</div>
        {t.estado === "Anulado" ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: C.danger, fontSize: 14 }}><Ban size={16} /> Anulado · {fechaHora(t.creado)}</div>
        ) : (
          <div>
            {eventos.map((e, i) => (
              <div key={e.l} style={{ display: "flex", gap: 14 }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <div style={{ width: 16, height: 16, borderRadius: "50%", background: e.on ? C.accentLight : C.bg, border: `2px solid ${e.on ? C.accentLight : C.line}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    {e.on && <Check size={9} color={C.bg} strokeWidth={4} />}
                  </div>
                  {i < eventos.length - 1 && <div style={{ width: 2, flex: 1, minHeight: 26, background: eventos[i + 1].on ? C.accentLight : C.line, margin: "3px 0" }} />}
                </div>
                <div style={{ paddingBottom: 14 }}>
                  <div style={{ fontSize: 14.5, color: e.on ? C.white : C.faint }}>{e.l}</div>
                  <div style={{ fontSize: 12, color: C.muted, fontFamily: FONT_MONO, marginTop: 2 }}>{e.on && e.f ? fechaHora(e.f) : e.on ? "—" : "Pendiente"}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 8 }}>
        {[
          { l: "UBICACIÓN", v: t.ubicacion, i: MapPin },
          { l: "TÉCNICO", v: t.tecnico || "Sin asignar", i: Wrench },
          { l: "ORDEN VINCULADA", v: t.or ? `OR #${pad3(t.or)}` : "Todavía ninguna", i: Ticket },
          { l: "CAPTURAS", v: `${t.capturas} adjunta${t.capturas === 1 ? "" : "s"}`, i: Camera },
        ].map((x) => (
          <div key={x.l} style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: "11px 12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 9.5, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1 }}><x.i size={11} /> {x.l}</div>
            <div style={{ fontSize: 13.5, color: C.mutedStrong, marginTop: 5, lineHeight: 1.3 }}>{x.v}</div>
          </div>
        ))}
      </div>
    </Sheet>
  );
}

function FiltrosSheet({ aplicados, onApply, onClose, total }) {
  const [estados, setEstados] = useState(aplicados.estados);
  const [orden, setOrden] = useState(aplicados.orden);
  const toggle = (e) => setEstados((s) => (s.includes(e) ? s.filter((x) => x !== e) : [...s, e]));
  return (
    <Sheet
      kicker="FILTRAR Y ORDENAR"
      title="Filtros"
      onClose={onClose}
      footer={
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={() => { setEstados([]); setOrden("recientes"); }} className="tap" style={{ height: 50, padding: "0 18px", borderRadius: 14, border: `1px solid ${C.line}`, background: "transparent", color: C.muted, fontFamily: FONT, fontSize: 14.5 }}>Limpiar</button>
          <div style={{ flex: 1 }}><PrimaryBtn onClick={() => onApply({ estados, orden })}>Aplicar</PrimaryBtn></div>
        </div>
      }
    >
      <div style={{ fontSize: 10.5, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1.2, margin: "4px 0 10px" }}>ESTADO</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 9 }}>
        {Object.keys(ESTADO).map((e) => {
          const on = estados.includes(e);
          const col = ESTADO[e].color;
          return (
            <button key={e} onClick={() => toggle(e)} className="tap" style={{ height: 44, padding: "0 16px", borderRadius: 22, fontFamily: FONT, fontSize: 14.5, border: `1px solid ${on ? col : C.line}`, color: on ? col : C.muted, background: on ? `${col}1c` : "transparent", display: "flex", alignItems: "center", gap: 7 }}>
              {on && <Check size={14} />} {e}
            </button>
          );
        })}
      </div>

      <div style={{ fontSize: 10.5, color: C.faint, fontFamily: FONT_MONO, letterSpacing: 1.2, margin: "24px 0 10px" }}>ORDENAR POR</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {[["recientes", "Más recientes primero"], ["antiguos", "Más antiguos primero"], ["estado", "Por estado"]].map(([k, l]) => (
          <button key={k} onClick={() => setOrden(k)} className="tap" style={{ height: 50, padding: "0 16px", borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "space-between", fontFamily: FONT, fontSize: 15, border: `1px solid ${orden === k ? C.accent : C.line}`, color: orden === k ? C.white : C.mutedStrong, background: orden === k ? C.accentSoft : "transparent" }}>
            {l}
            <span style={{ width: 18, height: 18, borderRadius: "50%", border: `2px solid ${orden === k ? C.accentLight : C.line}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              {orden === k && <span style={{ width: 8, height: 8, borderRadius: "50%", background: C.accentLight }} />}
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function NuevoSheet({ onClose, onCreate }) {
  const [q, setQ] = useState("");
  const [equipo, setEquipo] = useState(null);
  const [texto, setTexto] = useState("");
  const [foto, setFoto] = useState(0);

  const sugeridos = EQUIPOS_REPORTABLES.filter((e) => e.nombre.toLowerCase().includes(q.toLowerCase()) || e.tipo.toLowerCase().includes(q.toLowerCase())).slice(0, 4);
  const valido = equipo && texto.trim().length >= 5;

  return (
    <Sheet
      kicker="REPORTAR UNA FALLA"
      title="Nuevo ticket"
      onClose={onClose}
      footer={<PrimaryBtn disabled={!valido} icon={Check} onClick={() => valido && onCreate({ equipo, texto: texto.trim(), capturas: foto })}>Enviar ticket</PrimaryBtn>}
    >
      <div style={{ fontSize: 14, color: C.mutedStrong, marginBottom: 8 }}>1 · ¿Qué equipo tiene el problema?</div>
      {equipo ? (
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 14, border: `1px solid ${C.accent}`, background: C.accentSoft }}>
          {React.createElement(iconoDeTipo(equipo.tipo), { size: 20, color: C.accentLight })}
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15.5 }}>{equipo.nombre}</div>
            <div style={{ fontSize: 12, color: C.muted, marginTop: 1 }}>{equipo.tipo} · {equipo.ubic}</div>
          </div>
          <button onClick={() => setEquipo(null)} className="tap" style={{ border: "none", background: "transparent", color: C.accentLight, fontFamily: FONT, fontSize: 13.5, padding: 8 }}>Cambiar</button>
        </div>
      ) : (
        <>
          <div style={{ display: "flex", gap: 10 }}>
            <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 9, padding: "0 14px", height: 48, borderRadius: 14, border: `1px solid ${C.line}`, background: C.bgField }}>
              <Search size={17} color={C.muted} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar equipo por nombre" style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: C.white, fontSize: 15, fontFamily: FONT }} />
            </div>
            <button className="tap" aria-label="Escanear código del equipo" style={{ width: 48, height: 48, borderRadius: 14, border: `1px solid ${C.accent}`, background: C.accentSoft, color: C.accentLight, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <ScanLine size={20} />
            </button>
          </div>
          <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
            {sugeridos.map((e) => {
              const I = iconoDeTipo(e.tipo);
              return (
                <button key={e.nombre} onClick={() => setEquipo(e)} className="tap" style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "left", padding: "11px 12px", borderRadius: 12, border: `1px solid ${C.line}`, background: "transparent", color: C.white, fontFamily: FONT }}>
                  <I size={18} color={C.accentLight} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14.5 }}>{e.nombre}</div>
                    <div style={{ fontSize: 11.5, color: C.muted }}>{e.tipo} · {e.ubic}</div>
                  </div>
                  <ChevronRight size={16} color={C.faint} />
                </button>
              );
            })}
            {sugeridos.length === 0 && <div style={{ fontSize: 13, color: C.faint, padding: "8px 2px" }}>No encontramos ese equipo. Probá escaneando su código.</div>}
          </div>
        </>
      )}

      <div style={{ fontSize: 14, color: C.mutedStrong, margin: "22px 0 8px" }}>2 · ¿Qué está pasando?</div>
      <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 8, margin: "0 -20px", paddingLeft: 20, paddingRight: 20 }}>
        {FALLAS_RAPIDAS.map((f) => (
          <button key={f} onClick={() => setTexto((t) => (t ? `${t}. ${f}` : f))} className="tap" style={{ flexShrink: 0, height: 36, padding: "0 14px", borderRadius: 20, border: `1px solid ${C.line}`, background: "transparent", color: C.mutedStrong, fontFamily: FONT, fontSize: 13.5 }}>
            + {f}
          </button>
        ))}
      </div>
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={4} placeholder="Contanos qué ves o qué dejó de funcionar…" style={{ width: "100%", marginTop: 4, padding: "12px 14px", borderRadius: 14, border: `1px solid ${C.line}`, background: C.bgField, color: C.white, fontSize: 15, fontFamily: FONT, resize: "none", outline: "none" }} />

      <div style={{ fontSize: 14, color: C.mutedStrong, margin: "18px 0 8px" }}>3 · Sumá una foto <span style={{ color: C.faint }}>(opcional)</span></div>
      <button onClick={() => setFoto((n) => Math.min(n + 1, 4))} className="tap" style={{ width: "100%", height: 52, borderRadius: 14, border: `1px dashed ${C.accent}`, background: "transparent", color: C.accentLight, fontFamily: FONT, fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center", gap: 9 }}>
        <Camera size={18} /> {foto === 0 ? "Tomar o elegir foto" : `${foto} foto${foto > 1 ? "s" : ""} adjunta${foto > 1 ? "s" : ""} · agregar otra`}
      </button>
    </Sheet>
  );
}

function PerfilSheet({ onClose }) {
  const Row = ({ icon: I, label, sub, danger }) => (
    <button className="tap" style={{ width: "100%", height: 58, display: "flex", alignItems: "center", gap: 14, padding: "0 14px", borderRadius: 14, border: `1px solid ${danger ? `${C.danger}55` : C.line}`, background: "transparent", color: danger ? C.danger : C.white, fontFamily: FONT, fontSize: 15.5, textAlign: "left" }}>
      <I size={19} color={danger ? C.danger : C.accentLight} />
      <span style={{ flex: 1 }}>{label}{sub && <span style={{ display: "block", fontSize: 12, color: C.muted, marginTop: 1 }}>{sub}</span>}</span>
    </button>
  );
  return (
    <Sheet kicker="MI CUENTA" title="Perfil" onClose={onClose}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "6px 2px 18px" }}>
        <Avatar initials={USUARIO.iniciales} size={56} />
        <div>
          <div style={{ fontSize: 18, fontWeight: 500 }}>{USUARIO.nombre}</div>
          <div style={{ fontSize: 13, color: C.muted, marginTop: 2 }}>{USUARIO.rol} · Legajo {USUARIO.legajo}</div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <Row icon={Download} label="Instalar Prisma" sub="Agregala a tu pantalla de inicio" />
        <Row icon={LogOut} label="Cerrar sesión" danger />
      </div>
    </Sheet>
  );
}

/* =====================================================================
   Pantalla
   ===================================================================== */
export default function MisTicketsMobile() {
  const [tickets, setTickets] = useState(TICKETS_INICIALES);
  const [tab, setTab] = useState("activos");
  const [query, setQuery] = useState("");
  const [filtros, setFiltros] = useState({ estados: [], orden: "recientes" });
  const [sheet, setSheet] = useState(null); // {t:'detalle',id} | 'nuevo' | 'filtros' | 'perfil'
  const [instalarVisible, setInstalarVisible] = useState(true);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const avisar = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const activos = tickets.filter((t) => t.estado === "Abierta" || t.estado === "En curso");
  const resueltos = tickets.filter((t) => t.estado === "Resuelto");
  const enCurso = tickets.filter((t) => t.estado === "En curso").length;

  const lista = useMemo(() => {
    let base = tab === "activos" ? activos : tab === "resueltos" ? resueltos : tickets;
    const q = query.trim().toLowerCase();
    if (q) base = base.filter((t) => t.equipo.toLowerCase().includes(q) || t.tipo.toLowerCase().includes(q) || t.falla.toLowerCase().includes(q) || String(t.id).includes(q));
    if (filtros.estados.length) base = base.filter((t) => filtros.estados.includes(t.estado));
    const orden = [...base];
    if (filtros.orden === "recientes") orden.sort((a, b) => new Date(b.creado) - new Date(a.creado));
    if (filtros.orden === "antiguos") orden.sort((a, b) => new Date(a.creado) - new Date(b.creado));
    if (filtros.orden === "estado") orden.sort((a, b) => ESTADO[a.estado].paso - ESTADO[b.estado].paso);
    return orden;
  }, [tickets, tab, query, filtros]);

  const crear = ({ equipo, texto, capturas }) => {
    const id = Math.max(...tickets.map((t) => t.id)) + 1;
    setTickets((ts) => [{ id, tipo: equipo.tipo, equipo: equipo.nombre, falla: texto, estado: "Abierta", creado: "2026-10-25T14:00:00", tecnico: null, ubicacion: equipo.ubic, or: null, capturas }, ...ts]);
    setSheet(null);
    setTab("activos");
    avisar(`Ticket ${pad3(id)} enviado. Te avisamos cuando lo tome un técnico.`);
  };
  const anular = (id) => {
    setTickets((ts) => ts.map((t) => (t.id === id ? { ...t, estado: "Anulado" } : t)));
    setSheet(null);
    avisar(`Ticket ${pad3(id)} anulado.`);
  };

  const filtrosActivos = filtros.estados.length + (filtros.orden !== "recientes" ? 1 : 0);
  const detalle = sheet && sheet.t === "detalle" ? tickets.find((t) => t.id === sheet.id) : null;

  const resumen =
    enCurso > 0
      ? `Tenés ${enCurso} ticket${enCurso > 1 ? "s" : ""} en curso`
      : activos.length > 0
      ? `Tenés ${activos.length} ticket${activos.length > 1 ? "s" : ""} esperando técnico`
      : "No tenés tickets pendientes";

  return (
    <div style={{ background: C.bg, minHeight: "100dvh", color: C.white, fontFamily: FONT, position: "relative", overflowX: "hidden" }}>
      <style>{`
        @import url('https://api.fontshare.com/v2/css?f[]=chillax@400,500,600,700&display=swap');
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap');
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
        button { cursor: pointer; font-family: inherit; }
        input::placeholder, textarea::placeholder { color: ${C.faint}; }
        .tap { transition: transform .12s ease, background .15s ease; }
        .tap:active { transform: scale(0.96); }
        .tk { transition: transform .15s ease, border-color .15s ease; }
        .tk:active { transform: scale(0.985); border-color: ${C.accent}; }
        .fade-up { animation: fadeUp .5s cubic-bezier(.2,.7,.2,1) both; }
        .fade-in { animation: fadeIn .25s ease both; }
        .sheet-up { animation: sheetUp .32s cubic-bezier(.2,.8,.2,1) both; }
        .toast-in { animation: toastIn .3s cubic-bezier(.2,.8,.2,1) both; }
        .pulse-dot { animation: pulseDot 1.6s ease-in-out infinite; }
        .step-now { animation: stepRing 2s ease-out infinite; }
        .drift { animation: drift 14s ease-in-out infinite; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes sheetUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
        @keyframes toastIn { from { opacity: 0; transform: translateY(12px) scale(.96); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes pulseDot { 0%,100% { opacity: 1; } 50% { opacity: .3; } }
        @keyframes stepRing { 0% { box-shadow: none; outline: 0 solid rgba(201,117,79,0.5); outline-offset: 0; } 70% { outline: 7px solid rgba(201,117,79,0); outline-offset: 2px; } 100% { outline: 0 solid rgba(201,117,79,0); } }
        @keyframes drift { 0%,100% { transform: translateY(0) rotate(var(--r)); } 50% { transform: translateY(18px) rotate(calc(var(--r) + 12deg)); } }
        @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
        ::-webkit-scrollbar { display: none; }
      `}</style>

      {/* Fondo: resplandor + cubos wireframe a la deriva */}
      <div aria-hidden style={{ position: "absolute", inset: 0, height: 420, pointerEvents: "none", overflow: "hidden", background: "radial-gradient(120% 90% at 85% 0%, rgba(37,108,102,0.35), transparent 60%)" }}>
        {[{ l: "72%", t: 70, s: 54, r: "12deg", o: 0.5 }, { l: "84%", t: 170, s: 30, r: "-20deg", o: 0.35 }, { l: "58%", t: 20, s: 22, r: "30deg", o: 0.3 }].map((c, i) => (
          <svg key={i} className="drift" viewBox="0 0 100 100" style={{ position: "absolute", left: c.l, top: c.t, width: c.s, height: c.s, opacity: c.o, "--r": c.r, animationDelay: `${i * 2}s` }}>
            <g fill="none" stroke="#e9f3f2" strokeWidth="2.5" strokeLinejoin="round">
              <polygon points="50,6 90,28 50,50 10,28" />
              <polyline points="10,28 10,72 50,94 90,72 90,28" />
              <line x1="50" y1="50" x2="50" y2="94" />
            </g>
          </svg>
        ))}
      </div>

      <div style={{ maxWidth: 480, margin: "0 auto", position: "relative", paddingBottom: 132 }}>
        {/* Barra superior */}
        <header style={{ position: "sticky", top: 0, zIndex: 20, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 18px", background: "linear-gradient(180deg, rgba(4,16,18,0.92), rgba(4,16,18,0.6))", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)", borderBottom: `1px solid ${C.line}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <PrismaLogo size={26} />
            <span style={{ fontSize: 20, fontWeight: 400 }}>prisma</span>
          </div>
          <button onClick={() => setSheet("perfil")} className="tap" aria-label="Abrir perfil" style={{ border: "none", background: "transparent", padding: 0, borderRadius: "50%" }}>
            <Avatar initials={USUARIO.iniciales} size={38} />
          </button>
        </header>

        {/* Saludo */}
        <section style={{ padding: "22px 18px 6px" }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, letterSpacing: 2, color: C.accentLight }}>MIS TICKETS</div>
          <h1 style={{ margin: "6px 0 0", fontSize: 30, fontWeight: 500, lineHeight: 1.1 }}>Hola, {USUARIO.corto}</h1>
          <p style={{ margin: "7px 0 0", fontSize: 14.5, color: C.muted }}>{resumen}</p>
        </section>

        {/* Instalar (descartable) */}
        {instalarVisible && (
          <div className="fade-up" style={{ margin: "14px 18px 0", display: "flex", alignItems: "center", gap: 12, padding: "11px 12px 11px 14px", borderRadius: 14, border: `1px solid ${C.line}`, background: C.accentSoft }}>
            <Download size={18} color={C.accentLight} />
            <div style={{ flex: 1, fontSize: 13.5, color: C.mutedStrong, lineHeight: 1.3 }}>Instalá Prisma para abrirla como una app.</div>
            <button className="tap" style={{ border: "none", background: "transparent", color: C.accentLight, fontSize: 14, fontFamily: FONT, padding: "6px 4px" }}>Instalar</button>
            <button onClick={() => setInstalarVisible(false)} aria-label="Descartar" className="tap" style={{ border: "none", background: "transparent", color: C.faint, padding: 6, display: "flex" }}><X size={16} /></button>
          </div>
        )}

        {/* Buscar + filtros */}
        <div style={{ display: "flex", gap: 10, padding: "16px 18px 0" }}>
          <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 9, padding: "0 6px 0 14px", height: 48, borderRadius: 14, border: `1px solid ${C.line}`, background: C.bgPanel }}>
            <Search size={17} color={C.muted} style={{ flexShrink: 0 }} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar equipo o falla" style={{ flex: 1, minWidth: 0, background: "transparent", border: "none", outline: "none", color: C.white, fontSize: 15, fontFamily: FONT }} />
            <button aria-label="Escanear equipo" className="tap" style={{ width: 36, height: 36, borderRadius: 10, border: "none", background: C.accentSoft, color: C.accentLight, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <ScanLine size={18} />
            </button>
          </div>
          <button onClick={() => setSheet("filtros")} aria-label="Filtros" className="tap" style={{ position: "relative", width: 48, height: 48, borderRadius: 14, border: `1px solid ${filtrosActivos ? C.accent : C.line}`, background: filtrosActivos ? C.accentSoft : C.bgPanel, color: filtrosActivos ? C.accentLight : C.muted, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <SlidersHorizontal size={19} />
            {filtrosActivos > 0 && <span style={{ position: "absolute", top: -6, right: -6, minWidth: 20, height: 20, borderRadius: 10, background: C.accentLight, color: C.bg, fontSize: 11.5, fontFamily: FONT_MONO, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", border: `2px solid ${C.bg}` }}>{filtrosActivos}</span>}
          </button>
        </div>

        {/* Pestañas */}
        <div style={{ margin: "14px 18px 0", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 4, padding: 4, borderRadius: 14, border: `1px solid ${C.line}`, background: C.bgPanel }}>
          {[["activos", "Activos", activos.length], ["resueltos", "Resueltos", resueltos.length], ["todos", "Todos", tickets.length]].map(([k, l, n]) => (
            <button key={k} onClick={() => setTab(k)} className="tap" style={{ height: 40, borderRadius: 10, border: "none", fontFamily: FONT, fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", gap: 7, color: tab === k ? C.white : C.muted, background: tab === k ? `linear-gradient(135deg, ${C.accent}, #14413d)` : "transparent" }}>
              {l}
              <span style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: tab === k ? C.accentLight : C.faint }}>{n}</span>
            </button>
          ))}
        </div>

        {/* Lista */}
        <main style={{ padding: "16px 18px 0", display: "flex", flexDirection: "column", gap: 14 }}>
          {lista.map((t, i) => (
            <TicketCard key={t.id} t={t} delay={i * 70} onOpen={(id) => setSheet({ t: "detalle", id })} />
          ))}

          {lista.length === 0 && (
            <div className="fade-up" style={{ textAlign: "center", padding: "46px 20px", border: `1px dashed ${C.line}`, borderRadius: 16 }}>
              <div style={{ width: 54, height: 54, borderRadius: 16, margin: "0 auto 14px", display: "flex", alignItems: "center", justifyContent: "center", background: C.accentSoft, border: `1px solid ${C.line}` }}>
                <Inbox size={24} color={C.accentLight} />
              </div>
              <div style={{ fontSize: 17, fontWeight: 500 }}>{query || filtrosActivos ? "Sin resultados" : tab === "resueltos" ? "Todavía no hay resueltos" : "Todo en orden"}</div>
              <div style={{ fontSize: 13.5, color: C.muted, marginTop: 6, lineHeight: 1.45 }}>
                {query || filtrosActivos ? "Probá con otra búsqueda o limpiá los filtros." : "Si algo falla, reportalo con el botón +."}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Toast */}
      {toast && (
        <div style={{ position: "fixed", left: 0, right: 0, bottom: "calc(106px + env(safe-area-inset-bottom))", display: "flex", justifyContent: "center", zIndex: 40, padding: "0 18px", pointerEvents: "none" }}>
          <div className="toast-in" style={{ maxWidth: 440, display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", borderRadius: 14, background: C.bgPanel, border: `1px solid ${C.accent}`, fontSize: 14, color: C.white, lineHeight: 1.35 }}>
            <Check size={17} color={C.accentLight} style={{ flexShrink: 0 }} /> {toast}
          </div>
        </div>
      )}

      {/* Dock flotante */}
      <nav style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 30, display: "flex", justifyContent: "center", padding: "0 16px calc(14px + env(safe-area-inset-bottom))", pointerEvents: "none" }}>
        <div style={{ pointerEvents: "auto", width: "100%", maxWidth: 440, height: 64, borderRadius: 24, display: "grid", gridTemplateColumns: "1fr 84px 1fr", alignItems: "center", background: "rgba(8,27,29,0.82)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)", border: `1px solid ${C.line}`, position: "relative" }}>
          <button className="tap" style={{ border: "none", background: "transparent", color: C.accentLight, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, fontFamily: FONT, fontSize: 11.5, height: "100%" }}>
            <Ticket size={22} /> Tickets
          </button>
          <div />
          <button onClick={() => setSheet("perfil")} className="tap" style={{ border: "none", background: "transparent", color: C.muted, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, fontFamily: FONT, fontSize: 11.5, height: "100%" }}>
            <User size={22} /> Perfil
          </button>
          <button onClick={() => setSheet("nuevo")} className="tap" aria-label="Nuevo ticket" style={{ position: "absolute", left: "50%", top: -22, transform: "translateX(-50%)", width: 66, height: 66, borderRadius: "50%", border: `4px solid ${C.bg}`, background: `linear-gradient(135deg, ${C.accentLight}, ${C.accent} 60%, #14413d)`, color: C.white, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Plus size={30} strokeWidth={2.2} />
          </button>
        </div>
      </nav>

      {/* Sheets */}
      {detalle && <DetalleSheet t={detalle} onClose={() => setSheet(null)} onAnular={anular} />}
      {sheet === "filtros" && <FiltrosSheet aplicados={filtros} total={lista.length} onClose={() => setSheet(null)} onApply={(f) => { setFiltros(f); setSheet(null); }} />}
      {sheet === "nuevo" && <NuevoSheet onClose={() => setSheet(null)} onCreate={crear} />}
      {sheet === "perfil" && <PerfilSheet onClose={() => setSheet(null)} />}
    </div>
  );
}
