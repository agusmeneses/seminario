import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, Mail, Phone, MapPin, Pencil, Trash2, Truck } from "lucide-react";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioProveedor } from "./FormularioProveedor";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";

import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { ProveedorTabla, ProveedorInsercion } from "../../types/database";
import { Proveedor, FormularioNuevoProveedor } from "../../types/proveedor";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import { ListaGenerica, FilaLista } from "../../components/Listado";
import { ModalFiltros } from "../../components/ModalFiltros";
import {
  GrupoFiltro,
  ValoresFiltro,
  GRUPO_REGISTRO,
  opcionesRegistro,
  filtrosIniciales,
  coincideRegistro,
  contarFiltros,
} from "../../lib/utilsFiltros";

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
  alEliminar,
  alRestaurar
}: { 
  proveedor: Proveedor, 
  alEditar: (p: Proveedor) => void,
  alEliminar: (p: Proveedor) => void,
  alRestaurar: (p: Proveedor) => void
}) => {
  return (
    <FilaLista
      iconoLucide={Truck}
      titulo={proveedor.nombre}
      inhabilitado={proveedor.activo === false}
      detallesAdicionales={[
        <><Mail size={12} /> {proveedor.correo || "No registrado"}</>,
        <><Phone size={12} /> {proveedor.telefono || "No registrado"}</>,
        <><MapPin size={12} /> {proveedor.direccion || "No registrado"}</>
      ]}
      acciones={[
        { icono: Pencil, onClick: () => alEditar(proveedor), titulo: "Editar" },
        ...(proveedor.activo === false
          ? [{ icono: RotateCcw, onClick: () => alRestaurar(proveedor), titulo: "Restaurar" }]
          : [{ icono: Trash2, onClick: () => alEliminar(proveedor), titulo: "Eliminar" }])
      ]}
    />
  );
};

export const TabProveedores: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
  const [listaProveedores, setListaProveedores] = useState<Proveedor[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [valoresFiltros, setValoresFiltros] = useState<ValoresFiltro>({
    ...filtrosIniciales,
  });
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);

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
        activo: registro.PROV_activo,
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

  const gruposFiltros = useMemo<GrupoFiltro[]>(
    () => [
      {
        id: GRUPO_REGISTRO,
        etiqueta: "Registro",
        tipo: "chips",
        opciones: opcionesRegistro,
      },
    ],
    [],
  );

  const proveedoresFiltrados = useMemo(() => {
    return listaProveedores.filter((item) => {
      const coincideRegistroFiltro = coincideRegistro(item.activo, valoresFiltros);
      const coincideTexto = coincideBusqueda([item.nombre], terminoBusqueda);
      return coincideRegistroFiltro && coincideTexto;
    });
  }, [listaProveedores, terminoBusqueda, valoresFiltros]);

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

      setListaProveedores((previos) =>
        previos.map((p) =>
          p.cuit === proveedorRecuperar.cuit
            ? { ...p, activo: true }
            : p,
        ),
      );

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
        previos.map((p) =>
          p.cuit === proveedorCopia.cuit ? { ...p, activo: false } : p,
        ),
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
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>
        <BarraFiltros
          tooltipAgregar="Agregar proveedor"
          terminoBusqueda={terminoBusqueda}
          alCambiarBusqueda={setTerminoBusqueda}
          placeholderBusqueda="Buscar por CUIT o nombre..."
          alHacerClicAgregar={abrirModalCrear}
          alHacerClicFiltrar={() => setModalFiltrosAbierto(true)}
          tooltipFiltrar="Filtrar proveedores"
          cantidadFiltrosAplicados={contarFiltros(gruposFiltros, valoresFiltros)}
        />

        <ListaGenerica
          estaCargando={estaCargando}
          mensajeError={mensajeError}
          alReintentar={cargarProveedoresDesdeSupabase}
          estaVacio={proveedoresFiltrados.length === 0}
          mensajeVacio={terminoBusqueda ? "Ningún proveedor coincide con tu búsqueda" : "No hay proveedores registrados"}
          iconoVacio={<Truck size={32} />}
        >
          {proveedoresFiltrados.map((proveedor) => (
            <FilaProveedor
              key={proveedor.cuit}
              proveedor={proveedor}
              alEditar={abrirModalEditar}
              alEliminar={(p) => setProveedorAEliminar(p)}
              alRestaurar={restaurarProveedor}
            />
          ))}
        </ListaGenerica>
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

      <ModalFiltros
        estaAbierto={modalFiltrosAbierto}
        grupos={gruposFiltros}
        valores={valoresFiltros}
        alCerrar={() => setModalFiltrosAbierto(false)}
        alAplicar={setValoresFiltros}
      />
    </>
  );
};

export default TabProveedores;
