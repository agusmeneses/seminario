import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Building2,
  ChevronRight,
  DoorOpen,
  Pencil,
  Trash2,
  Plus,
  RotateCcw,
  Monitor,
} from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioEdificio } from "./FormularioEdificio";
import { FormularioUbicacion } from "./FormularioUbicacion";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { CuboAnimado } from "../../components/CuboAnimado";

import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { EdificioTabla, UbicacionTabla, EmpresaTabla } from "../../types/database";
import { Edificio, FormularioNuevoEdificio } from "../../types/edificio";
import { Ubicacion, FormularioNuevaUbicacion } from "../../types/ubicacion";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import estilos from "./VistaUbicaciones.module.css";

const CUIT_AGUS_EMPRESA = 20429945284;

/* ───────── Helpers ───────── */

const formatearNombreEdificio = (edificio: Edificio): string => {
  const nombre = edificio.nombre.trim();
  return nombre.length > 10 ? `${nombre.slice(0, 10).trimEnd()}...` : nombre;
};

const formatearNombreUbicacion = (ubicacion: Ubicacion): string => {
  const nombre = `Piso ${ubicacion.piso} - Oficina ${ubicacion.oficina}`.trim();
  return nombre.length > 10 ? `${nombre.slice(0, 10).trimEnd()}...` : nombre;
};

/** Agrupa ubicaciones de un edificio por piso, ordenando numéricamente. */
function agruparPorPiso(
  ubicaciones: Ubicacion[],
): [string, Ubicacion[]][] {
  const mapa: Record<string, Ubicacion[]> = {};
  ubicaciones.forEach((u) => {
    const clavePiso = String(u.piso);
    if (!mapa[clavePiso]) mapa[clavePiso] = [];
    mapa[clavePiso].push(u);
  });
  return Object.entries(mapa).sort((a, b) => {
    const na = parseFloat(a[0]);
    const nb = parseFloat(b[0]);
    if (!isNaN(na) && !isNaN(nb)) return na - nb;
    return a[0].localeCompare(b[0]);
  });
}

/* ───────── Sub-componente: EdificioNode ───────── */

interface PropsEdificioNode {
  edificio: Edificio;
  ubicaciones: Ubicacion[];
  inicialmenteAbierto: boolean;
  alEditarEdificio: (edificio: Edificio) => void;
  alEliminarEdificio: (edificio: Edificio) => void;
  alAgregarUbicacion: (edificioId: number) => void;
  alEditarUbicacion: (ubicacion: Ubicacion) => void;
  alEliminarUbicacion: (ubicacion: Ubicacion) => void;
  cantidadEquiposPorUbicacion: Record<number, number>;
}

