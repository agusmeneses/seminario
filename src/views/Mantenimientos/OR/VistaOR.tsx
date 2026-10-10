import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Wrench,
  RotateCcw,
  AlertCircle,
  RefreshCw,
  CalendarDays,
  ChevronRight,
  Monitor,
} from "lucide-react";
import { BarraFiltros } from "../../../components/BarraFiltros";
import { ModalConfirmacion } from "../../../components/ModalConfirmacion";
import { CuboAnimado } from "../../../components/CuboAnimado";
import { FormularioOR, EquipoOpcion, TecnicoOpcion, TareaGenericaOpcion, EmpresaExternaOpcion, LineaTareaInicial } from "./FormularioOR";
import { ModalTareasOR } from "./ModalTareasOR";
import { AccionesOR, TarjetaOR } from "./TarjetaOR";
import { useNotificacion } from "../../../context/ContextoNotificacion";
import { useAutenticacion } from "../../../context/ContextoAutenticacion";
import { supabaseCliente } from "../../../lib/supabaseCliente";
import { useFiltrosSesion } from "../../../lib/cacheFiltrosSesion";
import { ModalFiltros } from "../../../components/ModalFiltros";
import { Avatar, obtenerIniciales } from "../../../components/Avatar";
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
  GrupoORPreventiva,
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
    Tecnico?: { TEC_nya: string } | null;
    Empresa_Externa?: { EMPEX_nombre: string } | null;
  }[];
}

