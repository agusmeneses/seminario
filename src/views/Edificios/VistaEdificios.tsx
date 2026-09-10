import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { BarraFiltros } from "../../components/BarraFiltros";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { FormularioEdificio } from "./FormularioEdificio";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";

import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { EdificioTabla, EmpresaTabla } from "../../types/database";
import { Edificio, FormularioNuevoEdificio } from "../../types/edificio";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import estilos from "./VistaEdificios.module.css";

const CUIT_AGUS_EMPRESA = 20429945284;

const formatearNombreEdificio = (edificio: Edificio): string => {
  const nombre = edificio.nombre.trim();
  return nombre.length > 10 ? `${nombre.slice(0, 10).trimEnd()}...` : nombre;
};

export const VistaEdificios: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
  const [listaEdificios, setListaEdificios] = useState<Edificio[]>([]);
  const [listaEmpresas, setListaEmpresas] = useState<EmpresaTabla[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [edificioEditando, setEdificioEditando] = useState<Edificio | null>(
    null,
  );

  const [edificioAEliminar, setEdificioAEliminar] = useState<Edificio | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

  const cargarDatos = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);
    try {
      const [respuestaEdificios, respuestaEmpresas] = await Promise.all([
        supabaseCliente
          .from("Edificio")
          .select("*")
          .eq("ED_activo", true)
          .order("ED_ID", { ascending: true }),
        supabaseCliente.from("Empresa").select("*"),
      ]);

      if (respuestaEdificios.error)
        throw new Error(respuestaEdificios.error.message);
      if (respuestaEmpresas.error)
        throw new Error(respuestaEmpresas.error.message);

      const empresasData = (respuestaEmpresas.data as EmpresaTabla[]) || [];
      setListaEmpresas(empresasData);

      const registrosMapeados: Edificio[] = (
        (respuestaEdificios.data as EdificioTabla[]) || []
      ).map((e) => ({
        id: Number(e.ED_ID),
        nombre: e.ED_nombre,
        direccion: e.ED_direccion,
        cuitEmpresa: Number(e.EMP_CUIT),
        activo: e.ED_activo,
      }));

      setListaEdificios(registrosMapeados);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setMensajeError(err.message);
      } else {
        setMensajeError("Error desconocido al cargar datos.");
      }
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const edificiosFiltrados = useMemo(() => {
    return listaEdificios.filter((item) => {
      const nombreEmpresa =
        listaEmpresas.find((emp) => emp.EMP_CUIT === item.cuitEmpresa)
          ?.EMP_nombre || "";
      return coincideBusqueda(
        [item.id, item.nombre, item.direccion, item.cuitEmpresa, nombreEmpresa],
        terminoBusqueda
      );
    });
  }, [listaEdificios, terminoBusqueda, listaEmpresas]);

  const manejarGuardarEdificio = async (datos: FormularioNuevoEdificio) => {
    try {
      if (edificioEditando) {
        const { error } = await supabaseCliente
          .from("Edificio")
          .update({
            ED_nombre: datos.nombre.trim(),
            ED_direccion: datos.direccion.trim(),
          })
          .eq("ED_ID", edificioEditando.id);

        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabaseCliente.from("Edificio").insert([
          {
            ED_nombre: datos.nombre.trim(),
            ED_direccion: datos.direccion.trim(),
            EMP_CUIT: CUIT_AGUS_EMPRESA,
            ED_activo: true,
          },
        ]);
        if (error) throw new Error(error.message);
      }

      setModalAbierto(false);
      setEdificioEditando(null);
      await cargarDatos();
      mostrarNotificacion(
        edificioEditando
          ? "Se editó el elemento con éxito"
          : "Se agregó el elemento con éxito",
        "exito",
      );
    } catch (err: unknown) {
      if (err instanceof Error) {
        mostrarNotificacion(`Error al guardar: ${err.message}`, "error");
      }
    }
  };
  const restaurarEdificio = async (edificioRecuperar: Edificio) => {
    try {
      const { error } = await supabaseCliente
        .from("Edificio")
        .update({ ED_activo: true })
        .eq("ED_ID", edificioRecuperar.id);

      if (error) throw new Error(error.message);

      setListaEdificios((previos) => {
        if (previos.some((edificio) => edificio.id === edificioRecuperar.id)) {
          return previos;
        }
        return [...previos, edificioRecuperar].sort((a, b) => a.id - b.id);
      });

      mostrarNotificacion(
        `Se recuperó "${formatearNombreEdificio(edificioRecuperar)}" con éxito`,
        "exito",
      );
    } catch (errorCapturado: unknown) {
      const desc = errorCapturado instanceof Error
        ? errorCapturado.message
        : "Error al recuperar el edificio.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const abrirModalEliminar = (edificio: Edificio) => {
    setEdificioAEliminar(edificio);
  };

  const cerrarModalEliminar = () => {
    if (estaEliminando) return;
    setEdificioAEliminar(null);
  };

  const confirmarEliminarEdificio = async () => {
    if (!edificioAEliminar) return;

    const edificioCopia = { ...edificioAEliminar };
    setEstaEliminando(true);
    try {
      const { count, error: errorVerificacion } = await supabaseCliente
        .from("Ubicacion")
        .select("UBI_ID", { count: "exact", head: true })
        .eq("ED_ID", edificioCopia.id)
        .eq("UBI_activo", true);

      if (errorVerificacion) throw new Error(errorVerificacion.message);
      if (count && count > 0) {
        throw new Error("No se puede inhabilitar porque el elemento está relacionado a otros elementos activos.");
      }

      const { error } = await supabaseCliente
        .from("Edificio")
        .update({ ED_activo: false })
        .eq("ED_ID", edificioCopia.id);

      if (error) throw new Error(error.message);

      setListaEdificios((previos) =>
        previos.filter((edificio) => edificio.id !== edificioCopia.id),
      );
      setEdificioAEliminar(null);
      mostrarNotificacion(
        `Se borró "${formatearNombreEdificio(edificioCopia)}" con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarEdificio(edificioCopia),
        },
      );
    } catch (err: unknown) {
      if (err instanceof Error) {
        mostrarNotificacion(`Error al inhabilitar: ${err.message}`, "error");
      }
      setEdificioAEliminar(null);
    } finally {
      setEstaEliminando(false);
    }
  };

  const abrirModalCrear = () => {
    setEdificioEditando(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (edificio: Edificio) => {
    setEdificioEditando(edificio);
    setModalAbierto(true);
  };

  const cerrarModal = () => {
    setModalAbierto(false);
    setEdificioEditando(null);
  };

  const columnasEdificios: ColumnaTabla<Edificio>[] = [
    { clave: "id", titulo: "ID", ancho: "60px" },
    { clave: "nombre", titulo: "Nombre" },
    { clave: "direccion", titulo: "Dirección" },
  ];

  const datosFormularioIniciales = edificioEditando
    ? {
        id: edificioEditando.id,
        nombre: edificioEditando.nombre,
        direccion: edificioEditando.direccion,
        cuitEmpresa: String(edificioEditando.cuitEmpresa),
      }
    : undefined;

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera titulo="Edificios" />

          {mensajeError && (
            <div style={{ color: "red", marginBottom: "16px" }}>
              Error: {mensajeError}
            </div>
          )}

          <BarraFiltros
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por dirección o empresa..."
            alHacerClicAgregar={abrirModalCrear}
          />

          <Tabla
            filas={edificiosFiltrados}
            columnas={columnasEdificios}
            obtenerIdFila={(fila) => fila.id}
            estaCargando={estaCargando}
            alEditar={abrirModalEditar}
            alEliminar={abrirModalEliminar}
          />
        </div>
      </main>

      <FormularioEdificio
        estaAbierto={modalAbierto}
        alCerrar={cerrarModal}
        alGuardar={manejarGuardarEdificio}
        edificioEditando={datosFormularioIniciales}
        edificiosExistentes={listaEdificios}
      />

      <ModalConfirmacion
        estaAbierto={edificioAEliminar !== null}
        titulo="Inhabilitar edificio"
        mensaje={`¿Estás seguro de que deseas inhabilitar el edificio "${edificioAEliminar?.nombre || ""}"? Esta acción no se puede deshacer.`}
        textoConfirmar="Inhabilitar"
        textoCancelar="Cancelar"
        alConfirmar={confirmarEliminarEdificio}
        alCancelar={cerrarModalEliminar}
        estaCargando={estaEliminando}
        variante="peligro"
      />
    </>
  );
};
