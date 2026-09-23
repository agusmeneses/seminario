import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, Mail, Phone, MapPin, Pencil, Trash2, Truck } from "lucide-react";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioProveedor } from "./FormularioProveedor";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";

import { useNotificacion } from "../../context/ContextoNotificacion";
import { CuboAnimado } from "../../components/CuboAnimado";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { ProveedorTabla, ProveedorInsercion } from "../../types/database";
import { Proveedor, FormularioNuevoProveedor } from "../../types/proveedor";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import estilos from "./TabProveedores.module.css";

const formatearNombreEmpresa = (nombre: string): string => {
  const nombreLimpio = nombre.trim();
  if (nombreLimpio.length > 10) {
    return `${nombreLimpio.slice(0, 10).trimEnd()}...`;
  }
  return nombreLimpio;
};



const FilaProveedor = ({ 
  proveedor, 
  alEditar, 
  alEliminar 
}: { 
  proveedor: Proveedor, 
  alEditar: (p: Proveedor) => void,
  alEliminar: (p: Proveedor) => void 
}) => {
  return (
    <div className={estilos.filaContenedor}>
      <div className={estilos.iconoContenedor}>
        <Truck size={15} />
      </div>

      <div className={estilos.datosPrincipales}>
        <div className={estilos.tituloFila}>
          <h3 className={estilos.nombreFila}>{proveedor.nombre}</h3>
        </div>

        <div className={estilos.detallesSecundarios}>
          <div className={estilos.detalleItem}>
            <Mail size={12} /> {proveedor.correo || "No registrado"}
          </div>
          <div className={estilos.detalleItem}>
            <Phone size={12} /> {proveedor.telefono || "No registrado"}
          </div>
          <div className={estilos.detalleItem}>
            <MapPin size={12} /> {proveedor.direccion || "No registrado"}
          </div>
        </div>
      </div>

      <div className={estilos.accionesFila}>
        <button className={estilos.botonAccion} onClick={() => alEditar(proveedor)}><Pencil size={13} /></button>
        <button className={estilos.botonAccion} onClick={() => alEliminar(proveedor)}><Trash2 size={13} /></button>
      </div>
    </div>
  );
};

export const TabProveedores: React.FC = () => {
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
    return listaProveedores.filter((item) =>
      coincideBusqueda([item.nombre], terminoBusqueda)
    );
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
          "No se puede inhabilitar porque el elemento está relacionado a otros elementos activos.",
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
        mostrarNotificacion(`Error al inhabilitar: ${errorCapturado.message}`, "error");
      } else {
        mostrarNotificacion(
          "Ocurrió un error inesperado al inhabilitar el proveedor.",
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


  const datosFormularioIniciales = useMemo<Partial<FormularioNuevoProveedor> | undefined>(() => {
    return proveedorEditando
      ? {
          cuit: String(proveedorEditando.cuit),
          nombre: proveedorEditando.nombre,
          correo: proveedorEditando.correo,
          telefono: proveedorEditando.telefono,
          direccion: proveedorEditando.direccion,
        }
      : undefined;
  }, [proveedorEditando]);

  return (
    <>
      <div className={estilos.vistaProveedores}>
        <BarraFiltros
          tooltipAgregar="Agregar nuevo proveedor"
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por nombre..."
            alHacerClicAgregar={abrirModalCrear}
          />

        <div className={estilos.contenedorLista}>
          {estaCargando ? (
            <div className={estilos.contenedorCarga}>
              <CuboAnimado modo="cargando" size={48} />
              <p className={estilos.textoCarga}>Cargando proveedores...</p>
            </div>
          ) : mensajeError ? (
              <div className={estilos.errorDatos}>
                {mensajeError}
                <button onClick={cargarProveedoresDesdeSupabase} className={estilos.botonReintentar}>
                  <RotateCcw size={16} /> Reintentar
                </button>
              </div>
            ) : proveedoresFiltrados.length === 0 ? (
              <div className={estilos.estadoVacio}>
                Ningún proveedor coincide con tu búsqueda.
              </div>
            ) : (
              proveedoresFiltrados.map((prov) => (
                <FilaProveedor
                  key={prov.cuit}
                  proveedor={prov}
                  alEditar={abrirModalEditar}
                  alEliminar={abrirModalEliminar}
                />
              ))
          )}
        </div>
      </div>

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
        titulo="Inhabilitar proveedor"
        mensaje={`¿Estás seguro de que deseas eliminar al proveedor "${proveedorAEliminar?.nombre || ""}"?`}
        textoConfirmar="Inhabilitar"
        textoCancelar="Cancelar"
        alConfirmar={confirmarEliminarProveedor}
        alCancelar={cerrarModalEliminar}
        estaCargando={estaEliminando}
        variante="peligro"
      />
    </>
  );
};

export default TabProveedores;
