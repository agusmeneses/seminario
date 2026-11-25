import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Wrench,
  RotateCcw,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { BarraFiltros, OpcionOrden } from "../../../components/BarraFiltros";
import { ModalConfirmacion } from "../../../components/ModalConfirmacion";
import { FormularioTicket } from "../Tickets/FormularioTicket";
import type { Ticket } from "../../../types/ticket";
import type { TicketTabla, LineaTicketTabla, EvidenciaTicketTabla } from "../../../types/database";
import { CuboAnimado } from "../../../components/CuboAnimado";
import { FormularioOR, EquipoOpcion, TecnicoOpcion, TareaGenericaOpcion, EmpresaExternaOpcion, LineaTareaInicial, FallaGenericaOpcion, FallaInicial } from "./FormularioOR";
import { ModalTareasOR } from "./ModalTareasOR";
import { TarjetaOR } from "./TarjetaOR";

const OPCIONES_ORDEN_OR: OpcionOrden[] = [
  { id: "id_desc", etiqueta: "ID (Mayor a menor)" },
  { id: "id_asc", etiqueta: "ID (Menor a mayor)" },
  { id: "nombre_asc", etiqueta: "Equipo (A - Z)" },
  { id: "nombre_desc", etiqueta: "Equipo (Z - A)" },
  { id: "prioridad_asc", etiqueta: "Prioridad (Ascendente)" },
  { id: "prioridad_desc", etiqueta: "Prioridad (Descendente)" },
];

const obtenerPesoPrioridadOR = (orden: OR): number => {
  // Las órdenes preventivas no tienen prioridad y quedan como las menos críticas (peso 0)
  if (orden.plmn_id) {
    return 0;
  }
  // Correctivas: 0 (Baja) -> 1, 1 (Media) -> 2, 2 (Alta) -> 3
  switch (orden.prioridad) {
    case 2:
      return 3;
    case 1:
      return 2;
    case 0:
    default:
      return 1;
  }
};
import { useNotificacion } from "../../../context/ContextoNotificacion";
import { useAutenticacion } from "../../../context/ContextoAutenticacion";
import { supabaseCliente } from "../../../lib/supabaseCliente";
import { useFiltrosSesion } from "../../../lib/cacheFiltrosSesion";
import { ModalFiltros } from "../../../components/ModalFiltros";
import {
  GrupoFiltro,
  ValoresFiltro,
  coincideMultiseleccion,
  coincideRangoFecha,
  contarFiltros,
} from "../../../lib/utilsFiltros";
import estilos from "./VistaOR.module.css";
import estilosTabla from "../../../components/Tabla.module.css";
import {
  OR,
  FormularioOR as TipoFormularioOR,
  EstadoOR,
  PrioridadOR,
  EstadoLineaTarea,
  MAPA_PRIORIDAD_OR,
} from "../../../types/or";
import {
  EquipoTabla,
  ORTabla,
} from "../../../types/database";
import { coincideBusqueda } from "../../../lib/utilsBusqueda";
import { propagarEstadoTicketsDeOR } from "../../../lib/propagacionTickets";

interface RegistroORConRelaciones extends ORTabla {
  Admin?: { ADM_LEG: number; ADM_nya: string } | { ADM_LEG: number; ADM_nya: string }[] | null;
  Linea_Tarea?: {
    TAR_ID: number;
    LINTAR_estado: EstadoLineaTarea;
    LINTAR_activo: boolean;
    TEC_LEG?: number | null;
    EMPEX_CUIT?: number | null;
    Tarea_Generica?: { TAR_nombre: string } | { TAR_nombre: string }[] | null;
    Tecnico?: { TEC_nya: string; url_foto?: string | null } | null;
    Empresa_Externa?: { EMPEX_nombre: string } | null;
  }[];
}

export interface VistaORProps {
  idORInicial?: string | null;
  alLimpiarORInicial?: () => void;
}

