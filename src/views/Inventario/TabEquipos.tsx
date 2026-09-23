import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, MapPin, Pencil, Trash2, Truck, CalendarDays, ShieldAlert, Layers } from "lucide-react";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioEquipo } from "./FormularioEquipo";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { CuboAnimado } from "../../components/CuboAnimado";
import { supabaseCliente } from "../../lib/supabaseCliente";
import {
  EquipoTabla,
  TipoEquipoTabla,
  ProveedorTabla,
} from "../../types/database";
import { Equipo, FormularioNuevoEquipo } from "../../types/equipo";
import { TipoEquipo } from "../../types/tipoEquipo";
import { Proveedor } from "../../types/proveedor";
import { Ubicacion } from "../../types/ubicacion";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import { MAPA_ICONOS } from "./TabTipos";
import estilos from "./TabEquipos.module.css";

// Mapeo descriptivo para los diferentes estados operativos de un equipo
const MAPA_ESTADO_EQUIPO: Record<number, string> = {
  0: "Funcional",
  1: "En mantenimiento",
  2: "Fuera de servicio",
  3: "Retirado",
};

const obtenerTextoEstado = (estado: number | null): string => {
  if (estado !== null && estado in MAPA_ESTADO_EQUIPO) {
    return MAPA_ESTADO_EQUIPO[estado];
  }
  return "-";
};

const formatearNombreEquipo = (equipo: Equipo): string => {
  const nombre = equipo.nombre.trim();
  return nombre.length > 10 ? `${nombre.slice(0, 10).trimEnd()}...` : nombre;
};

