import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Tag } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioEspecialidad } from "./FormularioEspecialidad";

import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";

import { EspecialidadTabla } from "../../types/database";
import { Especialidad, FormularioNuevaEspecialidad } from "../../types/usuario";
import estilos from "./VistaEspecialidades.module.css";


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

  const cargarEspecialidadesDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const respuestaEspecialidades = await supabaseCliente
        .from("Especialidad")
        .select("*")
        .eq("ESP_activo", true)
        .order("ESP_ID", { ascending: true });


      if (respuestaEspecialidades.error) {
        throw new Error(respuestaEspecialidades.error.message);
      }

      const respuestaTecnicos = await supabaseCliente
        .from("Especialidades_Tecnicos")
        .select("ESP_ID")
        .eq("ESPTEC_activo", true);

      if (respuestaTecnicos.error) {
        throw new Error(respuestaTecnicos.error.message);
      }

      // Count the number of technicians per specialty
      const recuentoTecnicos: Record<string, number> = {};
      (respuestaTecnicos.data as { ESP_ID: number }[]).forEach((tec) => {
        const id = String(tec.ESP_ID);
        recuentoTecnicos[id] = (recuentoTecnicos[id] || 0) + 1;
      });

      const especialidadesMapeadas: Especialidad[] = (
        respuestaEspecialidades.data as EspecialidadTabla[]
      ).map((reg) => ({
        id: String(reg.ESP_ID),
        nombre: reg.ESP_nombre || "Sin nombre",
        descripcion: reg.ESP_descripcion || "Sin descripción",
        cantidadTecnicos: recuentoTecnicos[String(reg.ESP_ID)] || 0,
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
    const busquedaNormalizada = terminoBusqueda.toLowerCase().trim();
    if (!busquedaNormalizada) return listaEspecialidades;

    return listaEspecialidades.filter((esp) => {
      return (
        esp.nombre.toLowerCase().includes(busquedaNormalizada) ||
        esp.descripcion.toLowerCase().includes(busquedaNormalizada) ||
        esp.id.toLowerCase().includes(busquedaNormalizada)
      );
    });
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

  const manejarEliminarEspecialidad = async (especialidadAEliminar: Especialidad) => {
    try {
      const { count, error: errorVerificacion } = await supabaseCliente
        .from("Especialidades_Tecnicos")
        .select("TEC_LEG", { count: "exact", head: true })
        .eq("ESP_ID", Number(especialidadAEliminar.id))
        .eq("ESPTEC_activo", true);

      if (errorVerificacion) throw new Error(errorVerificacion.message);
      if (count && count > 0) {
        throw new Error("Error al borrar: No se puede eliminar porque el elemento está relacionado a otros elementos activos.");
      }
      const { error } = await supabaseCliente
        .from("Especialidad")
        .update({ ESP_activo: false })
        .eq("ESP_ID", Number(especialidadAEliminar.id));

      if (error) throw new Error(error.message);

      await cargarEspecialidadesDesdeSupabase();
      mostrarNotificacion("Se borró el elemento con éxito", "exito");
    } catch (err: unknown) {
      if (err instanceof Error) {
        mostrarNotificacion(`Error al eliminar: ${err.message}`, "error");
      }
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

  const columnas: ColumnaTabla<Especialidad>[] = [
    { clave: "id", titulo: "ID", ancho: "60px" },
    { clave: "nombre", titulo: "Nombre" },
    {
      clave: "descripcion",
      titulo: "Descripción",
      claseCelda: estilos.columnaDescripcion,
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
      renderizar: () => 0,
    },
  ];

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
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar especialidad por nombre o descripción..."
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
            alEliminar={manejarEliminarEspecialidad}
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


    </>
  );
};

export default VistaEspecialidades;
