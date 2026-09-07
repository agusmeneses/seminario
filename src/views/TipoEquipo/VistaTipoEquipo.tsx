import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Tag } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioTipoEquipo } from "./FormularioTipoEquipo";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { extraerTablaDeErrorFK } from "../../lib/utilsErrores";
import { TipoEquipoTabla } from "../../types/database";
import { TipoEquipo, FormularioNuevoTipoEquipo } from "../../types/tipoEquipo";
import estilos from "./VistaTipoEquipo.module.css";

export const VistaTipoEquipo: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();

  const [listaTiposEquipo, setListaTiposEquipo] = useState<TipoEquipo[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [modalAvisoAbierto, setModalAvisoAbierto] = useState(false);
  const [mensajeAviso, setMensajeAviso] = useState("");
  const [tipoEquipoEditando, setTipoEquipoEditando] =
    useState<TipoEquipo | null>(null);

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
    const busquedaNormalizada = terminoBusqueda.toLowerCase().trim();
    if (!busquedaNormalizada) return listaTiposEquipo;

    return listaTiposEquipo.filter((item) => {
      return (
        item.nombre.toLowerCase().includes(busquedaNormalizada) ||
        item.descripcion.toLowerCase().includes(busquedaNormalizada) ||
        String(item.id).includes(busquedaNormalizada)
      );
    });
  }, [listaTiposEquipo, terminoBusqueda]);

  const manejarGuardarTipoEquipo = async (datos: FormularioNuevoTipoEquipo) => {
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
      mostrarNotificacion(
        tipoEquipoEditando
          ? "Tipo de equipo editado correctamente."
          : "Tipo de equipo agregado correctamente.",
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

  const manejarEliminarTipoEquipo = async (tipoEquipoAEliminar: TipoEquipo) => {
    try {
      const { data, error } = await supabaseCliente
        .from("Tipo_Equipo")
        .update({ TEQ_activo: false })
        .eq("TEQ_ID", Number(tipoEquipoAEliminar.id))
        .select();

      if (error) {
        if (error.code === "23503") {
          const tablaRelacionada = extraerTablaDeErrorFK(error);
          setMensajeAviso(
            `No se puede eliminar este elemento porque está relacionado a otros en la tabla de ${tablaRelacionada}. Elimínelos primero para continuar.`,
          );
          setModalAvisoAbierto(true);
          return;
        }
        throw new Error(error.message);
      }

      if (!data || data.length === 0) {
        throw new Error(
          "Supabase no permitió la eliminación (verifica RLS o FKs).",
        );
      }

      setListaTiposEquipo((previos) =>
        previos.filter((item) => item.id !== tipoEquipoAEliminar.id),
      );
      mostrarNotificacion("Tipo de equipo eliminado correctamente.", "exito");
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : "Error al eliminar.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const abrirModalCrear = () => {
    setTipoEquipoEditando(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (tipoEquipo: TipoEquipo) => {
    setTipoEquipoEditando(tipoEquipo);
    setModalAbierto(true);
  };

  const columnas: ColumnaTabla<TipoEquipo>[] = [
    { clave: "id", titulo: "ID" },
    { clave: "nombre", titulo: "Nombre" },
    { clave: "descripcion", titulo: "Descripción" },
    { 
      clave: "cantidadEquipos", 
      titulo: "Equipos",
      renderizar: (fila) => fila.cantidadEquipos || 0 
    },
  ];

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
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por nombre o descripción..."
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
            alEliminar={manejarEliminarTipoEquipo}
            textoVacio="No se encontraron tipos de equipo"
            subtextoVacio="Agrega un nuevo tipo de equipo para comenzar."
            iconoVacio={<Tag size={32} />}
          />
        </div>
      </main>

      <FormularioTipoEquipo
        estaAbierto={modalAbierto}
        alCerrar={() => setModalAbierto(false)}
        alGuardar={manejarGuardarTipoEquipo}
        estaGuardando={estaGuardando}
        datosIniciales={datosFormularioIniciales}
        tiposEquipoExistentes={listaTiposEquipo}
        tipoEquipoIdActual={tipoEquipoEditando?.id}
      />

      <ModalConfirmacion
        estaAbierto={modalAvisoAbierto}
        titulo="No se puede eliminar"
        mensaje={mensajeAviso}
        alConfirmar={() => setModalAvisoAbierto(false)}
        alCancelar={() => setModalAvisoAbierto(false)}
        soloAviso={true}
        variante="advertencia"
      />
    </>
  );
};

export default VistaTipoEquipo;
