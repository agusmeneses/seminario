import React, { useState, useEffect, useMemo, useCallback } from "react";
import { ClipboardList } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioTareaGenerica } from "./FormularioTareaGenerica";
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

export const VistaTareasGenericas: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();

  const [listaTareas, setListaTareas] = useState<TareaGenerica[]>([]);
  const [listaEspecialidades, setListaEspecialidades] = useState<OpcionEspecialidad[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);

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
    setModalAbierto(true);
  };

  const manejarGuardarTarea = async (datos: FormularioNuevaTareaGenerica) => {
    setEstaGuardando(true);
    try {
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
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : "Error al guardar la tarea genérica.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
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

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera titulo="Tareas Genéricas" />

          <BarraFiltros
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
            textoVacio="No se encontraron tareas genéricas"
            subtextoVacio="No hay tareas genéricas registradas o que coincidan con la búsqueda."
            iconoVacio={<ClipboardList size={32} />}
          />
        </div>
      </main>

      <FormularioTareaGenerica
        estaAbierto={modalAbierto}
        alCerrar={() => setModalAbierto(false)}
        alGuardar={manejarGuardarTarea}
        estaGuardando={estaGuardando}
        tareasExistentes={listaTareas}
        listaEspecialidades={listaEspecialidades}
      />
    </>
  );
};

export default VistaTareasGenericas;
