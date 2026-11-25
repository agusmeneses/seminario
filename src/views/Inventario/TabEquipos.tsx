import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, Pencil, Trash2, Layers, ChevronDown, FileDown, ScanBarcode } from "lucide-react";
import { BarraFiltros } from "../../components/BarraFiltros";
import { BotonAccion } from "../../components/BotonAccion";
import { FormularioEquipo } from "./FormularioEquipo";
import { ModalDetallesEquipo } from "./ModalDetallesEquipo";
import { ModalExportarCodigosBarra } from "./ModalExportarCodigosBarra";
import { ModalCodigoBarrasEquipo } from "./ModalCodigoBarrasEquipo";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { CuboAnimado } from "../../components/CuboAnimado";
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
import { useFiltrosSesion } from "../../lib/cacheFiltrosSesion";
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
import estilos from "./TabEquipos.module.css";

// Mapeo descriptivo para los diferentes estados operativos de un equipo
const MAPA_ESTADO_EQUIPO: Record<number, string> = {
  0: "Funcional",
  1: "En mantenimiento",
  2: "Fuera de servicio",
  3: "Retirado",
};

const OPCIONES_ORDEN_EQUIPOS = [
  { id: 'id-asc', etiqueta: 'ID (menor a mayor)' },
  { id: 'id-desc', etiqueta: 'ID (mayor a menor)' },
  { id: 'nombre-asc', etiqueta: 'Nombre (A - Z)' },
  { id: 'nombre-desc', etiqueta: 'Nombre (Z - A)' },
];

const obtenerTextoEstado = (estado: number | null): string => {
  if (estado !== null && estado in MAPA_ESTADO_EQUIPO) {
    return MAPA_ESTADO_EQUIPO[estado];
  }
  return "-";
};

const formatearNombreEquipo = (equipo: Equipo): string => {
  const nombre = equipo.nombre.trim();
  return nombre.length > 20 ? `${nombre.slice(0, 20).trimEnd()}...` : nombre;
};

interface TarjetaEquipoProps {
  equipo: Equipo;
  iconoTipo?: string;
  esTecnico?: boolean;
  alVerDetalles: (e: Equipo) => void;
  alEditar: (e: Equipo) => void;
  alEliminar: (e: Equipo) => void;
  alRestaurar: (e: Equipo) => void;
  alVerCodigoBarras: (e: Equipo) => void;
}