export const VistaOR: React.FC<VistaORProps> = ({
  idORInicial,
  alLimpiarORInicial,
}) => {
  const { mostrarNotificacion } = useNotificacion();
  const { usuario } = useAutenticacion();

  // Estados de datos principales
  const [listaOR, setListaOR] = useState<OR[]>([]);
  const [listaEquipos, setListaEquipos] = useState<EquipoOpcion[]>([]);
  const [listaTecnicos, setListaTecnicos] = useState<TecnicoOpcion[]>([]);
  const [listaEmpresas, setListaEmpresas] = useState<EmpresaExternaOpcion[]>([]);
  const [listaTareasGenericas, setListaTareasGenericas] = useState<TareaGenericaOpcion[]>([]);
  const [listaFallasGenericas, setListaFallasGenericas] = useState<FallaGenericaOpcion[]>([]);

  // Estados de carga y error
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  // Filtros de búsqueda
  const [terminoBusqueda, setTerminoBusqueda] = useFiltrosSesion<string>("filtro_or_busqueda", "");

  const filtrosInicialesOR = useMemo<ValoresFiltro>(() => ({
    estado: ["0", "2", "4", "5"], // Muestra "Abiertas" ('0'), "Suspendidas" ('2'), "Pendientes" ('4') y "Revisión" ('5')
  }), []);

  const [valoresFiltros, setValoresFiltros] = useFiltrosSesion<ValoresFiltro>("filtro_or_valores_v2", {
    estado: ["0", "2", "4", "5"],
  });
  const [criterioOrden, setCriterioOrden] = useFiltrosSesion<string>("filtro_or_orden", "id_desc");
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);

  // Control de modales y selección
  const [modalCrearAbierto, setModalCrearAbierto] = useState<boolean>(false);
  const [ordenSeleccionada, setOrdenSeleccionada] = useState<OR | null>(null);
  const [orAInhabilitar, setOrAInhabilitar] = useState<OR | null>(null);
  const [estaInhabilitando, setEstaInhabilitando] = useState<boolean>(false);
  const [orParaDesestimar, setOrParaDesestimar] = useState<OR | null>(null);
  const [ticketsParaDesestimar, setTicketsParaDesestimar] = useState<Ticket[]>([]);

  // HU-49: edición de OR (el lápiz abre el formulario, el clic abre solo vista)
  const [modalEditarAbierto, setModalEditarAbierto] = useState<boolean>(false);
  const [ordenAEditar, setOrdenAEditar] = useState<OR | null>(null);
  const [lineasAEditar, setLineasAEditar] = useState<LineaTareaInicial[]>([]);
  const [fallasAEditar, setFallasAEditar] = useState<FallaInicial[]>([]);
  const [equipoBloqueadoEdicion, setEquipoBloqueadoEdicion] = useState<boolean>(false);
  const [estaGuardandoEdicion, setEstaGuardandoEdicion] = useState<boolean>(false);

  // Caché de catálogos auxiliares para recargas en segundo plano ultrarrápidas
  const catalogosCargadosRef = useRef<boolean>(false);
  const mapaEquiposRef = useRef<Map<number, string>>(new Map());
  const mapaEquipoTipoRef = useRef<Map<number, string>>(new Map());
  const listaORRef = useRef<OR[]>([]);
  listaORRef.current = listaOR;
  const alLimpiarORInicialRef = useRef(alLimpiarORInicial);
  alLimpiarORInicialRef.current = alLimpiarORInicial;

  // Cargar órdenes de reparación y datos auxiliares desde Supabase
  const cargarDatos = useCallback(async (silencioso = false) => {
    if (!silencioso) {
      setEstaCargando(true);
    }
    setMensajeError(null);

    try {
      // Si es una recarga silenciosa en tiempo real y los catálogos ya están en memoria,
      // solo consultamos la tabla OR con sus líneas de tarea (1 sola consulta en vez de 7)
      if (silencioso && catalogosCargadosRef.current) {
        const resOR = await supabaseCliente
          .from("OR")
          .select("*, Admin(ADM_LEG, ADM_nya), Linea_Tarea(TAR_ID, LINTAR_estado, LINTAR_activo, TEC_LEG, EMPEX_CUIT, Tarea_Generica(TAR_nombre), Tecnico(TEC_nya, url_foto), Empresa_Externa(EMPEX_nombre))")
          .order("OR_ID", { ascending: false });

        if (resOR.error) {
          throw new Error(`Error en tabla OR: ${resOR.error.message}`);
        }

        const datosOR = (resOR.data as unknown as RegistroORConRelaciones[]) || [];
        const ordenesMapeadas: OR[] = datosOR.map((registro) => {
          const adminObj = Array.isArray(registro.Admin) ? registro.Admin[0] : registro.Admin;
          return {
            or_id: String(registro.OR_ID),
            plmn_id: registro.PLMNTPR_ID ? String(registro.PLMNTPR_ID) : "",
            eqp_id: String(registro.EQUIPO_ID),
            eqp_nombre: mapaEquiposRef.current.get(registro.EQUIPO_ID) || `Equipo #${registro.EQUIPO_ID}`,
            eqp_tipo_nombre: mapaEquipoTipoRef.current.get(registro.EQUIPO_ID) || "Equipo",
            descripcion: registro.OR_descripcion || "",
            estado: (registro.OR_estado ?? 0) as EstadoOR,
            prioridad: (registro.OR_prioridad ?? 1) as PrioridadOR,
            fecha_alta: registro.OR_fecha_alta || "",
            fecha_programada: registro.OR_fecha_programada || null,
            fecha_fin: registro.OR_fecha_fin || null,
            activo: true,
            adm_leg: registro.ADM_LEG ? Number(registro.ADM_LEG) : null,
            admin_nya: adminObj?.ADM_nya || null,
            emp_cuit: registro.EMP_CUIT ? Number(registro.EMP_CUIT) : null,
            Admin: adminObj || null,
            Linea_Tarea: registro.Linea_Tarea || [],
          };
        });

        setListaOR(ordenesMapeadas);

        setOrdenSeleccionada((prev) => {
          if (!prev) return null;
          const actualizada = ordenesMapeadas.find((o) => o.or_id === prev.or_id);
          return actualizada || prev;
        });
        return;
      }

      const [resOR, resEquipos, resTecnicos, resTareas, resEmpresas, resTiposEquipo, resFallas] = await Promise.all([
        supabaseCliente
          .from("OR")
          .select("*, Admin(ADM_LEG, ADM_nya), Linea_Tarea(TAR_ID, LINTAR_estado, LINTAR_activo, TEC_LEG, EMPEX_CUIT, Tarea_Generica(TAR_nombre), Tecnico(TEC_nya, url_foto), Empresa_Externa(EMPEX_nombre))")
          .order("OR_ID", { ascending: false }),
        supabaseCliente
          .from("Equipo")
          .select("EQP_ID, EQP_nombre, EQP_modelo, EQP_marca, TEQ_ID")
          .eq("EQP_activo", true)
          .order("EQP_nombre", { ascending: true }),
        supabaseCliente
          .from("Tecnico")
          .select("TEC_LEG, TEC_nya, EMP_CUIT, TEC_estaDisponible, Especialidades_Tecnicos(ESP_ID), url_foto")
          .eq("TEC_activo", true)
          .order("TEC_nya", { ascending: true }),
        supabaseCliente
          .from("Tarea_Generica")
          .select("TAR_ID, TAR_nombre, ESP_ID, Especialidad(ESP_nombre)")
          .eq("TAR_activo", true)
          .order("TAR_nombre", { ascending: true }),
        supabaseCliente
          .from("Empresa_Externa")
          .select("EMPEX_CUIT, EMPEX_nombre, Especialidades_EmpresaExterna(ESP_ID)")
          .eq("EMPEX_activo", true)
          .order("EMPEX_nombre", { ascending: true }),
        supabaseCliente
          .from("Tipo_Equipo")
          .select("TEQ_ID, TEQ_nombre")
          .eq("TEQ_activo", true),
        supabaseCliente
          .from("Falla")
          .select("FA_ID, FA_nombre, FA_descripcion")
          .eq("FA_activo", true)
          .order("FA_nombre", { ascending: true }),
      ]);

      if (resOR.error) {
        throw new Error(`Error en tabla OR: ${resOR.error.message}`);
      }
      if (resEquipos.error) {
        throw new Error(`Error en tabla Equipo: ${resEquipos.error.message}`);
      }

      // Mapear tipos de equipo
      const mapaTiposEquipo = new Map<number, string>();
      ((resTiposEquipo.data as { TEQ_ID: number; TEQ_nombre: string }[]) || [])
        .forEach((t) => mapaTiposEquipo.set(t.TEQ_ID, t.TEQ_nombre));

      // Mapear equipos auxiliares
      const equiposMapeados: EquipoOpcion[] = (
        (resEquipos.data as (EquipoTabla & { TEQ_ID: number })[]) || []
      ).map((eq) => ({
        id: eq.EQP_ID,
        nombre: eq.EQP_nombre,
        modelo: eq.EQP_modelo,
        marca: eq.EQP_marca,
      }));
      setListaEquipos(equiposMapeados);

      // Mapa para lookup rápido de nombre de equipo
      const mapaEquipos = new Map<number, string>();
      equiposMapeados.forEach((eq) => mapaEquipos.set(eq.id, eq.nombre));
      mapaEquiposRef.current = mapaEquipos;

      // Mapa para lookup de tipo de equipo por equipo ID
      const mapaEquipoTipo = new Map<number, string>();
      ((resEquipos.data as (EquipoTabla & { TEQ_ID: number })[]) || [])
        .forEach((eq) => mapaEquipoTipo.set(eq.EQP_ID, mapaTiposEquipo.get(eq.TEQ_ID) || "Equipo"));
      mapaEquipoTipoRef.current = mapaEquipoTipo;
      catalogosCargadosRef.current = true;

      // Mapear técnicos
      interface TecnicoRaw {
        TEC_LEG: number;
        TEC_nya: string;
        EMP_CUIT?: number;
        TEC_estaDisponible?: boolean;
        url_foto?: string | null;
        Especialidades_Tecnicos?: { ESP_ID: number }[];
      }
      const tecnicosMapeados: TecnicoOpcion[] = (
        (resTecnicos.data as unknown as TecnicoRaw[]) || []
      ).map((tec) => ({
        legajo: tec.TEC_LEG,
        nombre: tec.TEC_nya,
        cuitEmpresa: tec.EMP_CUIT,
        especialidades: tec.Especialidades_Tecnicos?.map((e) => e.ESP_ID) || [],
        estaDisponible: tec.TEC_estaDisponible,
        urlFoto: tec.url_foto ?? null,
      }));
      setListaTecnicos(tecnicosMapeados);

      // Mapear tareas genéricas
      const tareasMapeadas: TareaGenericaOpcion[] = (
        (resTareas.data as {
          TAR_ID: number;
          TAR_nombre: string;
          ESP_ID: number;
          Especialidad?: { ESP_nombre: string } | { ESP_nombre: string }[];
        }[]) || []
      ).map((tar) => {
        const esp = Array.isArray(tar.Especialidad) ? tar.Especialidad[0] : tar.Especialidad;
        return {
          id: tar.TAR_ID,
          nombre: tar.TAR_nombre,
          especialidadId: tar.ESP_ID,
          especialidadNombre: esp?.ESP_nombre,
        };
      });
      setListaTareasGenericas(tareasMapeadas);

      // Mapear fallas genéricas
      const fallasMapeadas: FallaGenericaOpcion[] = (
        (resFallas.data as { FA_ID: number; FA_nombre: string; FA_descripcion: string }[]) || []
      ).map((f) => ({
        id: f.FA_ID,
        nombre: f.FA_nombre,
        descripcion: f.FA_descripcion,
      }));
      setListaFallasGenericas(fallasMapeadas);

      // Mapear empresas externas
      interface EmpresaExternaRaw {
        EMPEX_CUIT: number;
        EMPEX_nombre: string;
        Especialidades_EmpresaExterna?: { ESP_ID: number }[];
      }
      const empresasMapeadas: EmpresaExternaOpcion[] = (
        (resEmpresas.data as unknown as EmpresaExternaRaw[]) || []
      ).map((emp) => ({
        cuit: emp.EMPEX_CUIT,
        nombre: emp.EMPEX_nombre,
        especialidades: emp.Especialidades_EmpresaExterna?.map((e) => e.ESP_ID) || [],
      }));
      setListaEmpresas(empresasMapeadas);

      // Mapear órdenes de reparación al tipo frontend OR
      const datosOR = (resOR.data as unknown as RegistroORConRelaciones[]) || [];
      const ordenesMapeadas: OR[] = datosOR.map((registro) => {
        const adminObj = Array.isArray(registro.Admin) ? registro.Admin[0] : registro.Admin;
        return {
          or_id: String(registro.OR_ID),
          plmn_id: registro.PLMNTPR_ID ? String(registro.PLMNTPR_ID) : "",
          eqp_id: String(registro.EQUIPO_ID),
          eqp_nombre: mapaEquipos.get(registro.EQUIPO_ID) || `Equipo #${registro.EQUIPO_ID}`,
          eqp_tipo_nombre: mapaEquipoTipo.get(registro.EQUIPO_ID) || "Equipo",
          descripcion: registro.OR_descripcion || "",
          estado: (registro.OR_estado ?? 0) as EstadoOR,
          prioridad: (registro.OR_prioridad ?? 1) as PrioridadOR,
          fecha_alta: registro.OR_fecha_alta || "",
          fecha_programada: registro.OR_fecha_programada || null,
          fecha_fin: registro.OR_fecha_fin || null,
          activo: true,
          adm_leg: registro.ADM_LEG ? Number(registro.ADM_LEG) : null,
          admin_nya: adminObj?.ADM_nya || null,
          emp_cuit: registro.EMP_CUIT ? Number(registro.EMP_CUIT) : null,
          Admin: adminObj || null,
          Linea_Tarea: registro.Linea_Tarea || [],
        };
      });

      setListaOR(ordenesMapeadas);

      // Mantener sincronizada la orden seleccionada si el modal de detalle está abierto
      setOrdenSeleccionada((prev) => {
        if (!prev) return null;
        const actualizada = ordenesMapeadas.find((o) => o.or_id === prev.or_id);
        return actualizada || prev;
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Error inesperado al consultar la base de datos.";
      console.error(msg);
      if (!silencioso) {
        setMensajeError(msg);
      }
    } finally {
      if (!silencioso) {
        setEstaCargando(false);
      }
    }
  }, []);

  useEffect(() => {
    // 1. Carga inicial: muestra el indicador de carga
    cargarDatos(false);

    // 2. Suscripción a WebSockets en tiempo real con debounce para evitar ráfagas de consultas
    let timerDebounce: NodeJS.Timeout | null = null;
    const recargarDebounced = () => {
      if (timerDebounce) clearTimeout(timerDebounce);
      timerDebounce = setTimeout(() => {
        cargarDatos(true);
      }, 300);
    };

    const canalOR = supabaseCliente
      .channel('prisma_or_vista_canal')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'OR' }, () => {
        recargarDebounced();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Linea_Tarea' }, () => {
        recargarDebounced();
      })
      .subscribe();

    const manejarRecargaSilenciosa = () => {
      recargarDebounced();
    };

    const manejarAbrirOR = (e: Event) => {
      const eventoCustom = e as CustomEvent<{ idOR?: string }>;
      const idObjetivo = eventoCustom.detail?.idOR || sessionStorage.getItem('prisma_or_abrir');
      if (idObjetivo) {
        const encontrada = listaORRef.current.find((o) => String(o.or_id) === String(idObjetivo));
        if (encontrada) {
          setOrdenSeleccionada(encontrada);
          sessionStorage.removeItem('prisma_or_abrir');
          alLimpiarORInicialRef.current?.();
        } else {
          recargarDebounced();
        }
      }
    };

    window.addEventListener('prisma:recargar-or', manejarRecargaSilenciosa);
    window.addEventListener('prisma:abrir-or', manejarAbrirOR);
    window.addEventListener('focus', manejarRecargaSilenciosa);

    return () => {
      if (timerDebounce) clearTimeout(timerDebounce);
      supabaseCliente.removeChannel(canalOR);
      window.removeEventListener('prisma:recargar-or', manejarRecargaSilenciosa);
      window.removeEventListener('prisma:abrir-or', manejarAbrirOR);
      window.removeEventListener('focus', manejarRecargaSilenciosa);
    };
  }, [cargarDatos]);

  // Si se navegó especificando una OR (desde modal de detalles de equipo o notificación), abrirla automáticamente
  useEffect(() => {
    const targetId = idORInicial || sessionStorage.getItem('prisma_or_abrir');
    if (!targetId) return;

    if (listaOR.length > 0) {
      const encontrada = listaOR.find(
        (o) => String(o.or_id) === String(targetId)
      );
      if (encontrada) {
        setOrdenSeleccionada(encontrada);
        sessionStorage.removeItem('prisma_or_abrir');
        alLimpiarORInicial?.();
      } else if (!estaCargando) {
        // Si ya terminó de cargar la lista y no se encuentra en memoria,
        // buscarla específicamente por ID en la base de datos
        supabaseCliente
          .from("OR")
          .select("*, Admin(ADM_LEG, ADM_nya), Linea_Tarea(TAR_ID, LINTAR_estado, LINTAR_activo, TEC_LEG, EMPEX_CUIT, Tarea_Generica(TAR_nombre), Tecnico(TEC_nya, url_foto), Empresa_Externa(EMPEX_nombre))")
          .eq("OR_ID", Number(targetId))
          .maybeSingle()
          .then(({ data }) => {
            if (data) {
              const adminObj = Array.isArray(data.Admin) ? data.Admin[0] : data.Admin;
              const orCargada: OR = {
                or_id: String(data.OR_ID),
                plmn_id: data.PLMNTPR_ID ? String(data.PLMNTPR_ID) : "",
                eqp_id: String(data.EQUIPO_ID),
                eqp_nombre: mapaEquiposRef.current.get(data.EQUIPO_ID) || `Equipo #${data.EQUIPO_ID}`,
                eqp_tipo_nombre: mapaEquipoTipoRef.current.get(data.EQUIPO_ID) || "Equipo",
                descripcion: data.OR_descripcion || "",
                estado: (data.OR_estado ?? 0) as EstadoOR,
                prioridad: (data.OR_prioridad ?? 1) as PrioridadOR,
                fecha_alta: data.OR_fecha_alta || "",
                fecha_programada: data.OR_fecha_programada || null,
                fecha_fin: data.OR_fecha_fin || null,
                activo: true,
                adm_leg: data.ADM_LEG ? Number(data.ADM_LEG) : null,
                admin_nya: adminObj?.ADM_nya || null,
                emp_cuit: data.EMP_CUIT ? Number(data.EMP_CUIT) : null,
                Admin: adminObj || null,
                Linea_Tarea: data.Linea_Tarea || [],
              };
              setOrdenSeleccionada(orCargada);
            }
            sessionStorage.removeItem('prisma_or_abrir');
            alLimpiarORInicial?.();
          });
      }
    }
  }, [idORInicial, listaOR, estaCargando, alLimpiarORInicial]);

  // Filtrado de órdenes según búsqueda
  const gruposFiltros = useMemo<GrupoFiltro[]>(
    () => [
      {
        id: "estado",
        etiqueta: "Estado",
        tipo: "select",
        opciones: [
          { valor: "0", etiqueta: "Abierta" },
          { valor: "4", etiqueta: "Pendiente" },
          { valor: "5", etiqueta: "Revisión" },
          { valor: "1", etiqueta: "Cerrada" },
          { valor: "2", etiqueta: "Suspendida" },
          { valor: "3", etiqueta: "Cancelada" },
        ],
      },
      {
        id: "prioridad",
        etiqueta: "Prioridad",
        tipo: "select",
        opciones: Object.entries(MAPA_PRIORIDAD_OR).map(([valor, etiqueta]) => ({
          valor,
          etiqueta,
        })),
      },
      {
        id: "tipoMantenimiento",
        etiqueta: "Tipo de mantenimiento",
        tipo: "select",
        opciones: [
          { valor: "correctivo", etiqueta: "Correctivo" },
          { valor: "preventivo", etiqueta: "Preventivo" },
        ],
      },
      {
        id: "equipo",
        etiqueta: "Equipo",
        tipo: "select",
        opciones: listaEquipos.map((eq) => ({
          valor: String(eq.id),
          etiqueta: eq.nombre,
        })),
      },
      {
        id: "periodo",
        etiqueta: "Período",
        tipo: "rangoFecha",
        placeholder: "Período",
      },
    ],
    [listaEquipos],
  );

  const ordenesFiltradas = useMemo(() => {
    const filtradas = listaOR.filter((orden) => {
      const tipoMantenimiento = orden.plmn_id ? "preventivo" : "correctivo";

      return (
        coincideMultiseleccion(valoresFiltros["estado"], orden.estado) &&
        coincideMultiseleccion(valoresFiltros["prioridad"], orden.prioridad) &&
        coincideMultiseleccion(
          valoresFiltros["tipoMantenimiento"],
          tipoMantenimiento,
        ) &&
        coincideMultiseleccion(valoresFiltros["equipo"], orden.eqp_id) &&
        coincideRangoFecha(orden.fecha_alta, valoresFiltros["periodo"]) &&
        coincideBusqueda([orden.or_id, String(orden.or_id).padStart(3, "0"), orden.eqp_nombre], terminoBusqueda)
      );
    });

    switch (criterioOrden) {
      case "id_asc":
        filtradas.sort((a, b) => Number(a.or_id) - Number(b.or_id));
        break;
      case "id_desc":
        filtradas.sort((a, b) => Number(b.or_id) - Number(a.or_id));
        break;
      case "nombre_asc":
        filtradas.sort((a, b) => (a.eqp_nombre || "").localeCompare(b.eqp_nombre || ""));
        break;
      case "nombre_desc":
        filtradas.sort((a, b) => (b.eqp_nombre || "").localeCompare(a.eqp_nombre || ""));
        break;
      case "prioridad_asc":
        filtradas.sort((a, b) => {
          const diff = obtenerPesoPrioridadOR(a) - obtenerPesoPrioridadOR(b);
          return diff !== 0 ? diff : Number(b.or_id) - Number(a.or_id);
        });
        break;
      case "prioridad_desc":
        filtradas.sort((a, b) => {
          const diff = obtenerPesoPrioridadOR(b) - obtenerPesoPrioridadOR(a);
          return diff !== 0 ? diff : Number(b.or_id) - Number(a.or_id);
        });
        break;
      default:
        break;
    }

    return filtradas;
  }, [listaOR, terminoBusqueda, valoresFiltros, criterioOrden]);

  // IDs de equipos que actualmente tienen una OR de mantenimiento correctivo activa (ignora las preventivas con plmn_id)
  const idsEquiposConORCorrectivaActiva = useMemo(() => {
    const ids = new Set<number>();
    listaOR.forEach((o) => {
      if (!o.plmn_id && o.activo !== false && o.estado !== 1 && o.estado !== 3) {
        ids.add(Number(o.eqp_id));
      }
    });
    return ids;
  }, [listaOR]);

  // Registrar nueva orden de reparación en Supabase
  const manejarGuardarOR = async (datos: TipoFormularioOR) => {
    setEstaGuardando(true);
    try {
      // Verificar que el equipo no tenga otra OR de mantenimiento correctivo activa (PLMNTPR_ID IS NULL)
      const equipoId = Number(datos.eqp_id);
      const { data: orActiva, error: errorVerifOR } = await supabaseCliente
        .from('OR')
        .select('OR_ID')
        .eq('EQUIPO_ID', equipoId)
        .is('PLMNTPR_ID', null)
        .in('OR_estado', [0, 2, 4, 5])
        .limit(1)
        .maybeSingle();

      if (errorVerifOR) {
        throw new Error(`Error al verificar órdenes activas del equipo: ${errorVerifOR.message}`);
      }

      if (orActiva) {
        mostrarNotificacion(
          `El equipo ya tiene la OR correctiva #${String(orActiva.OR_ID).padStart(3, "0")} activa. Edita esa orden para agregar nuevas tareas o fallas.`,
          'error'
        );
        setEstaGuardando(false);
        return;
      }
      const legajoAdmin = usuario?.rol === "Administrador" && usuario.legajo ? Number(usuario.legajo) : null;
      const cuitEmpresa = usuario?.cuitEmpresa ? Number(usuario.cuitEmpresa) : null;

      const nuevaOR = {
        EQUIPO_ID: Number(datos.eqp_id),
        OR_descripcion: datos.descripcion.trim(),
        OR_prioridad: Number(datos.prioridad) as PrioridadOR,
        OR_estado: 0 as EstadoOR, // 0: Abierta
        OR_fecha_alta: new Date().toISOString(),
        OR_fecha_fin: null,
        PLMNTPR_ID: null,
        ADM_LEG: legajoAdmin,
        EMP_CUIT: cuitEmpresa,
      };

      const { data: ordenCreada, error: errorInsercion } = await supabaseCliente
        .from("OR")
        .insert([nuevaOR])
        .select();

      if (errorInsercion) {
        throw new Error(`Error al registrar orden: ${errorInsercion.message}`);
      }

      if (!ordenCreada || ordenCreada.length === 0) {
        throw new Error("No se pudo confirmar la creación de la orden.");
      }

      const idNuevaOrden = ordenCreada[0].OR_ID;

      // Si se especificaron líneas de tarea, insertarlas en Supabase
      if (datos.tareas && datos.tareas.length > 0) {
        const lineas = datos.tareas.map((tarea, index) => {
          const tecEncontrado = tarea.tec_leg ? listaTecnicos.find(
            (t) => String(t.legajo) === String(tarea.tec_leg)
          ) : null;
          
          // Generar un timestamp único para evitar colisión de Primary Key (OR_ID, LINTAR_NRO)
          const timestampUnico = new Date(Date.now() + index * 1000).toISOString();

          return {
            OR_ID: idNuevaOrden,
            LINTAR_NRO: timestampUnico,
            TAR_ID: Number(tarea.tar_id),
            TEC_LEG: tarea.tec_leg ? Number(tarea.tec_leg) : null,
            EMPEX_CUIT: tarea.empex_cuit ? Number(tarea.empex_cuit) : null,
            EMP_CUIT: tecEncontrado?.cuitEmpresa || 20429945284, // CUIT de la empresa interna por defecto
            LINTAR_estado: (tarea.estado ?? 0) as EstadoLineaTarea, // 0: Pendiente
            LINTAR_activo: true,
          };
        });

        const { error: errorTareas } = await supabaseCliente
          .from("Linea_Tarea")
          .insert(lineas);

        if (errorTareas) {
          throw new Error(`Error al registrar tareas asociadas: ${errorTareas.message}`);
        }
      }

      // Si se especificaron fallas, insertarlas en FallaOR
      if (datos.fallas && datos.fallas.length > 0) {
        const fallasUnicas = Array.from(
          new Map(datos.fallas.map((f) => [Number(f.fa_id), f])).values()
        );
        const filasFallas = fallasUnicas.map((f) => {
          const fg = listaFallasGenericas.find((item) => String(item.id) === String(f.fa_id));
          return {
            OR_ID: idNuevaOrden,
            FA_ID: Number(f.fa_id),
            detalle_falla: f.detalle_falla || fg?.descripcion || fg?.nombre || "Falla reportada",
            FAOR_activo: true,
          };
        });

        const { error: errorFallas } = await supabaseCliente
          .from("FallaOR")
          .insert(filasFallas);

        if (errorFallas) {
          throw new Error(`Error al registrar fallas asociadas: ${errorFallas.message}`);
        }
      }

      await cargarDatos();
      setModalCrearAbierto(false);
      mostrarNotificacion("Se creó la orden de reparación con éxito", "exito");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error al guardar la orden.";
      console.error(msg);
      mostrarNotificacion(msg, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  interface FilaLineaRaw {
    LINTAR_NRO?: string;
    lintar_nro?: string;
    TAR_ID?: number;
    tar_id?: number;
    TEC_LEG?: number | null;
    tec_leg?: number | null;
    EMPEX_CUIT?: number | null;
    empex_cuit?: number | null;
  }

  // HU-49: abrir el editor (solo Abierta o Suspendida; cerrada/cancelada no se tocan)
  const abrirEdicion = async (orden: OR) => {
    if (orden.estado === 1 || orden.estado === 3) {
      mostrarNotificacion('No se puede editar una orden cerrada o cancelada.', 'error');
      return;
    }
    try {
      const [resLineas, resTickets, resFallas] = await Promise.all([
        supabaseCliente
          .from('Linea_Tarea')
          .select('LINTAR_NRO, TAR_ID, TEC_LEG, EMPEX_CUIT')
          .eq('OR_ID', Number(orden.or_id))
          .eq('LINTAR_activo', true),
        supabaseCliente
          .from('Ticket')
          .select('TCK_ID', { count: 'exact', head: true })
          .eq('OR_ID', Number(orden.or_id))
          .eq('TCK_activo', true),
        supabaseCliente
          .from('FallaOR')
          .select('FA_ID, detalle_falla')
          .eq('OR_ID', Number(orden.or_id))
          .eq('FAOR_activo', true),
      ]);
      if (resLineas.error) throw new Error(resLineas.error.message);
      if (resTickets.error) throw new Error(resTickets.error.message);
      if (resFallas.error) throw new Error(resFallas.error.message);

      const filas = (resLineas.data as unknown as FilaLineaRaw[]) || [];
      setLineasAEditar(
        filas.map((l) => {
          const nro = l.LINTAR_NRO ?? l.lintar_nro ?? '';
          const tarId = l.TAR_ID ?? l.tar_id ?? 0;
          const tecLeg = l.TEC_LEG ?? l.tec_leg;
          const empexCuit = l.EMPEX_CUIT ?? l.empex_cuit;
          return {
            lintarNro: String(nro),
            tar_id: String(tarId),
            tec_leg: tecLeg !== null && tecLeg !== undefined ? String(tecLeg) : undefined,
            empex_cuit: empexCuit !== null && empexCuit !== undefined ? String(empexCuit) : undefined,
          };
        })
      );
      setFallasAEditar(
        ((resFallas.data as { FA_ID: number; detalle_falla: string }[]) || []).map((f) => ({
          fa_id: String(f.FA_ID),
          detalle_falla: f.detalle_falla,
        }))
      );
      const tieneTickets = ((resTickets as unknown as { count: number | null }).count || 0) > 0;
      setEquipoBloqueadoEdicion(tieneTickets || Boolean(orden.plmn_id));
      setOrdenAEditar(orden);
      setModalEditarAbierto(true);
    } catch (err: unknown) {
      mostrarNotificacion(err instanceof Error ? err.message : 'Error al abrir el editor.', 'error');
    }
  };

  // HU-49: guardar edición (OR + altas/bajas lógicas de líneas + cierre automático + HU-44)
  const manejarGuardarEdicion = async (datos: TipoFormularioOR) => {
    if (!ordenAEditar) return;
    if (ordenAEditar.estado === 1 || ordenAEditar.estado === 3) {
      mostrarNotificacion('No se puede editar una orden cerrada o cancelada.', 'error');
      return;
    }
    setEstaGuardandoEdicion(true);
    try {
      const idOR = Number(ordenAEditar.or_id);
      const esPreventivo = Boolean(ordenAEditar.plmn_id);
      const nuevoEquipoId = Number(datos.eqp_id);

      if (!esPreventivo) {
        const { data: orActiva } = await supabaseCliente
          .from('OR')
          .select('OR_ID')
          .eq('EQUIPO_ID', nuevoEquipoId)
          .is('PLMNTPR_ID', null)
          .in('OR_estado', [0, 2, 4, 5])
          .neq('OR_ID', idOR)
          .limit(1)
          .maybeSingle();

        if (orActiva) {
          mostrarNotificacion(
            `El equipo ya tiene la OR correctiva #${orActiva.OR_ID} activa. Edita esa orden para agregar nuevas tareas o fallas.`,
            'error'
          );
          setEstaGuardandoEdicion(false);
          return;
        }
      }
      const actualizacion: { OR_descripcion: string; OR_prioridad: PrioridadOR; EQUIPO_ID?: number } = {
        OR_descripcion: esPreventivo ? (ordenAEditar.descripcion || '') : datos.descripcion.trim(),
        OR_prioridad: esPreventivo ? ordenAEditar.prioridad : (Number(datos.prioridad) as PrioridadOR),
      };
      // El equipo solo cambia si la OR no tiene tickets vinculados y no es preventiva
      if (!esPreventivo && !equipoBloqueadoEdicion && Number(datos.eqp_id) !== Number(ordenAEditar.eqp_id)) {
        const { data: orExistenteDestino, error: errVerifDestino } = await supabaseCliente
          .from('OR')
          .select('OR_ID')
          .eq('EQUIPO_ID', Number(datos.eqp_id))
          .is('PLMNTPR_ID', null)
          .in('OR_estado', [0, 2, 4, 5])
          .neq('OR_ID', idOR)
          .limit(1);

        if (errVerifDestino) {
          throw new Error(`Error al verificar órdenes activas del equipo: ${errVerifDestino.message}`);
        }
        const filasDestino = (orExistenteDestino as { OR_ID: number }[]) || [];
        if (filasDestino.length > 0) {
          throw new Error(
            `El equipo seleccionado ya tiene una OR de mantenimiento correctivo activa (#${String(filasDestino[0].OR_ID).padStart(3, '0')}).`
          );
        }
        actualizacion.EQUIPO_ID = Number(datos.eqp_id);
      }
      const { error: errOR } = await supabaseCliente.from('OR').update(actualizacion).eq('OR_ID', idOR);
      if (errOR) throw new Error(`Error al actualizar la orden: ${errOR.message}`);

      // Sincronizar fallas en FallaOR
      const originalesFallas = new Map(fallasAEditar.map((f) => [f.fa_id, f]));
      const recibidasFallas = new Map((datos.fallas || []).map((f) => [f.fa_id, f]));

      // Fallas a quitar (baja lógica)
      const fallasAQuitar = [...originalesFallas.keys()].filter((id) => !recibidasFallas.has(id));
      if (fallasAQuitar.length > 0) {
        const { error: errQuitar } = await supabaseCliente
          .from('FallaOR')
          .update({ FAOR_activo: false })
          .eq('OR_ID', idOR)
          .in('FA_ID', fallasAQuitar.map(Number));
        if (errQuitar) throw new Error(`Error al actualizar fallas: ${errQuitar.message}`);
      }

      // Fallas a agregar
      const fallasAAgregar = [...recibidasFallas.keys()].filter((id) => !originalesFallas.has(id));
      if (fallasAAgregar.length > 0) {
        const filasNuevasFallas = fallasAAgregar.map((id) => {
          const item = recibidasFallas.get(id);
          const fg = listaFallasGenericas.find((g) => String(g.id) === id);
          return {
            OR_ID: idOR,
            FA_ID: Number(id),
            detalle_falla: item?.detalle_falla || fg?.descripcion || fg?.nombre || "Falla reportada",
            FAOR_activo: true,
          };
        });
        const { error: errAgregar } = await supabaseCliente
          .from('FallaOR')
          .upsert(filasNuevasFallas);
        if (errAgregar) throw new Error(`Error al registrar fallas: ${errAgregar.message}`);
      }

      const originales = new Map(lineasAEditar.map((l) => [l.lintarNro, l]));
      const recibidas = new Map(
        (datos.tareas || [])
          .filter((t) => t.lintar_nro)
          .map((t) => [String(t.lintar_nro), t])
      );

      // Actualiza las existentes que cambiaron de tarea o asignación
      for (const [nro, t] of recibidas) {
        const orig = originales.get(nro);
        if (!orig) continue;
        const nuevoTar = Number(t.tar_id);
        const nuevoTec = t.tec_leg ? Number(t.tec_leg) : null;
        const nuevoEmpex = t.empex_cuit ? Number(t.empex_cuit) : null;
        const origTec = orig.tec_leg ? Number(orig.tec_leg) : null;
        const origEmpex = orig.empex_cuit ? Number(orig.empex_cuit) : null;
        if (
          String(orig.tar_id) !== String(nuevoTar) ||
          origTec !== nuevoTec ||
          origEmpex !== nuevoEmpex
        ) {
          const tec = nuevoTec ? listaTecnicos.find((x) => String(x.legajo) === String(nuevoTec)) : null;
          const actualizacionLinea: Record<string, unknown> = {
            TAR_ID: nuevoTar,
            TEC_LEG: nuevoTec,
            EMPEX_CUIT: nuevoEmpex,
          };
          if (tec?.cuitEmpresa) {
            actualizacionLinea.EMP_CUIT = tec.cuitEmpresa;
          }
          const { error } = await supabaseCliente
            .from('Linea_Tarea')
            .update(actualizacionLinea)
            .eq('OR_ID', idOR)
            .eq('LINTAR_NRO', nro);
          if (error) throw new Error(`Error al actualizar tareas: ${error.message}`);
        }
      }

      // Inserta las líneas nuevas del editor (correctivas y preventivas)
      const nuevas = (datos.tareas || []).filter((t) => !t.lintar_nro);
      if (nuevas.length > 0) {
        const filas = nuevas.map((t, idx) => {
          const tec = t.tec_leg ? listaTecnicos.find((x) => String(x.legajo) === String(t.tec_leg)) : null;
          return {
            OR_ID: idOR,
            LINTAR_NRO: new Date(Date.now() + idx * 1000).toISOString(),
            TAR_ID: Number(t.tar_id),
            TEC_LEG: t.tec_leg ? Number(t.tec_leg) : null,
            EMPEX_CUIT: t.empex_cuit ? Number(t.empex_cuit) : null,
            EMP_CUIT: tec?.cuitEmpresa || 20429945284,
            LINTAR_estado: 0,
            LINTAR_activo: true,
          };
        });
        const { error } = await supabaseCliente.from('Linea_Tarea').insert(filas);
        if (error) throw new Error(`Error al agregar tareas: ${error.message}`);
      }

      if (!esPreventivo) {
        // Da de baja lógica las líneas quitadas en el editor (las del plan preventivo no se pueden quitar)
        const quitadas = [...originales.keys()].filter((nro) => !recibidas.has(nro));
        if (quitadas.length > 0) {
          const { error } = await supabaseCliente
            .from('Linea_Tarea')
            .update({ LINTAR_activo: false })
            .eq('OR_ID', idOR)
            .in('LINTAR_NRO', quitadas);
          if (error) throw new Error(`Error al quitar tareas: ${error.message}`);
        }
      }

      // HU-53: Sincronizar estado de OR preventiva (0: Abierta si tiene asignación, 4: Pendiente si no tiene a nadie asignado)
      if (esPreventivo && (ordenAEditar.estado === 0 || ordenAEditar.estado === 4)) {
        const { data: tareasActivasBD } = await supabaseCliente
          .from('Linea_Tarea')
          .select('TEC_LEG, EMPEX_CUIT')
          .eq('OR_ID', idOR)
          .eq('LINTAR_activo', true);

        const tieneAsignacion = ((tareasActivasBD as { TEC_LEG?: number | null; EMPEX_CUIT?: number | null }[]) || []).some(
          (t) => Boolean(t.TEC_LEG) || Boolean(t.EMPEX_CUIT)
        );

        const nuevoEstadoPreventivo: EstadoOR = tieneAsignacion ? 0 : 4;
        if (ordenAEditar.estado !== nuevoEstadoPreventivo) {
          await supabaseCliente
            .from('OR')
            .update({ OR_estado: nuevoEstadoPreventivo })
            .eq('OR_ID', idOR);
        }
      }

      // Si todas las tareas restantes están completadas, pasa a Revisión (5) esperando visto bueno del Admin
      let avisoCierre = '';
      const { data: restantes } = await supabaseCliente
        .from('Linea_Tarea')
        .select('LINTAR_estado')
        .eq('OR_ID', idOR)
        .eq('LINTAR_activo', true);
      const listaRestantes = ((restantes as { LINTAR_estado: number }[]) || []);
      if (listaRestantes.length > 0 && listaRestantes.every((l) => l.LINTAR_estado === 3) && ordenAEditar.estado === 0) {
        await supabaseCliente.from('OR').update({ OR_estado: 5 }).eq('OR_ID', idOR);
        avisoCierre = ' La OR pasó a estado Revisión (tareas completadas).';
      }

      await cargarDatos();
      setModalEditarAbierto(false);
      setOrdenAEditar(null);
      setLineasAEditar([]);
      setFallasAEditar([]);
      mostrarNotificacion(`Se actualizó la OR #${ordenAEditar.or_id} con éxito.${avisoCierre}`, 'exito');
    } catch (err: unknown) {
      mostrarNotificacion(err instanceof Error ? err.message : 'Error al guardar cambios.', 'error');
    } finally {
      setEstaGuardandoEdicion(false);
    }
  };


  // Restaurar orden cancelada (deshacer cambios)
  const restaurarOR = async (ordenRecuperar: OR) => {
    try {
      if (!ordenRecuperar.plmn_id) {
        const { data: orExistente, error: errVerifRestaurar } = await supabaseCliente
          .from("OR")
          .select("OR_ID")
          .eq("EQUIPO_ID", Number(ordenRecuperar.eqp_id))
          .is("PLMNTPR_ID", null)
          .in("OR_estado", [0, 2, 4, 5])
          .neq("OR_ID", Number(ordenRecuperar.or_id))
          .limit(1);

        if (errVerifRestaurar) throw new Error(errVerifRestaurar.message);
        const filasActivas = (orExistente as { OR_ID: number }[]) || [];
        if (filasActivas.length > 0) {
          throw new Error(
            `No se puede restaurar la orden #${ordenRecuperar.or_id}: el equipo ya tiene otra OR de mantenimiento correctivo activa (#${String(filasActivas[0].OR_ID).padStart(3, "0")}).`
          );
        }
      }

      const { error } = await supabaseCliente
        .from("OR")
        .update({ OR_estado: ordenRecuperar.estado, OR_fecha_fin: ordenRecuperar.fecha_fin })
        .eq("OR_ID", Number(ordenRecuperar.or_id));

      if (error) throw new Error(error.message);

      // Restaurar tickets asociados al estado correspondiente de la OR
      try {
        await propagarEstadoTicketsDeOR(
          Number(ordenRecuperar.or_id),
          Number(ordenRecuperar.eqp_id),
          ordenRecuperar.estado,
          null
        );
      } catch (errProp: unknown) {
        console.error(errProp instanceof Error ? errProp.message : 'No se pudo restaurar tickets asociados.');
      }

      if (ordenRecuperar.Linea_Tarea && ordenRecuperar.Linea_Tarea.length > 0) {
        for (const lt of ordenRecuperar.Linea_Tarea) {
          if (lt.TAR_ID !== undefined) {
            await supabaseCliente
              .from("Linea_Tarea")
              .update({ LINTAR_estado: lt.LINTAR_estado })
              .eq("OR_ID", Number(ordenRecuperar.or_id))
              .eq("TAR_ID", lt.TAR_ID);
          }
        }
      }

      setListaOR((previas) =>
        previas.map((item) =>
          item.or_id === ordenRecuperar.or_id
            ? {
                ...item,
                estado: ordenRecuperar.estado,
                fecha_fin: ordenRecuperar.fecha_fin,
                Linea_Tarea: ordenRecuperar.Linea_Tarea,
              }
            : item,
        ),
      );

      mostrarNotificacion(
        `Se restauró la orden #${ordenRecuperar.or_id} con éxito`,
        "exito"
      );
    } catch (errCapturado: unknown) {
      const desc =
        errCapturado instanceof Error
          ? errCapturado.message
          : "Error al recuperar la orden.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  // HU-Ticket: Al cancelar una OR, primero se solicita confirmación con el cartel estándar
  const solicitarCancelarOR = (orden: OR) => {
    if (orden.estado === 3) {
      mostrarNotificacion("La orden ya se encuentra cancelada.", "info");
      return;
    }
    if (orden.estado === 1) {
      mostrarNotificacion("No se puede inhabilitar una orden ya cerrada.", "error");
      return;
    }
    setOrAInhabilitar(orden);
  };

  const confirmarCancelarConDesestimacion = async (motivo: string) => {
    if (!orParaDesestimar) return;

    const ordenCopia = { ...orParaDesestimar };
    setEstaInhabilitando(true);

    try {
      const fechaFin = new Date().toISOString();
      const { error } = await supabaseCliente
        .from("OR")
        .update({ OR_estado: 3, OR_fecha_fin: fechaFin })
        .eq("OR_ID", Number(ordenCopia.or_id));

      if (error) throw new Error(error.message);

      // Cancelar sus líneas de tarea asociadas y propagar motivo a todas las líneas
      const { data: tareasExistentes } = await supabaseCliente
        .from("Linea_Tarea")
        .select("LINTAR_NRO, LINTAR_estado, LINTAR_motivo_suspension")
        .eq("OR_ID", Number(ordenCopia.or_id));

      if (tareasExistentes && tareasExistentes.length > 0) {
        for (const t of tareasExistentes) {
          const motivoActual = t.LINTAR_motivo_suspension?.trim();
          const motivoCancelacionLinea = motivo ? `Cancelación de OR: ${motivo.trim()}` : '';
          const nuevoMotivo = motivoCancelacionLinea
            ? (motivoActual ? `${motivoActual}\n${motivoCancelacionLinea}` : motivoCancelacionLinea)
            : motivoActual;

          const camposUpdate: Record<string, any> = {};
          if (t.LINTAR_estado !== 3) {
            camposUpdate.LINTAR_estado = 4;
          }
          if (nuevoMotivo !== undefined) {
            camposUpdate.LINTAR_motivo_suspension = nuevoMotivo;
          }

          if (Object.keys(camposUpdate).length > 0) {
            await supabaseCliente
              .from("Linea_Tarea")
              .update(camposUpdate)
              .eq("OR_ID", Number(ordenCopia.or_id))
              .eq("LINTAR_NRO", t.LINTAR_NRO);
          }
        }
      }

      // Propagar a los tickets asociados pasando el motivo de desestimación
      try {
        await propagarEstadoTicketsDeOR(
          Number(ordenCopia.or_id),
          Number(ordenCopia.eqp_id),
          3 as EstadoOR,
          motivo
        );
      } catch (errProp: unknown) {
        console.error(errProp instanceof Error ? errProp.message : 'No se pudo actualizar tickets asociados.');
      }

      setListaOR((prev) =>
        prev.map((o) =>
          o.or_id === ordenCopia.or_id
            ? {
                ...o,
                estado: 3 as EstadoOR,
                fecha_fin: fechaFin,
                Linea_Tarea: o.Linea_Tarea?.map((lt) =>
                  lt.LINTAR_estado !== 3 ? { ...lt, LINTAR_estado: 4 as EstadoLineaTarea } : lt
                ),
              }
            : o
        )
      );
      setOrParaDesestimar(null);
      setTicketsParaDesestimar([]);

      mostrarNotificacion(
        `Se canceló la orden #${ordenCopia.or_id} y se desestimaron sus tickets con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarOR(ordenCopia),
        }
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al cancelar la orden.";
      console.error(msg);
      mostrarNotificacion(msg, "error");
    } finally {
      setEstaInhabilitando(false);
    }
  };

  // Confirmar en el cartelito de confirmación: si tiene tickets vinculados abre el modal de desestimación; si no, cancela directo
  const confirmarInhabilitarOR = async () => {
    if (!orAInhabilitar) return;

    const ordenCopia = { ...orAInhabilitar };
    setEstaInhabilitando(true);

    try {
      // 1. Verificamos si tiene tickets vinculados
      const { data: ticketsData, error: errTickets } = await supabaseCliente
        .from('Ticket')
        .select('*, Linea_Ticket(*)')
        .eq('OR_ID', Number(ordenCopia.or_id))
        .eq('TCK_activo', true);

      if (errTickets) throw new Error(errTickets.message);

      const listaTicketsRaw = (ticketsData as (TicketTabla & { Linea_Ticket: LineaTicketTabla[] })[]) || [];

      // Si tiene tickets, cerramos el cartel de confirmación y abrimos el formulario para añadir la razón
      if (listaTicketsRaw.length > 0) {
        const eqpIds = [...new Set(listaTicketsRaw.map((t) => t.EQP_ID))];
        const usrLegs = [...new Set(listaTicketsRaw.map((t) => t.USRAUT_LEG))];
        const tckIds = listaTicketsRaw.map((t) => t.TCK_ID);

        const [resEquipos, resUsuarios, resEvidencias] = await Promise.all([
          supabaseCliente
            .from('Equipo')
            .select('EQP_ID, EQP_nombre, Tipo_Equipo(TEQ_nombre), Ubicacion(UBI_piso, UBI_oficina, Edificio(ED_nombre, ED_direccion))')
            .in('EQP_ID', eqpIds),
          supabaseCliente
            .from('Usuario_Autorizado')
            .select('USRAUT_LEG, USRAUT_nya')
            .in('USRAUT_LEG', usrLegs),
          supabaseCliente
            .from('Evidencia_Ticket')
            .select('EVT_ID, TCK_ID, EVT_url')
            .in('TCK_ID', tckIds)
            .eq('EVT_activo', true),
        ]);

        type EquipoAux = {
          EQP_ID: number;
          EQP_nombre: string;
          Tipo_Equipo?: { TEQ_nombre: string } | { TEQ_nombre: string }[] | null;
          Ubicacion?: {
            UBI_piso: number;
            UBI_oficina: string;
            Edificio?: { ED_nombre: string; ED_direccion: string } | { ED_nombre: string; ED_direccion: string }[] | null;
          } | null;
        };

        const mapaEquipos = new Map<number, EquipoAux>();
        ((resEquipos.data as unknown as EquipoAux[]) || []).forEach((eq) => mapaEquipos.set(eq.EQP_ID, eq));

        const mapaUsuarios = new Map<number, string>();
        ((resUsuarios.data as { USRAUT_LEG: number; USRAUT_nya: string }[]) || []).forEach((u) => {
          mapaUsuarios.set(u.USRAUT_LEG, u.USRAUT_nya);
        });

        const mapaEvidencias = new Map<number, { id: number; tckId: number; url: string }[]>();
        ((resEvidencias.data as EvidenciaTicketTabla[]) || []).forEach((ev) => {
          const lista = mapaEvidencias.get(ev.TCK_ID) || [];
          lista.push({ id: ev.EVT_ID, tckId: ev.TCK_ID, url: ev.EVT_url });
          mapaEvidencias.set(ev.TCK_ID, lista);
        });

        const mapeados: Ticket[] = listaTicketsRaw.map((reg) => {
          const eq = mapaEquipos.get(reg.EQP_ID);
          const tipoEq = Array.isArray(eq?.Tipo_Equipo) ? eq.Tipo_Equipo[0]?.TEQ_nombre : eq?.Tipo_Equipo?.TEQ_nombre;
          const ubi = eq?.Ubicacion;
          const edif = Array.isArray(ubi?.Edificio) ? ubi.Edificio[0] : ubi?.Edificio;
          const ubiDesc = ubi ? `Piso ${ubi.UBI_piso} - Of ${ubi.UBI_oficina}` : '—';

          return {
            id: reg.TCK_ID,
            eqpId: reg.EQP_ID,
            eqpNombre: eq?.EQP_nombre || ordenCopia.eqp_nombre || `Equipo #${reg.EQP_ID}`,
            eqpTipoNombre: tipoEq || ordenCopia.eqp_tipo_nombre || 'Equipo',
            ubiDescripcion: ubiDesc,
            edificioNombre: edif?.ED_nombre || '—',
            edificioDireccion: edif?.ED_direccion || '',
            usrautLeg: reg.USRAUT_LEG,
            usrautNombre: mapaUsuarios.get(reg.USRAUT_LEG) || `Legajo ${reg.USRAUT_LEG}`,
            empCuit: reg.EMP_CUIT,
            fechaCreado: reg.TCK_fecha_Hora_creado,
            estado: reg.TCK_estado,
            activo: reg.TCK_activo,
            orId: Number(ordenCopia.or_id),
            motivoDesestimacion: reg.TCK_motivo_desestimacion ?? null,
            lineas: (reg.Linea_Ticket || [])
              .filter((l) => l.LT_activo)
              .map((l) => ({
                nroLinea: l.LT_nro_linea,
                tckId: l.TCK_ID,
                descripcion: l.LT_descripcion,
                fechaHora: l.LT_fechaHora,
                activo: l.LT_activo,
              })),
            evidencias: (mapaEvidencias.get(reg.TCK_ID) || []).map((ev) => ({
              id: ev.id,
              tckId: ev.tckId,
              url: ev.url,
              activo: true,
            })),
          };
        });

        setEstaInhabilitando(false);
        setOrAInhabilitar(null);
        setOrParaDesestimar(ordenCopia);
        setTicketsParaDesestimar(mapeados);
        return;
      }

      // 2. Si no tiene tickets vinculados, cancela directamente
      const fechaFin = new Date().toISOString();
      const { error } = await supabaseCliente
        .from("OR")
        .update({ OR_estado: 3, OR_fecha_fin: fechaFin })
        .eq("OR_ID", Number(ordenCopia.or_id));

      if (error) throw new Error(error.message);

      // Cancelar sus líneas de tarea asociadas no completadas (estado 4: Cancelada)
      await supabaseCliente
        .from("Linea_Tarea")
        .update({ LINTAR_estado: 4 })
        .eq("OR_ID", Number(ordenCopia.or_id))
        .neq("LINTAR_estado", 3);

      // Propagar a los tickets asociados
      try {
        await propagarEstadoTicketsDeOR(Number(ordenCopia.or_id), Number(ordenCopia.eqp_id), 3 as EstadoOR);
      } catch (errProp: unknown) {
        console.error(errProp instanceof Error ? errProp.message : 'No se pudo actualizar tickets asociados.');
      }

      setListaOR((prev) =>
        prev.map((o) =>
          o.or_id === ordenCopia.or_id
            ? {
                ...o,
                estado: 3 as EstadoOR,
                fecha_fin: fechaFin,
                Linea_Tarea: o.Linea_Tarea?.map((lt) =>
                  lt.LINTAR_estado !== 3 ? { ...lt, LINTAR_estado: 4 as EstadoLineaTarea } : lt
                ),
              }
            : o,
        ),
      );
      setOrAInhabilitar(null);

      mostrarNotificacion(
        `Se canceló la orden #${ordenCopia.or_id} con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarOR(ordenCopia),
        }
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error al inhabilitar la orden.";
      console.error(msg);
      mostrarNotificacion(msg, "error");
      setOrAInhabilitar(null);
    } finally {
      setEstaInhabilitando(false);
    }
  };

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>

          <BarraFiltros
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por nombre de equipo o número de OR..."
            alHacerClicFiltrar={() => setModalFiltrosAbierto((prev) => !prev)}
            tooltipFiltrar="Filtrar órdenes de reparación"
            cantidadFiltrosAplicados={contarFiltros(gruposFiltros, valoresFiltros)}
            estaFiltrosAbierto={modalFiltrosAbierto}
            opcionesOrden={OPCIONES_ORDEN_OR}
            ordenActivo={criterioOrden}
            alCambiarOrden={setCriterioOrden}
            tooltipOrdenar="Ordenar órdenes"
          />

          <ModalFiltros
            estaAbierto={modalFiltrosAbierto}
            grupos={gruposFiltros}
            valores={valoresFiltros}
            valoresIniciales={filtrosInicialesOR}
            alCerrar={() => setModalFiltrosAbierto(false)}
            alAplicar={setValoresFiltros}
            opcionesOrden={OPCIONES_ORDEN_OR}
            ordenActivo={criterioOrden}
            ordenInicial={OPCIONES_ORDEN_OR[0]?.id}
            alCambiarOrden={setCriterioOrden}
          />

          {/* Renderizado de lista de Tarjetas en lugar de Tabla */}
          {estaCargando ? (
            <div className={estilosTabla.contenedorCargaGlobal} style={{ minHeight: "400px" }}>
              <div className={estilosTabla.contenedorCarga}>
                <CuboAnimado modo="cargando" size={48} />
                <p className={estilosTabla.textoCarga}>Cargando órdenes...</p>
              </div>
            </div>
          ) : mensajeError ? (
            <div className={estilosTabla.contenedorError} style={{ margin: "2rem auto", maxWidth: "400px" }}>
              <AlertCircle size={36} className={estilosTabla.iconoError} />
              <p className={estilosTabla.textoError}>Error al cargar la información</p>
              <span className={estilosTabla.descripcionError}>{mensajeError}</span>
              <button
                type="button"
                className={estilosTabla.botonReintentar}
                onClick={() => cargarDatos(false)}
              >
                <RefreshCw size={15} />
                <span>Reintentar conexión</span>
              </button>
            </div>
          ) : ordenesFiltradas.length > 0 ? (
            <div className={estilos.listaTarjetas}>
              {ordenesFiltradas.map((orden) => (
                <TarjetaOR
                  key={orden.or_id}
                  orden={orden}
                  tarjetaInactiva={orden.activo === false}
                  alEliminar={(o) => solicitarCancelarOR(o)}
                  alEditar={(o) => abrirEdicion(o)}
                  alHacerClic={(o) => setOrdenSeleccionada(o)}
                />
              ))}
            </div>
          ) : (
            <div className={estilosTabla.contenedorEstadoVacio} style={{ minHeight: "400px", justifyContent: "center" }}>
              <div className={estilosTabla.iconoVacio}>
                <Wrench size={32} />
              </div>
              <p className={estilosTabla.textoEstadoVacio}>No se encontraron órdenes de reparación</p>
              <span className={estilosTabla.subtextoEstadoVacio}>Podés generar una nueva orden de reparación seleccionando tickets en la vista de Tickets.</span>
            </div>
          )}
      </div>

      {/* Modal para creación de orden de reparación */}
      <FormularioOR
        estaAbierto={modalCrearAbierto}
        alCerrar={() => setModalCrearAbierto(false)}
        alGuardar={manejarGuardarOR}
        estaGuardando={estaGuardando}
        equipos={listaEquipos.filter((eq) => !idsEquiposConORCorrectivaActiva.has(eq.id))}
        tecnicos={listaTecnicos}
        empresasExternas={listaEmpresas}
        tareasGenericas={listaTareasGenericas}
        fallasGenericas={listaFallasGenericas}
      />

      {/* HU-49 / HU-53: editor de OR. Para preventivos: solo asignación de tareas con campos bloqueados. */}
      <FormularioOR
        estaAbierto={modalEditarAbierto}
        alCerrar={() => {
          if (!estaGuardandoEdicion) {
            setModalEditarAbierto(false);
            setOrdenAEditar(null);
            setLineasAEditar([]);
            setFallasAEditar([]);
          }
        }}
        alGuardar={manejarGuardarEdicion}
        estaGuardando={estaGuardandoEdicion}
        equipos={listaEquipos.filter(
          (eq) => !idsEquiposConORCorrectivaActiva.has(eq.id) || String(eq.id) === String(ordenAEditar?.eqp_id)
        )}
        tecnicos={listaTecnicos}
        empresasExternas={listaEmpresas}
        tareasGenericas={listaTareasGenericas}
        fallasGenericas={listaFallasGenericas}
        fallasIniciales={fallasAEditar}
        esEdicion
        ordenId={ordenAEditar?.or_id}
        esPreventivo={Boolean(ordenAEditar?.plmn_id)}
        planId={ordenAEditar?.plmn_id ? String(ordenAEditar.plmn_id) : undefined}
        equipoBloqueado={equipoBloqueadoEdicion || Boolean(ordenAEditar?.plmn_id)}
        lineasIniciales={lineasAEditar}
        valoresIniciales={
          ordenAEditar
            ? {
                eqp_id: String(ordenAEditar.eqp_id),
                eqp_nombre: ordenAEditar.eqp_nombre,
                descripcion: ordenAEditar.descripcion,
                prioridad: ordenAEditar.prioridad,
                fallas: fallasAEditar,
                tareas: [],
              }
            : null
        }
      />

      {/* Modal / Pop-up para ver el detalle de la orden seleccionada */}
      <ModalTareasOR
        estaAbierto={ordenSeleccionada !== null}
        alCerrar={() => setOrdenSeleccionada(null)}
        orden={ordenSeleccionada}
        tecnicos={listaTecnicos}
        tareasGenericas={listaTareasGenericas}
        alEditarOrden={(ord) => {
          setOrdenSeleccionada(null);
          abrirEdicion(ord);
        }}
        alCancelarOrden={(ord) => {
          setOrdenSeleccionada(null);
          solicitarCancelarOR(ord);
        }}
        alActualizarOrden={(ordActualizada) => {
          if (ordActualizada) {
            setOrdenSeleccionada(ordActualizada);
          }
          cargarDatos(true);
        }}
        alActualizarTareas={() => cargarDatos(true)}
      />

      {/* Modal de confirmación para cancelar OR sin tickets */}
      <ModalConfirmacion
        estaAbierto={orAInhabilitar !== null}
        titulo="Cancelar orden de reparación"
        mensaje="¿Estás seguro de cancelar esta OR? Sus tickets asociados pasarán a Anulado y no se podrá volver a editar."
        textoConfirmar="Cancelar OR"
        textoCancelar="Volver"
        alConfirmar={confirmarInhabilitarOR}
        alCancelar={() => {
          if (!estaInhabilitando) setOrAInhabilitar(null);
        }}
        estaCargando={estaInhabilitando}
        variante="peligro"
      />

      {/* Modal de formulario de ticket en modo desestimación para cancelar OR con tickets */}
      <FormularioTicket
        estaAbierto={orParaDesestimar !== null && ticketsParaDesestimar.length > 0}
        alCerrar={() => {
          if (!estaInhabilitando) {
            setOrParaDesestimar(null);
            setTicketsParaDesestimar([]);
          }
        }}
        ticket={ticketsParaDesestimar[0] || null}
        tickets={ticketsParaDesestimar}
        modoDesestimacion={true}
        alConfirmarDesestimacion={confirmarCancelarConDesestimacion}
        estaGuardando={estaInhabilitando}
        titulo="Razón de desestimación"
        textoBotonConfirmar="Cancelar OR"
      />

    </>
  );
};

export default VistaOR;
