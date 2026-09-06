import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Tag } from "lucide-react";
import {
  BarraLateral,
  TipoSeccionBarraLateral,
} from "../../components/BarraLateral";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioEspecialidad } from "./FormularioEspecialidad";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { EspecialidadTabla, EmpresaTabla } from "../../types/database";
import { Especialidad, FormularioNuevaEspecialidad } from "../../types/usuario";
import estilos from "./VistaEspecialidades.module.css";

const CUIT_EMPRESA_POR_DEFECTO = 20123456789;

interface PropiedadesVistaEspecialidades {
  alCambiarSeccionGlobal?: (
    seccionSeleccionada: TipoSeccionBarraLateral,
  ) => void;
}

export const VistaEspecialidades: React.FC<PropiedadesVistaEspecialidades> = ({
  alCambiarSeccionGlobal,
}) => {
  const [seccionActiva, setSeccionActiva] =
    useState<TipoSeccionBarraLateral>("especialidades");

  const [listaEspecialidades, setListaEspecialidades] = useState<
    Especialidad[]
  >([]);
  const [cuitEmpresaActual, setCuitEmpresaActual] = useState<number>(
    CUIT_EMPRESA_POR_DEFECTO,
  );

  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  const [especialidadAEliminar, setEspecialidadAEliminar] =
    useState<Especialidad | null>(null);
  const [especialidadEditando, setEspecialidadEditando] =
    useState<Especialidad | null>(null);

  const cargarEspecialidadesDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [respuestaEspecialidades, respuestaEmpresas] = await Promise.all([
        supabaseCliente
          .from("Especialidad")
          .select("*")
          .order("ESP_nombre", { ascending: true }),
        supabaseCliente.from("Empresa").select("*").limit(1),
      ]);

      const listaEmpresas = (respuestaEmpresas.data as EmpresaTabla[]) || [];
      if (listaEmpresas.length > 0 && listaEmpresas[0].EMP_CUIT) {
        setCuitEmpresaActual(listaEmpresas[0].EMP_CUIT);
      }

      if (respuestaEspecialidades.error) {
        throw new Error(respuestaEspecialidades.error.message);
      }

      const especialidadesMapeadas: Especialidad[] = (
        respuestaEspecialidades.data as EspecialidadTabla[]
      ).map((reg) => ({
        id: String(reg.ESP_ID),
        nombre: reg.ESP_nombre || "Sin nombre",
        descripcion: reg.ESP_descripcion || "Sin descripción",
        cuitEmpresa: reg.EMP_CUIT,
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
            EMP_CUIT: cuitEmpresaActual,
          },
        ]);
        if (error) throw new Error(error.message);
      }

      await cargarEspecialidadesDesdeSupabase();
      setModalAbierto(false);
      setEspecialidadEditando(null);
    } catch (err: unknown) {
      const desc =
        err instanceof Error ? err.message : "Error al guardar especialidad.";
      console.error(desc);
      alert(desc);
    } finally {
      setEstaGuardando(false);
    }
  };

  const manejarEliminarEspecialidad = (especialidad: Especialidad) => {
    setEspecialidadAEliminar(especialidad);
  };

  const confirmarEliminacion = async () => {
    if (!especialidadAEliminar) return;

    try {
      const { data, error } = await supabaseCliente
        .from("Especialidad")
        .delete()
        .eq("ESP_ID", Number(especialidadAEliminar.id))
        .select();

      if (error) throw new Error(error.message);
      if (!data || data.length === 0) {
        throw new Error(
          "No se permitió la eliminación (verifica RLS o referencias FK).",
        );
      }

      setListaEspecialidades((previas) =>
        previas.filter((item) => item.id !== especialidadAEliminar.id),
      );
    } catch (err: unknown) {
      const desc =
        err instanceof Error ? err.message : "Error al eliminar especialidad.";
      console.error(desc);
      alert(desc);
    } finally {
      setEspecialidadAEliminar(null);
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
    { clave: "id", titulo: "ID" },
    { clave: "nombre", titulo: "Nombre" },
    {
      clave: "descripcion",
      titulo: "Descripción",
      claseCelda: estilos.columnaDescripcion,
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
      />

      <ModalConfirmacion
        estaAbierto={!!especialidadAEliminar}
        titulo="Confirmar eliminación"
        mensaje="¿Esta seguro de eliminar este elemento?"
        textoConfirmar="Eliminar"
        alConfirmar={confirmarEliminacion}
        alCancelar={() => setEspecialidadAEliminar(null)}
        variante="peligro"
      />
    </div>
  );
};

export default VistaEspecialidades;
