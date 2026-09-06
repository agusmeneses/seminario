import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Tag } from "lucide-react";
import {
  BarraLateral,
  TipoSeccionBarraLateral,
} from "../../components/BarraLateral";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioTipoEquipo } from "./FormularioTipoEquipo";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { TipoEquipoTabla } from "../../types/database";
import { TipoEquipo, FormularioNuevoTipoEquipo } from "../../types/tipoEquipo";
import estilos from "./VistaTipoEquipo.module.css";

interface PropiedadesVistaTipoEquipo {
  alCambiarSeccionGlobal?: (
    seccionSeleccionada: TipoSeccionBarraLateral,
  ) => void;
}

export const VistaTipoEquipo: React.FC<PropiedadesVistaTipoEquipo> = ({
  alCambiarSeccionGlobal,
}) => {
  const [seccionActiva, setSeccionActiva] =
    useState<TipoSeccionBarraLateral>("equipos");

  const [listaTiposEquipo, setListaTiposEquipo] = useState<TipoEquipo[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [tipoEquipoEditando, setTipoEquipoEditando] =
    useState<TipoEquipo | null>(null);
  const [tipoEquipoAEliminar, setTipoEquipoAEliminar] =
    useState<TipoEquipo | null>(null);

  const cargarTiposEquipoDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const { data, error } = await supabaseCliente
        .from("Tipo_Equipo")
        .select("*")
        .order("TEQ_ID", { ascending: true });

      if (error) {
        throw new Error(error.message);
      }

      const registrosMapeados: TipoEquipo[] = (
        (data as TipoEquipoTabla[]) || []
      ).map((registro) => ({
        id: Number(registro.TEQ_ID),
        nombre: registro.TEQ_nombre,
        descripcion: registro.TEQ_descripcion || "Sin descripción",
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
    } catch (err: unknown) {
      const desc =
        err instanceof Error ? err.message : "Error al guardar tipo de equipo.";
      console.error(desc);
      alert(desc);
    } finally {
      setEstaGuardando(false);
    }
  };

  const manejarEliminarTipoEquipo = (tipoEquipo: TipoEquipo) => {
    setTipoEquipoAEliminar(tipoEquipo);
  };

  const confirmarEliminacion = async () => {
    if (!tipoEquipoAEliminar) return;

    try {
      const { data, error } = await supabaseCliente
        .from("Tipo_Equipo")
        .delete()
        .eq("TEQ_ID", Number(tipoEquipoAEliminar.id))
        .select();

      if (error) throw new Error(error.message);
      if (!data || data.length === 0) {
        throw new Error(
          "Supabase no permitió la eliminación (verifica RLS o FKs).",
        );
      }

      setListaTiposEquipo((previos) =>
        previos.filter((item) => item.id !== tipoEquipoAEliminar.id),
      );
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : "Error al eliminar.";
      console.error(desc);
      alert(desc);
    } finally {
      setTipoEquipoAEliminar(null);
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
    <div className={estilos.contenedorPrincipal}>
      <BarraLateral
        seccionActiva={seccionActiva}
        alCambiarSeccion={(s) => {
          setSeccionActiva(s);
          if (alCambiarSeccionGlobal) alCambiarSeccionGlobal(s);
        }}
      />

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
      />

      <ModalConfirmacion
        estaAbierto={!!tipoEquipoAEliminar}
        titulo="Confirmar eliminación"
        mensaje="¿Esta seguro de eliminar este elemento?"
        textoConfirmar="Eliminar"
        alConfirmar={confirmarEliminacion}
        alCancelar={() => setTipoEquipoAEliminar(null)}
        variante="peligro"
      />
    </div>
  );
};

export default VistaTipoEquipo;
