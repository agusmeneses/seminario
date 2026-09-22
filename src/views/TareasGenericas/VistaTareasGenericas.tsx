import React, { useState, useEffect, useMemo, useCallback } from "react";
import { ClipboardList, RotateCcw } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioTareaGenerica } from "./FormularioTareaGenerica";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { TareaGenericaTabla } from "../../types/database";
import { TareaGenerica, FormularioNuevaTareaGenerica, OpcionEspecialidad } from "../../types/tarea";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import estilos from "./VistaTareasGenericas.module.css";

// Límite de caracteres a partir del cual una descripción se considera extensa y muestra el botón ver más
const LIMITE_CARACTERES_DESCRIPCION = 45;

interface RegistroTareaConEspecialidad extends TareaGenericaTabla {
  Especialidad:
    | { ESP_ID: number; ESP_nombre: string }
    | { ESP_ID: number; ESP_nombre: string }[]
    | null;
}

const formatearNombreTarea = (tarea: TareaGenerica): string => {
  const nombre = tarea.nombre.trim();
  return nombre.length > 10 ? `${nombre.slice(0, 10).trimEnd()}...` : nombre;
};

export const VistaTareasGenericas: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();

  const [listaTareas, setListaTareas] = useState<TareaGenerica[]>([]);
  const [listaEspecialidades, setListaEspecialidades] = useState<OpcionEspecialidad[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);

  // Estados para modificación (HU-31)
  const [tareaEditando, setTareaEditando] = useState<TareaGenerica | null>(null);

  // Estados para inhabilitación y baja lógica (HU-30)
  const [tareaAEliminar, setTareaAEliminar] = useState<TareaGenerica | null>(null);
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

  const cargarTareasDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [respuestaTareas, respuestaEspecialidades] = await Promise.all([
        supabaseCliente
          .from("Tarea_Generica")
          .select(`
            TAR_ID,
            ESP_ID,
            TAR_nombre,
            TAR_descripcion,
            TAR_activo,
            Especialidad (
              ESP_ID,
              ESP_nombre
            )
          `)
          .eq("TAR_activo", true)
          .order("TAR_ID", { ascending: true }),
        supabaseCliente
          .from("Especialidad")
          .select("ESP_ID, ESP_nombre")
          .eq("ESP_activo", true)
          .order("ESP_nombre", { ascending: true }),
      ]);

      if (respuestaTareas.error) {
        throw new Error(respuestaTareas.error.message);
      }

      if (respuestaEspecialidades.error) {
        throw new Error(respuestaEspecialidades.error.message);
      }

      const datosCrudos = (respuestaTareas.data as unknown as RegistroTareaConEspecialidad[]) || [];

      const registrosMapeados: TareaGenerica[] = datosCrudos.map((registro) => {
        const especialidad = Array.isArray(registro.Especialidad)
          ? registro.Especialidad[0]
          : registro.Especialidad;

        return {
          id: Number(registro.TAR_ID),
          nombre: registro.TAR_nombre,
          especialidadId: Number(registro.ESP_ID),
          especialidadNombre: especialidad?.ESP_nombre || "Sin especialidad",
          descripcion: registro.TAR_descripcion || "",
          activo: registro.TAR_activo,
        };
      });

      const especialidadesMapeadas: OpcionEspecialidad[] = (
        (respuestaEspecialidades.data as Array<{ ESP_ID: number; ESP_nombre: string }>) || []
      ).map((item) => ({
        id: item.ESP_ID,
        nombre: item.ESP_nombre,
      }));

      setListaTareas(registrosMapeados);
      setListaEspecialidades(especialidadesMapeadas);
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : "Error desconocido al cargar las tareas genéricas.";
      console.error(desc);
      setMensajeError(desc);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarTareasDesdeSupabase();
  }, [cargarTareasDesdeSupabase]);

  const tareasFiltradas = useMemo(() => {
    return listaTareas.filter((item) =>
      coincideBusqueda(
        [item.id, item.nombre, item.especialidadNombre, item.descripcion],
        terminoBusqueda
      )
    );
  }, [listaTareas, terminoBusqueda]);

  const abrirModalCrear = () => {
    setTareaEditando(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (tarea: TareaGenerica) => {
    setTareaEditando(tarea);
    setModalAbierto(true);
  };

  const abrirModalEliminar = (tarea: TareaGenerica) => {
    setTareaAEliminar(tarea);
  };

  const cerrarModalEliminar = () => {
    if (estaEliminando) return;
    setTareaAEliminar(null);
  };

  const manejarGuardarTarea = async (datos: FormularioNuevaTareaGenerica) => {
    setEstaGuardando(true);
    try {
      if (tareaEditando) {
        // En edición (HU-31), el ID no se modifica
        const { error } = await supabaseCliente
          .from("Tarea_Generica")
          .update({
            TAR_nombre: datos.nombre.trim(),
            ESP_ID: Number(datos.especialidadId),
            TAR_descripcion: datos.descripcion.trim(),
          })
          .eq("TAR_ID", Number(tareaEditando.id));

        if (error) {
          throw new Error(error.message);
        }

        await cargarTareasDesdeSupabase();
        setModalAbierto(false);
        setTareaEditando(null);
        mostrarNotificacion("Se editó el elemento con éxito", "exito");
      } else {
        // Creación (HU-27)
        const { error } = await supabaseCliente.from("Tarea_Generica").insert([
          {
            TAR_nombre: datos.nombre.trim(),
            ESP_ID: Number(datos.especialidadId),
            TAR_descripcion: datos.descripcion.trim(),
            TAR_activo: true,
          },
        ]);

        if (error) {
          throw new Error(error.message);
        }

        await cargarTareasDesdeSupabase();
        setModalAbierto(false);
        mostrarNotificacion("Se agregó el elemento con éxito", "exito");
      }
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : "Error al guardar la tarea genérica.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  // Restaurar tarea inhabilitada (HU-30: Escenario 2 - Deshacer)
  const restaurarTarea = async (tareaRecuperar: TareaGenerica) => {
    try {
      const { error } = await supabaseCliente
        .from("Tarea_Generica")
        .update({ TAR_activo: true })
        .eq("TAR_ID", tareaRecuperar.id);

      if (error) throw new Error(error.message);

      setListaTareas((previos) => {
        if (previos.some((t) => t.id === tareaRecuperar.id)) {
          return previos;
        }
        return [...previos, tareaRecuperar].sort((a, b) => a.id - b.id);
      });

      mostrarNotificacion(
        `Se recuperó "${formatearNombreTarea(tareaRecuperar)}" con éxito`,
        "exito"
      );
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : "Error al recuperar la tarea genérica.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  // Confirmar inhabilitación (HU-30: Escenario 1 y 3 - Bloqueo por relaciones activas)
  const confirmarEliminarTarea = async () => {
    if (!tareaAEliminar) return;

    const tareaCopia = { ...tareaAEliminar };
    setEstaEliminando(true);
    try {
      // Escenario 3: Bloqueo de inhabilitación si cuenta con al menos una tarea asociada en Linea_Tarea
      const { count, error: errorVerificacion } = await supabaseCliente
        .from("Linea_Tarea")
        .select("TAR_ID", { count: "exact", head: true })
        .eq("TAR_ID", Number(tareaCopia.id))
        .eq("LINTAR_activo", true);

      if (errorVerificacion) {
        // En caso de que no exista el filtro LINTAR_activo, comprobar por TAR_ID general
        const { count: countTotal } = await supabaseCliente
          .from("Linea_Tarea")
          .select("TAR_ID", { count: "exact", head: true })
          .eq("TAR_ID", Number(tareaCopia.id));

        if (countTotal && countTotal > 0) {
          throw new Error("No se puede inhabilitar porque el elemento está relacionado a otros elementos activos.");
        }
      } else if (count && count > 0) {
        throw new Error("No se puede inhabilitar porque el elemento está relacionado a otros elementos activos.");
      }

      const { data, error } = await supabaseCliente
        .from("Tarea_Generica")
        .update({ TAR_activo: false })
        .eq("TAR_ID", Number(tareaCopia.id))
        .select();

      if (error) {
        throw new Error(error.message);
      }

      if (!data || data.length === 0) {
        throw new Error("Supabase no permitió la inhabilitación (verifica permisos o restricciones de la tabla).");
      }

      setListaTareas((previos) => previos.filter((t) => t.id !== tareaCopia.id));
      setTareaAEliminar(null);

      mostrarNotificacion(
        `Se borró "${formatearNombreTarea(tareaCopia)}" con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarTarea(tareaCopia),
        }
      );
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : "Error al inhabilitar.";
      console.error(desc);
      mostrarNotificacion(`Error al inhabilitar: ${desc}`, "error");
      setTareaAEliminar(null);
    } finally {
      setEstaEliminando(false);
    }
  };

  const columnas: ColumnaTabla<TareaGenerica>[] = useMemo(
    () => [
      {
        clave: "id",
        titulo: "ID",
        ancho: "60px",
      },
      {
        clave: "nombre",
        titulo: "Nombre",
      },
      {
        clave: "especialidadNombre",
        titulo: "Especialidad",
        claseCelda: estilos.columnaEspecialidad,
      },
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

  const datosFormularioIniciales: Partial<FormularioNuevaTareaGenerica> | undefined = tareaEditando
    ? {
        nombre: tareaEditando.nombre,
        especialidadId: tareaEditando.especialidadId,
        descripcion: tareaEditando.descripcion,
      }
    : undefined;

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera titulo="Tareas Genéricas" />

          <BarraFiltros
            tooltipAgregar="Agregar nueva tarea genérica"
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por ID, nombre o descripción..."
            alHacerClicAgregar={abrirModalCrear}
          />

          <Tabla
            filas={tareasFiltradas}
            obtenerIdFila={(t) => String(t.id)}
            columnas={columnas}
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={cargarTareasDesdeSupabase}
            alEditar={abrirModalEditar}
            alEliminar={abrirModalEliminar}
            textoVacio="No se encontraron tareas genéricas"
            subtextoVacio="No hay tareas genéricas registradas o que coincidan con la búsqueda."
            iconoVacio={<ClipboardList size={32} />}
          />
        </div>
      </main>

      <FormularioTareaGenerica
        estaAbierto={modalAbierto}
        alCerrar={() => {
          setModalAbierto(false);
          setTareaEditando(null);
        }}
        alGuardar={manejarGuardarTarea}
        estaGuardando={estaGuardando}
        datosIniciales={datosFormularioIniciales}
        tareasExistentes={listaTareas}
        tareaIdActual={tareaEditando?.id}
        listaEspecialidades={listaEspecialidades}
      />

      <ModalConfirmacion
        estaAbierto={tareaAEliminar !== null}
        titulo="Inhabilitar tarea genérica"
        mensaje={`¿Estás seguro de que deseas inhabilitar la tarea genérica "${tareaAEliminar?.nombre || ""}"?`}
        textoConfirmar="Inhabilitar"
        textoCancelar="Cancelar"
        alConfirmar={confirmarEliminarTarea}
        alCancelar={cerrarModalEliminar}
        estaCargando={estaEliminando}
        variante="peligro"
      />
    </>
  );
};

export default VistaTareasGenericas;
