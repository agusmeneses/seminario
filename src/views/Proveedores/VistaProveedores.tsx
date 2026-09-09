import React, { useState, useEffect, useMemo, useCallback } from "react";
import { UserX, RotateCcw } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioProveedor } from "./FormularioProveedor";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";

import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { ProveedorTabla, ProveedorInsercion } from "../../types/database";
import { Proveedor, FormularioNuevoProveedor } from "../../types/proveedor";
import estilos from "./VistaProveedores.module.css";

const formatearNombreEmpresa = (nombre: string): string => {
  const nombreLimpio = nombre.trim();
  if (nombreLimpio.length > 10) {
    return `${nombreLimpio.slice(0, 10).trimEnd()}...`;
  }
  return nombreLimpio;
};

export const VistaProveedores: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
  const [listaProveedores, setListaProveedores] = useState<Proveedor[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  const [proveedorAEliminar, setProveedorAEliminar] =
    useState<Proveedor | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

  const [proveedorEditando, setProveedorEditando] = useState<Proveedor | null>(
    null,
  );

  const cargarProveedoresDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const { data, error } = await supabaseCliente
        .from("Proveedor")
        .select("*")
        .eq("PROV_activo", true)
        .order("PROV_CUIT", { ascending: true });

      if (error) {
        throw new Error(error.message);
      }

      const registrosMapeados: Proveedor[] = (
        (data as ProveedorTabla[]) || []
      ).map((registro) => ({
        cuit: registro.PROV_CUIT,
        nombre: registro.PROV_nombre,
        correo: registro.PROV_correo,
        telefono: registro.PROV_telefono || "",
        direccion: registro.PROV_direccion || "",
      }));

      setListaProveedores(registrosMapeados);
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
    cargarProveedoresDesdeSupabase();
  }, [cargarProveedoresDesdeSupabase]);

  const proveedoresFiltrados = useMemo(() => {
    const busquedaNormalizada = terminoBusqueda.toLowerCase().trim();
    if (!busquedaNormalizada) return listaProveedores;

    return listaProveedores.filter((item) => {
      return (
        item.nombre.toLowerCase().includes(busquedaNormalizada) ||
        item.correo.toLowerCase().includes(busquedaNormalizada) ||
        item.telefono.toLowerCase().includes(busquedaNormalizada) ||
        item.direccion.toLowerCase().includes(busquedaNormalizada) ||
        String(item.cuit).includes(busquedaNormalizada)
      );
    });
  }, [listaProveedores, terminoBusqueda]);

  const manejarGuardarProveedor = async (datos: FormularioNuevoProveedor) => {
    setEstaGuardando(true);
    try {
      const cuitNumerico = Number(datos.cuit.trim());

      if (proveedorEditando) {
        // UPDATE
        const { error } = await supabaseCliente
          .from("Proveedor")
          .update({
            PROV_nombre: datos.nombre.trim(),
            PROV_correo: datos.correo.trim(),
            PROV_telefono: datos.telefono.trim() || null,
            PROV_direccion: datos.direccion.trim() || null,
          })
          .eq("PROV_CUIT", cuitNumerico);

        if (error) throw new Error(error.message);
      } else {
        // INSERT
        const objetoInsert: ProveedorInsercion = {
          PROV_CUIT: cuitNumerico,
          PROV_nombre: datos.nombre.trim(),
          PROV_correo: datos.correo.trim(),
          PROV_telefono: datos.telefono.trim() || null,
          PROV_direccion: datos.direccion.trim() || null,
        };
        const { error } = await supabaseCliente
          .from("Proveedor")
          .insert([objetoInsert]);
        if (error) throw new Error(error.message);
      }

      await cargarProveedoresDesdeSupabase();
      setModalAbierto(false);
      setProveedorEditando(null);
      const nombreEmpresaFormateado = formatearNombreEmpresa(datos.nombre);
      mostrarNotificacion(
        proveedorEditando
          ? `Se editó "${nombreEmpresaFormateado}" con éxito`
          : `Se agregó "${nombreEmpresaFormateado}" con éxito`,
        "exito",
      );
    } catch (err: unknown) {
      const desc =
        err instanceof Error ? err.message : "Error al guardar proveedor.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  const abrirModalEliminar = (proveedor: Proveedor) => {
    setProveedorAEliminar(proveedor);
  };

  const cerrarModalEliminar = () => {
    if (estaEliminando) return;
    setProveedorAEliminar(null);
  };

  const restaurarProveedor = async (proveedorRecuperar: Proveedor) => {
    try {
      const { error } = await supabaseCliente
        .from("Proveedor")
        .update({ PROV_activo: true })
        .eq("PROV_CUIT", proveedorRecuperar.cuit);

      if (error) {
        throw new Error(error.message);
      }

      setListaProveedores((previos) => {
        if (previos.some((p) => p.cuit === proveedorRecuperar.cuit)) {
          return previos;
        }
        return [...previos, proveedorRecuperar].sort(
          (a, b) => Number(a.cuit) - Number(b.cuit),
        );
      });

      mostrarNotificacion(
        `Se recuperó "${formatearNombreEmpresa(proveedorRecuperar.nombre)}" con éxito`,
        "exito",
      );
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : "Error al recuperar el proveedor.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const confirmarEliminarProveedor = async () => {
    if (!proveedorAEliminar) return;

    const proveedorCopia = { ...proveedorAEliminar };
    setEstaEliminando(true);
    try {
      const { count, error: errorVerificacion } = await supabaseCliente
        .from("Equipo")
        .select("EQP_ID", { count: "exact", head: true })
        .eq("PROV_CUIT", proveedorCopia.cuit)
        .eq("EQP_activo", true);

      if (errorVerificacion) throw new Error(errorVerificacion.message);
      if (count && count > 0) {
        throw new Error(
          "Error al borrar: No se puede eliminar porque el elemento está relacionado a otros elementos activos.",
        );
      }

      const { error } = await supabaseCliente
        .from("Proveedor")
        .update({ PROV_activo: false })
        .eq("PROV_CUIT", proveedorCopia.cuit);

      if (error) {
        throw new Error(error.message);
      }

      setListaProveedores((previos) =>
        previos.filter((p) => p.cuit !== proveedorCopia.cuit),
      );
      setProveedorAEliminar(null);

      const nombreEmpresaFormateado = formatearNombreEmpresa(
        proveedorCopia.nombre,
      );
      mostrarNotificacion(
        `Se borró "${nombreEmpresaFormateado}" con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarProveedor(proveedorCopia),
        },
      );
    } catch (errorCapturado: unknown) {
      if (errorCapturado instanceof Error) {
        mostrarNotificacion(errorCapturado.message, "error");
      } else {
        mostrarNotificacion(
          "Ocurrió un error inesperado al eliminar el proveedor.",
          "error",
        );
      }
      setProveedorAEliminar(null);
    } finally {
      setEstaEliminando(false);
    }
  };

  const abrirModalCrear = () => {
    setProveedorEditando(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (proveedor: Proveedor) => {
    setProveedorEditando(proveedor);
    setModalAbierto(true);
  };

  const columnas: ColumnaTabla<Proveedor>[] = [
    { clave: "cuit", titulo: "CUIT", ancho: "100px" },
    { clave: "nombre", titulo: "Empresa" },
    { clave: "correo", titulo: "Correo electrónico" },
    { clave: "telefono", titulo: "Teléfono" },
    { clave: "direccion", titulo: "Dirección" },
  ];

  const datosFormularioIniciales:
    | Partial<FormularioNuevoProveedor>
    | undefined = proveedorEditando
    ? {
        cuit: String(proveedorEditando.cuit),
        nombre: proveedorEditando.nombre,
        correo: proveedorEditando.correo,
        telefono: proveedorEditando.telefono,
        direccion: proveedorEditando.direccion,
      }
    : undefined;

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera titulo="Proveedores" />

          <BarraFiltros
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar proveedor por nombre, CUIT, correo..."
            alHacerClicAgregar={abrirModalCrear}
          />

          <Tabla
            filas={proveedoresFiltrados}
            obtenerIdFila={(p) => String(p.cuit)}
            columnas={columnas}
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={cargarProveedoresDesdeSupabase}
            alEditar={abrirModalEditar}
            alEliminar={abrirModalEliminar}
            textoVacio="No se encontraron proveedores"
            subtextoVacio="Agrega un nuevo proveedor para comenzar."
            iconoVacio={<UserX size={32} />}
          />
        </div>
      </main>

      <FormularioProveedor
        estaAbierto={modalAbierto}
        alCerrar={() => setModalAbierto(false)}
        alGuardar={manejarGuardarProveedor}
        estaGuardando={estaGuardando}
        datosIniciales={datosFormularioIniciales}
        proveedoresExistentes={listaProveedores}
      />

      <ModalConfirmacion
        estaAbierto={proveedorAEliminar !== null}
        titulo="Eliminar proveedor"
        mensaje={`¿Estás seguro de que deseas eliminar al proveedor "${proveedorAEliminar?.nombre || ""}"?`}
        textoConfirmar="Eliminar"
        textoCancelar="Cancelar"
        alConfirmar={confirmarEliminarProveedor}
        alCancelar={cerrarModalEliminar}
        estaCargando={estaEliminando}
        variante="peligro"
      />
    </>
  );
};

export default VistaProveedores;
