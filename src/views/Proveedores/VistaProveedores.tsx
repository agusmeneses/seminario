import React, { useState, useEffect, useMemo, useCallback } from "react";
import { UserX } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioProveedor } from "./FormularioProveedor";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { extraerTablaDeErrorFK } from "../../lib/utilsErrores";
import { ProveedorTabla, ProveedorInsercion } from "../../types/database";
import { Proveedor, FormularioNuevoProveedor } from "../../types/proveedor";
import estilos from "./VistaProveedores.module.css";

export const VistaProveedores: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
  const [listaProveedores, setListaProveedores] = useState<Proveedor[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [modalAvisoAbierto, setModalAvisoAbierto] = useState(false);
  const [mensajeAviso, setMensajeAviso] = useState("");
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
      mostrarNotificacion(
        proveedorEditando
          ? "Proveedor editado correctamente."
          : "Proveedor agregado correctamente.",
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

  const manejarEliminarProveedor = async (proveedorAEliminar: Proveedor) => {
    try {
      const { data, error } = await supabaseCliente
        .from("Proveedor")
        .update({ PROV_activo: false })
        .eq("PROV_CUIT", proveedorAEliminar.cuit)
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
          "Supabase no permitió la eliminación (verifica FKs o RLS).",
        );
      }

      setListaProveedores((previos) =>
        previos.filter((p) => p.cuit !== proveedorAEliminar.cuit),
      );
      mostrarNotificacion("Proveedor eliminado correctamente.", "exito");
    } catch (err: unknown) {
      const desc =
        err instanceof Error ? err.message : "Error al eliminar proveedor.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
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
    { clave: "cuit", titulo: "CUIT" },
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
            alEliminar={manejarEliminarProveedor}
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

export default VistaProveedores;
