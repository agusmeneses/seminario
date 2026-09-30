import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, MapPin, Pencil, Trash2, Truck, CalendarDays, ShieldAlert, Layers } from "lucide-react";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioEquipo } from "./FormularioEquipo";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { useAutenticacion } from "../../context/ContextoAutenticacion";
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
import { ModalFiltros } from "../../components/ModalFiltros";
import {
  GrupoFiltro,
  ValoresFiltro,
  GRUPO_REGISTRO,
  opcionesRegistro,
  filtrosIniciales,
  coincideRegistro,
  coincideMultiseleccion,
  contarFiltros,
} from "../../lib/utilsFiltros";
import { MAPA_ICONOS } from "./TabTipos";
import { ListaGenerica, FilaLista } from "../../components/Listado";
import estilos from "../../components/Listado/Listado.module.css";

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
  alEliminar,
  alRestaurar
}: { 
  equipo: Equipo, 
  nombreTipo: string, 
  iconoTipo?: string,
  nombreUbicacion: string, 
  nombreProveedor: string,
  alEditar: (e: Equipo) => void,
  alEliminar: (e: Equipo) => void,
  alRestaurar: (e: Equipo) => void
}) => {
  const [abierto, setAbierto] = useState(false);
  
  const estadoTexto = obtenerTextoEstado(equipo.estado);
  const esVigente = equipo.fechaVencGarantia 
    ? new Date(`${equipo.fechaVencGarantia}T00:00:00`) >= new Date(new Date().setHours(0,0,0,0))
    : false;

  const IconoComponente = iconoTipo && MAPA_ICONOS[iconoTipo] ? MAPA_ICONOS[iconoTipo] : Layers;

  const claseFondo =
    equipo.activo === false
      ? undefined
      : equipo.estado === 1
        ? estilos.filaFondoReparacion
        : equipo.estado === 2 || equipo.estado === 3
          ? estilos.filaFondoRetirado
          : undefined;

  return (
    <FilaLista
      iconoLucide={IconoComponente as any}
      titulo={equipo.nombre}
      claseFila={claseFondo}
      inhabilitado={equipo.activo === false}
      subtitulo={`${equipo.modelo} ${equipo.marca ? `- ${equipo.marca}` : ''}`}
      badges={[
        <div key="estado" className={`${estilos.badgeGenerico} ${estilos[`estado${equipo.estado}`]}`}>
          {estadoTexto}
        </div>
      ]}
      acciones={[
        { icono: Pencil, onClick: () => alEditar(equipo), titulo: "Editar" },
        ...(equipo.activo === false
          ? [{ icono: RotateCcw, onClick: () => alRestaurar(equipo), titulo: "Restaurar" }]
          : [{ icono: Trash2, onClick: () => alEliminar(equipo), titulo: "Eliminar" }])
      ]}
      onClick={() => setAbierto(!abierto)}
    >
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
    </FilaLista>
  );
};

