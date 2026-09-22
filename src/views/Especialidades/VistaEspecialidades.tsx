import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, Tag } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioEspecialidad } from "./FormularioEspecialidad";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";

import { EspecialidadTabla } from "../../types/database";
import { Especialidad, FormularioNuevaEspecialidad } from "../../types/usuario";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import estilos from "./VistaEspecialidades.module.css";

// Límite de caracteres a partir del cual una descripción se considera extensa y muestra el botón ver más
const LIMITE_CARACTERES_DESCRIPCION = 45;

const formatearNombreEspecialidad = (especialidad: Especialidad): string => {
  const nombre = especialidad.nombre.trim();
  return nombre.length > 10 ? `${nombre.slice(0, 10).trimEnd()}...` : nombre;
};

export const VistaEspecialidades: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();

  const [listaEspecialidades, setListaEspecialidades] = useState<
    Especialidad[]
  >([]);

  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  const [especialidadEditando, setEspecialidadEditando] =
    useState<Especialidad | null>(null);

  const [especialidadAEliminar, setEspecialidadAEliminar] = useState<Especialidad | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

  // Estado para controlar qué filas tienen la descripción expandida
  const [idsDescripcionesExpandidas, setIdsDescripcionesExpandidas] = useState<
    Set<string>
  >(new Set());

  const alternarExpansionDescripcion = useCallback((id: string) => {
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

  const cargarEspecialidadesDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [
        respuestaEspecialidades,
        respuestaTecnicos,
        respuestaEmpresasExternas,
      ] = await Promise.all([
        supabaseCliente
          .from("Especialidad")
          .select("*")
          .eq("ESP_activo", true)
          .order("ESP_ID", { ascending: true }),
        supabaseCliente
          .from("Especialidades_Tecnicos")
          .select("ESP_ID")
          .eq("ESPTEC_activo", true),
        supabaseCliente
          .from("Especialidades_EmpresaExterna")
          .select("ESP_ID")
          .eq("ESPEMPEX_activo", true),
      ]);

      if (respuestaEspecialidades.error) {
        throw new Error(respuestaEspecialidades.error.message);
      }
      if (respuestaTecnicos.error) {
        throw new Error(respuestaTecnicos.error.message);
      }
      if (respuestaEmpresasExternas.error) {
        throw new Error(respuestaEmpresasExternas.error.message);
      }

      // Count the number of technicians per specialty
      const recuentoTecnicos: Record<string, number> = {};
      (respuestaTecnicos.data as { ESP_ID: number }[]).forEach((tec) => {
        const id = String(tec.ESP_ID);
        recuentoTecnicos[id] = (recuentoTecnicos[id] || 0) + 1;
      });

      // Count the number of external companies per specialty
      const recuentoEmpresasExternas: Record<string, number> = {};
      (respuestaEmpresasExternas.data as { ESP_ID: number }[]).forEach((emp) => {
        const id = String(emp.ESP_ID);
        recuentoEmpresasExternas[id] = (recuentoEmpresasExternas[id] || 0) + 1;
      });

      const especialidadesMapeadas: Especialidad[] = (
        respuestaEspecialidades.data as EspecialidadTabla[]
      ).map((reg) => ({
        id: String(reg.ESP_ID),
        nombre: reg.ESP_nombre || "Sin nombre",
        descripcion: reg.ESP_descripcion || "Sin descripción",
        cantidadTecnicos: recuentoTecnicos[String(reg.ESP_ID)] || 0,
        cantidadEmpresasExternas:
          recuentoEmpresasExternas[String(reg.ESP_ID)] || 0,
      }));

      setListaEspecialidades(especialidadesMapeadas);
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : "Error inesperado";
      console.error(desc);
      setMensajeError(desc);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarEspecialidadesDesdeSupabase();
  }, [cargarEspecialidadesDesdeSupabase]);

  const especialidadesFiltradas = useMemo(() => {
    return listaEspecialidades.filter((esp) =>
      coincideBusqueda([esp.id, esp.nombre], terminoBusqueda)
    );
  }, [listaEspecialidades, terminoBusqueda]);

  const manejarGuardarEspecialidad = async (
    datos: FormularioNuevaEspecialidad,
  ) => {
    setEstaGuardando(true);
    try {
      if (especialidadEditando) {
        // UPDATE
        const { error } = await supabaseCliente
          .from("Especialidad")
          .update({
            ESP_nombre: datos.nombre.trim(),
            ESP_descripcion: datos.descripcion.trim() || null,
          })
          .eq("ESP_ID", Number(especialidadEditando.id));

        if (error) throw new Error(error.message);
      } else {
        // INSERT
        const { error } = await supabaseCliente.from("Especialidad").insert([
          {
            ESP_nombre: datos.nombre.trim(),
            ESP_descripcion: datos.descripcion.trim() || null,

          },
        ]);
        if (error) throw new Error(error.message);
      }

      await cargarEspecialidadesDesdeSupabase();
      setModalAbierto(false);
      setEspecialidadEditando(null);
      mostrarNotificacion(
        especialidadEditando
          ? "Se editó el elemento con éxito"
          : "Se agregó el elemento con éxito",
        "exito"
      );
    } catch (err: unknown) {
      const desc =
        err instanceof Error ? err.message : "Error al guardar especialidad.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  const restaurarEspecialidad = async (especialidadRecuperar: Especialidad) => {
    try {
      const { error } = await supabaseCliente
        .from("Especialidad")
        .update({ ESP_activo: true })
        .eq("ESP_ID", Number(especialidadRecuperar.id));

      if (error) throw new Error(error.message);

      setListaEspecialidades((previas) => {
        if (previas.some((especialidad) => especialidad.id === especialidadRecuperar.id)) {
          return previas;
        }
        return [...previas, especialidadRecuperar].sort((a, b) => Number(a.id) - Number(b.id));
      });

      mostrarNotificacion(
        `Se recuperó "${formatearNombreEspecialidad(especialidadRecuperar)}" con éxito`,
        "exito",
      );
    } catch (errorCapturado: unknown) {
      const desc = errorCapturado instanceof Error
        ? errorCapturado.message
        : "Error al recuperar la especialidad.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const abrirModalEliminar = (especialidad: Especialidad) => {
    setEspecialidadAEliminar(especialidad);
  };

  const cerrarModalEliminar = () => {
    if (estaEliminando) return;
    setEspecialidadAEliminar(null);
  };

  const confirmarEliminarEspecialidad = async () => {
    if (!especialidadAEliminar) return;

    const especialidadCopia = { ...especialidadAEliminar };
    setEstaEliminando(true);
    try {
      const [respTecnicos, respEmpresas] = await Promise.all([
        supabaseCliente
          .from("Especialidades_Tecnicos")
          .select("TEC_LEG", { count: "exact", head: true })
          .eq("ESP_ID", Number(especialidadCopia.id))
          .eq("ESPTEC_activo", true),
        supabaseCliente
          .from("Especialidades_EmpresaExterna")
          .select("EMPEX_CUIT", { count: "exact", head: true })
          .eq("ESP_ID", Number(especialidadCopia.id))
          .eq("ESPEMPEX_activo", true),
      ]);

      if (respTecnicos.error) throw new Error(respTecnicos.error.message);
      if (respEmpresas.error) throw new Error(respEmpresas.error.message);

      const totalRelaciones =
        (respTecnicos.count || 0) + (respEmpresas.count || 0);
      if (totalRelaciones > 0) {
        throw new Error(
          "No se puede inhabilitar porque el elemento está relacionado a otros elementos activos.",
        );
      }
      const { error } = await supabaseCliente
        .from("Especialidad")
        .update({ ESP_activo: false })
        .eq("ESP_ID", Number(especialidadCopia.id));

      if (error) throw new Error(error.message);

      setListaEspecialidades((previas) =>
        previas.filter((especialidad) => especialidad.id !== especialidadCopia.id),
      );
      setEspecialidadAEliminar(null);
      mostrarNotificacion(
        `Se borró "${formatearNombreEspecialidad(especialidadCopia)}" con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarEspecialidad(especialidadCopia),
        },
      );
    } catch (err: unknown) {
      if (err instanceof Error) {
        mostrarNotificacion(`Error al inhabilitar: ${err.message}`, "error");
      }
      setEspecialidadAEliminar(null);
    } finally {
      setEstaEliminando(false);
    }
  };

  const abrirModalCrear = () => {
    setEspecialidadEditando(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (especialidad: Especialidad) => {
    setEspecialidadEditando(especialidad);
    setModalAbierto(true);
  };

  const columnas: ColumnaTabla<Especialidad>[] = useMemo(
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
        clave: "cantidadTecnicos",
        titulo: "Técnicos",
        ancho: "80px",
        renderizar: (fila) => fila.cantidadTecnicos || 0,
      },
      {
        clave: "empresaExterna",
        titulo: "Empresa Externa",
        ancho: "130px",
        renderizar: (fila) => fila.cantidadEmpresasExternas || 0,
      },
    ],
    [idsDescripcionesExpandidas, alternarExpansionDescripcion]
  );

  const datosFormularioIniciales:
    | Partial<FormularioNuevaEspecialidad>
    | undefined = especialidadEditando
    ? {
        nombre: especialidadEditando.nombre,
        descripcion:
          especialidadEditando.descripcion !== "Sin descripción"
            ? especialidadEditando.descripcion
            : "",
      }
    : undefined;

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera titulo="Especialidades" />

          <BarraFiltros
            tooltipAgregar="Agregar nueva especialidad"
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por ID o nombre..."
            alHacerClicAgregar={abrirModalCrear}
          />

          <Tabla
            filas={especialidadesFiltradas}
            obtenerIdFila={(e) => e.id}
            columnas={columnas}
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={cargarEspecialidadesDesdeSupabase}
            alEditar={abrirModalEditar}
            alEliminar={abrirModalEliminar}
            textoVacio="No se encontraron especialidades"
            subtextoVacio="Agrega una nueva especialidad para comenzar."
            iconoVacio={<Tag size={32} />}
          />
        </div>
      </main>

      <FormularioEspecialidad
        estaAbierto={modalAbierto}
        alCerrar={() => setModalAbierto(false)}
        alGuardar={manejarGuardarEspecialidad}
        estaGuardando={estaGuardando}
        datosIniciales={datosFormularioIniciales}
        especialidadesExistentes={listaEspecialidades}
        especialidadIdActual={especialidadEditando ? especialidadEditando.id : undefined}
      />

      <ModalConfirmacion
        estaAbierto={especialidadAEliminar !== null}
        titulo="Inhabilitar especialidad"
        mensaje={`¿Estás seguro de que deseas inhabilitar la especialidad "${especialidadAEliminar?.nombre || ""}"?`}
        textoConfirmar="Inhabilitar"
        textoCancelar="Cancelar"
        alConfirmar={confirmarEliminarEspecialidad}
        alCancelar={cerrarModalEliminar}
        estaCargando={estaEliminando}
        variante="peligro"
      />
    </>
  );
};

export default VistaEspecialidades;
