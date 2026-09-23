import React, { useState, useEffect, useMemo, useCallback } from "react";
import { ClipboardList, RotateCcw, Pencil, Trash2, Layers } from "lucide-react";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioTareaGenerica } from "./FormularioTareaGenerica";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { CuboAnimado } from "../../components/CuboAnimado";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { TareaGenericaTabla } from "../../types/database";
import { TareaGenerica, FormularioNuevaTareaGenerica, OpcionEspecialidad } from "../../types/tarea";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import { MAPA_ICONOS_ESPECIALIDADES } from "../../utils/iconosEspecialidades";
import estilos from "./ListaCatalogos.module.css";

interface RegistroTareaConEspecialidad extends TareaGenericaTabla {
  Especialidad:
    | { ESP_ID: number; ESP_nombre: string; ESP_icono?: string | null }
    | { ESP_ID: number; ESP_nombre: string; ESP_icono?: string | null }[]
    | null;
}

const formatearNombreTarea = (tarea: TareaGenerica): string => {
  const nombre = tarea.nombre.trim();
  return nombre.length > 10 ? `${nombre.slice(0, 10).trimEnd()}...` : nombre;
};

const FilaTarea = ({ 
  tarea,
  listaEspecialidades,
  alEditar, 
  alEliminar 
}: { 
  tarea: TareaGenerica,
  listaEspecialidades: OpcionEspecialidad[],
  alEditar: (t: TareaGenerica) => void,
  alEliminar: (t: TareaGenerica) => void 
}) => {
  const especialidad = listaEspecialidades.find(e => e.id === tarea.especialidadId);
  const IconoEsp = especialidad?.icono && MAPA_ICONOS_ESPECIALIDADES[especialidad.icono] ? MAPA_ICONOS_ESPECIALIDADES[especialidad.icono] : Layers;

  return (
    <div className={estilos.filaContenedor}>
      <div className={estilos.iconoContenedor}>
        <ClipboardList size={15} />
      </div>
      
      <div className={estilos.datosPrincipales}>
        <div className={estilos.tituloFila}>
          <h3 className={estilos.nombreFila}>{tarea.nombre}</h3>
        </div>
        <div className={estilos.descripcionExpandida}>
          <span className={estilos.textoDescripcion}>
            {tarea.descripcion || "Sin descripción"}
          </span>
        </div>
      </div>

      {especialidad && (
        <div className={estilos.badgeEquipos}>
          <IconoEsp size={12} />
          {tarea.especialidadNombre}
        </div>
      )}

      <div className={estilos.accionesFila}>
        <button className={estilos.botonAccion} onClick={() => alEditar(tarea)}><Pencil size={13} /></button>
        <button className={estilos.botonAccion} onClick={() => alEliminar(tarea)}><Trash2 size={13} /></button>
      </div>
    </div>
  );
};