export const TabEquipos: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
  const { usuario } = useAutenticacion();
  const esTecnico = usuario?.rol === "Técnico";
  const legajoTecnico = usuario?.legajo !== undefined && usuario?.legajo !== null ? Number(usuario.legajo) : null;

  const [listaEquipos, setListaEquipos] = useState<Equipo[]>([]);
  const [tiposEquipo, setTiposEquipo] = useState<TipoEquipo[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);

  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [valoresFiltros, setValoresFiltros] = useState<ValoresFiltro>({
    ...filtrosIniciales,
  });
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);

  // Estado consolidado para el modal
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [equipoAEditar, setEquipoAEditar] = useState<Equipo | null>(null);

  const [equipoAEliminar, setEquipoAEliminar] = useState<Equipo | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

  const cargarDatos = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [resEquipos, resTipos, resProv, resUbi, resLineas] = await Promise.all([
        supabaseCliente
          .from("Equipo")
          .select("*")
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
        esTecnico && legajoTecnico !== null
          ? supabaseCliente
              .from("Linea_Tarea")
              .select("OR_ID")
              .eq("TEC_LEG", legajoTecnico)
              .eq("LINTAR_activo", true)
          : Promise.resolve({ data: null, error: null } as { data: { OR_ID: number }[] | null; error: any }),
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
      if (resLineas.error)
        throw new Error(`Error en tabla Linea_Tarea: ${resLineas.error.message}`);

      // Si el usuario es técnico, restringir a los equipos con órdenes de reparación abiertas asignadas a su perfil
      let idsEquiposPermitidos: Set<number> | null = null;

      if (esTecnico) {
        if (legajoTecnico !== null && resLineas.data && resLineas.data.length > 0) {
          const orIds = Array.from(
            new Set(
              (resLineas.data as any[])
                .map((l) => l.OR_ID)
                .filter((id): id is number => id !== null && id !== undefined)
            )
          );

          if (orIds.length > 0) {
            const resOR = await supabaseCliente
              .from("OR")
              .select("EQUIPO_ID, OR_estado, OR_activo")
              .in("OR_ID", orIds)
              .eq("OR_estado", 0);

            if (resOR.error) {
              throw new Error(`Error en tabla OR: ${resOR.error.message}`);
            }

            const equiposIds = (resOR.data || [])
              .filter((o: any) => o.OR_activo !== false && o.EQUIPO_ID !== null && o.EQUIPO_ID !== undefined)
              .map((o: any) => Number(o.EQUIPO_ID));

            idsEquiposPermitidos = new Set(equiposIds);
          } else {
            idsEquiposPermitidos = new Set();
          }
        } else {
          idsEquiposPermitidos = new Set();
        }
      }

      let mapeadosEquipos: Equipo[] = (
        (resEquipos.data as EquipoTabla[]) || []
      ).map((e) => ({
        id: e.EQP_ID,
        ubiId: e.UBI_ID,
        teqId: e.TEQ_ID,
        provCuit: e.PROV_CUIT,
        codigo: e.EQP_codigo || null,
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

      if (idsEquiposPermitidos !== null) {
        mapeadosEquipos = mapeadosEquipos.filter((e) =>
          idsEquiposPermitidos!.has(Number(e.id))
        );
      }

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
  }, [esTecnico, legajoTecnico]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const opcionesEstado: { valor: string; etiqueta: string }[] = Object.entries(
    MAPA_ESTADO_EQUIPO,
  ).map(([valor, etiqueta]) => ({ valor, etiqueta }));

  const gruposFiltros = useMemo<GrupoFiltro[]>(() => {
    const nombresEdificio = [
      ...new Set(
        ubicaciones
          .map((u) => u.nombreEdificio)
          .filter((n): n is string => Boolean(n)),
      ),
    ];
    return [
      {
        id: GRUPO_REGISTRO,
        etiqueta: "Registro",
        tipo: "chips",
        opciones: opcionesRegistro,
      },
      {
        id: "estado",
        etiqueta: "Estado",
        tipo: "chips",
        opciones: opcionesEstado,
      },
      {
        id: "tipo",
        etiqueta: "Tipo de equipo",
        tipo: "select",
        opciones: tiposEquipo.map((t) => ({
          valor: String(t.id),
          etiqueta: t.nombre,
        })),
      },
      {
        id: "proveedor",
        etiqueta: "Proveedor",
        tipo: "select",
        opciones: proveedores.map((p) => ({
          valor: String(p.cuit),
          etiqueta: p.nombre,
        })),
      },
      {
        id: "edificio",
        etiqueta: "Edificio",
        tipo: "select",
        opciones: nombresEdificio.map((n) => ({ valor: n, etiqueta: n })),
      },
      {
        id: "ubicacion",
        etiqueta: "Ubicación",
        tipo: "select",
        opciones: ubicaciones.map((u) => ({
          valor: String(u.id),
          etiqueta: `Piso ${u.piso} - Of ${u.oficina}`,
        })),
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tiposEquipo, proveedores, ubicaciones]);

  const equiposFiltrados = useMemo(() => {
    return listaEquipos.filter((item) => {
      const ubicacion = ubicaciones.find((u) => u.id === item.ubiId);

      return (
        coincideRegistro(item.activo, valoresFiltros) &&
        coincideMultiseleccion(valoresFiltros["estado"], item.estado) &&
        coincideMultiseleccion(valoresFiltros["tipo"], item.teqId) &&
        coincideMultiseleccion(valoresFiltros["proveedor"], item.provCuit) &&
        coincideMultiseleccion(
          valoresFiltros["edificio"],
          ubicacion?.nombreEdificio,
        ) &&
        coincideMultiseleccion(valoresFiltros["ubicacion"], item.ubiId) &&
        coincideBusqueda(
          [item.nombre, item.codigo || '', item.modelo, item.marca],
          terminoBusqueda,
        )
      );
    });
  }, [
    listaEquipos,
    tiposEquipo,
    proveedores,
    ubicaciones,
    terminoBusqueda,
    valoresFiltros,
  ]);



  const manejarGuardarEquipo = async (datos: FormularioNuevoEquipo) => {
    setEstaGuardando(true);
    try {
      if (equipoAEditar) {
        // Modo Edición
        const { error } = await supabaseCliente
          .from("Equipo")
          .update({
            EQP_nombre: datos.nombre.trim(),
            EQP_codigo: datos.codigo?.trim() ? datos.codigo.trim() : null,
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
            EQP_codigo: datos.codigo?.trim() ? datos.codigo.trim() : null,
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

      setListaEquipos((previos) =>
        previos.map((equipo) =>
          equipo.id === equipoRecuperar.id ? { ...equipo, activo: true } : equipo,
        ),
      );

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
        prev.map((e) =>
          e.id === equipoCopia.id ? { ...e, activo: false } : e,
        ),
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

  const abrirModalCrear = manejarAbrirModalNuevo;
  const abrirModalEditar = manejarAbrirModalEditar;

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>
        <BarraFiltros
          tooltipAgregar="Nuevo equipo"
          terminoBusqueda={terminoBusqueda}
          alCambiarBusqueda={setTerminoBusqueda}
          placeholderBusqueda="Buscar por nombre, modelo o marca..."
          alHacerClicAgregar={abrirModalCrear}
          alHacerClicFiltrar={() => setModalFiltrosAbierto(true)}
          tooltipFiltrar="Filtrar equipos"
          cantidadFiltrosAplicados={contarFiltros(gruposFiltros, valoresFiltros)}
        />

        <ListaGenerica
          estaCargando={estaCargando}
          mensajeError={mensajeError}
          alReintentar={cargarDatos}
          estaVacio={equiposFiltrados.length === 0}
          mensajeVacio={
            terminoBusqueda
              ? "Ningún equipo coincide con tu búsqueda"
              : esTecnico
                ? "No tienes equipos con órdenes de reparación abiertas asignadas"
                : "No hay equipos registrados"
          }
          iconoVacio={<Layers size={32} />}
        >
          {equiposFiltrados.map((equipo) => {
            const tipo = tiposEquipo.find(
              (t) => t.id === equipo.teqId
            );
            const proveedor = proveedores.find(
              (p) => p.cuit === equipo.provCuit
            );
            const ubicacion = ubicaciones.find(
              (u) => u.id === equipo.ubiId
            );

            return (
              <FilaEquipo
                key={equipo.id}
                equipo={equipo}
                nombreTipo={tipo ? tipo.nombre : "Sin Tipo"}
                iconoTipo={tipo?.icono}
                nombreProveedor={
                  proveedor ? proveedor.nombre : "Sin Proveedor"
                }
                nombreUbicacion={
                  ubicacion ? `Piso ${ubicacion.piso} - Of ${ubicacion.oficina}` : "Sin Ubicación"
                }
                alEditar={abrirModalEditar}
                alEliminar={(e) => setEquipoAEliminar(e)}
                alRestaurar={restaurarEquipo}
              />
            );
          })}
        </ListaGenerica>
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

export default TabEquipos;
