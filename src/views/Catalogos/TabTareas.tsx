import React, { useState, useEffect, useMemo, useCallback } from "react";
import { ClipboardList, RotateCcw, Pencil, Trash2, Layers } from "lucide-react";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioTareaGenerica } from "./FormularioTareaGenerica";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { ModalDetalleCatalogo } from "../../components/ModalDetalleCatalogo";
import { useEsMovil } from "../../hooks/useEsMovil";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { TareaGenericaTabla } from "../../types/database";
import { TareaGenerica, FormularioNuevaTareaGenerica, OpcionEspecialidad } from "../../types/tarea";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import { MAPA_ICONOS_ESPECIALIDADES } from "../../utils/iconosEspecialidades";
import { ListaGenerica, FilaLista } from "../../components/Listado";
import estilosLocales from "../../components/Listado/Listado.module.css";
import { ModalFiltros } from "../../components/ModalFiltros";
import {
  GrupoFiltro,
  ValoresFiltro,
  GRUPO_REGISTRO,
  opcionesRegistro,
  filtrosIniciales,
  coincideRegistro,
  coincideMultiseleccion,
  contarFiltros,
} from "../../lib/utilsFiltros";

interface RegistroTareaConEspecialidad extends TareaGenericaTabla {
  Especialidad:
    | { ESP_ID: number; ESP_nombre: string; ESP_icono?: string | null }
    | { ESP_ID: number; ESP_nombre: string; ESP_icono?: string | null }[]
    | null;
}

const formatearNombreTarea = (tarea: TareaGenerica): string => {
  const nombre = tarea.nombre.trim();
  return nombre.length > 20 ? `${nombre.slice(0, 20).trimEnd()}...` : nombre;
};

const FilaTarea = ({ 
  tarea,
  listaEspecialidades,
  esMovil,
  alVerDetalle,
  alEditar, 
  alEliminar,
  alRestaurar
}: { 
  tarea: TareaGenerica,
  listaEspecialidades: OpcionEspecialidad[],
  esMovil: boolean,
  alVerDetalle: (t: TareaGenerica) => void,
  alEditar: (t: TareaGenerica) => void,
  alEliminar: (t: TareaGenerica) => void,
  alRestaurar: (t: TareaGenerica) => void
}) => {
  const especialidad = listaEspecialidades.find(e => e.id === tarea.especialidadId);
  const IconoEsp = especialidad?.icono && MAPA_ICONOS_ESPECIALIDADES[especialidad.icono] ? MAPA_ICONOS_ESPECIALIDADES[especialidad.icono] : Layers;

  return (
    <FilaLista
      iconoLucide={ClipboardList}
      titulo={tarea.nombre}
      subtitulo={tarea.descripcion || "Sin descripción"}
      inhabilitado={tarea.activo === false}
      onClick={esMovil ? () => alVerDetalle(tarea) : undefined}
      badges={!esMovil && especialidad ? [
        <div className={`${estilosLocales.badgeGenerico} ${estilosLocales.badgeEspecialidad}`}>
          <IconoEsp size={12} />
          {tarea.especialidadNombre}
        </div>
      ] : []}
      acciones={esMovil ? [] : [
        {
          icono: Pencil,
          onClick: () => alEditar(tarea),
          titulo: tarea.activo === false
            ? "No se puede editar una tarea genérica inhabilitada"
            : "Editar",
          deshabilitado: tarea.activo === false,
        },
        ...(tarea.activo === false
          ? [{
              icono: RotateCcw,
              onClick: () => alRestaurar(tarea),
              titulo: "Restaurar",
              variante: 'restaurar' as const,
            }]
          : [{ icono: Trash2, onClick: () => alEliminar(tarea), titulo: "Eliminar" }])
      ]}
    />
  );
};