export const TabTareas: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();

  const [listaTareas, setListaTareas] = useState<TareaGenerica[]>([]);
  const [listaEspecialidades, setListaEspecialidades] = useState<OpcionEspecialidad[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);

  const [tareaEditando, setTareaEditando] = useState<TareaGenerica | null>(null);
  const [tareaAEliminar, setTareaAEliminar] = useState<TareaGenerica | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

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
              ESP_nombre,
              ESP_icono
            )
          `)
          .eq("TAR_activo", true)
          .order("TAR_nombre", { ascending: true }),
        supabaseCliente
          .from("Especialidad")
          .select("ESP_ID, ESP_nombre, ESP_icono")
          .eq("ESP_activo", true)
          .order("ESP_nombre", { ascending: true }),
      ]);

      if (respuestaTareas.error) {
        throw new Error(respuestaTareas.error.message);
      }

      if (respuestaEspecialidades.error) {
        throw new Error(respuestaEspecialidades.error.message);
      }

      const especialidadesMapeadas = (
        (respuestaEspecialidades.data as Array<{ ESP_ID: number; ESP_nombre: string; ESP_icono?: string | null }>) || []
      ).map((item) => ({
        id: item.ESP_ID,
        nombre: item.ESP_nombre,
        icono: item.ESP_icono || undefined,
      }));
      setListaEspecialidades(especialidadesMapeadas as any);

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

      setListaTareas(registrosMapeados);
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
        [item.nombre, item.especialidadNombre, item.descripcion],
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

  const manejarGuardarTarea = async (datos: FormularioNuevaTareaGenerica) => {
    setEstaGuardando(true);
    try {
      if (tareaEditando) {
        const { error } = await supabaseCliente
          .from("Tarea_Generica")
          .update({
            TAR_nombre: datos.nombre.trim(),
            ESP_ID: Number(datos.especialidadId),
            TAR_descripcion: datos.descripcion.trim(),
          })
          .eq("TAR_ID", Number(tareaEditando.id));

        if (error) throw new Error(error.message);

      } else {
        const { error } = await supabaseCliente.from("Tarea_Generica").insert([
          {
            TAR_nombre: datos.nombre.trim(),
            ESP_ID: Number(datos.especialidadId),
            TAR_descripcion: datos.descripcion.trim(),
            TAR_activo: true,
          },
        ]);

        if (error) throw new Error(error.message);
      }

      await cargarTareasDesdeSupabase();
      setModalAbierto(false);
      setTareaEditando(null);
      mostrarNotificacion(tareaEditando ? "Se editó el elemento con éxito" : "Se agregó el elemento con éxito", "exito");
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : "Error al guardar la tarea genérica.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  const restaurarTarea = async (tareaRecuperar: TareaGenerica) => {
    try {
      const { error } = await supabaseCliente
        .from("Tarea_Generica")
        .update({ TAR_activo: true })
        .eq("TAR_ID", tareaRecuperar.id);

      if (error) throw new Error(error.message);

      setListaTareas((previos) => {
        if (previos.some((t) => t.id === tareaRecuperar.id)) return previos;
        return [...previos, tareaRecuperar].sort((a, b) => a.id - b.id);
      });

      mostrarNotificacion(`Se recuperó "${formatearNombreTarea(tareaRecuperar)}" con éxito`, "exito");
    } catch (errorCapturado: unknown) {
      const desc = errorCapturado instanceof Error ? errorCapturado.message : "Error al recuperar la tarea genérica.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const confirmarEliminarTarea = async () => {
    if (!tareaAEliminar) return;

    const tareaCopia = { ...tareaAEliminar };
    setEstaEliminando(true);
    try {
      const { count, error: errorVerificacion } = await supabaseCliente
        .from("Linea_Tarea")
        .select("TAR_ID", { count: "exact", head: true })
        .eq("TAR_ID", Number(tareaCopia.id))
        .eq("LINTAR_activo", true);

      if (errorVerificacion) {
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

      if (error) throw new Error(error.message);

      if (!data || data.length === 0) {
        throw new Error("Supabase no permitió la inhabilitación.");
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

  return (
    <>
      <div className={estilos.vistaTipoEquipo}>
        <BarraFiltros
          tooltipAgregar="Agregar nueva tarea genérica"
          terminoBusqueda={terminoBusqueda}
          alCambiarBusqueda={setTerminoBusqueda}
          placeholderBusqueda="Buscar por nombre o especialidad..."
          alHacerClicAgregar={abrirModalCrear}
        />

        <div className={estilos.contenedorLista}>
          {estaCargando ? (
            <div className={estilos.contenedorCarga}>
              <CuboAnimado modo="cargando" size={48} />
              <p className={estilos.textoCarga}>Cargando tareas genéricas...</p>
            </div>
          ) : mensajeError ? (
            <div className={estilos.errorDatos}>
              {mensajeError}
              <button onClick={cargarTareasDesdeSupabase} className={estilos.botonReintentar}>
                <RotateCcw size={16} /> Reintentar
              </button>
            </div>
          ) : tareasFiltradas.length === 0 ? (
            <div className={estilos.estadoVacio}>
              Ninguna tarea genérica coincide con tu búsqueda.
            </div>
          ) : (
            tareasFiltradas.map((tarea) => (
              <FilaTarea
                key={tarea.id}
                tarea={tarea}
                listaEspecialidades={listaEspecialidades}
                alEditar={abrirModalEditar}
                alEliminar={(t) => setTareaAEliminar(t)}
              />
            ))
          )}
        </div>
      </div>

      <FormularioTareaGenerica
        estaAbierto={modalAbierto}
        alCerrar={() => setModalAbierto(false)}
        alGuardar={manejarGuardarTarea}
        estaGuardando={estaGuardando}
        datosIniciales={
          tareaEditando
            ? {
                nombre: tareaEditando.nombre,
                especialidadId: String(tareaEditando.especialidadId),
                descripcion: tareaEditando.descripcion,
              }
            : undefined
        }
        listaEspecialidades={listaEspecialidades}
        tareasExistentes={listaTareas}
        tareaIdActual={tareaEditando?.id}
      />

      <ModalConfirmacion
        estaAbierto={tareaAEliminar !== null}
        alCancelar={() => setTareaAEliminar(null)}
        alConfirmar={confirmarEliminarTarea}
        titulo="Confirmar Inhabilitación"
        mensaje={`¿Estás seguro de que deseas inhabilitar la tarea genérica "${tareaAEliminar?.nombre}"? Esta acción se puede deshacer de forma inmediata o contactando al área de bases de datos.`}
        textoConfirmar="Inhabilitar"
        variante="peligro"
        estaCargando={estaEliminando}
      />
    </>
  );
};