type ElementoListaOR =
  | { tipo: "orden"; orden: OR }
  | {
      tipo: "grupoPreventivo";
      clave: string;
      planId: string;
      fechaProgramada: string;
      descripcion: string;
      ordenesCompletas: OR[];
      totalOrdenes: number;
      ordenesCompletadas: number;
      fechaFin: string | null;
    };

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

  // Estados de carga y error
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  // Filtros de búsqueda
  const [terminoBusqueda, setTerminoBusqueda] = useFiltrosSesion<string>("filtro_or_busqueda", "");

  const filtrosInicialesOR = useMemo<ValoresFiltro>(() => ({
    estado: ["0", "2"], // Por defecto no muestra "Cerradas" ('1') ni "Canceladas" ('3')
  }), []);

  const [valoresFiltros, setValoresFiltros] = useFiltrosSesion<ValoresFiltro>("filtro_or_valores", {
    estado: ["0", "2"],
  });
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);

  // Control de modales y selección
  const [modalCrearAbierto, setModalCrearAbierto] = useState<boolean>(false);
  const [ordenSeleccionada, setOrdenSeleccionada] = useState<OR | null>(null);
  const [orAInhabilitar, setOrAInhabilitar] = useState<OR | null>(null);
  const [estaInhabilitando, setEstaInhabilitando] = useState<boolean>(false);
  const [grupoPreventivoSeleccionado, setGrupoPreventivoSeleccionado] = useState<GrupoORPreventiva | null>(null);

  // HU-49: edición de OR (el lápiz abre el formulario, el clic abre solo vista)
  const [modalEditarAbierto, setModalEditarAbierto] = useState<boolean>(false);
  const [ordenAEditar, setOrdenAEditar] = useState<OR | null>(null);
  const [lineasAEditar, setLineasAEditar] = useState<LineaTareaInicial[]>([]);
  const [equipoBloqueadoEdicion, setEquipoBloqueadoEdicion] = useState<boolean>(false);
  const [estaGuardandoEdicion, setEstaGuardandoEdicion] = useState<boolean>(false);

  // Cargar órdenes de reparación y datos auxiliares desde Supabase
  const cargarDatos = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [resOR, resEquipos, resTecnicos, resTareas, resEmpresas, resTiposEquipo] = await Promise.all([
        supabaseCliente
          .from("OR")
          .select("*, Admin(ADM_LEG, ADM_nya), Linea_Tarea(TAR_ID, LINTAR_estado, LINTAR_activo, TEC_LEG, EMPEX_CUIT, Tarea_Generica(TAR_nombre), Tecnico(TEC_nya), Empresa_Externa(EMPEX_nombre))")
          .order("OR_ID", { ascending: false }),
        supabaseCliente
          .from("Equipo")
          .select("EQP_ID, EQP_nombre, EQP_codigo, EQP_modelo, EQP_marca, TEQ_ID")
          .eq("EQP_activo", true)
          .order("EQP_nombre", { ascending: true }),
        supabaseCliente
          .from("Tecnico")
          .select("TEC_LEG, TEC_nya, EMP_CUIT, TEC_estaDisponible, Especialidades_Tecnicos(ESP_ID)")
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
        codigo: eq.EQP_codigo || null,
        modelo: eq.EQP_modelo,
        marca: eq.EQP_marca,
      }));
      setListaEquipos(equiposMapeados);

      // Mapa para lookup rápido de nombre de equipo
      const mapaEquipos = new Map<number, string>();
      equiposMapeados.forEach((eq) => mapaEquipos.set(eq.id, eq.nombre));

      // Mapa para lookup de tipo de equipo por equipo ID
      const mapaEquipoTipo = new Map<number, string>();
      ((resEquipos.data as (EquipoTabla & { TEQ_ID: number })[]) || [])
        .forEach((eq) => mapaEquipoTipo.set(eq.EQP_ID, mapaTiposEquipo.get(eq.TEQ_ID) || "Equipo"));

      // Mapear técnicos
      const tecnicosMapeados: TecnicoOpcion[] = (
        (resTecnicos.data as any[]) || []
      ).map((tec) => ({
        legajo: tec.TEC_LEG,
        nombre: tec.TEC_nya,
        cuitEmpresa: tec.EMP_CUIT,
        especialidades: tec.Especialidades_Tecnicos?.map((e: any) => e.ESP_ID) || [],
        estaDisponible: tec.TEC_estaDisponible,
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

      // Mapear empresas externas
      const empresasMapeadas: EmpresaExternaOpcion[] = (
        (resEmpresas.data as any[]) || []
      ).map((emp) => ({
        cuit: emp.EMPEX_CUIT,
        nombre: emp.EMPEX_nombre,
        especialidades: emp.Especialidades_EmpresaExterna?.map((e: any) => e.ESP_ID) || [],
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
          activo: registro.OR_activo ?? true,
          adm_leg: registro.ADM_LEG ? Number(registro.ADM_LEG) : null,
          admin_nya: adminObj?.ADM_nya || null,
          emp_cuit: registro.EMP_CUIT ? Number(registro.EMP_CUIT) : null,
          Admin: adminObj || null,
          Linea_Tarea: registro.Linea_Tarea || [],
        };
      });

      setListaOR(ordenesMapeadas);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Error inesperado al consultar la base de datos.";
      console.error(msg);
      setMensajeError(msg);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Si se navegó especificando una OR (desde modal de detalles de equipo), abrirla automáticamente
  useEffect(() => {
    const targetId = idORInicial || sessionStorage.getItem('prisma_or_abrir');
    if (targetId && !estaCargando && listaOR.length > 0) {
      const encontrada = listaOR.find(
        (o) => String(o.or_id) === String(targetId)
      );
      if (encontrada) {
        setOrdenSeleccionada(encontrada);
      }
      sessionStorage.removeItem('prisma_or_abrir');
      alLimpiarORInicial?.();
    }
  }, [idORInicial, estaCargando, listaOR, alLimpiarORInicial]);

  // Filtrado de órdenes según búsqueda
  const gruposFiltros = useMemo<GrupoFiltro[]>(
    () => [
      {
        id: "estado",
        etiqueta: "Estado",
        tipo: "select",
        opciones: [
          { valor: "0", etiqueta: "Abierta" },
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
    return listaOR.filter((orden) => {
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
  }, [listaOR, terminoBusqueda, valoresFiltros]);

  const elementosLista = useMemo<ElementoListaOR[]>(() => {
    const elementos: ElementoListaOR[] = [];
    const gruposPorOcurrencia = new Map<string, Extract<ElementoListaOR, { tipo: "grupoPreventivo" }>>();

    ordenesFiltradas.forEach((orden) => {
      if (!orden.plmn_id || !orden.fecha_programada) {
        elementos.push({ tipo: "orden", orden });
        return;
      }

      const clave = `${orden.plmn_id}-${orden.fecha_programada}`;
      const grupoExistente = gruposPorOcurrencia.get(clave);

      if (grupoExistente) {
        return;
      }

      const ordenesOcurrencia = listaOR.filter((ordenCompleta) =>
        ordenCompleta.plmn_id === orden.plmn_id &&
        ordenCompleta.fecha_programada === orden.fecha_programada
      );
      const ordenesCompletadas = ordenesOcurrencia.filter((ordenCompleta) => ordenCompleta.estado === 1);
      const fechaFin = ordenesCompletadas.length === ordenesOcurrencia.length
        ? ordenesCompletadas.reduce<string | null>((fechaMasReciente, ordenCompleta) => {
            if (!ordenCompleta.fecha_fin) return fechaMasReciente;
            if (!fechaMasReciente || ordenCompleta.fecha_fin > fechaMasReciente) return ordenCompleta.fecha_fin;
            return fechaMasReciente;
          }, null)
        : null;

      const grupo: Extract<ElementoListaOR, { tipo: "grupoPreventivo" }> = {
        tipo: "grupoPreventivo",
        clave,
        planId: orden.plmn_id,
        fechaProgramada: orden.fecha_programada,
        descripcion: orden.descripcion,
        ordenesCompletas: ordenesOcurrencia,
        totalOrdenes: ordenesOcurrencia.length,
        ordenesCompletadas: ordenesCompletadas.length,
        fechaFin,
      };
      gruposPorOcurrencia.set(clave, grupo);
      elementos.push(grupo);
    });

    return elementos;
  }, [listaOR, ordenesFiltradas]);

  const grupoPreventivoActualizado = useMemo<GrupoORPreventiva | null>(() => {
    if (!grupoPreventivoSeleccionado) return null;

    const ordenesPorId = new Map(listaOR.map((orden) => [orden.or_id, orden]));
    return {
      ...grupoPreventivoSeleccionado,
      ordenes: grupoPreventivoSeleccionado.ordenes.map(
        (orden) => ordenesPorId.get(orden.or_id) || orden,
      ),
    };
  }, [grupoPreventivoSeleccionado, listaOR]);

  const formatoFechaGrupo = (fecha: string) => {
    const [anio, mes, dia] = fecha.slice(0, 10).split("-");
    return `${dia}/${mes}/${anio.slice(-2)}`;
  };

  // Registrar nueva orden de reparación en Supabase
  const manejarGuardarOR = async (datos: TipoFormularioOR) => {
    setEstaGuardando(true);
    try {
      const legajoAdmin = usuario?.rol === "Administrador" && usuario.legajo ? Number(usuario.legajo) : null;
      const cuitEmpresa = usuario?.cuitEmpresa ? Number(usuario.cuitEmpresa) : null;

      const nuevaOR = {
        EQUIPO_ID: Number(datos.eqp_id),
        OR_descripcion: datos.descripcion.trim(),
        OR_prioridad: Number(datos.prioridad) as PrioridadOR,
        OR_estado: 0 as EstadoOR, // 0: Abierta
        OR_fecha_alta: new Date().toISOString(),
        OR_fecha_fin: null,
        OR_activo: true,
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
            LINTAR_fecha_hr_ini_estimada: null,
            LINTAR_fecha_hr_fin_estimada: null,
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

  // HU-49: abrir el editor (solo Abierta o Suspendida; cerrada/cancelada no se tocan)
  const abrirEdicion = async (orden: OR) => {
    if (orden.estado === 1 || orden.estado === 3) {
      mostrarNotificacion('No se puede editar una orden cerrada o cancelada.', 'error');
      return;
    }
    try {
      const [resLineas, resTickets] = await Promise.all([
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
      ]);
      if (resLineas.error) throw new Error(resLineas.error.message);
      if (resTickets.error) throw new Error(resTickets.error.message);
      setLineasAEditar(
        ((resLineas.data as { LINTAR_NRO: string; TAR_ID: number; TEC_LEG: number | null; EMPEX_CUIT: number | null }[]) || []).map((l) => ({
          lintarNro: String(l.LINTAR_NRO),
          tar_id: String(l.TAR_ID),
          tec_leg: l.TEC_LEG !== null && l.TEC_LEG !== undefined ? String(l.TEC_LEG) : undefined,
          empex_cuit: l.EMPEX_CUIT !== null && l.EMPEX_CUIT !== undefined ? String(l.EMPEX_CUIT) : undefined,
        }))
      );
      setEquipoBloqueadoEdicion(((resTickets as unknown as { count: number | null }).count || 0) > 0);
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
      const actualizacion: { OR_descripcion: string; OR_prioridad: PrioridadOR; EQUIPO_ID?: number } = {
        OR_descripcion: datos.descripcion.trim(),
        OR_prioridad: Number(datos.prioridad) as PrioridadOR,
      };
      // El equipo solo cambia si la OR no tiene tickets vinculados
      if (!equipoBloqueadoEdicion && Number(datos.eqp_id) !== Number(ordenAEditar.eqp_id)) {
        actualizacion.EQUIPO_ID = Number(datos.eqp_id);
      }
      const { error: errOR } = await supabaseCliente.from('OR').update(actualizacion).eq('OR_ID', idOR);
      if (errOR) throw new Error(`Error al actualizar la orden: ${errOR.message}`);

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
        if (
          String(orig.tar_id) !== String(nuevoTar) ||
          (orig.tec_leg || null) !== (nuevoTec === null ? undefined : String(nuevoTec)) ||
          (orig.empex_cuit || null) !== (nuevoEmpex === null ? undefined : String(nuevoEmpex))
        ) {
          const { error } = await supabaseCliente
            .from('Linea_Tarea')
            .update({ TAR_ID: nuevoTar, TEC_LEG: nuevoTec, EMPEX_CUIT: nuevoEmpex })
            .eq('OR_ID', idOR)
            .eq('LINTAR_NRO', nro);
          if (error) throw new Error(`Error al actualizar tareas: ${error.message}`);
        }
      }

      // Inserta las líneas nuevas del editor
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

      // Da de baja lógica las líneas quitadas en el editor
      const quitadas = [...originales.keys()].filter((nro) => !recibidas.has(nro));
      if (quitadas.length > 0) {
        const { error } = await supabaseCliente
          .from('Linea_Tarea')
          .update({ LINTAR_activo: false })
          .eq('OR_ID', idOR)
          .in('LINTAR_NRO', quitadas);
        if (error) throw new Error(`Error al quitar tareas: ${error.message}`);
      }

      // Cierre automático del diagrama OR: sin tareas restantes se cierra sola (+ HU-44)
      let avisoCierre = '';
      const { data: restantes } = await supabaseCliente
        .from('Linea_Tarea')
        .select('LINTAR_estado')
        .eq('OR_ID', idOR)
        .eq('LINTAR_activo', true);
      const listaRestantes = ((restantes as { LINTAR_estado: number }[]) || []);
      if (listaRestantes.length > 0 && listaRestantes.every((l) => l.LINTAR_estado === 3) && ordenAEditar.estado === 0) {
        const fechaFin = new Date().toISOString();
        await supabaseCliente.from('OR').update({ OR_estado: 1, OR_fecha_fin: fechaFin }).eq('OR_ID', idOR);
        try {
          await propagarEstadoTicketsDeOR(idOR, Number(actualizacion.EQUIPO_ID ?? ordenAEditar.eqp_id), 1 as EstadoOR);
        } catch (errProp: unknown) {
          console.error(errProp instanceof Error ? errProp.message : 'No se pudo propagar a tickets.');
        }
        avisoCierre = ' La OR se cerró automáticamente (tareas completadas).';
      }

      await cargarDatos();
      setModalEditarAbierto(false);
      setOrdenAEditar(null);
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
      const { error } = await supabaseCliente
        .from("OR")
        .update({ OR_estado: ordenRecuperar.estado, OR_fecha_fin: ordenRecuperar.fecha_fin })
        .eq("OR_ID", Number(ordenRecuperar.or_id));

      if (error) throw new Error(error.message);

      setListaOR((previas) =>
        previas.map((item) =>
          item.or_id === ordenRecuperar.or_id
            ? { ...item, estado: ordenRecuperar.estado, fecha_fin: ordenRecuperar.fecha_fin }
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

  // Confirmar inhabilitación de la orden de reparación (pasa a Cancelada)
  const confirmarInhabilitarOR = async () => {
    if (!orAInhabilitar) return;

    const ordenCopia = { ...orAInhabilitar };
    setEstaInhabilitando(true);

    try {
      const fechaFin = new Date().toISOString();
      const { error } = await supabaseCliente
        .from("OR")
        .update({ OR_estado: 3, OR_fecha_fin: fechaFin })
        .eq("OR_ID", Number(ordenCopia.or_id));

      if (error) throw new Error(error.message);

      // Inhabilitar/suspender sus líneas de tarea asociadas
      await supabaseCliente
        .from("Linea_Tarea")
        .update({ LINTAR_estado: 2 })
        .eq("OR_ID", Number(ordenCopia.or_id));

      // Propagar a los tickets asociados (diagrama Ticket: Cerrada o Cancelada -> Resuelto)
      try {
        await propagarEstadoTicketsDeOR(Number(ordenCopia.or_id), Number(ordenCopia.eqp_id), 3 as EstadoOR);
      } catch (errProp: unknown) {
        console.error(errProp instanceof Error ? errProp.message : 'No se pudo actualizar tickets asociados.');
      }

      setListaOR((prev) =>
        prev.map((o) =>
          o.or_id === ordenCopia.or_id ? { ...o, estado: 3 as EstadoOR, fecha_fin: fechaFin } : o,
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
          />

          <ModalFiltros
            estaAbierto={modalFiltrosAbierto}
            grupos={gruposFiltros}
            valores={valoresFiltros}
            valoresIniciales={filtrosInicialesOR}
            alCerrar={() => setModalFiltrosAbierto(false)}
            alAplicar={setValoresFiltros}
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
                onClick={cargarDatos}
              >
                <RefreshCw size={15} />
                <span>Reintentar conexión</span>
              </button>
            </div>
          ) : elementosLista.length > 0 ? (
            <div className={estilos.listaTarjetas}>
              {elementosLista.map((elemento) => {
                if (elemento.tipo === "grupoPreventivo") {
                  const progresoOrdenes = elemento.totalOrdenes > 0
                    ? Math.round((elemento.ordenesCompletadas / elemento.totalOrdenes) * 100)
                    : 0;
                  const tecnicosDelPlan = new Map<number, string>();

                  elemento.ordenesCompletas.forEach((orden) => {
                    orden.Linea_Tarea?.filter((linea) => linea.LINTAR_activo && linea.TEC_LEG)
                      .forEach((linea) => {
                        const idTecnico = Number(linea.TEC_LEG);
                        if (!tecnicosDelPlan.has(idTecnico)) {
                          tecnicosDelPlan.set(
                            idTecnico,
                            linea.Tecnico?.TEC_nya || `Técnico #${idTecnico}`,
                          );
                        }
                      });
                  });
                  const tecnicosUnicos = Array.from(tecnicosDelPlan.entries());

                  return (
                    <section className={estilos.grupoPreventivo} key={elemento.clave}>
                      <div
                        className={estilos.botonGrupoPreventivo}
                      >
                        <span className={estilos.stubGrupoPreventivo} aria-hidden="true">
                          <span className={estilos.stubEtiquetaGrupo}>PLAN PREVENTIVO</span>
                          <CalendarDays size={17} className={estilos.iconoStubGrupo} />
                          <span className={estilos.stubNumeroGrupo}>{elemento.totalOrdenes}</span>
                          <span className={estilos.stubContadorGrupo}>EQUIPOS</span>
                        </span>
                        <span className={estilos.perforacionGrupoPreventivo} aria-hidden="true" />
                        <span className={estilos.cuerpoGrupoPreventivo}>
                          <span className={estilos.cabeceraGrupoPreventivo}>
                            <span className={estilos.infoGrupoPreventivo}>
                              <span className={estilos.tipoGrupoPreventivo}>
                                <Monitor size={12} /> {elemento.ordenesCompletas[0]?.eqp_tipo_nombre.toUpperCase() || "EQUIPO"}
                              </span>
                              <span className={estilos.tituloGrupoPreventivo}>
                                Plan #{elemento.planId} · {elemento.descripcion}
                              </span>
                            </span>
                            <button
                              type="button"
                              className={estilos.accionGrupoPreventivo}
                              onClick={() => setGrupoPreventivoSeleccionado({
                                plan_id: elemento.planId,
                                eqp_tipo_nombre: elemento.ordenesCompletas[0]?.eqp_tipo_nombre || "Equipo",
                                descripcion: elemento.descripcion,
                                fecha_programada: elemento.fechaProgramada,
                                ordenes: elemento.ordenesCompletas,
                              })}
                            >
                              Ver órdenes <ChevronRight size={15} />
                            </button>
                          </span>
                          <span className={estilos.detallesGrupoPreventivo}>
                            <span className={estilos.bloqueDetalleGrupo}>
                              <span className={estilos.etiquetaDetalleGrupo}>EQUIPOS</span>
                              <span className={estilos.valorDetalleGrupo}>{elemento.totalOrdenes}</span>
                            </span>
                            <span className={estilos.bloqueDetalleGrupo}>
                              <span className={estilos.etiquetaDetalleGrupo}>PROGRAMADA</span>
                              <span className={estilos.valorDetalleGrupo}>{formatoFechaGrupo(elemento.fechaProgramada)}</span>
                            </span>
                            <span className={estilos.bloqueDetalleGrupo}>
                              <span className={estilos.etiquetaDetalleGrupo}>FIN</span>
                              <span className={`${estilos.valorDetalleGrupo} ${elemento.fechaFin ? "" : estilos.finGrupoEnCurso}`}>
                                {elemento.fechaFin ? formatoFechaGrupo(elemento.fechaFin) : "En curso"}
                              </span>
                            </span>
                            <span className={estilos.progresoYTecnicosGrupo}>
                              <span className={estilos.progresoOrdenesGrupo}>
                                <span className={estilos.cabeceraProgresoGrupo}>
                                  <span>ÓRDENES COMPLETADAS</span>
                                  <span>{elemento.ordenesCompletadas}/{elemento.totalOrdenes}</span>
                                </span>
                                <progress
                                  className={estilos.progresoNativoGrupo}
                                  value={progresoOrdenes}
                                  max={100}
                                  aria-label={`Progreso de órdenes completadas: ${elemento.ordenesCompletadas} de ${elemento.totalOrdenes}`}
                                />
                              </span>
                              {tecnicosUnicos.length > 0 && (
                                <span className={estilos.avatarListGrupo} aria-label="Técnicos asignados al plan">
                                  {tecnicosUnicos.map(([idTecnico, nombre]) => (
                                    <span
                                      key={idTecnico}
                                      className={estilos.avatarWrapperGrupo}
                                    >
                                      <Avatar
                                        initials={obtenerIniciales(nombre)}
                                        size={28}
                                        tipo="tecnico"
                                        title={nombre}
                                      />
                                    </span>
                                  ))}
                                </span>
                              )}
                            </span>
                          </span>
                        </span>
                      </div>
                      <div className={estilos.accionesGrupoPreventivo}>
                        <AccionesOR
                          editarDisponible={false}
                          inhabilitarDisponible={false}
                          tituloEditar="La edición de órdenes no está disponible por ahora"
                          tituloInhabilitar="La inhabilitación de órdenes no está disponible por ahora"
                        />
                      </div>
                    </section>
                  );
                }

                const { orden } = elemento;
                return (
                  <TarjetaOR
                    key={orden.or_id}
                    orden={orden}
                    tarjetaInactiva={orden.activo === false}
                    alEliminar={(o) => setOrAInhabilitar(o)}
                    alEditar={(o) => abrirEdicion(o)}
                    alHacerClic={(o) => setOrdenSeleccionada(o)}
                  />
                );
              })}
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
        equipos={listaEquipos}
        tecnicos={listaTecnicos}
        empresasExternas={listaEmpresas}
        tareasGenericas={listaTareasGenericas}
      />

      {/* HU-49: editor de OR (lápiz). El detalle es solo vista. */}
      <FormularioOR
        estaAbierto={modalEditarAbierto}
        alCerrar={() => {
          if (!estaGuardandoEdicion) {
            setModalEditarAbierto(false);
            setOrdenAEditar(null);
          }
        }}
        alGuardar={manejarGuardarEdicion}
        estaGuardando={estaGuardandoEdicion}
        equipos={listaEquipos}
        tecnicos={listaTecnicos}
        empresasExternas={listaEmpresas}
        tareasGenericas={listaTareasGenericas}
        esEdicion
        equipoBloqueado={equipoBloqueadoEdicion}
        lineasIniciales={lineasAEditar}
        valoresIniciales={
          ordenAEditar
            ? {
                eqp_id: String(ordenAEditar.eqp_id),
                eqp_nombre: ordenAEditar.eqp_nombre,
                descripcion: ordenAEditar.descripcion,
                prioridad: ordenAEditar.prioridad,
                tareas: [],
              }
            : null
        }
      />

      {/* Modal / Pop-up para ver el detalle de la orden seleccionada (solo vista) */}
      <ModalTareasOR
        estaAbierto={ordenSeleccionada !== null || grupoPreventivoSeleccionado !== null}
        alCerrar={() => {
          if (ordenSeleccionada && grupoPreventivoSeleccionado) {
            setOrdenSeleccionada(null);
          } else {
            setOrdenSeleccionada(null);
            setGrupoPreventivoSeleccionado(null);
          }
        }}
        alSeleccionarOrden={setOrdenSeleccionada}
        orden={ordenSeleccionada}
        grupoPreventivo={grupoPreventivoActualizado}
        tecnicos={listaTecnicos}
        tareasGenericas={listaTareasGenericas}
        alCancelarOrden={(ord) => {
          setOrdenSeleccionada(null);
          setOrAInhabilitar(ord);
        }}
      />

      {/* Modal de confirmación para cancelar OR */}
      <ModalConfirmacion
        estaAbierto={orAInhabilitar !== null}
        titulo="Cancelar orden de reparación"
        mensaje="¿Estás seguro de cancelar esta OR? Sus tickets asociados pasarán a Resuelto y no se podrá volver a editar."
        textoConfirmar="Cancelar OR"
        textoCancelar="Volver"
        alConfirmar={confirmarInhabilitarOR}
        alCancelar={() => {
          if (!estaInhabilitando) setOrAInhabilitar(null);
        }}
        estaCargando={estaInhabilitando}
        variante="peligro"
      />

    </>
  );
};

export default VistaOR;