export const TabTareas: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
  const esMovil = useEsMovil();

  const [listaTareas, setListaTareas] = useState<TareaGenerica[]>([]);
  const [listaEspecialidades, setListaEspecialidades] = useState<OpcionEspecialidad[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [valoresFiltros, setValoresFiltros] = useState<ValoresFiltro>({
    ...filtrosIniciales,
  });
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);

  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);

  const [tareaEditando, setTareaEditando] = useState<TareaGenerica | null>(null);
  const [tareaAEliminar, setTareaAEliminar] = useState<TareaGenerica | null>(null);
  const [tareaDetalleMovil, setTareaDetalleMovil] = useState<TareaGenerica | null>(null);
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

  const gruposFiltros = useMemo<GrupoFiltro[]>(
    () => [
      {
        id: GRUPO_REGISTRO,
        etiqueta: "Registro",
        tipo: "chips",
        opciones: opcionesRegistro,
      },
      {
        id: "especialidad",
        etiqueta: "Especialidad",
        tipo: "select",
        opciones: listaEspecialidades.map((esp) => ({
          valor: String(esp.id),
          etiqueta: esp.nombre,
        })),
      },
    ],
    [listaEspecialidades],
  );

  const tareasFiltradas = useMemo(() => {
    return listaTareas.filter((item) => {
      const coincideRegistroFiltro = coincideRegistro(item.activo, valoresFiltros);
      const coincideEspecialidad = coincideMultiseleccion(
        valoresFiltros["especialidad"],
        item.especialidadId,
      );
      const coincideTexto = coincideBusqueda([item.nombre], terminoBusqueda);
      return coincideRegistroFiltro && coincideEspecialidad && coincideTexto;
    });
  }, [listaTareas, terminoBusqueda, valoresFiltros]);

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

      setListaTareas((previos) =>
        previos.map((t) =>
          t.id === tareaRecuperar.id ? { ...t, activo: true } : t,
        ),
      );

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
          throw new Error("existen registros activos asociados.");
        }
      } else if (count && count > 0) {
        throw new Error("existen registros activos asociados.");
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

      setListaTareas((previos) =>
        previos.map((t) =>
          t.id === tareaCopia.id ? { ...t, activo: false } : t,
        ),
      );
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
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>
        <BarraFiltros
          tooltipAgregar="Nueva tarea genérica"
          terminoBusqueda={terminoBusqueda}
          alCambiarBusqueda={setTerminoBusqueda}
          placeholderBusqueda="Buscar por nombre..."
          alHacerClicAgregar={abrirModalCrear}
          alHacerClicFiltrar={() => setModalFiltrosAbierto((prev) => !prev)}
          tooltipFiltrar="Filtrar tareas genéricas"
          cantidadFiltrosAplicados={contarFiltros(gruposFiltros, valoresFiltros)}
          estaFiltrosAbierto={modalFiltrosAbierto}
        />

        <ModalFiltros
          estaAbierto={modalFiltrosAbierto}
          grupos={gruposFiltros}
          valores={valoresFiltros}
          alCerrar={() => setModalFiltrosAbierto(false)}
          alAplicar={setValoresFiltros}
        />

        <ListaGenerica
          estaCargando={estaCargando}
          mensajeError={mensajeError}
          alReintentar={cargarTareasDesdeSupabase}
          estaVacio={tareasFiltradas.length === 0}
          mensajeVacio={terminoBusqueda ? "Ninguna tarea coincide con tu búsqueda" : "No hay tareas genéricas registradas"}
          iconoVacio={<ClipboardList size={32} />}
        >
          {tareasFiltradas.map((tarea) => (
            <FilaTarea
              key={tarea.id}
              tarea={tarea}
              listaEspecialidades={listaEspecialidades}
              esMovil={esMovil}
              alVerDetalle={(t) => setTareaDetalleMovil(t)}
              alEditar={abrirModalEditar}
              alEliminar={(t) => setTareaAEliminar(t)}
              alRestaurar={restaurarTarea}
            />
          ))}
        </ListaGenerica>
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

      {tareaDetalleMovil && (() => {
        const esp = listaEspecialidades.find(e => e.id === tareaDetalleMovil.especialidadId);
        const IconoEsp = esp?.icono && MAPA_ICONOS_ESPECIALIDADES[esp.icono]
          ? MAPA_ICONOS_ESPECIALIDADES[esp.icono]
          : Layers;
        return (
          <ModalDetalleCatalogo
            estaAbierto={true}
            alCerrar={() => setTareaDetalleMovil(null)}
            numeroId={tareaDetalleMovil.id}
            etiquetaNumero="TAREA N.º"
            titulo={tareaDetalleMovil.nombre}
            etiquetaTipo="TAREA GENÉRICA"
            Icono={ClipboardList}
            inhabilitado={tareaDetalleMovil.activo === false}
            descripcion={tareaDetalleMovil.descripcion}
            camposExtra={esp ? [{
              etiqueta: "ESPECIALIDAD",
              valor: (
                <div className={`${estilosLocales.badgeGenerico} ${estilosLocales.badgeEspecialidad}`}>
                  <IconoEsp size={12} />
                  {tareaDetalleMovil.especialidadNombre}
                </div>
              ),
            }] : []}
            alEditar={() => {
              const t = tareaDetalleMovil;
              setTareaDetalleMovil(null);
              abrirModalEditar(t);
            }}
            tituloEditar={tareaDetalleMovil.activo === false ? "No se puede editar una tarea genérica inhabilitada" : "Editar"}
            alEliminar={() => {
              const t = tareaDetalleMovil;
              setTareaDetalleMovil(null);
              setTareaAEliminar(t);
            }}
            alRestaurar={() => {
              const t = tareaDetalleMovil;
              setTareaDetalleMovil(null);
              restaurarTarea(t);
            }}
          />
        );
      })()}

    </>
  );
};
