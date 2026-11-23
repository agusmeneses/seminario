import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Search,
  X,
  RotateCcw,
  Check,
  ChevronDown,
  Calendar,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { BotonAccion } from "./BotonAccion";
import { OpcionOrden } from "./BarraFiltros";
import { useEsMovil } from "../hooks/useEsMovil";
import {
  GrupoFiltro,
  ValoresFiltro,
  filtrosIniciales,
} from "../lib/utilsFiltros";
import estilos from "./ModalFiltros.module.css";

interface PropiedadesModalFiltros {
  estaAbierto: boolean;
  titulo?: string;
  grupos: GrupoFiltro[];
  valores: ValoresFiltro;
  valoresIniciales?: ValoresFiltro;
  alCerrar: () => void;
  alAplicar: (valores: ValoresFiltro) => void;
  opcionesOrden?: OpcionOrden[];
  ordenActivo?: string;
  ordenInicial?: string;
  alCambiarOrden?: (ordenId: string) => void;
}

interface PropiedadesSelectMultiseleccion {
  grupo: GrupoFiltro;
  valores: string[];
  estaAbierto: boolean;
  alAlternar: () => void;
  alCambiar: (nuevosValores: string[]) => void;
}

const SelectMultiseleccionBuscador: React.FC<PropiedadesSelectMultiseleccion> = ({
  grupo,
  valores,
  estaAbierto,
  alAlternar,
  alCambiar,
}) => {
  const [busqueda, setBusqueda] = useState<string>("");
  const refMenu = useRef<HTMLDivElement>(null);
  const refInput = useRef<HTMLInputElement>(null);

  const opciones = grupo.opciones || [];
  // Si son 2 opciones (como habilitados/inhabilitados), no requiere buscador
  const tieneBuscador = opciones.length > 2;

  useEffect(() => {
    if (estaAbierto) {
      setBusqueda("");
      if (tieneBuscador) {
        const timer = setTimeout(() => refInput.current?.focus(), 40);
        return () => clearTimeout(timer);
      }
    }
  }, [estaAbierto, tieneBuscador]);

  const opcionesFiltradas =
    tieneBuscador && busqueda.trim()
      ? opciones.filter((op) =>
          op.etiqueta.toLowerCase().includes(busqueda.toLowerCase()),
        )
      : opciones;

  const textoResumen = useMemo(() => {
    if (!valores || valores.length === 0) {
      return grupo.placeholder || "Todos";
    }
    if (valores.length === 1) {
      const encontrada = opciones.find((o) => o.valor === valores[0]);
      return encontrada ? encontrada.etiqueta : valores[0];
    }
    if (valores.length === 2) {
      const o1 =
        opciones.find((o) => o.valor === valores[0])?.etiqueta || valores[0];
      const o2 =
        opciones.find((o) => o.valor === valores[1])?.etiqueta || valores[1];
      return `${o1}, ${o2}`;
    }
    return `${valores.length} seleccionados`;
  }, [valores, opciones, grupo.placeholder]);

  const esPlaceholder = !valores || valores.length === 0;

  const alternarOpcion = (valor: string) => {
    const actual = valores || [];
    const siguiente = actual.includes(valor)
      ? actual.filter((v) => v !== valor)
      : [...actual, valor];
    alCambiar(siguiente);
  };

  const limpiarOpciones = (e: React.MouseEvent) => {
    e.stopPropagation();
    alCambiar([]);
  };

  return (
    <div className={estilos.contenedorSelect}>
      <div
        role="button"
        tabIndex={0}
        className={`${estilos.botonSelect} ${
          estaAbierto ? estilos.botonSelectActivo : ""
        }`}
        onClick={alAlternar}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            alAlternar();
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={estaAbierto}
      >
        <span
          className={`${estilos.textoSelect} ${
            esPlaceholder ? estilos.textoPlaceholder : ""
          }`}
          title={textoResumen}
        >
          {textoResumen}
        </span>

        {valores && valores.length > 2 && (
          <span className={estilos.badgeCantidad}>{valores.length}</span>
        )}

        {valores && valores.length > 0 && (
          <button
            type="button"
            className={estilos.btnClearSelect}
            onClick={limpiarOpciones}
            title="Limpiar selección"
            aria-label="Limpiar selección"
          >
            <X size={12} strokeWidth={2.5} />
          </button>
        )}

        <ChevronDown
          size={14}
          className={`${estilos.iconoChevron} ${
            estaAbierto ? estilos.iconoChevronRotado : ""
          }`}
        />
      </div>

      {estaAbierto && (
        <div ref={refMenu} className={estilos.menuDesplegable} role="listbox">
          {tieneBuscador && (
            <div className={estilos.contenedorBuscador}>
              <Search size={13} className={estilos.iconoBuscador} />
              <input
                ref={refInput}
                type="text"
                className={estilos.inputBuscador}
                placeholder="Buscar..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onClick={(e) => e.stopPropagation()}
              />
              {busqueda && (
                <button
                  type="button"
                  className={estilos.btnClearSelect}
                  onClick={(e) => {
                    e.stopPropagation();
                    setBusqueda("");
                    refInput.current?.focus();
                  }}
                  title="Borrar búsqueda"
                >
                  <X size={11} />
                </button>
              )}
            </div>
          )}

          <div className={estilos.listaOpciones}>
            {/* Opción "Todos" */}
            <button
              type="button"
              className={`${estilos.itemOpcion} ${
                !valores || valores.length === 0
                  ? estilos.itemOpcionSeleccionado
                  : ""
              }`}
              onClick={() => alCambiar([])}
            >
              <div
                className={`${estilos.casillaCheckbox} ${
                  !valores || valores.length === 0
                    ? estilos.casillaCheckboxMarcada
                    : ""
                }`}
              >
                {(!valores || valores.length === 0) && (
                  <Check size={10} strokeWidth={3} />
                )}
              </div>
              <span className={estilos.textoSelect}>Todos</span>
            </button>

            <div className={estilos.separadorMenu} />

            {opcionesFiltradas.length === 0 ? (
              <div className={estilos.sinResultados}>Sin resultados</div>
            ) : (
              opcionesFiltradas.map((opcion) => {
                const estaMarcado = (valores || []).includes(opcion.valor);
                return (
                  <button
                    key={opcion.valor}
                    type="button"
                    className={`${estilos.itemOpcion} ${
                      estaMarcado ? estilos.itemOpcionSeleccionado : ""
                    }`}
                    onClick={() => alternarOpcion(opcion.valor)}
                    aria-selected={estaMarcado}
                  >
                    <div
                      className={`${estilos.casillaCheckbox} ${
                        estaMarcado ? estilos.casillaCheckboxMarcada : ""
                      }`}
                    >
                      {estaMarcado && <Check size={10} strokeWidth={3} />}
                    </div>
                    <span className={estilos.textoSelect}>{opcion.etiqueta}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* Selector de Rango de Fechas (Período) */
const NOMBRES_MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const NOMBRES_DIAS_SEMANA = ["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"];

interface PropiedadesSelectorRangoFecha {
  grupo: GrupoFiltro;
  valores: string[]; // [desde, hasta]
  estaAbierto: boolean;
  alAlternar: () => void;
  alCambiar: (nuevosValores: string[]) => void;
}

export const SelectorRangoFecha: React.FC<PropiedadesSelectorRangoFecha> = ({
  grupo,
  valores,
  estaAbierto,
  alAlternar,
  alCambiar,
}) => {
  const refPanel = useRef<HTMLDivElement>(null);
  const [mesVisible, setMesVisible] = useState<Date>(() => {
    if (valores && valores[0]) {
      const [a, m] = valores[0].split("-").map(Number);
      if (!Number.isNaN(a) && !Number.isNaN(m)) {
        return new Date(a, m - 1, 1);
      }
    }
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  });

  const [inicioTemporal, setInicioTemporal] = useState<string | null>(null);
  const [diaHover, setDiaHover] = useState<string | null>(null);

  useEffect(() => {
    if (estaAbierto) {
      if (valores && valores[0]) {
        const [a, m] = valores[0].split("-").map(Number);
        if (!Number.isNaN(a) && !Number.isNaN(m)) {
          setMesVisible(new Date(a, m - 1, 1));
        }
      }
      setInicioTemporal(null);
      setDiaHover(null);
      requestAnimationFrame(() => {
        refPanel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    }
  }, [estaAbierto, valores]);

  const hoy = new Date();
  const hoyAnio = hoy.getFullYear();
  const hoyMes = hoy.getMonth();
  const hoyDia = hoy.getDate();
  const hoyISO = `${hoyAnio}-${String(hoyMes + 1).padStart(2, "0")}-${String(hoyDia).padStart(2, "0")}`;

  const anio = mesVisible.getFullYear();
  const mesNumero = mesVisible.getMonth();
  const primerDiaSemana = new Date(anio, mesNumero, 1).getDay();
  const diasEnMes = new Date(anio, mesNumero + 1, 0).getDate();

  const celdas: (number | null)[] = [];
  for (let i = 0; i < primerDiaSemana; i++) celdas.push(null);
  for (let i = 1; i <= diasEnMes; i++) celdas.push(i);

  const permitirFuturas = Boolean(grupo.permitirFechasFuturas);
  const puedeAvanzarMes = permitirFuturas || anio < hoyAnio || (anio === hoyAnio && mesNumero < hoyMes);

  const irMesAnterior = (e: React.MouseEvent) => {
    e.stopPropagation();
    setMesVisible((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const irMesSiguiente = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!puedeAvanzarMes) return;
    setMesVisible((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const formatearFechaCorta = (iso: string) => {
    const partes = iso.split("-");
    if (partes.length < 3) return iso;
    const [, m, d] = partes;
    return `${d}/${m}`;
  };

  const formatearFechaCompleta = (iso: string) => {
    const partes = iso.split("-");
    if (partes.length < 3) return iso;
    const [a, m, d] = partes;
    return `${d}/${m}/${a.slice(2)}`;
  };

  const textoResumen = useMemo(() => {
    if (!valores || valores.length === 0) {
      return grupo.placeholder || "Período";
    }
    if (valores.length === 1 || valores[0] === valores[1]) {
      return formatearFechaCompleta(valores[0]);
    }
    return `${formatearFechaCorta(valores[0])} - ${formatearFechaCorta(valores[1])}`;
  }, [valores, grupo.placeholder]);

  const esPlaceholder = !valores || valores.length === 0;

  const manejarClicDia = (dia: number) => {
    const fechaISO = `${anio}-${String(mesNumero + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
    if (!permitirFuturas && fechaISO > hoyISO) return;

    if (!inicioTemporal) {
      // Primer clic: define fecha de inicio
      setInicioTemporal(fechaISO);
    } else {
      // Segundo clic: define fecha de fin
      if (fechaISO < inicioTemporal) {
        setInicioTemporal(fechaISO);
      } else {
        const nuevoRango = [inicioTemporal, fechaISO];
        setInicioTemporal(null);
        setDiaHover(null);
        alCambiar(nuevoRango);
      }
    }
  };

  const seleccionarHoy = (e: React.MouseEvent) => {
    e.stopPropagation();
    setInicioTemporal(null);
    setDiaHover(null);
    alCambiar([hoyISO, hoyISO]);
  };

  const limpiarPeriodo = (e: React.MouseEvent) => {
    e.stopPropagation();
    setInicioTemporal(null);
    setDiaHover(null);
    alCambiar([]);
  };

  const desdeEfectivo = inicioTemporal || valores?.[0] || null;
  const hastaEfectivo = !inicioTemporal ? valores?.[1] || null : null;

  return (
    <div className={estilos.contenedorPeriodo}>
      <div
        role="button"
        tabIndex={0}
        className={`${estilos.botonSelect} ${
          estaAbierto ? estilos.botonSelectActivo : ""
        }`}
        onClick={alAlternar}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            alAlternar();
          }
        }}
        aria-haspopup="dialog"
        aria-expanded={estaAbierto}
      >
        <Calendar size={13} className={estilos.iconoChevron} />
        <span
          className={`${estilos.textoSelect} ${
            esPlaceholder ? estilos.textoPlaceholder : ""
          }`}
          title={textoResumen}
        >
          {textoResumen}
        </span>

        {valores && valores.length > 0 && (
          <button
            type="button"
            className={estilos.btnClearSelect}
            onClick={limpiarPeriodo}
            title="Limpiar período"
            aria-label="Limpiar período"
          >
            <X size={12} strokeWidth={2.5} />
          </button>
        )}

        <ChevronDown
          size={14}
          className={`${estilos.iconoChevron} ${
            estaAbierto ? estilos.iconoChevronRotado : ""
          }`}
        />
      </div>

      {estaAbierto && (
        <div
          ref={refPanel}
          className={estilos.panelCalendarioRango}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Cabecera del mes */}
          <div className={estilos.cabeceraCalendario}>
            <button
              type="button"
              className={estilos.botonNavCalendario}
              onClick={irMesAnterior}
              title="Mes anterior"
            >
              <ChevronLeft size={14} />
            </button>
            <span className={estilos.tituloCalendario}>
              {NOMBRES_MESES[mesNumero]} {anio}
            </span>
            <button
              type="button"
              className={estilos.botonNavCalendario}
              onClick={irMesSiguiente}
              disabled={!puedeAvanzarMes}
              title={puedeAvanzarMes ? "Mes siguiente" : "No se puede seleccionar fechas futuras"}
            >
              <ChevronRight size={14} />
            </button>
          </div>

          {/* Indicador de ayuda al usuario */}
          <div className={estilos.indicadorGuiaRango}>
            {inicioTemporal
              ? "Seleccioná la fecha de fin"
              : desdeEfectivo && hastaEfectivo
              ? `${formatearFechaCompleta(desdeEfectivo)} — ${formatearFechaCompleta(hastaEfectivo)}`
              : "Seleccioná la fecha de inicio"}
          </div>

          {/* Nombres de los días */}
          <div className={estilos.gridCalendario}>
            {NOMBRES_DIAS_SEMANA.map((diaSem, i) => (
              <span key={`${diaSem}-${i}`} className={estilos.celdaDiaSemana}>
                {diaSem}
              </span>
            ))}

            {/* Días del mes */}
            {celdas.map((dia, idx) => {
              if (dia === null) {
                return <span key={`vacio-${idx}`} />;
              }

              const diaISO = `${anio}-${String(mesNumero + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
              const esFuturo = !permitirFuturas && diaISO > hoyISO;
              const esInicio = diaISO === desdeEfectivo;
              const esFin = diaISO === hastaEfectivo;
              const enRangoConfirmado =
                !esFuturo &&
                desdeEfectivo &&
                hastaEfectivo &&
                diaISO > desdeEfectivo &&
                diaISO < hastaEfectivo;
              const enRangoTentativo =
                !esFuturo &&
                inicioTemporal &&
                diaHover &&
                diaHover >= inicioTemporal &&
                diaISO > inicioTemporal &&
                diaISO <= diaHover;

              const claseRango = esFuturo
                ? estilos.celdaDiaFuturo
                : esInicio || esFin
                ? estilos.celdaDiaExtremo
                : enRangoConfirmado || enRangoTentativo
                ? estilos.celdaDiaEnRango
                : "";

              return (
                <button
                  key={`dia-${dia}`}
                  type="button"
                  disabled={esFuturo}
                  className={`${estilos.celdaDia} ${claseRango}`}
                  onClick={() => manejarClicDia(dia)}
                  onMouseEnter={() => !esFuturo && inicioTemporal && setDiaHover(diaISO)}
                  title={esFuturo ? "No se pueden seleccionar fechas futuras" : undefined}
                >
                  {dia}
                </button>
              );
            })}
          </div>

          {/* Pie con acciones rápidas */}
          <div className={estilos.pieCalendario}>
            <button
              type="button"
              className={estilos.btnAccionCalendario}
              onClick={seleccionarHoy}
            >
              Hoy
            </button>
            {(valores?.length > 0 || inicioTemporal) && (
              <button
                type="button"
                className={estilos.btnAccionCalendario}
                onClick={limpiarPeriodo}
              >
                Limpiar
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const GRUPOS_CHIPS_ESTATICOS = new Set([
  "registro",
  "estado",
  "prioridad",
  "garantia",
  "tipoMantenimiento",
  "disponibilidad",
  "origen",
]);

export const ModalFiltros: React.FC<PropiedadesModalFiltros> = ({
  estaAbierto,
  grupos,
  valores,
  valoresIniciales,
  alCerrar,
  alAplicar,
  opcionesOrden,
  ordenActivo,
  ordenInicial,
  alCambiarOrden,
}) => {
  const esMovil = useEsMovil();
  const [borrador, setBorrador] = useState<ValoresFiltro>({});
  const [borradorOrden, setBorradorOrden] = useState<string>("");
  const [menuAbierto, setMenuAbierto] = useState<string | null>(null);
  const [contenedorSlot, setContenedorSlot] = useState<HTMLElement | null>(null);
  const refCuerpo = useRef<HTMLDivElement>(null);
  const refAncla = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!estaAbierto || esMovil) {
      setContenedorSlot(null);
      return;
    }
    const contenedorPadre = refAncla.current?.parentElement;
    const slot = contenedorPadre?.querySelector<HTMLElement>('[data-slot-filtros="true"]') || null;
    setContenedorSlot(slot);
  }, [estaAbierto, esMovil]);

  useEffect(() => {
    if (estaAbierto) {
      setBorrador({ ...valores });
      setBorradorOrden(ordenActivo || opcionesOrden?.[0]?.id || "");
      setMenuAbierto(null);
    }
  }, [estaAbierto, valores, ordenActivo, opcionesOrden]);

  useEffect(() => {
    if (esMovil && estaAbierto) {
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
      };
    }
  }, [esMovil, estaAbierto]);

  useEffect(() => {
    if (esMovil) return;
    const manejarClicFuera = (evento: MouseEvent) => {
      const objetivo = evento.target as HTMLElement | null;
      if (!objetivo) return;

      // Si el clic fue dentro del contenedor del panel de filtros
      if (refCuerpo.current && refCuerpo.current.contains(objetivo)) {
        // Si el clic no fue dentro de un menú desplegable ni en el botón disparador, cerrar submenús
        if (
          !objetivo.closest(`.${estilos.menuDesplegable}`) &&
          !objetivo.closest(`.${estilos.panelCalendarioRango}`) &&
          !objetivo.closest(`.${estilos.botonSelect}`)
        ) {
          setMenuAbierto(null);
        }
        return;
      }

      // El clic fue fuera del panel de filtros
      setMenuAbierto(null);
      const esBotonFiltrar =
        objetivo.closest("[aria-label*='filtrar' i]") ||
        objetivo.closest("[title*='filtrar' i]");
      if (!esBotonFiltrar) {
        alCerrar();
      }
    };

    document.addEventListener("mousedown", manejarClicFuera);
    return () => document.removeEventListener("mousedown", manejarClicFuera);
  }, [alCerrar, esMovil]);

  if (!estaAbierto) {
    return <span ref={refAncla} className={estilos.anclaSlotFiltros} aria-hidden="true" />;
  }

  const slotDestino =
    contenedorSlot ||
    refAncla.current?.parentElement?.querySelector<HTMLElement>('[data-slot-filtros="true"]') ||
    null;

  const manejarCambioGrupo = (idGrupo: string, siguientesValores: string[]) => {
    const nuevoBorrador: ValoresFiltro = { ...borrador, [idGrupo]: siguientesValores };

    // Si otros grupos dependen de este grupo padre, limpiar selecciones que ya no correspondan
    grupos.forEach((g) => {
      if (g.dependeDeGrupo === idGrupo && g.opciones && nuevoBorrador[g.id]?.length) {
        if (siguientesValores.length > 0) {
          const validos = new Set(
            g.opciones
              .filter((op) => op.grupoPadreValor && siguientesValores.includes(op.grupoPadreValor))
              .map((op) => op.valor),
          );
          nuevoBorrador[g.id] = nuevoBorrador[g.id].filter((v) => validos.has(v));
        }
      }
    });

    setBorrador(nuevoBorrador);
    if (!esMovil) {
      alAplicar(nuevoBorrador);
    }
  };

  const obtenerGrupoConOpcionesFiltradas = (grupo: GrupoFiltro): GrupoFiltro => {
    if (!grupo.dependeDeGrupo || !grupo.opciones) return grupo;
    const seleccionPadre = borrador[grupo.dependeDeGrupo] || [];
    if (seleccionPadre.length === 0) return grupo;
    return {
      ...grupo,
      opciones: grupo.opciones.filter(
        (op) => op.grupoPadreValor !== undefined && seleccionPadre.includes(op.grupoPadreValor),
      ),
    };
  };

  const limpiar = () => {
    const iniciales = { ...(valoresIniciales || filtrosIniciales) };
    setBorrador(iniciales);
    if (esMovil) {
      setBorradorOrden(ordenInicial || opcionesOrden?.[0]?.id || "");
    } else {
      alAplicar(iniciales);
    }
  };

  const aplicarMovil = () => {
    alAplicar(borrador);
    if (alCambiarOrden && borradorOrden) {
      alCambiarOrden(borradorOrden);
    }
    alCerrar();
  };

  if (esMovil) {
    const tieneOrden = Boolean(opcionesOrden && opcionesOrden.length > 0 && alCambiarOrden);

    const sheetMovil = (
      <div
        className={estilos.overlaySheet}
        onClick={alCerrar}
        role="dialog"
        aria-modal="true"
        aria-label="Filtros y ordenamiento"
      >
        <div className={estilos.contenedorSheet} onClick={(e) => e.stopPropagation()}>
          <div className={estilos.manijaArrastreContenedor}>
            <div className={estilos.manijaArrastre} />
          </div>

          <div className={estilos.cabeceraSheet}>
            <div>
              <div className={estilos.kickerSheet}>
                {tieneOrden ? "FILTRAR Y ORDENAR" : "FILTRAR"}
              </div>
              <h2 className={estilos.tituloSheet}>Filtros</h2>
            </div>
            <button
              type="button"
              className={estilos.botonCerrarSheet}
              onClick={alCerrar}
              aria-label="Cerrar filtros"
            >
              <X size={18} />
            </button>
          </div>

          <div className={estilos.cuerpoScrollSheet}>
            {grupos.map((grupoOriginal) => {
              const grupo = obtenerGrupoConOpcionesFiltradas(grupoOriginal);
              const opciones = grupo.opciones || [];
              const seleccionados = borrador[grupo.id] || [];
              const usarChips =
                grupo.tipo !== "rangoFecha" &&
                grupo.tipo !== "texto" &&
                (grupo.tipo === "chips" || GRUPOS_CHIPS_ESTATICOS.has(grupo.id)) &&
                opciones.length > 0 &&
                opciones.length <= 5;
              const esTodosActivo =
                seleccionados.length === 0 || seleccionados.length === opciones.length;

              return (
                <div key={grupo.id} className={estilos.seccionSheet}>
                  <div className={estilos.subtituloFiltroSheet}>{grupo.etiqueta}</div>

                  {grupo.tipo === "rangoFecha" ? (
                    <SelectorRangoFecha
                      grupo={grupo}
                      valores={seleccionados}
                      estaAbierto={menuAbierto === grupo.id}
                      alAlternar={() =>
                        setMenuAbierto(menuAbierto === grupo.id ? null : grupo.id)
                      }
                      alCambiar={(nuevos) => {
                        manejarCambioGrupo(grupo.id, nuevos);
                        setMenuAbierto(null);
                      }}
                    />
                  ) : grupo.tipo === "texto" ? (
                    <div className={estilos.contenedorBuscador}>
                      <input
                        type="text"
                        className={estilos.inputBuscador}
                        placeholder={grupo.placeholder || "Buscar..."}
                        value={seleccionados[0] || ""}
                        onChange={(e) =>
                          manejarCambioGrupo(
                            grupo.id,
                            e.target.value ? [e.target.value] : [],
                          )
                        }
                        aria-label={grupo.etiqueta}
                      />
                    </div>
                  ) : usarChips ? (
                    <div className={estilos.filaChipsSheet}>
                      <button
                        type="button"
                        className={`${estilos.chipOpcionSheet} ${
                          esTodosActivo ? estilos.chipOpcionSheetActivo : ""
                        }`}
                        onClick={() => manejarCambioGrupo(grupo.id, [])}
                      >
                        {esTodosActivo && <Check size={14} />}
                        <span>Todos</span>
                      </button>
                      {opciones.map((opcion) => {
                        const estaActivo =
                          !esTodosActivo && seleccionados.includes(opcion.valor);
                        return (
                          <button
                            key={opcion.valor}
                            type="button"
                            className={`${estilos.chipOpcionSheet} ${
                              estaActivo ? estilos.chipOpcionSheetActivo : ""
                            }`}
                            onClick={() => {
                              const siguiente = seleccionados.includes(opcion.valor)
                                ? seleccionados.filter((v) => v !== opcion.valor)
                                : [...seleccionados, opcion.valor];
                              manejarCambioGrupo(grupo.id, siguiente);
                            }}
                          >
                            {estaActivo && <Check size={14} />}
                            <span>{opcion.etiqueta}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <SelectMultiseleccionBuscador
                      grupo={grupo}
                      valores={seleccionados}
                      estaAbierto={menuAbierto === grupo.id}
                      alAlternar={() =>
                        setMenuAbierto(menuAbierto === grupo.id ? null : grupo.id)
                      }
                      alCambiar={(nuevos) => manejarCambioGrupo(grupo.id, nuevos)}
                    />
                  )}
                </div>
              );
            })}

            {tieneOrden && opcionesOrden && (
              <div className={estilos.seccionSheet}>
                <div className={estilos.subtituloFiltroSheet}>ORDENAR POR</div>
                <div className={estilos.listaOpcionesOrdenSheet}>
                  {opcionesOrden.map((opcion) => {
                    const estaActivo = borradorOrden === opcion.id;
                    return (
                      <button
                        key={opcion.id}
                        type="button"
                        className={`${estilos.botonOpcionOrdenSheet} ${
                          estaActivo ? estilos.botonOpcionOrdenSheetActivo : ""
                        }`}
                        onClick={() => setBorradorOrden(opcion.id)}
                      >
                        <span>{opcion.etiqueta}</span>
                        <div
                          className={`${estilos.radioCirculoSheet} ${
                            estaActivo ? estilos.radioCirculoSheetActivo : ""
                          }`}
                        >
                          {estaActivo && <div className={estilos.radioPuntoInteriorSheet} />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className={estilos.footerAccionesSheet}>
            <button
              type="button"
              className={estilos.botonLimpiarSheet}
              onClick={limpiar}
            >
              Limpiar
            </button>
            <button
              type="button"
              className={estilos.botonAplicarSheet}
              onClick={aplicarMovil}
            >
              Aplicar
            </button>
          </div>
        </div>
      </div>
    );

    return (
      <>
        <span ref={refAncla} className={estilos.anclaSlotFiltros} aria-hidden="true" />
        {createPortal(sheetMovil, document.body)}
      </>
    );
  }

  const contenidoPanel = (
    <div
      ref={refCuerpo}
      className={estilos.desplegableFiltros}
      role="region"
      aria-label="Panel de filtros"
    >
      <div className={estilos.envoltorioContenido}>
        <div className={estilos.contenedorGrupos}>
          {grupos.map((grupoOriginal) => {
            const grupo = obtenerGrupoConOpcionesFiltradas(grupoOriginal);
            return (
            <div key={grupo.id} className={estilos.grupoFiltro}>
              <div className={estilos.cabeceraGrupo}>
                <span className={estilos.etiquetaGrupo}>{grupo.etiqueta}</span>
              </div>

              {grupo.tipo === "rangoFecha" ? (
                <SelectorRangoFecha
                  grupo={grupo}
                  valores={borrador[grupo.id] || []}
                  estaAbierto={menuAbierto === grupo.id}
                  alAlternar={() =>
                    setMenuAbierto(
                      menuAbierto === grupo.id ? null : grupo.id,
                    )
                  }
                  alCambiar={(nuevos) =>
                    manejarCambioGrupo(grupo.id, nuevos)
                  }
                />
              ) : grupo.tipo === "texto" ? (
                <div className={estilos.contenedorBuscador}>
                  <input
                    type="text"
                    className={estilos.inputBuscador}
                    placeholder={grupo.placeholder || "Buscar..."}
                    value={borrador[grupo.id]?.[0] || ""}
                    onChange={(e) =>
                      manejarCambioGrupo(
                        grupo.id,
                        e.target.value ? [e.target.value] : [],
                      )
                    }
                    aria-label={grupo.etiqueta}
                  />
                </div>
              ) : (
                /* Selects con multiselección (con buscador si > 2 opciones) */
                <SelectMultiseleccionBuscador
                  grupo={grupo}
                  valores={borrador[grupo.id] || []}
                  estaAbierto={menuAbierto === grupo.id}
                  alAlternar={() =>
                    setMenuAbierto(
                      menuAbierto === grupo.id ? null : grupo.id,
                    )
                  }
                  alCambiar={(nuevos) =>
                    manejarCambioGrupo(grupo.id, nuevos)
                  }
                />
              )}
            </div>
            );
          })}
        </div>

        {/* Divisor vertical antes de las acciones */}
        <div className={estilos.divisorAcciones} />

        {/* Botones de acción: solo el icono de Limpiar filtros, sin label */}
        <div className={estilos.bloqueAcciones}>
          <BotonAccion
            variante="cancelar"
            type="button"
            icono={<RotateCcw size={14} />}
            onClick={limpiar}
            title="Limpiar filtros"
            aria-label="Limpiar filtros"
          />
        </div>
      </div>
    </div>
  );

  return (
    <>
      <span ref={refAncla} className={estilos.anclaSlotFiltros} aria-hidden="true" />
      {slotDestino ? createPortal(contenidoPanel, slotDestino) : contenidoPanel}
    </>
  );
};

export default ModalFiltros;