const FilaEquipo = ({ 
  equipo, 
  nombreTipo, 
  iconoTipo,
  nombreUbicacion, 
  nombreProveedor, 
  alEditar, 
  alEliminar 
}: { 
  equipo: Equipo, 
  nombreTipo: string, 
  iconoTipo?: string,
  nombreUbicacion: string, 
  nombreProveedor: string,
  alEditar: (e: Equipo) => void,
  alEliminar: (e: Equipo) => void
}) => {
  const [abierto, setAbierto] = useState(false);
  
  const estadoTexto = obtenerTextoEstado(equipo.estado);
  const esVigente = equipo.fechaVencGarantia 
    ? new Date(`${equipo.fechaVencGarantia}T00:00:00`) >= new Date(new Date().setHours(0,0,0,0))
    : false;

  const IconoComponente = iconoTipo && MAPA_ICONOS[iconoTipo] ? MAPA_ICONOS[iconoTipo] : Layers;

  return (
    <div className={estilos.filaContenedor}>
      <div className={`${estilos.filaPrincipal} ${estilos[`filaPrincipalEstado${equipo.estado}`] || ''}`} onClick={() => setAbierto(!abierto)}>
        <div className={estilos.iconoEquipoContenedor}>
          <IconoComponente size={15} />
        </div>
        
        <div className={estilos.datosPrincipales}>
          <div className={estilos.tituloFila}>
            <h3 className={estilos.nombreFila}>{equipo.nombre}</h3>
          </div>
          <div className={estilos.modeloFila}>
            {equipo.modelo} {equipo.marca ? `- ${equipo.marca}` : ''}
          </div>
        </div>

        <div className={`${estilos.badgeEstado} ${estilos[`estado${equipo.estado}`]}`} onClick={(e) => e.stopPropagation()}>
          {estadoTexto}
        </div>
        <div className={estilos.accionesFila} onClick={(e) => e.stopPropagation()}>
          <button className={estilos.botonAccion} onClick={() => alEditar(equipo)}><Pencil size={13} /></button>
          <button className={estilos.botonAccion} onClick={() => alEliminar(equipo)}><Trash2 size={13} /></button>
        </div>
      </div>

      {abierto && (
        <div className={estilos.filaExpandida}>
          <div className={estilos.columnaDetalle}>
            <div className={estilos.labelDetalle}><Layers size={10} /> TIPO</div>
            <div className={estilos.valorDetalle}>{nombreTipo}</div>
          </div>
          <div className={estilos.columnaDetalle}>
            <div className={estilos.labelDetalle}><MapPin size={10} /> UBICACIÓN</div>
            <div className={estilos.valorDetalle}>{nombreUbicacion}</div>
          </div>
          <div className={estilos.columnaDetalle}>
            <div className={estilos.labelDetalle}><Truck size={10} /> PROVEEDOR</div>
            <div className={estilos.valorDetalle}>{nombreProveedor}</div>
          </div>
          <div className={estilos.columnaDetalle}>
            <div className={estilos.labelDetalle}><CalendarDays size={10} /> COMPRA</div>
            <div className={estilos.valorDetalleMono}>{equipo.fechaCompra || '-'}</div>
          </div>
          <div className={estilos.columnaDetalle}>
            <div className={estilos.labelDetalle}><ShieldAlert size={10} /> GARANTÍA</div>
            <div className={`${estilos.valorDetalleMono} ${!esVigente && equipo.fechaVencGarantia ? estilos.textoVencido : ''}`}>
              {equipo.fechaVencGarantia || '-'} {!esVigente && equipo.fechaVencGarantia ? " (Vencida)" : ""}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const TabEquipos: React.FC = () => {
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
  const [equipoAEditar, setEquipoAEditar] = useState<Equipo | null>(null);

  const [equipoAEliminar, setEquipoAEliminar] = useState<Equipo | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

  const cargarDatos = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [resEquipos, resTipos, resProv, resUbi] = await Promise.all([
        supabaseCliente
          .from("Equipo")
          .select("*")
          .eq("EQP_activo", true)
          .order("EQP_nombre", { ascending: true }),
        supabaseCliente
          .from("Tipo_Equipo")
          .select("*")
          .eq("TEQ_activo", true)
          .order("TEQ_nombre", { ascending: true }),
        supabaseCliente
          .from("Proveedor")
          .select("*")
          .eq("PROV_activo", true)
          .order("PROV_nombre", { ascending: true }),
        supabaseCliente
          .from("Ubicacion")
          .select("*, Edificio(ED_nombre)")
          .eq("UBI_activo", true)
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
        icono: t.TEQ_icono || undefined,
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
        (resUbi.data as any[]) || []
      ).map((u) => ({
        id: u.UBI_ID,
        piso: u.UBI_piso,
        oficina: u.UBI_oficina,
        idEdificio: u.ED_ID,
        nombreEdificio: Array.isArray(u.Edificio) ? u.Edificio[0]?.ED_nombre : u.Edificio?.ED_nombre,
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
    return listaEquipos.filter((item) =>
      coincideBusqueda([item.nombre], terminoBusqueda)
    );
  }, [listaEquipos, terminoBusqueda]);

  const mapaTipos = useMemo(() => {
    const mapa = new Map<number, string>();
    tiposEquipo.forEach((t) => mapa.set(t.id, t.nombre));
    return mapa;
  }, [tiposEquipo]);

  const mapaIconosTipos = useMemo(() => {
    const mapa = new Map<number, string>();
    tiposEquipo.forEach((t) => {
      if (t.icono) mapa.set(t.id, t.icono);
    });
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
        equipoAEditar ? "Se editó el elemento con éxito" : "Se agregó el elemento con éxito",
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

  const restaurarEquipo = async (equipoRecuperar: Equipo) => {
    try {
      const { error } = await supabaseCliente
        .from("Equipo")
        .update({ EQP_activo: true })
        .eq("EQP_ID", equipoRecuperar.id);

      if (error) throw new Error(error.message);

      setListaEquipos((previos) => {
        if (previos.some((equipo) => equipo.id === equipoRecuperar.id)) {
          return previos;
        }
        return [...previos, equipoRecuperar].sort((a, b) => a.id - b.id);
      });

      mostrarNotificacion(
        `Se recuperó "${formatearNombreEquipo(equipoRecuperar)}" con éxito`,
        "exito",
      );
    } catch (errorCapturado: unknown) {
      const desc = errorCapturado instanceof Error
        ? errorCapturado.message
        : "Error al recuperar el equipo.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const abrirModalEliminar = (equipo: Equipo) => {
    setEquipoAEliminar(equipo);
  };

  const cerrarModalEliminar = () => {
    if (estaEliminando) return;
    setEquipoAEliminar(null);
  };

  const confirmarEliminarEquipo = async () => {
    if (!equipoAEliminar) return;

    const equipoCopia = { ...equipoAEliminar };
    setEstaEliminando(true);
    try {
      const { data, error } = await supabaseCliente
        .from("Equipo")
        .update({ EQP_activo: false })
        .eq("EQP_ID", equipoCopia.id)
        .select();

      if (error) {
        throw new Error(error.message);
      }
      
      if (!data || data.length === 0) {
        throw new Error("Supabase no permitió la inhabilitación (verifica RLS o referencias).");
      }

      setListaEquipos((prev) =>
        prev.filter((e) => e.id !== equipoCopia.id),
      );
      setEquipoAEliminar(null);
      mostrarNotificacion(
        `Se borró "${formatearNombreEquipo(equipoCopia)}" con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarEquipo(equipoCopia),
        },
      );
    } catch (err: unknown) {
      if (err instanceof Error) {
        mostrarNotificacion(`Error al inhabilitar: ${err.message}`, "error");
      }
      setEquipoAEliminar(null);
    } finally {
      setEstaEliminando(false);
    }
  };




  return (
    <>
      <div className={estilos.vistaEquipos}>
        <BarraFiltros
          tooltipAgregar="Agregar nuevo equipo"
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por nombre..."
            alHacerClicAgregar={manejarAbrirModalNuevo}
          />

        <div className={estilos.contenedorLista}>
          {estaCargando ? (
            <div className={estilos.contenedorCarga}>
              <CuboAnimado modo="cargando" size={48} />
              <p className={estilos.textoCarga}>Cargando equipos...</p>
            </div>
          ) : mensajeError ? (
              <div className={estilos.errorDatos}>
                {mensajeError}
                <button onClick={cargarDatos} className={estilos.botonReintentar}>
                  <RotateCcw size={16} /> Reintentar
                </button>
              </div>
            ) : equiposFiltrados.length === 0 ? (
              <div className={estilos.estadoVacio}>
                Ningún equipo coincide con tu búsqueda.
              </div>
            ) : (
              equiposFiltrados.map((eq) => (
                <FilaEquipo
                  key={eq.id}
                  equipo={eq}
                  nombreTipo={mapaTipos.get(eq.teqId) || `Tipo ID: ${eq.teqId}`}
                  iconoTipo={mapaIconosTipos.get(eq.teqId)}
                  nombreUbicacion={mapaUbicaciones.get(eq.ubiId) || `Ubicación ID: ${eq.ubiId}`}
                  nombreProveedor={mapaProveedores.get(eq.provCuit) || `${eq.provCuit}`}
                  alEditar={manejarAbrirModalEditar}
                  alEliminar={abrirModalEliminar}
                />
              ))
          )}
        </div>
      </div>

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
        estaAbierto={equipoAEliminar !== null}
        titulo="Inhabilitar equipo"
        mensaje={`¿Estás seguro de que deseas inhabilitar el equipo "${equipoAEliminar?.nombre || ""}"?`}
        textoConfirmar="Inhabilitar"
        textoCancelar="Cancelar"
        alConfirmar={confirmarEliminarEquipo}
        alCancelar={cerrarModalEliminar}
        estaCargando={estaEliminando}
        variante="peligro"
      />
    </>
  );
};

export default TabEquipos;