const TarjetaEquipo: React.FC<TarjetaEquipoProps> = ({ 
  equipo, 
  esTecnico = false,
  alVerDetalles,
  alEditar, 
  alEliminar,
  alRestaurar,
  alVerCodigoBarras,
}) => {
  const estaInhabilitado = equipo.activo === false;
  const estadoTexto = estaInhabilitado ? "Inhabilitado" : obtenerTextoEstado(equipo.estado);
  const claseEstado = estaInhabilitado
    ? estilos.estadoInhabilitado
    : equipo.estado === 0
      ? estilos.estadoFuncional
      : equipo.estado === 1
        ? estilos.estadoEnMantenimiento
        : equipo.estado === 2
          ? estilos.estadoFueraServicio
          : equipo.estado === 3
            ? estilos.estadoRetirado
            : estilos.estadoFuncional;

  const claseFondo =
    estaInhabilitado
      ? estilos.tarjetaInactiva
      : equipo.estado === 1
        ? estilos.tarjetaMantenimiento
        : equipo.estado === 2 || equipo.estado === 3
          ? estilos.tarjetaRetirado
          : "";

  return (
    <div
      className={`${estilos.tarjetaEquipo} ${claseFondo}`}
      onClick={() => alVerDetalles(equipo)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          alVerDetalles(equipo);
        }
      }}
      title={`Ver detalles de ${equipo.nombre}`}
    >
      <div className={estilos.ladoIzquierdo}>
        <div className={estilos.idWrapper} title={`Equipo #${equipo.id}`}>
          <span className={estilos.idNumero}>{String(equipo.id).padStart(3, '0')}</span>
        </div>
        <div className={estilos.separadorId} />
        <div className={estilos.infoPrincipal}>
          <h3 className={estilos.tituloEquipo}>{equipo.nombre}</h3>
          <span className={estilos.subtituloEquipo}>
            {equipo.modelo} {equipo.marca ? `- ${equipo.marca}` : ""}
          </span>
        </div>
      </div>

      <div className={estilos.ladoDerecho} onClick={(e) => e.stopPropagation()}>
        <div className={`${estilos.badgeEstado} ${claseEstado}`}>
          {estadoTexto}
        </div>

        <div className={estilos.acciones}>
          <button
            type="button"
            className={estilos.botonAccion}
            onClick={(e) => {
              e.stopPropagation();
              alVerCodigoBarras(equipo);
            }}
            title="Código de barras e imprimir etiqueta"
            aria-label="Código de barras del equipo"
          >
            <ScanBarcode size={14} />
          </button>
          {!esTecnico && (
            <>
              <button
                type="button"
                className={estilos.botonAccion}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!estaInhabilitado) alEditar(equipo);
                }}
                title={estaInhabilitado ? "No se puede editar un equipo inhabilitado" : "Editar equipo"}
                disabled={estaInhabilitado}
                aria-label="Editar equipo"
              >
                <Pencil size={14} />
              </button>
              {estaInhabilitado ? (
                <button
                  type="button"
                  className={`${estilos.botonAccion} ${estilos.botonAccionRestaurar}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    alRestaurar(equipo);
                  }}
                  title="Restaurar equipo"
                  aria-label="Restaurar equipo"
                >
                  <RotateCcw size={14} />
                </button>
              ) : (
                <button
                  type="button"
                  className={`${estilos.botonAccion} ${estilos.botonAccionPeligro}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    alEliminar(equipo);
                  }}
                  title="Inhabilitar equipo"
                  aria-label="Inhabilitar equipo"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface TabEquiposProps {
  alNavegarAOR?: (orId: string) => void;
}

export const TabEquipos: React.FC<TabEquiposProps> = ({ alNavegarAOR }) => {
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

  const [terminoBusqueda, setTerminoBusqueda] = useFiltrosSesion<string>("filtro_equipos_busqueda", "");

  const [valoresFiltros, setValoresFiltros] = useFiltrosSesion<ValoresFiltro>("filtro_equipos_valores", {
    ...filtrosIniciales,
  });
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);

  // Estado consolidado para el modal
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [equipoAEditar, setEquipoAEditar] = useState<Equipo | null>(null);

  const [equipoAEliminar, setEquipoAEliminar] = useState<Equipo | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

  // Estado para la ventana emergente de detalles y exportación
  const [equipoDetalle, setEquipoDetalle] = useState<Equipo | null>(null);
  const [modalDetallesAbierto, setModalDetallesAbierto] = useState<boolean>(false);
  const [modalExportarAbierto, setModalExportarAbierto] = useState<boolean>(false);
  const [equipoCodigoBarras, setEquipoCodigoBarras] = useState<Equipo | null>(null);
  const [criterioOrden, setCriterioOrden] = useState<string>('id-asc');

  const manejarAbrirModalDetalles = (equipo: Equipo) => {
    setEquipoDetalle(equipo);
    setModalDetallesAbierto(true);
  };

  const manejarCerrarModalDetalles = () => {
    setModalDetallesAbierto(false);
    setEquipoDetalle(null);
  };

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
              .select("EQUIPO_ID, OR_estado")
              .in("OR_ID", orIds)
              .eq("OR_estado", 0);

            if (resOR.error) {
              throw new Error(`Error en tabla OR: ${resOR.error.message}`);
            }

            const equiposIds = (resOR.data || [])
              .filter((o: any) => o.EQUIPO_ID !== null && o.EQUIPO_ID !== undefined)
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

  // Apertura automática de detalle de equipo desde accesos directos (ej. Analítica)
  useEffect(() => {
    const idParaAbrir = sessionStorage.getItem('prisma_equipo_abrir');
    if (idParaAbrir && listaEquipos.length > 0) {
      const eq = listaEquipos.find((e) => String(e.id) === idParaAbrir);
      if (eq) {
        setEquipoDetalle(eq);
        setModalDetallesAbierto(true);
      }
      sessionStorage.removeItem('prisma_equipo_abrir');
    }
  }, [listaEquipos]);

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
        tipo: "select",
        opciones: opcionesRegistro,
      },
      {
        id: "estado",
        etiqueta: "Estado",
        tipo: "select",
        opciones: opcionesEstado,
      },
      {
        id: "garantia",
        etiqueta: "Garantía",
        tipo: "select",
        opciones: [
          { valor: "vencida", etiqueta: "Garantía vencida" },
          { valor: "vigente", etiqueta: "Garantía vigente" },
          { valor: "sin_garantia", etiqueta: "Sin garantía" },
        ],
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
        dependeDeGrupo: "edificio",
        opciones: ubicaciones.map((u) => ({
          valor: String(u.id),
          etiqueta: `${u.nombreEdificio ? `${u.nombreEdificio} · ` : ""}Piso ${u.piso} - Of ${u.oficina}`,
          grupoPadreValor: u.nombreEdificio || "",
        })),
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tiposEquipo, proveedores, ubicaciones]);

  const equiposFiltrados = useMemo(() => {
    const hoyMs = new Date().setHours(0, 0, 0, 0);

    return listaEquipos.filter((item) => {
      const ubicacion = ubicaciones.find((u) => u.id === item.ubiId);
      const fechaVencMs = item.fechaVencGarantia ? new Date(item.fechaVencGarantia).getTime() : null;
      const estadoGarantia = !fechaVencMs
        ? "sin_garantia"
        : fechaVencMs < hoyMs
          ? "vencida"
          : "vigente";

      return (
        coincideRegistro(item.activo, valoresFiltros) &&
        coincideMultiseleccion(valoresFiltros["estado"], item.estado) &&
        coincideMultiseleccion(valoresFiltros["garantia"], estadoGarantia) &&
        coincideMultiseleccion(valoresFiltros["tipo"], item.teqId) &&
        coincideMultiseleccion(valoresFiltros["proveedor"], item.provCuit) &&
        coincideMultiseleccion(
          valoresFiltros["edificio"],
          ubicacion?.nombreEdificio,
        ) &&
        coincideMultiseleccion(valoresFiltros["ubicacion"], item.ubiId) &&
        coincideBusqueda(
          [item.nombre, String(item.id), String(item.id).padStart(3, '0')],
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

  // Control de grupos colapsados por Tipo de Equipo
  const [gruposColapsados, setGruposColapsados] = useState<Set<number>>(new Set());

  const alternarColapsoGrupo = (teqId: number) => {
    setGruposColapsados((prev) => {
      const nuevo = new Set(prev);
      if (nuevo.has(teqId)) {
        nuevo.delete(teqId);
      } else {
        nuevo.add(teqId);
      }
      return nuevo;
    });
  };

  // Agrupamiento por Tipo de Equipo similar a la vista de planes
  const gruposPorTipo = useMemo(() => {
    const mapaGrupos = new Map<
      number,
      {
        teqId: number;
        teqNombre: string;
        teqIcono?: string;
        equipos: Equipo[];
      }
    >();

    equiposFiltrados.forEach((equipo) => {
      const tipo = tiposEquipo.find((t) => t.id === equipo.teqId);
      const teqId = tipo ? tipo.id : 0;
      const teqNombre = tipo ? tipo.nombre : "Otros Equipos";
      const teqIcono = tipo?.icono;

      if (!mapaGrupos.has(teqId)) {
        mapaGrupos.set(teqId, {
          teqId,
          teqNombre,
          teqIcono,
          equipos: [],
        });
      }
      mapaGrupos.get(teqId)?.equipos.push(equipo);
    });

    const resultado = Array.from(mapaGrupos.values());
    resultado.forEach((grupo) => {
      grupo.equipos.sort((a, b) => {
        if (criterioOrden === 'id-asc') return a.id - b.id;
        if (criterioOrden === 'id-desc') return b.id - a.id;
        if (criterioOrden === 'nombre-asc') return a.nombre.localeCompare(b.nombre);
        if (criterioOrden === 'nombre-desc') return b.nombre.localeCompare(a.nombre);
        return 0;
      });
    });

    return resultado;
  }, [equiposFiltrados, tiposEquipo, criterioOrden]);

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
            EQP_estado: datos.estado !== "" ? Number(datos.estado) : (equipoAEditar.estado ?? 0),
          })
          .eq("EQP_ID", equipoAEditar.id);

        if (error)
          throw new Error(`Error al actualizar equipo: ${error.message}`);

        setEquipoDetalle((prev) => {
          if (!prev || prev.id !== equipoAEditar.id) return prev;
          return {
            ...prev,
            nombre: datos.nombre.trim(),
            modelo: datos.modelo.trim(),
            marca: datos.marca.trim() || "",
            teqId: Number(datos.teqId),
            provCuit: Number(datos.provCuit),
            ubiId: Number(datos.ubiId),
            fechaCompra: datos.fechaCompra,
            tipoGarantia: datos.tipoGarantia ? Number(datos.tipoGarantia) : 0,
            estado: datos.estado !== "" ? Number(datos.estado) : prev.estado,
          };
        });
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
      // Verificar si el equipo se encuentra en alguna orden de reparación que no esté cerrada (OR_estado != 1)
      const { count, error: errorVerificacion } = await supabaseCliente
        .from("OR")
        .select("OR_ID", { count: "exact", head: true })
        .eq("EQUIPO_ID", equipoCopia.id)
        .not("OR_estado", "in", "(1,3)");

      if (errorVerificacion) {
        throw new Error(errorVerificacion.message);
      }

      if (count && count > 0) {
        throw new Error("el equipo se encuentra en una OR sin cerrar.");
      }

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
        `Se inhabilitó "${formatearNombreEquipo(equipoCopia)}" con éxito`,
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
      <div className={estilos.contenedorPrincipal}>
        <BarraFiltros
          tooltipAgregar="Nuevo equipo"
          terminoBusqueda={terminoBusqueda}
          alCambiarBusqueda={setTerminoBusqueda}
          placeholderBusqueda="Buscar por equipo..."
          alHacerClicAgregar={esTecnico ? undefined : abrirModalCrear}
          alHacerClicFiltrar={() => setModalFiltrosAbierto((prev) => !prev)}
          tooltipFiltrar="Filtrar equipos"
          cantidadFiltrosAplicados={contarFiltros(gruposFiltros, valoresFiltros)}
          estaFiltrosAbierto={modalFiltrosAbierto}
          opcionesOrden={OPCIONES_ORDEN_EQUIPOS}
          ordenActivo={criterioOrden}
          alCambiarOrden={setCriterioOrden}
          tooltipOrdenar="Ordenar dentro de los grupos"
          accionesIzquierda={
            esTecnico ? undefined : (
              <BotonAccion
                type="button"
                variante="cancelar"
                icono={<FileDown size={17} strokeWidth={1.5} />}
                onClick={() => setModalExportarAbierto(true)}
                title="Exportar códigos de barra en PDF"
                aria-label="Exportar códigos de barra en PDF"
              />
            )
          }
        />

        <ModalFiltros
          estaAbierto={modalFiltrosAbierto}
          grupos={gruposFiltros}
          valores={valoresFiltros}
          alCerrar={() => setModalFiltrosAbierto(false)}
          alAplicar={setValoresFiltros}
          opcionesOrden={OPCIONES_ORDEN_EQUIPOS}
          ordenActivo={criterioOrden}
          ordenInicial={OPCIONES_ORDEN_EQUIPOS[0]?.id}
          alCambiarOrden={setCriterioOrden}
        />

        {estaCargando ? (
          <div className={estilos.contenedorCargando}>
            <CuboAnimado size={40} modo="cargando" />
            <span>Cargando equipos...</span>
          </div>
        ) : mensajeError ? (
          <div className={estilos.estadoVacio}>
            <p className={estilos.textoEstadoVacio}>Error al cargar los equipos: {mensajeError}</p>
            <button type="button" className={estilos.botonReintentar} onClick={cargarDatos}>
              Reintentar
            </button>
          </div>
        ) : gruposPorTipo.length === 0 ? (
          <div className={estilos.estadoVacio}>
            <Layers size={40} className={estilos.iconoEstadoVacio} />
            <p className={estilos.textoEstadoVacio}>
              {terminoBusqueda
                ? "Ningún equipo coincide con tu búsqueda"
                : esTecnico
                  ? "No tienes equipos con órdenes de reparación abiertas asignadas"
                  : "No hay equipos registrados"}
            </p>
          </div>
        ) : (
          <div className={estilos.listaGrupos}>
            {gruposPorTipo.map((grupo) => {
              const estaColapsado = gruposColapsados.has(grupo.teqId);
              const IconoTipo =
                grupo.teqIcono && MAPA_ICONOS[grupo.teqIcono]
                  ? MAPA_ICONOS[grupo.teqIcono]
                  : Layers;

              return (
                <div key={grupo.teqId} className={estilos.seccionGrupo}>
                  <button
                    type="button"
                    className={estilos.cabeceraGrupo}
                    onClick={() => alternarColapsoGrupo(grupo.teqId)}
                    aria-expanded={!estaColapsado}
                    title={estaColapsado ? `Expandir ${grupo.teqNombre}` : `Colapsar ${grupo.teqNombre}`}
                  >
                    <div className={estilos.iconoGrupoWrapper}>
                      <IconoTipo size={13} strokeWidth={2} />
                    </div>
                    <span className={estilos.tituloGrupo}>{grupo.teqNombre}</span>
                    <span className={estilos.conteoGrupo}>
                      {grupo.equipos.length} equipo{grupo.equipos.length !== 1 ? "s" : ""}
                    </span>
                    <div className={estilos.lineaSeparadoraGrupo} />
                    <ChevronDown
                      size={16}
                      className={`${estilos.chevronIcono} ${
                        estaColapsado ? estilos.chevronColapsado : ""
                      }`}
                    />
                  </button>

                  {!estaColapsado && (
                    <div className={estilos.filasGrupo}>
                      {grupo.equipos.map((equipo) => (
                        <TarjetaEquipo
                          key={equipo.id}
                          equipo={equipo}
                          iconoTipo={grupo.teqIcono}
                          esTecnico={esTecnico}
                          alVerDetalles={manejarAbrirModalDetalles}
                          alEditar={abrirModalEditar}
                          alEliminar={(e) => setEquipoAEliminar(e)}
                          alRestaurar={restaurarEquipo}
                          alVerCodigoBarras={(eq) => setEquipoCodigoBarras(eq)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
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


      <ModalDetallesEquipo
        estaAbierto={modalDetallesAbierto}
        equipo={equipoDetalle}
        tiposEquipo={tiposEquipo}
        proveedores={proveedores}
        ubicaciones={ubicaciones}
        alNavegarAOR={esTecnico ? undefined : alNavegarAOR}
        alCerrar={manejarCerrarModalDetalles}
        alEditar={esTecnico ? undefined : (eq) => {
          manejarCerrarModalDetalles();
          manejarAbrirModalEditar(eq);
        }}
        alInhabilitar={esTecnico ? undefined : (eq) => {
          manejarCerrarModalDetalles();
          setEquipoAEliminar(eq);
        }}
        alRestaurar={esTecnico ? undefined : (eq) => {
          manejarCerrarModalDetalles();
          restaurarEquipo(eq);
        }}
      />

      <ModalExportarCodigosBarra
        estaAbierto={modalExportarAbierto}
        alCerrar={() => setModalExportarAbierto(false)}
        equipos={equiposFiltrados}
        tiposEquipo={tiposEquipo}
        ubicaciones={ubicaciones}
      />

      <ModalCodigoBarrasEquipo
        estaAbierto={equipoCodigoBarras !== null}
        alCerrar={() => setEquipoCodigoBarras(null)}
        equipo={equipoCodigoBarras}
        nombreTipo={tiposEquipo.find((t) => t.id === equipoCodigoBarras?.teqId)?.nombre || 'Equipo'}
        nombreUbicacion={(() => {
          const ubi = ubicaciones.find((u) => u.id === equipoCodigoBarras?.ubiId);
          if (!ubi) return 'Sin ubicación asignada';
          return [ubi.nombreEdificio, ubi.piso ? `Piso ${ubi.piso}` : null, ubi.oficina ? `Of. ${ubi.oficina}` : null].filter(Boolean).join(' · ');
        })()}
      />
    </>
  );
};

export default TabEquipos;
