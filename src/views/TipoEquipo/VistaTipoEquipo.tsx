import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, Tag } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioTipoEquipo } from "./FormularioTipoEquipo";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";

import { TipoEquipoTabla } from "../../types/database";
import { TipoEquipo, FormularioNuevoTipoEquipo } from "../../types/tipoEquipo";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import estilos from "./VistaTipoEquipo.module.css";

// Límite de caracteres a partir del cual una descripción se considera extensa y muestra el botón ver más
const LIMITE_CARACTERES_DESCRIPCION = 45;

const formatearNombreTipoEquipo = (tipoEquipo: TipoEquipo): string => {
  const nombre = tipoEquipo.nombre.trim();
  return nombre.length > 10 ? `${nombre.slice(0, 10).trimEnd()}...` : nombre;
};

export const VistaTipoEquipo: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();

  const [listaTiposEquipo, setListaTiposEquipo] = useState<TipoEquipo[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  const [tipoEquipoEditando, setTipoEquipoEditando] =
    useState<TipoEquipo | null>(null);

  const [tipoEquipoAEliminar, setTipoEquipoAEliminar] = useState<TipoEquipo | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

  // Datos pendientes cuando se intenta renombrar un tipo con equipos asociados
  const [datosPendientesRenombre, setDatosPendientesRenombre] =
    useState<FormularioNuevoTipoEquipo | null>(null);

  // Estado para controlar qué filas tienen la descripción expandida
  const [idsDescripcionesExpandidas, setIdsDescripcionesExpandidas] = useState<
    Set<number>
  >(new Set());

  const alternarExpansionDescripcion = useCallback((id: number) => {
    setIdsDescripcionesExpandidas((prev) => {
      const nuevo = new Set(prev);
      if (nuevo.has(id)) {
        nuevo.delete(id);
      } else {
        nuevo.add(id);
      }
      return nuevo;
    });
  }, []);

  const cargarTiposEquipoDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [respuestaTipos, respuestaEquipos] = await Promise.all([
        supabaseCliente
          .from("Tipo_Equipo")
          .select("*")
          .eq("TEQ_activo", true)
          .order("TEQ_ID", { ascending: true }),
        supabaseCliente.from("Equipo").select("TEQ_ID")
      ]);

      if (respuestaTipos.error) {
        throw new Error(respuestaTipos.error.message);
      }

      const conteoEquipos: Record<number, number> = {};
      if (respuestaEquipos.data) {
        respuestaEquipos.data.forEach((eq: any) => {
          if (eq.TEQ_ID) {
            conteoEquipos[eq.TEQ_ID] = (conteoEquipos[eq.TEQ_ID] || 0) + 1;
          }
        });
      }

      const registrosMapeados: TipoEquipo[] = (
        (respuestaTipos.data as TipoEquipoTabla[]) || []
      ).map((registro) => ({
        id: Number(registro.TEQ_ID),
        nombre: registro.TEQ_nombre,
        descripcion: registro.TEQ_descripcion || "Sin descripción",
        cantidadEquipos: conteoEquipos[Number(registro.TEQ_ID)] || 0
      }));

      setListaTiposEquipo(registrosMapeados);
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : "Error inesperado";
      console.error(desc);
      setMensajeError(desc);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarTiposEquipoDesdeSupabase();
  }, [cargarTiposEquipoDesdeSupabase]);

  const tiposEquipoFiltrados = useMemo(() => {
    return listaTiposEquipo.filter((item) =>
      coincideBusqueda([item.id, item.nombre], terminoBusqueda)
    );
  }, [listaTiposEquipo, terminoBusqueda]);

  const ejecutarGuardadoTipoEquipo = async (datos: FormularioNuevoTipoEquipo) => {
    setEstaGuardando(true);
    try {
      if (tipoEquipoEditando) {
        // UPDATE
        const { error } = await supabaseCliente
          .from("Tipo_Equipo")
          .update({
            TEQ_nombre: datos.nombre.trim(),
            TEQ_descripcion: datos.descripcion.trim() || null,
          })
          .eq("TEQ_ID", Number(tipoEquipoEditando.id));

        if (error) throw new Error(error.message);
      } else {
        // INSERT
        const { error } = await supabaseCliente.from("Tipo_Equipo").insert([
          {
            TEQ_nombre: datos.nombre.trim(),
            TEQ_descripcion: datos.descripcion.trim() || null,
          },
        ]);
        if (error) throw new Error(error.message);
      }

      await cargarTiposEquipoDesdeSupabase();
      setModalAbierto(false);
      setTipoEquipoEditando(null);
      setDatosPendientesRenombre(null);
      mostrarNotificacion(
        tipoEquipoEditando
          ? "Se editó el elemento con éxito"
          : "Se agregó el elemento con éxito",
        "exito",
      );
    } catch (err: unknown) {
      const desc =
        err instanceof Error ? err.message : "Error al guardar tipo de equipo.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  const manejarGuardarTipoEquipo = async (datos: FormularioNuevoTipoEquipo) => {
    // Criterio de aceptación: si se cambia el nombre de un tipo con equipos
    // asociados, mostrar un mensaje de alerta antes de guardar
    if (tipoEquipoEditando) {
      const nombreOriginal = tipoEquipoEditando.nombre.trim().toLowerCase();
      const nombreNuevo = datos.nombre.trim().toLowerCase();
      const cambioNombre = nombreOriginal !== nombreNuevo;
      const cantidadAsociada = tipoEquipoEditando.cantidadEquipos || 0;

      if (cambioNombre && cantidadAsociada > 0) {
        setDatosPendientesRenombre(datos);
        return;
      }
    }

    await ejecutarGuardadoTipoEquipo(datos);
  };

  const cancelarRenombreTipoEquipo = () => {
    if (estaGuardando) return;
    setDatosPendientesRenombre(null);
  };

  const confirmarRenombreTipoEquipo = async () => {
    if (!datosPendientesRenombre) return;
    await ejecutarGuardadoTipoEquipo(datosPendientesRenombre);
  };

  const restaurarTipoEquipo = async (tipoEquipoRecuperar: TipoEquipo) => {
    try {
      const { error } = await supabaseCliente
        .from("Tipo_Equipo")
        .update({ TEQ_activo: true })
        .eq("TEQ_ID", tipoEquipoRecuperar.id);

      if (error) throw new Error(error.message);

      setListaTiposEquipo((previos) => {
        if (previos.some((tipoEquipo) => tipoEquipo.id === tipoEquipoRecuperar.id)) {
          return previos;
        }
        return [...previos, tipoEquipoRecuperar].sort((a, b) => a.id - b.id);
      });

      mostrarNotificacion(
        `Se recuperó "${formatearNombreTipoEquipo(tipoEquipoRecuperar)}" con éxito`,
        "exito",
      );
    } catch (errorCapturado: unknown) {
      const desc = errorCapturado instanceof Error
        ? errorCapturado.message
        : "Error al recuperar el tipo de equipo.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const abrirModalEliminar = (tipoEquipo: TipoEquipo) => {
    setTipoEquipoAEliminar(tipoEquipo);
  };

  const cerrarModalEliminar = () => {
    if (estaEliminando) return;
    setTipoEquipoAEliminar(null);
  };

  const confirmarEliminarTipoEquipo = async () => {
    if (!tipoEquipoAEliminar) return;

    const tipoEquipoCopia = { ...tipoEquipoAEliminar };
    setEstaEliminando(true);
    try {
      const { count, error: errorVerificacion } = await supabaseCliente
        .from("Equipo")
        .select("EQP_ID", { count: "exact", head: true })
        .eq("TEQ_ID", tipoEquipoCopia.id)
        .eq("EQP_activo", true);

      if (errorVerificacion) throw new Error(errorVerificacion.message);
      if (count && count > 0) {
        throw new Error("No se puede inhabilitar porque el elemento está relacionado a otros elementos activos.");
      }

      const { data, error } = await supabaseCliente
        .from("Tipo_Equipo")
        .update({ TEQ_activo: false })
        .eq("TEQ_ID", Number(tipoEquipoCopia.id))
        .select();

      if (error) {
        throw new Error(error.message);
      }

      if (!data || data.length === 0) {
        throw new Error(
          "Supabase no permitió la inhabilitación (verifica RLS o FKs).",
        );
      }

      setListaTiposEquipo((previos) =>
        previos.filter((tipoEquipo) => tipoEquipo.id !== tipoEquipoCopia.id),
      );
      setTipoEquipoAEliminar(null);
      mostrarNotificacion(
        `Se borró "${formatearNombreTipoEquipo(tipoEquipoCopia)}" con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarTipoEquipo(tipoEquipoCopia),
        },
      );
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : "Error al inhabilitar.";
      console.error(desc);
      mostrarNotificacion(`Error al inhabilitar: ${desc}`, "error");
      setTipoEquipoAEliminar(null);
    } finally {
      setEstaEliminando(false);
    }
  };

  const abrirModalCrear = () => {
    setTipoEquipoEditando(null);
    setDatosPendientesRenombre(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (tipoEquipo: TipoEquipo) => {
    setTipoEquipoEditando(tipoEquipo);
    setDatosPendientesRenombre(null);
    setModalAbierto(true);
  };

  const cerrarModalFormulario = () => {
    if (estaGuardando) return;
    setModalAbierto(false);
    setTipoEquipoEditando(null);
    setDatosPendientesRenombre(null);
  };

  const columnas: ColumnaTabla<TipoEquipo>[] = useMemo(
    () => [
      { clave: "id", titulo: "ID", ancho: "60px" },
      { clave: "nombre", titulo: "Nombre" },
      {
        clave: "descripcion",
        titulo: "Descripción",
        claseCelda: estilos.columnaDescripcion,
        renderizar: (fila) => {
          const descripcion = fila.descripcion?.trim() || "Sin descripción";
          if (descripcion === "Sin descripción" || descripcion === "") {
            return (
              <span className={estilos.descripcionVacia}>
                {descripcion || "Sin descripción"}
              </span>
            );
          }

          const requiereTruncado =
            descripcion.length > LIMITE_CARACTERES_DESCRIPCION;
          const estaExpandido = idsDescripcionesExpandidas.has(fila.id);

          if (!requiereTruncado) {
            return (
              <div className={estilos.contenedorColapsado}>
                <span className={estilos.textoColapsado} title={descripcion}>
                  {descripcion}
                </span>
              </div>
            );
          }

          if (estaExpandido) {
            return (
              <div className={estilos.contenedorExpandido}>
                <span className={estilos.textoExpandido}>
                  {descripcion}{" "}
                </span>
                <button
                  type="button"
                  className={estilos.botonVerMas}
                  onClick={(evento) => {
                    evento.stopPropagation();
                    alternarExpansionDescripcion(fila.id);
                  }}
                  aria-expanded={true}
                  aria-label="Ver menos descripción"
                >
                  Ver menos
                </button>
              </div>
            );
          }

          return (
            <div className={estilos.contenedorColapsado}>
              <span
                className={estilos.textoColapsado}
                title={descripcion}
              >
                {descripcion}
              </span>
              <button
                type="button"
                className={estilos.botonVerMas}
                onClick={(evento) => {
                  evento.stopPropagation();
                  alternarExpansionDescripcion(fila.id);
                }}
                aria-expanded={false}
                aria-label="Ver más descripción"
              >
                Ver más
              </button>
            </div>
          );
        },
      },
      { 
        clave: "cantidadEquipos", 
        titulo: "Equipos",
        ancho: "80px",
        renderizar: (fila) => fila.cantidadEquipos || 0 
      },
    ],
    [idsDescripcionesExpandidas, alternarExpansionDescripcion]
  );

  const datosFormularioIniciales:
    | Partial<FormularioNuevoTipoEquipo>
    | undefined = tipoEquipoEditando
    ? {
        nombre: tipoEquipoEditando.nombre,
        descripcion:
          tipoEquipoEditando.descripcion !== "Sin descripción"
            ? tipoEquipoEditando.descripcion
            : "",
      }
    : undefined;

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera titulo="Tipos de Equipo" />

          <BarraFiltros
            tooltipAgregar="Agregar nuevo tipo de equipo"
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por ID o nombre..."
            alHacerClicAgregar={abrirModalCrear}
          />

          <Tabla
            filas={tiposEquipoFiltrados}
            obtenerIdFila={(t) => String(t.id)}
            columnas={columnas}
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={cargarTiposEquipoDesdeSupabase}
            alEditar={abrirModalEditar}
            alEliminar={abrirModalEliminar}
            textoVacio="No se encontraron tipos de equipo"
            subtextoVacio="Agrega un nuevo tipo de equipo para comenzar."
            iconoVacio={<Tag size={32} />}
          />
        </div>
      </main>

      <FormularioTipoEquipo
        estaAbierto={modalAbierto}
        alCerrar={cerrarModalFormulario}
        alGuardar={manejarGuardarTipoEquipo}
        estaGuardando={estaGuardando}
        datosIniciales={datosFormularioIniciales}
        tiposEquipoExistentes={listaTiposEquipo}
        tipoEquipoIdActual={tipoEquipoEditando?.id}
      />

      <ModalConfirmacion
        estaAbierto={datosPendientesRenombre !== null}
        titulo="Confirmar cambio de nombre"
        mensaje={`El tipo de equipo "${tipoEquipoEditando?.nombre || ""}" tiene ${tipoEquipoEditando?.cantidadEquipos || 0} equipo(s) asociado(s). Si cambias el nombre se reflejará en esos equipos. ¿Deseas continuar?`}
        textoConfirmar="Guardar cambios"
        textoCancelar="Cancelar"
        alConfirmar={confirmarRenombreTipoEquipo}
        alCancelar={cancelarRenombreTipoEquipo}
        estaCargando={estaGuardando}
        variante="advertencia"
      />

      <ModalConfirmacion
        estaAbierto={tipoEquipoAEliminar !== null}
        titulo="Inhabilitar tipo de equipo"
        mensaje={`¿Estás seguro de que deseas inhabilitar el tipo de equipo "${tipoEquipoAEliminar?.nombre || ""}"?`}
        textoConfirmar="Inhabilitar"
        textoCancelar="Cancelar"
        alConfirmar={confirmarEliminarTipoEquipo}
        alCancelar={cerrarModalEliminar}
        estaCargando={estaEliminando}
        variante="peligro"
      />
    </>
  );
};

export default VistaTipoEquipo;
