import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, AlertTriangle } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioFallaGenerica } from "./FormularioFallaGenerica";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";

import { FallaTabla } from "../../types/database";
import { Falla, FormularioNuevaFalla } from "../../types/falla";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import estilos from "./VistaFallasGenericas.module.css";

// Límite de caracteres a partir del cual una descripción se considera extensa y muestra el botón ver más
const LIMITE_CARACTERES_DESCRIPCION = 45;

const formatearNombreFalla = (falla: Falla): string => {
  const nombre = falla.nombre.trim();
  return nombre.length > 10 ? `${nombre.slice(0, 10).trimEnd()}...` : nombre;
};

export const VistaFallasGenericas: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();

  const [listaFallas, setListaFallas] = useState<Falla[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  const [fallaEditando, setFallaEditando] = useState<Falla | null>(null);
  const [fallaAEliminar, setFallaAEliminar] = useState<Falla | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

  // Estado para controlar qué filas tienen la descripción expandida
  const [idsDescripcionesExpandidas, setIdsDescripcionesExpandidas] = useState<Set<number>>(new Set());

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

  const cargarFallasDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const respuesta = await supabaseCliente
        .from("Falla")
        .select("*")
        .eq("FA_activo", true)
        .order("FA_ID", { ascending: true });

      if (respuesta.error) {
        throw new Error(respuesta.error.message);
      }

      const registrosMapeados: Falla[] = ((respuesta.data as FallaTabla[]) || []).map((registro) => ({
        id: Number(registro.FA_ID),
        nombre: registro.FA_nombre,
        descripcion: registro.FA_descripcion || "",
        activo: registro.FA_activo,
      }));

      setListaFallas(registrosMapeados);
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error ? errorCapturado.message : "Error desconocido al cargar las fallas genéricas.";
      console.error(desc);
      setMensajeError(desc);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarFallasDesdeSupabase();
  }, [cargarFallasDesdeSupabase]);

  const fallasFiltradas = useMemo(() => {
    return listaFallas.filter((item) =>
      coincideBusqueda([item.id, item.nombre, item.descripcion], terminoBusqueda)
    );
  }, [listaFallas, terminoBusqueda]);

  const manejarGuardarFalla = async (datos: FormularioNuevaFalla) => {
    setEstaGuardando(true);
    try {
      if (fallaEditando) {
        // En edición, no se permite editar el ID
        const { error } = await supabaseCliente
          .from("Falla")
          .update({
            FA_nombre: datos.nombre.trim(),
            FA_descripcion: datos.descripcion.trim(),
          })
          .eq("FA_ID", Number(fallaEditando.id));

        if (error) throw new Error(error.message);
      } else {
        // En creación, si se especificó ID manual se envía, de lo contrario se deja a la secuencia
        const cargaUtil: Record<string, unknown> = {
          FA_nombre: datos.nombre.trim(),
          FA_descripcion: datos.descripcion.trim(),
          FA_activo: true,
        };

        if (datos.id && datos.id.trim()) {
          cargaUtil.FA_ID = Number(datos.id.trim());
        }

        const { error } = await supabaseCliente.from("Falla").insert([cargaUtil]);
        if (error) throw new Error(error.message);
      }

      await cargarFallasDesdeSupabase();
      setModalAbierto(false);
      setFallaEditando(null);
      mostrarNotificacion(
        fallaEditando
          ? "Se editó el elemento con éxito"
          : "Se agregó el elemento con éxito",
        "exito"
      );
    } catch (err: unknown) {
      const desc =
        err instanceof Error ? err.message : "Error al guardar la falla genérica.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  const restaurarFalla = async (fallaRecuperar: Falla) => {
    try {
      const { error } = await supabaseCliente
        .from("Falla")
        .update({ FA_activo: true })
        .eq("FA_ID", fallaRecuperar.id);

      if (error) throw new Error(error.message);

      setListaFallas((previos) => {
        if (previos.some((f) => f.id === fallaRecuperar.id)) {
          return previos;
        }
        return [...previos, fallaRecuperar].sort((a, b) => a.id - b.id);
      });

      mostrarNotificacion(
        `Se recuperó "${formatearNombreFalla(fallaRecuperar)}" con éxito`,
        "exito"
      );
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : "Error al recuperar la falla genérica.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const abrirModalEliminar = (falla: Falla) => {
    setFallaAEliminar(falla);
  };

  const cerrarModalEliminar = () => {
    if (estaEliminando) return;
    setFallaAEliminar(null);
  };

  const confirmarEliminarFalla = async () => {
    if (!fallaAEliminar) return;

    const fallaCopia = { ...fallaAEliminar };
    setEstaEliminando(true);
    try {
      // Verificar si la falla genérica está vinculada a órdenes de reparación
      const { count, error: errorVerificacion } = await supabaseCliente
        .from("FallaOR")
        .select("FA_ID", { count: "exact", head: true })
        .eq("FA_ID", fallaCopia.id);

      if (errorVerificacion) throw new Error(errorVerificacion.message);
      if (count && count > 0) {
        throw new Error("No se puede inhabilitar porque el elemento está relacionado a otros elementos activos.");
      }

      const { data, error } = await supabaseCliente
        .from("Falla")
        .update({ FA_activo: false })
        .eq("FA_ID", Number(fallaCopia.id))
        .select();

      if (error) {
        throw new Error(error.message);
      }

      if (!data || data.length === 0) {
        throw new Error("Supabase no permitió la inhabilitación (verifica permisos o restricciones de la tabla).");
      }

      setListaFallas((previos) => previos.filter((f) => f.id !== fallaCopia.id));
      setFallaAEliminar(null);

      mostrarNotificacion(
        `Se borró "${formatearNombreFalla(fallaCopia)}" con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarFalla(fallaCopia),
        }
      );
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : "Error al inhabilitar.";
      console.error(desc);
      mostrarNotificacion(`Error al inhabilitar: ${desc}`, "error");
      setFallaAEliminar(null);
    } finally {
      setEstaEliminando(false);
    }
  };

  const abrirModalCrear = () => {
    setFallaEditando(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (falla: Falla) => {
    setFallaEditando(falla);
    setModalAbierto(true);
  };

  const columnas: ColumnaTabla<Falla>[] = useMemo(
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

          const requiereTruncado = descripcion.length > LIMITE_CARACTERES_DESCRIPCION;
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
                <span className={estilos.textoExpandido}>{descripcion} </span>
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
              <span className={estilos.textoColapsado} title={descripcion}>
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
    ],
    [idsDescripcionesExpandidas, alternarExpansionDescripcion]
  );

  const datosFormularioIniciales: Partial<FormularioNuevaFalla> | undefined = fallaEditando
    ? {
        id: String(fallaEditando.id),
        nombre: fallaEditando.nombre,
        descripcion: fallaEditando.descripcion,
      }
    : undefined;

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera titulo="Fallas Genéricas" />

          <BarraFiltros
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por ID, nombre o descripción..."
            alHacerClicAgregar={abrirModalCrear}
          />

          <Tabla
            filas={fallasFiltradas}
            obtenerIdFila={(f) => String(f.id)}
            columnas={columnas}
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={cargarFallasDesdeSupabase}
            alEditar={abrirModalEditar}
            alEliminar={abrirModalEliminar}
            textoVacio="No se encontraron fallas genéricas"
            subtextoVacio="Agrega una nueva falla genérica para comenzar."
            iconoVacio={<AlertTriangle size={32} />}
          />
        </div>
      </main>

      <FormularioFallaGenerica
        estaAbierto={modalAbierto}
        alCerrar={() => setModalAbierto(false)}
        alGuardar={manejarGuardarFalla}
        estaGuardando={estaGuardando}
        datosIniciales={datosFormularioIniciales}
        fallasExistentes={listaFallas}
        fallaIdActual={fallaEditando?.id}
      />

      <ModalConfirmacion
        estaAbierto={fallaAEliminar !== null}
        titulo="Inhabilitar falla genérica"
        mensaje={`¿Estás seguro de que deseas inhabilitar la falla genérica "${fallaAEliminar?.nombre || ""}"?`}
        textoConfirmar="Inhabilitar"
        textoCancelar="Cancelar"
        alConfirmar={confirmarEliminarFalla}
        alCancelar={cerrarModalEliminar}
        estaCargando={estaEliminando}
        variante="peligro"
      />
    </>
  );
};

export default VistaFallasGenericas;
