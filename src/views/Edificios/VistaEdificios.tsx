import React, { useState, useEffect, useMemo, useCallback } from "react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { BarraFiltros } from "../../components/BarraFiltros";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { FormularioEdificio } from "./FormularioEdificio";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { EdificioTabla, EmpresaTabla } from "../../types/database";
import { Edificio, FormularioNuevoEdificio } from "../../types/edificio";
import estilos from "./VistaEdificios.module.css";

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
  const [edificioAEliminar, setEdificioAEliminar] = useState<Edificio | null>(
    null,
  );

  const cargarDatos = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);
    try {
      const [respuestaEdificios, respuestaEmpresas] = await Promise.all([
        supabaseCliente.from("Edificio").select("*").eq("ED_activo", true).order("ED_ID", { ascending: true }),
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
    if (!terminoBusqueda.trim()) return listaEdificios;

    const busquedaNormalizada = terminoBusqueda.toLowerCase();
    return listaEdificios.filter((item) => {
      const nombreEmpresa =
        listaEmpresas.find((emp) => emp.EMP_CUIT === item.cuitEmpresa)
          ?.EMP_nombre || "";
      return (
        item.direccion.toLowerCase().includes(busquedaNormalizada) ||
        String(item.cuitEmpresa).includes(busquedaNormalizada) ||
        nombreEmpresa.toLowerCase().includes(busquedaNormalizada)
      );
    });
  }, [listaEdificios, terminoBusqueda, listaEmpresas]);

  const manejarGuardarEdificio = async (datos: FormularioNuevoEdificio) => {
    try {
      if (edificioEditando) {
        const { error } = await supabaseCliente
          .from("Edificio")
          .update({
            ED_direccion: datos.direccion.trim(),
            EMP_CUIT: parseInt(datos.cuitEmpresa.trim(), 10),
          })
          .eq("ED_ID", edificioEditando.id);

        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabaseCliente.from("Edificio").insert([
          {
            ED_direccion: datos.direccion.trim(),
            EMP_CUIT: parseInt(datos.cuitEmpresa.trim(), 10),
            ED_activo: true,
          },
        ]);
        if (error) throw new Error(error.message);
      }

      setModalAbierto(false);
      setEdificioEditando(null);
      await cargarDatos();
      mostrarNotificacion(
        edificioEditando ? "Edificio editado correctamente." : "Edificio agregado correctamente.",
        "exito"
      );
    } catch (err: unknown) {
      if (err instanceof Error) {
        mostrarNotificacion(`Error al guardar: ${err.message}`, "error");
      }
    }
  };

  const confirmarEliminarEdificio = async () => {
    if (!edificioAEliminar) return;
    try {
      const { error } = await supabaseCliente
        .from("Edificio")
        .update({ ED_activo: false })
        .eq("ED_ID", edificioAEliminar.id);

      if (error) throw new Error(error.message);

      setEdificioAEliminar(null);
      await cargarDatos();
      mostrarNotificacion("Edificio eliminado correctamente.", "exito");
    } catch (err: unknown) {
      if (err instanceof Error) {
        mostrarNotificacion(`Error al eliminar: ${err.message}`, "error");
      }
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
    { clave: "id", titulo: "ID Edificio" },
    { clave: "direccion", titulo: "Dirección" },
    {
      clave: "cuitEmpresa",
      titulo: "Empresa",
      renderizar: (fila) => {
        const empresa = listaEmpresas.find(
          (e) => e.EMP_CUIT === fila.cuitEmpresa,
        );
        return empresa ? empresa.EMP_nombre : fila.cuitEmpresa;
      },
    },
  ];

  const datosFormularioIniciales = edificioEditando
    ? {
        id: edificioEditando.id,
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
            alEliminar={setEdificioAEliminar}
          />
        </div>
      </main>

      <FormularioEdificio
        estaAbierto={modalAbierto}
        alCerrar={cerrarModal}
        alGuardar={manejarGuardarEdificio}
        edificioEditando={datosFormularioIniciales}
        empresas={listaEmpresas}
      />

      <ModalConfirmacion
        estaAbierto={!!edificioAEliminar}
        alCancelar={() => setEdificioAEliminar(null)}
        alConfirmar={confirmarEliminarEdificio}
        titulo="Eliminar Edificio"
        mensaje="¿Está seguro de eliminar este elemento?"
        textoConfirmar="Eliminar"
        variante="peligro"
      />
    </>
  );
};