const EdificioNode: React.FC<PropsEdificioNode> = ({
  edificio,
  ubicaciones,
  inicialmenteAbierto,
  alEditarEdificio,
  alEliminarEdificio,
  alAgregarUbicacion,
  alEditarUbicacion,
  alEliminarUbicacion,
  cantidadEquiposPorUbicacion,
}) => {
  const [abierto, setAbierto] = useState(inicialmenteAbierto);
  const pisos = agruparPorPiso(ubicaciones);

  // Sincronizar con prop cuando cambia la búsqueda
  useEffect(() => {
    setAbierto(inicialmenteAbierto);
  }, [inicialmenteAbierto]);



  return (
    <div className={estilos.edificioCard}>
      {/* Cabecera del edificio */}
      <div
        className={estilos.edificioCabecera}
        onClick={() => setAbierto((prev) => !prev)}
      >
        <ChevronRight
          size={14}
          className={`${estilos.chevronExpandir} ${
            abierto ? estilos.chevronExpandirAbierto : ""
          }`}
        />

        <div className={estilos.edificioIcono}>
          <Building2 size={17} />
        </div>

        <div className={estilos.edificioInfo}>
          <div className={estilos.edificioNombreLinea}>
            <span className={estilos.edificioId}>#{edificio.id}</span>
            <h3 className={estilos.edificioNombre}>{edificio.nombre}</h3>
          </div>
          <div className={estilos.edificioDireccion}>{edificio.direccion}</div>
        </div>

        <div
          className={estilos.edificioAcciones}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className={estilos.botonIcono}
            title="Editar edificio"
            aria-label="Editar edificio"
            onClick={() => alEditarEdificio(edificio)}
          >
            <Pencil size={13} />
          </button>
          <button
            type="button"
            className={`${estilos.botonIcono} ${estilos.botonIconoEliminar}`}
            title="Inhabilitar edificio"
            aria-label="Inhabilitar edificio"
            onClick={() => alEliminarEdificio(edificio)}
          >
            <Trash2 size={13} />
          </button>
          <button
            type="button"
            className={`${estilos.botonIcono} ${estilos.botonIconoAgregar}`}
            title="Agregar ubicación en este edificio"
            aria-label="Agregar ubicación en este edificio"
            onClick={() => alAgregarUbicacion(edificio.id)}
          >
            <Plus size={13} />
          </button>
        </div>
      </div>

      {/* Contenido expandido: ubicaciones agrupadas por piso */}
      {abierto && (
        <div className={estilos.edificioContenido}>
          {pisos.length === 0 && (
            <div className={estilos.edificioVacio}>
              Este edificio todavía no tiene ubicaciones cargadas.
            </div>
          )}

          {pisos.map(([piso, oficinas]) => (
            <div key={piso} className={estilos.pisoGrupo}>
              <div className={estilos.pisoSeparador}>
                <span className={estilos.pisoEtiqueta}>PISO {piso}</span>
                <div className={estilos.pisoLinea} />
              </div>

              {oficinas.map((ubicacion) => (
                <div key={ubicacion.id} className={estilos.ubicacionFila}>
                  <DoorOpen
                    size={13}
                    className={estilos.ubicacionIcono}
                  />
                  <span className={estilos.ubicacionNombre}>
                    {ubicacion.oficina}
                  </span>
                  <div className={estilos.ubicacionEquipos} title="Equipos en esta ubicación">
                    <Monitor size={12} />
                    <span>{cantidadEquiposPorUbicacion[ubicacion.id] || 0}</span>
                  </div>
                  <div className={estilos.ubicacionAcciones}>
                    <button
                      type="button"
                      className={estilos.botonIcono}
                      title="Editar ubicación"
                      aria-label="Editar ubicación"
                      onClick={() => alEditarUbicacion(ubicacion)}
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      className={`${estilos.botonIcono} ${estilos.botonIconoEliminar}`}
                      title="Inhabilitar ubicación"
                      aria-label="Inhabilitar ubicación"
                      onClick={() => alEliminarUbicacion(ubicacion)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ))}


        </div>
      )}
    </div>
  );
};

/* ───────── Componente principal: VistaEdificios ───────── */

export const VistaUbicaciones: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();

  // ── Datos ──
  const [listaEdificios, setListaEdificios] = useState<Edificio[]>([]);
  const [listaUbicaciones, setListaUbicaciones] = useState<Ubicacion[]>([]);
  const [listaEmpresas, setListaEmpresas] = useState<EmpresaTabla[]>([]);
  const [equiposPorUbicacion, setEquiposPorUbicacion] = useState<Record<number, number>>({});
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  // ── Búsqueda ──
  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  // ── Modal de edificio ──
  const [modalEdificioAbierto, setModalEdificioAbierto] = useState(false);
  const [edificioEditando, setEdificioEditando] = useState<Edificio | null>(null);

  // ── Modal de ubicación ──
  const [modalUbicacionAbierto, setModalUbicacionAbierto] = useState(false);
  const [ubicacionEditando, setUbicacionEditando] = useState<Ubicacion | null>(null);
  const [edificioIdParaNuevaUbicacion, setEdificioIdParaNuevaUbicacion] = useState<number | null>(null);
  const [estaGuardandoUbicacion, setEstaGuardandoUbicacion] = useState(false);

  // ── Confirmación de eliminar edificio ──
  const [edificioAEliminar, setEdificioAEliminar] = useState<Edificio | null>(null);
  const [estaEliminandoEdificio, setEstaEliminandoEdificio] = useState(false);

  // ── Confirmación de eliminar ubicación ──
  const [ubicacionAEliminar, setUbicacionAEliminar] = useState<Ubicacion | null>(null);
  const [estaEliminandoUbicacion, setEstaEliminandoUbicacion] = useState(false);

  /* ═══════ Carga de datos ═══════ */

  const cargarDatos = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);
    try {
      const [respEdificios, respUbicaciones, respEmpresas, respEquipos] = await Promise.all([
        supabaseCliente
          .from("Edificio")
          .select("*")
          .eq("ED_activo", true)
          .order("ED_ID", { ascending: true }),
        supabaseCliente
          .from("Ubicacion")
          .select("*")
          .eq("UBI_activo", true)
          .order("UBI_ID", { ascending: true }),
        supabaseCliente.from("Empresa").select("*"),
        supabaseCliente.from("Equipo").select("UBI_ID").eq("EQP_activo", true),
      ]);

      if (respEdificios.error) throw new Error(respEdificios.error.message);
      if (respUbicaciones.error) throw new Error(respUbicaciones.error.message);
      if (respEmpresas.error) throw new Error(respEmpresas.error.message);
      if (respEquipos.error) throw new Error(respEquipos.error.message);

      const conteoEquipos: Record<number, number> = {};
      (respEquipos.data || []).forEach((eq: any) => {
        const ubiId = Number(eq.UBI_ID);
        if (ubiId) {
          conteoEquipos[ubiId] = (conteoEquipos[ubiId] || 0) + 1;
        }
      });
      setEquiposPorUbicacion(conteoEquipos);

      const empresasData = (respEmpresas.data as EmpresaTabla[]) || [];
      setListaEmpresas(empresasData);

      const edificiosMapeados: Edificio[] = (
        (respEdificios.data as EdificioTabla[]) || []
      ).map((e) => ({
        id: Number(e.ED_ID),
        nombre: e.ED_nombre,
        direccion: e.ED_direccion,
        cuitEmpresa: Number(e.EMP_CUIT),
        activo: e.ED_activo,
      }));
      setListaEdificios(edificiosMapeados);

      const mapaNombres = new Map<number, string>();
      edificiosMapeados.forEach((ed) => mapaNombres.set(ed.id, ed.nombre));

      const ubicacionesMapeadas: Ubicacion[] = (
        (respUbicaciones.data as UbicacionTabla[]) || []
      ).map((u) => ({
        id: Number(u.UBI_ID),
        piso: Number(u.UBI_piso),
        oficina: String(u.UBI_oficina),
        idEdificio: Number(u.ED_ID),
        nombreEdificio: mapaNombres.get(Number(u.ED_ID)),
      }));
      setListaUbicaciones(ubicacionesMapeadas);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setMensajeError(err.message);
      } else {
        setMensajeError("Error desconocido al cargar datos.");
      }
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  /* ═══════ Filtrado ═══════ */

  const datosFiltrados = useMemo(() => {
    const q = terminoBusqueda.toLowerCase().trim();

    return listaEdificios
      .map((edificio) => {
        const nombreEmpresa =
          listaEmpresas.find((emp) => emp.EMP_CUIT === edificio.cuitEmpresa)
            ?.EMP_nombre || "";

        const edificioCoincide = coincideBusqueda(
          [edificio.id, edificio.nombre, edificio.direccion, nombreEmpresa],
          terminoBusqueda,
        );

        const ubicacionesDelEdificio = listaUbicaciones.filter(
          (u) => u.idEdificio === edificio.id,
        );

        const ubicacionesFiltradas = q
          ? ubicacionesDelEdificio.filter(
              (u) =>
                edificioCoincide ||
                coincideBusqueda(
                  [u.id, u.oficina, u.piso],
                  terminoBusqueda,
                ),
            )
          : ubicacionesDelEdificio;

        return { edificio, ubicaciones: ubicacionesFiltradas };
      })
      .filter(
        (g) =>
          !q ||
          g.ubicaciones.length > 0 ||
          coincideBusqueda(
            [g.edificio.id, g.edificio.nombre, g.edificio.direccion],
            terminoBusqueda,
          ),
      );
  }, [listaEdificios, listaUbicaciones, listaEmpresas, terminoBusqueda]);

  /* ═══════ CRUD Edificio ═══════ */

  const abrirModalCrearEdificio = () => {
    setEdificioEditando(null);
    setModalEdificioAbierto(true);
  };

  const abrirModalEditarEdificio = (edificio: Edificio) => {
    setEdificioEditando(edificio);
    setModalEdificioAbierto(true);
  };

  const cerrarModalEdificio = () => {
    setModalEdificioAbierto(false);
    setEdificioEditando(null);
  };

  const manejarGuardarEdificio = async (datos: FormularioNuevoEdificio) => {
    try {
      if (edificioEditando) {
        const { error } = await supabaseCliente
          .from("Edificio")
          .update({
            ED_nombre: datos.nombre.trim(),
            ED_direccion: datos.direccion.trim(),
          })
          .eq("ED_ID", edificioEditando.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabaseCliente.from("Edificio").insert([
          {
            ED_nombre: datos.nombre.trim(),
            ED_direccion: datos.direccion.trim(),
            EMP_CUIT: CUIT_AGUS_EMPRESA,
            ED_activo: true,
          },
        ]);
        if (error) throw new Error(error.message);
      }

      setModalEdificioAbierto(false);
      setEdificioEditando(null);
      await cargarDatos();
      mostrarNotificacion(
        edificioEditando
          ? "Se editó el edificio con éxito"
          : "Se agregó el edificio con éxito",
        "exito",
      );
    } catch (err: unknown) {
      if (err instanceof Error) {
        mostrarNotificacion(`Error al guardar: ${err.message}`, "error");
      }
    }
  };

  const restaurarEdificio = async (edificioRecuperar: Edificio) => {
    try {
      const { error } = await supabaseCliente
        .from("Edificio")
        .update({ ED_activo: true })
        .eq("ED_ID", edificioRecuperar.id);
      if (error) throw new Error(error.message);

      setListaEdificios((previos) => {
        if (previos.some((ed) => ed.id === edificioRecuperar.id)) return previos;
        return [...previos, edificioRecuperar].sort((a, b) => a.id - b.id);
      });

      mostrarNotificacion(
        `Se recuperó "${formatearNombreEdificio(edificioRecuperar)}" con éxito`,
        "exito",
      );
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : "Error al recuperar el edificio.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const abrirModalEliminarEdificio = (edificio: Edificio) => {
    setEdificioAEliminar(edificio);
  };

  const cerrarModalEliminarEdificio = () => {
    if (estaEliminandoEdificio) return;
    setEdificioAEliminar(null);
  };

  const confirmarEliminarEdificio = async () => {
    if (!edificioAEliminar) return;

    const edificioCopia = { ...edificioAEliminar };
    setEstaEliminandoEdificio(true);
    try {
      const { count, error: errorVerificacion } = await supabaseCliente
        .from("Ubicacion")
        .select("UBI_ID", { count: "exact", head: true })
        .eq("ED_ID", edificioCopia.id)
        .eq("UBI_activo", true);

      if (errorVerificacion) throw new Error(errorVerificacion.message);
      if (count && count > 0) {
        throw new Error(
          "No se puede inhabilitar porque el elemento está relacionado a otros elementos activos.",
        );
      }

      const { error } = await supabaseCliente
        .from("Edificio")
        .update({ ED_activo: false })
        .eq("ED_ID", edificioCopia.id);
      if (error) throw new Error(error.message);

      setListaEdificios((previos) =>
        previos.filter((ed) => ed.id !== edificioCopia.id),
      );
      setEdificioAEliminar(null);
      mostrarNotificacion(
        `Se borró "${formatearNombreEdificio(edificioCopia)}" con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarEdificio(edificioCopia),
        },
      );
    } catch (err: unknown) {
      if (err instanceof Error) {
        mostrarNotificacion(`Error al inhabilitar: ${err.message}`, "error");
      }
      setEdificioAEliminar(null);
    } finally {
      setEstaEliminandoEdificio(false);
    }
  };

  /* ═══════ CRUD Ubicación ═══════ */

  const abrirModalCrearUbicacion = (edificioId: number) => {
    setUbicacionEditando(null);
    setEdificioIdParaNuevaUbicacion(edificioId);
    setModalUbicacionAbierto(true);
  };

  const abrirModalEditarUbicacion = (ubicacion: Ubicacion) => {
    setUbicacionEditando(ubicacion);
    setEdificioIdParaNuevaUbicacion(null);
    setModalUbicacionAbierto(true);
  };

  const cerrarModalUbicacion = () => {
    setModalUbicacionAbierto(false);
    setUbicacionEditando(null);
    setEdificioIdParaNuevaUbicacion(null);
  };

  const manejarGuardarUbicacion = async (datos: FormularioNuevaUbicacion) => {
    setEstaGuardandoUbicacion(true);
    try {
      if (ubicacionEditando) {
        const { error } = await supabaseCliente
          .from("Ubicacion")
          .update({
            UBI_piso: parseInt(datos.piso.trim(), 10),
            UBI_oficina: datos.oficina.trim(),
            ED_ID: parseInt(datos.idEdificio.trim(), 10),
          })
          .eq("UBI_ID", ubicacionEditando.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabaseCliente.from("Ubicacion").insert([
          {
            UBI_piso: parseInt(datos.piso.trim(), 10),
            UBI_oficina: datos.oficina.trim(),
            ED_ID: parseInt(datos.idEdificio.trim(), 10),
          },
        ]);
        if (error) throw new Error(error.message);
      }

      await cargarDatos();
      setModalUbicacionAbierto(false);
      setUbicacionEditando(null);
      setEdificioIdParaNuevaUbicacion(null);
      mostrarNotificacion(
        ubicacionEditando
          ? "Se editó la ubicación con éxito"
          : "Se agregó la ubicación con éxito",
        "exito",
      );
    } catch (err: unknown) {
      const desc =
        err instanceof Error ? err.message : "Error al guardar Ubicación.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardandoUbicacion(false);
    }
  };

  const verificarUbicacionPuedeEliminarse = async (ubicacionId: number) => {
    const { count, error } = await supabaseCliente
      .from("Equipo")
      .select("EQP_ID", { count: "exact", head: true })
      .eq("UBI_ID", ubicacionId)
      .eq("EQP_activo", true);

    if (error) throw new Error(error.message);
    if (count && count > 0) {
      throw new Error(
        "No se puede inhabilitar porque el elemento está relacionado a otros elementos activos.",
      );
    }
  };

  const abrirModalEliminarUbicacion = async (ubicacion: Ubicacion) => {
    try {
      await verificarUbicacionPuedeEliminarse(ubicacion.id);
      setUbicacionAEliminar(ubicacion);
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : "Error al inhabilitar la ubicación.";
      console.error(desc);
      mostrarNotificacion(`Error al inhabilitar: ${desc}`, "error");
    }
  };

  const cerrarModalEliminarUbicacion = () => {
    if (estaEliminandoUbicacion) return;
    setUbicacionAEliminar(null);
  };

  const restaurarUbicacion = async (ubicacionRecuperar: Ubicacion) => {
    try {
      const { error } = await supabaseCliente
        .from("Ubicacion")
        .update({ UBI_activo: true })
        .eq("UBI_ID", ubicacionRecuperar.id);
      if (error) throw new Error(error.message);

      setListaUbicaciones((previas) => {
        if (previas.some((u) => u.id === ubicacionRecuperar.id)) return previas;
        return [...previas, ubicacionRecuperar].sort((a, b) => a.id - b.id);
      });

      mostrarNotificacion(
        `Se recuperó "${formatearNombreUbicacion(ubicacionRecuperar)}" con éxito`,
        "exito",
      );
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : "Error al recuperar la ubicación.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const confirmarEliminarUbicacion = async () => {
    if (!ubicacionAEliminar) return;

    const ubicacionCopia = { ...ubicacionAEliminar };
    setEstaEliminandoUbicacion(true);
    try {
      await verificarUbicacionPuedeEliminarse(ubicacionCopia.id);

      const { error } = await supabaseCliente
        .from("Ubicacion")
        .update({ UBI_activo: false })
        .eq("UBI_ID", ubicacionCopia.id);
      if (error) throw new Error(error.message);

      setListaUbicaciones((previas) =>
        previas.filter((u) => u.id !== ubicacionCopia.id),
      );
      setUbicacionAEliminar(null);
      mostrarNotificacion(
        `Se borró "${formatearNombreUbicacion(ubicacionCopia)}" con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarUbicacion(ubicacionCopia),
        },
      );
    } catch (err: unknown) {
      if (err instanceof Error) {
        mostrarNotificacion(`Error al inhabilitar: ${err.message}`, "error");
      }
      setUbicacionAEliminar(null);
    } finally {
      setEstaEliminandoUbicacion(false);
    }
  };

  /* ═══════ Datos para los formularios ═══════ */

  const datosFormularioEdificio = edificioEditando
    ? {
        id: edificioEditando.id,
        nombre: edificioEditando.nombre,
        direccion: edificioEditando.direccion,
        cuitEmpresa: String(edificioEditando.cuitEmpresa),
      }
    : undefined;

  const datosFormularioUbicacion:
    | Partial<FormularioNuevaUbicacion>
    | undefined = ubicacionEditando
    ? {
        idEdificio: String(ubicacionEditando.idEdificio),
        piso: String(ubicacionEditando.piso),
        oficina: String(ubicacionEditando.oficina),
      }
    : edificioIdParaNuevaUbicacion
      ? { idEdificio: String(edificioIdParaNuevaUbicacion) }
      : undefined;

  /* ═══════ Render ═══════ */

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera titulo="Ubicaciones" />

          {mensajeError && (
            <div style={{ color: "red", marginBottom: "16px" }}>
              Error: {mensajeError}
            </div>
          )}

          <BarraFiltros
            tooltipAgregar="Agregar nuevo edificio"
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por edificio, piso u oficina..."
            alHacerClicAgregar={abrirModalCrearEdificio}
          />

          {estaCargando ? (
            <div className={estilos.contenedorCarga}>
              <CuboAnimado modo="cargando" size={48} />
              <p className={estilos.textoCarga}>Cargando datos...</p>
            </div>
          ) : (
            <div className={estilos.listaEdificios}>
              {datosFiltrados.map((g) => (
                <EdificioNode
                  key={g.edificio.id}
                  edificio={g.edificio}
                  ubicaciones={g.ubicaciones}
                  inicialmenteAbierto={
                    !!terminoBusqueda.trim() ||
                    g.edificio.id === listaEdificios[0]?.id
                  }
                  alEditarEdificio={abrirModalEditarEdificio}
                  alEliminarEdificio={abrirModalEliminarEdificio}
                  alAgregarUbicacion={abrirModalCrearUbicacion}
                  alEditarUbicacion={abrirModalEditarUbicacion}
                  alEliminarUbicacion={abrirModalEliminarUbicacion}
                  cantidadEquiposPorUbicacion={equiposPorUbicacion}
                />
              ))}
              {datosFiltrados.length === 0 && (
                <div className={estilos.estadoVacio}>
                  Nada coincide con tu búsqueda.
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Modal: Crear / Editar Edificio */}
      <FormularioEdificio
        estaAbierto={modalEdificioAbierto}
        alCerrar={cerrarModalEdificio}
        alGuardar={manejarGuardarEdificio}
        edificioEditando={datosFormularioEdificio}
        edificiosExistentes={listaEdificios}
      />

      {/* Modal: Crear / Editar Ubicación */}
      <FormularioUbicacion
        estaAbierto={modalUbicacionAbierto}
        alCerrar={cerrarModalUbicacion}
        alGuardar={manejarGuardarUbicacion}
        estaGuardando={estaGuardandoUbicacion}
        listaEdificios={listaEdificios}
        datosIniciales={datosFormularioUbicacion}
        ubicacionesExistentes={listaUbicaciones}
        ubicacionIdActual={
          ubicacionEditando ? ubicacionEditando.id : undefined
        }
      />

      {/* Confirmación: Inhabilitar Edificio */}
      <ModalConfirmacion
        estaAbierto={edificioAEliminar !== null}
        titulo="Inhabilitar edificio"
        mensaje={`¿Estás seguro de que deseas inhabilitar el edificio "${edificioAEliminar?.nombre || ""}"?`}
        textoConfirmar="Inhabilitar"
        textoCancelar="Cancelar"
        alConfirmar={confirmarEliminarEdificio}
        alCancelar={cerrarModalEliminarEdificio}
        estaCargando={estaEliminandoEdificio}
        variante="peligro"
      />

      {/* Confirmación: Inhabilitar Ubicación */}
      <ModalConfirmacion
        estaAbierto={ubicacionAEliminar !== null}
        titulo="Inhabilitar ubicación"
        mensaje={`¿Estás seguro de que deseas inhabilitar la ubicación "Piso ${ubicacionAEliminar?.piso ?? ""} - Oficina ${ubicacionAEliminar?.oficina ?? ""}"?`}
        textoConfirmar="Inhabilitar"
        textoCancelar="Cancelar"
        alConfirmar={confirmarEliminarUbicacion}
        alCancelar={cerrarModalEliminarUbicacion}
        estaCargando={estaEliminandoUbicacion}
        variante="peligro"
      />
    </>
  );
};
