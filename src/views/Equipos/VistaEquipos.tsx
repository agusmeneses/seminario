import React, { useState, useEffect, useMemo, useCallback } from "react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { BarraFiltros } from "../../components/BarraFiltros";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { FormularioEquipo } from "./FormularioEquipo";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { extraerTablaDeErrorFK } from "../../lib/utilsErrores";
import {
  EquipoTabla,
  TipoEquipoTabla,
  ProveedorTabla,
  UbicacionTabla,
} from "../../types/database";
import { Equipo, FormularioNuevoEquipo } from "../../types/equipo";
import { TipoEquipo } from "../../types/tipoEquipo";
import { Proveedor } from "../../types/proveedor";
import { Ubicacion } from "../../types/ubicacion";
import estilos from "./VistaEquipos.module.css";

export const VistaEquipos: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
  const [listaEquipos, setListaEquipos] = useState<Equipo[]>([]);
  const [tiposEquipo, setTiposEquipo] = useState<TipoEquipo[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);

  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  // Estado consolidado para el modal
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [modalAvisoAbierto, setModalAvisoAbierto] = useState(false);
  const [mensajeAviso, setMensajeAviso] = useState("");
  const [equipoAEditar, setEquipoAEditar] = useState<Equipo | null>(null);

  const cargarDatos = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [resEquipos, resTipos, resProv, resUbi] = await Promise.all([
        supabaseCliente
          .from("Equipo")
          .select("*")
          .eq("EQP_activo", true)
          .order("EQP_ID", { ascending: true }),
        supabaseCliente
          .from("Tipo_Equipo")
          .select("*")
          .order("TEQ_ID", { ascending: true }),
        supabaseCliente
          .from("Proveedor")
          .select("*")
          .order("PROV_nombre", { ascending: true }),
        supabaseCliente
          .from("Ubicacion")
          .select("*")
          .order("UBI_ID", { ascending: true }),
      ]);

      if (resEquipos.error)
        throw new Error(`Error en tabla Equipo: ${resEquipos.error.message}`);
      if (resTipos.error)
        throw new Error(
          `Error en tabla Tipo_Equipo: ${resTipos.error.message}`,
        );
      if (resProv.error)
        throw new Error(`Error en tabla Proveedor: ${resProv.error.message}`);
      if (resUbi.error)
        throw new Error(`Error en tabla Ubicacion: ${resUbi.error.message}`);

      const mapeadosEquipos: Equipo[] = (
        (resEquipos.data as EquipoTabla[]) || []
      ).map((e) => ({
        id: e.EQP_ID,
        ubiId: e.UBI_ID,
        teqId: e.TEQ_ID,
        provCuit: e.PROV_CUIT,
        nombre: e.EQP_nombre,
        modelo: e.EQP_modelo,
        marca: e.EQP_marca || "",
        prioridad: e.EQP_prioridad,
        estado: e.EQP_estado,
        tipoGarantia: e.EQP_tipo_garantia,
        fechaCompra: e.EQP_fecha_compra,
        fechaVencGarantia: e.EQP_fecha_venc_garantia || "",
        activo: e.EQP_activo ?? true,
      }));

      const mapeadosTipos: TipoEquipo[] = (
        (resTipos.data as TipoEquipoTabla[]) || []
      ).map((t) => ({
        id: t.TEQ_ID,
        nombre: t.TEQ_nombre,
        descripcion: t.TEQ_descripcion || "",
      }));

      const mapeadosProv: Proveedor[] = (
        (resProv.data as ProveedorTabla[]) || []
      ).map((p) => ({
        cuit: p.PROV_CUIT,
        nombre: p.PROV_nombre,
        correo: p.PROV_correo,
        telefono: p.PROV_telefono || "",
        direccion: p.PROV_direccion || "",
      }));

      const mapeadosUbi: Ubicacion[] = (
        (resUbi.data as UbicacionTabla[]) || []
      ).map((u) => ({
        id: u.UBI_ID,
        piso: u.UBI_piso,
        oficina: u.UBI_oficina,
        idEdificio: u.ED_ID,
      }));

      setListaEquipos(mapeadosEquipos);
      setTiposEquipo(mapeadosTipos);
      setProveedores(mapeadosProv);
      setUbicaciones(mapeadosUbi);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Error inesperado al consultar Supabase.";
      console.error(msg);
      setMensajeError(msg);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const equiposFiltrados = useMemo(() => {
    const q = terminoBusqueda.toLowerCase().trim();
    if (!q) return listaEquipos;

    return listaEquipos.filter((item) => {
      return (
        item.nombre.toLowerCase().includes(q) ||
        item.modelo.toLowerCase().includes(q) ||
        item.marca.toLowerCase().includes(q) ||
        String(item.id).includes(q)
      );
    });
  }, [listaEquipos, terminoBusqueda]);

  const mapaTipos = useMemo(() => {
    const mapa = new Map<number, string>();
    tiposEquipo.forEach((t) => mapa.set(t.id, t.nombre));
    return mapa;
  }, [tiposEquipo]);

  const mapaProveedores = useMemo(() => {
    const mapa = new Map<number, string>();
    proveedores.forEach((p) => mapa.set(p.cuit, p.nombre));
    return mapa;
  }, [proveedores]);

  const mapaUbicaciones = useMemo(() => {
    const mapa = new Map<number, string>();
    ubicaciones.forEach((u) =>
      mapa.set(u.id, `Piso ${u.piso} - Of ${u.oficina}`),
    );
    return mapa;
  }, [ubicaciones]);

  const manejarGuardarEquipo = async (datos: FormularioNuevoEquipo) => {
    setEstaGuardando(true);
    try {
      if (equipoAEditar) {
        // Modo Edición
        const { error } = await supabaseCliente
          .from("Equipo")
          .update({
            EQP_nombre: datos.nombre.trim(),
            EQP_modelo: datos.modelo.trim(),
            EQP_marca: datos.marca.trim() || null,
            TEQ_ID: Number(datos.teqId),
            PROV_CUIT: Number(datos.provCuit),
            UBI_ID: Number(datos.ubiId),
            EQP_fecha_compra: datos.fechaCompra,
            EQP_tipo_garantia: datos.tipoGarantia
              ? Number(datos.tipoGarantia)
              : 0,
          })
          .eq("EQP_ID", equipoAEditar.id);

        if (error)
          throw new Error(`Error al actualizar equipo: ${error.message}`);
      } else {
        // Modo Creación
        const { error } = await supabaseCliente.from("Equipo").insert([
          {
            EQP_nombre: datos.nombre.trim(),
            EQP_modelo: datos.modelo.trim(),
            EQP_marca: datos.marca.trim() || null,
            TEQ_ID: Number(datos.teqId),
            PROV_CUIT: Number(datos.provCuit),
            UBI_ID: Number(datos.ubiId),
            EQP_fecha_compra: datos.fechaCompra,
            EQP_tipo_garantia: datos.tipoGarantia
              ? Number(datos.tipoGarantia)
              : 0,
            EQP_estado: 0,
            EQP_activo: true,
          },
        ]);

        if (error)
          throw new Error(`Error al registrar equipo: ${error.message}`);
      }

      await cargarDatos();
      setModalAbierto(false);
      setEquipoAEditar(null);
      mostrarNotificacion(
        equipoAEditar ? "Equipo editado correctamente." : "Equipo agregado correctamente.",
        "exito"
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error al guardar el equipo.";
      console.error(msg);
      mostrarNotificacion(msg, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  const manejarAbrirModalNuevo = () => {
    setEquipoAEditar(null);
    setModalAbierto(true);
  };

  const manejarAbrirModalEditar = (equipo: Equipo) => {
    setEquipoAEditar(equipo);
    setModalAbierto(true);
  };

  const manejarCerrarModal = () => {
    setModalAbierto(false);
    setEquipoAEditar(null);
  };

  const manejarEliminarEquipo = async (equipoAEliminar: Equipo) => {
    try {
      const { data, error } = await supabaseCliente
        .from("Equipo")
        .update({ EQP_activo: false })
        .eq("EQP_ID", equipoAEliminar.id)
        .select();

      if (error) {
        if (error.code === '23503') {
           const tablaRelacionada = extraerTablaDeErrorFK(error);
           setMensajeAviso(`No se puede eliminar este elemento porque está relacionado a otros en la tabla de ${tablaRelacionada}. Elimínelos primero para continuar.`);
           setModalAvisoAbierto(true);
           return;
        }
        throw new Error(error.message);
      }
      
      if (!data || data.length === 0) {
        throw new Error("Supabase no permitió la eliminación (verifica RLS o referencias).");
      }

      setListaEquipos((prev) =>
        prev.filter((e) => e.id !== equipoAEliminar.id),
      );
      mostrarNotificacion("Equipo eliminado correctamente.", "exito");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error al eliminar el equipo.";
      console.error(msg);
      mostrarNotificacion(msg, "error");
    }
  };



  const columnas: ColumnaTabla<Equipo>[] = [
    { clave: "id", titulo: "ID" },
    { clave: "nombre", titulo: "Nombre" },
    {
      clave: "modelo",
      titulo: "Modelo",
      renderizar: (fila) => fila.modelo || "-",
    },
    {
      clave: "teqId",
      titulo: "Tipo",
      renderizar: (fila) => mapaTipos.get(fila.teqId) || `ID: ${fila.teqId}`,
    },
    {
      clave: "ubiId",
      titulo: "Ubicación",
      renderizar: (fila) =>
        mapaUbicaciones.get(fila.ubiId) || `ID: ${fila.ubiId}`,
    },
    {
      clave: "provCuit",
      titulo: "Proveedor",
      renderizar: (fila) =>
        mapaProveedores.get(fila.provCuit) || `${fila.provCuit}`,
    },
    {
      clave: "fechaCompra",
      titulo: "Fecha compra",
      renderizar: (fila) => fila.fechaCompra || "-",
    },
    {
      clave: "fechaVencGarantia",
      titulo: "Venc. garantía",
      renderizar: (fila) => {
        if (!fila.fechaVencGarantia) return "-";
        const estaVigente =
          new Date(`${fila.fechaVencGarantia}T00:00:00`) >=
          new Date(new Date().setHours(0, 0, 0, 0));
        return (
          <span
            className={`${estilos.contenedorVigencia} ${estaVigente ? estilos.textoVigente : estilos.textoVencido}`}
          >
            {fila.fechaVencGarantia}
          </span>
        );
      },
    },
  ];

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera titulo="Equipos" />

          <BarraFiltros
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por nombre, modelo, marca..."
            alHacerClicAgregar={manejarAbrirModalNuevo}
          />

          <Tabla
            filas={equiposFiltrados}
            obtenerIdFila={(e) => String(e.id)}
            columnas={columnas}
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={cargarDatos}
            alEditar={manejarAbrirModalEditar}
            alEliminar={manejarEliminarEquipo}
            textoVacio="No se encontraron equipos registrados"
            subtextoVacio="Crea un nuevo equipo con el botón de agregar superior."
          />
        </div>
      </main>

      <FormularioEquipo
        estaAbierto={modalAbierto}
        estaGuardando={estaGuardando}
        equipoAEditar={equipoAEditar}
        alCerrar={manejarCerrarModal}
        alGuardar={manejarGuardarEquipo}
        tiposEquipo={tiposEquipo}
        proveedores={proveedores}
        ubicaciones={ubicaciones}
        equiposExistentes={listaEquipos}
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

export default VistaEquipos;
