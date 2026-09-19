import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, Wrench } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { BarraFiltros } from "../../components/BarraFiltros";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import {
  ORTabla,
  EquipoTabla,
  TecnicoTabla,
  TareaGenericaTabla,
} from "../../types/database";
import {
  OR,
  FormularioOR as TipoFormularioOR,
  EstadoOR,
  PrioridadOR,
  EstadoLineaTarea,
  MAPA_ESTADO_OR,
  MAPA_PRIORIDAD_OR,
} from "../../types/or";
import { FormularioOR, EquipoOpcion, TecnicoOpcion, TareaGenericaOpcion } from "./FormularioOR";
import { ModalTareasOR } from "./ModalTareasOR";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import estilos from "./VistaOR.module.css";

// Función auxiliar para formatear fechas ISO a formato local legible
const formatearFecha = (fechaStr: string | null): string => {
  if (!fechaStr) return "-";
  try {
    const fecha = new Date(fechaStr);
    if (isNaN(fecha.getTime())) return fechaStr;
    return fecha.toLocaleDateString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return fechaStr;
  }
};

export const VistaOR: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();

  // Estados de datos principales
  const [listaOR, setListaOR] = useState<OR[]>([]);
  const [listaEquipos, setListaEquipos] = useState<EquipoOpcion[]>([]);
  const [listaTecnicos, setListaTecnicos] = useState<TecnicoOpcion[]>([]);
  const [listaTareasGenericas, setListaTareasGenericas] = useState<TareaGenericaOpcion[]>([]);

  // Estados de carga y error
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  // Filtros de búsqueda
  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  // Control de modales y selección
  const [modalCrearAbierto, setModalCrearAbierto] = useState<boolean>(false);
  const [ordenSeleccionada, setOrdenSeleccionada] = useState<OR | null>(null);
  const [orAInhabilitar, setOrAInhabilitar] = useState<OR | null>(null);
  const [estaInhabilitando, setEstaInhabilitando] = useState<boolean>(false);

  // Cargar órdenes de reparación y datos auxiliares desde Supabase
  const cargarDatos = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [resOR, resEquipos, resTecnicos, resTareas] = await Promise.all([
        supabaseCliente
          .from("OR")
          .select("*")
          .eq("OR_activo", true)
          .order("OR_ID", { ascending: false }),
        supabaseCliente
          .from("Equipo")
          .select("EQP_ID, EQP_nombre, EQP_modelo, EQP_marca")
          .eq("EQP_activo", true)
          .order("EQP_nombre", { ascending: true }),
        supabaseCliente
          .from("Tecnico")
          .select("TEC_LEG, TEC_nya, EMP_CUIT")
          .eq("TEC_activo", true)
          .order("TEC_nya", { ascending: true }),
        supabaseCliente
          .from("Tarea_Generica")
          .select("TAR_ID, TAR_nombre")
          .eq("TAR_activo", true)
          .order("TAR_nombre", { ascending: true }),
      ]);

      if (resOR.error) {
        throw new Error(`Error en tabla OR: ${resOR.error.message}`);
      }
      if (resEquipos.error) {
        throw new Error(`Error en tabla Equipo: ${resEquipos.error.message}`);
      }

      // Mapear equipos auxiliares
      const equiposMapeados: EquipoOpcion[] = (
        (resEquipos.data as EquipoTabla[]) || []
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

      // Mapear técnicos
      const tecnicosMapeados: TecnicoOpcion[] = (
        (resTecnicos.data as (TecnicoTabla & { EMP_CUIT: number })[]) || []
      ).map((tec) => ({
        legajo: tec.TEC_LEG,
        nombre: tec.TEC_nya,
        cuitEmpresa: tec.EMP_CUIT,
      }));
      setListaTecnicos(tecnicosMapeados);

      // Mapear tareas genéricas
      const tareasMapeadas: TareaGenericaOpcion[] = (
        (resTareas.data as TareaGenericaTabla[]) || []
      ).map((tar) => ({
        id: tar.TAR_ID,
        nombre: tar.TAR_nombre,
      }));
      setListaTareasGenericas(tareasMapeadas);

      // Mapear órdenes de reparación al tipo frontend OR
      const ordenesMapeadas: OR[] = (
        (resOR.data as ORTabla[]) || []
      ).map((registro) => ({
        or_id: String(registro.OR_ID),
        plmn_id: registro.PLMNTPR_ID ? String(registro.PLMNTPR_ID) : "",
        eqp_id: String(registro.EQUIPO_ID),
        eqp_nombre: mapaEquipos.get(registro.EQUIPO_ID) || `Equipo #${registro.EQUIPO_ID}`,
        descripcion: registro.OR_descripcion || "",
        estado: (registro.OR_estado ?? 0) as EstadoOR,
        prioridad: (registro.OR_prioridad ?? 1) as PrioridadOR,
        fecha_alta: registro.OR_fecha_alta || "",
        fecha_fin: registro.OR_fecha_fin || null,
        activo: registro.OR_activo ?? true,
      }));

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

  // Filtrado de órdenes según búsqueda
  const ordenesFiltradas = useMemo(() => {
    return listaOR.filter((orden) =>
      coincideBusqueda(
        [
          orden.or_id,
          orden.eqp_nombre,
          orden.descripcion,
          orden.plmn_id,
        ],
        terminoBusqueda
      )
    );
  }, [listaOR, terminoBusqueda]);

  // Registrar nueva orden de reparación en Supabase
  const manejarGuardarOR = async (datos: TipoFormularioOR) => {
    setEstaGuardando(true);
    try {
      const nuevaOR = {
        EQUIPO_ID: Number(datos.eqp_id),
        OR_descripcion: datos.descripcion.trim(),
        OR_prioridad: Number(datos.prioridad) as PrioridadOR,
        OR_estado: 0 as EstadoOR, // 0: Abierta
        OR_fecha_alta: new Date().toISOString(),
        OR_fecha_fin: null,
        OR_activo: true,
        PLMNTPR_ID: null,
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
        const lineas = datos.tareas.map((tarea) => {
          const tecEncontrado = listaTecnicos.find(
            (t) => String(t.legajo) === String(tarea.tec_leg)
          );
          return {
            OR_ID: idNuevaOrden,
            TAR_ID: Number(tarea.tar_id),
            TEC_LEG: Number(tarea.tec_leg),
            EMP_CUIT: tecEncontrado?.cuitEmpresa || 20429945284,
            LINTAR_fecha_hr_ini_estimada: tarea.fecha_ini_estimada
              ? new Date(tarea.fecha_ini_estimada).toISOString()
              : null,
            LINTAR_fecha_hr_fin_estimada: tarea.fecha_fin_estimada
              ? new Date(tarea.fecha_fin_estimada).toISOString()
              : null,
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

  // Restaurar orden inhabilitada (deshacer cambios)
  const restaurarOR = async (ordenRecuperar: OR) => {
    try {
      const { error } = await supabaseCliente
        .from("OR")
        .update({ OR_activo: true })
        .eq("OR_ID", Number(ordenRecuperar.or_id));

      if (error) throw new Error(error.message);

      setListaOR((previas) => {
        if (previas.some((item) => item.or_id === ordenRecuperar.or_id)) {
          return previas;
        }
        return [ordenRecuperar, ...previas].sort(
          (a, b) => Number(b.or_id) - Number(a.or_id)
        );
      });

      mostrarNotificacion(
        `Se recuperó la orden #${ordenRecuperar.or_id} con éxito`,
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

  // Confirmar inhabilitación lógica de la orden de reparación
  const confirmarInhabilitarOR = async () => {
    if (!orAInhabilitar) return;

    const ordenCopia = { ...orAInhabilitar };
    setEstaInhabilitando(true);

    try {
      const { error } = await supabaseCliente
        .from("OR")
        .update({ OR_activo: false })
        .eq("OR_ID", Number(ordenCopia.or_id));

      if (error) throw new Error(error.message);

      // Inhabilitar también sus líneas de tarea asociadas
      await supabaseCliente
        .from("Linea_Tarea")
        .update({ LINTAR_activo: false })
        .eq("OR_ID", Number(ordenCopia.or_id));

      setListaOR((prev) => prev.filter((o) => o.or_id !== ordenCopia.or_id));
      setOrAInhabilitar(null);

      mostrarNotificacion(
        `Se inhabilitó la orden #${ordenCopia.or_id} con éxito`,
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

  // Renderizadores visuales para celdas tipadas
  const renderizarBadgePrioridad = (prioridad: PrioridadOR) => {
    let clase = estilos.prioridadMedia;
    if (prioridad === 0) {
      clase = estilos.prioridadBaja;
    } else if (prioridad === 2) {
      clase = estilos.prioridadAlta;
    }

    const etiqueta = MAPA_PRIORIDAD_OR[prioridad] || "Media";

    return (
      <span className={`${estilos.badgePrioridad} ${clase}`}>
        {etiqueta}
      </span>
    );
  };

  const renderizarBadgeEstado = (estado: EstadoOR) => {
    let clase = estilos.estadoAbierta;
    if (estado === 1) {
      clase = estilos.estadoCerrada;
    } else if (estado === 2) {
      clase = estilos.estadoSuspendida;
    } else if (estado === 3) {
      clase = estilos.estadoCancelada;
    }

    const etiqueta = MAPA_ESTADO_OR[estado] || "Abierta";

    return (
      <span className={`${estilos.badgeEstado} ${clase}`}>
        {etiqueta}
      </span>
    );
  };

  // Definición de las columnas de la tabla conforme a la interfaz OR
  const columnasOR: ColumnaTabla<OR>[] = [
    {
      clave: "or_id",
      titulo: "ID",
      ancho: "60px",
    },
    {
      clave: "eqp_nombre",
      titulo: "Equipo",
      ancho: "170px",
      renderizar: (fila) => <strong>{fila.eqp_nombre}</strong>,
    },
    {
      clave: "descripcion",
      titulo: "Descripción",
      renderizar: (fila) => (
        <span className={estilos.descripcionTexto} title={fila.descripcion}>
          {fila.descripcion || "-"}
        </span>
      ),
    },
    {
      clave: "prioridad",
      titulo: "Prioridad",
      ancho: "115px",
      renderizar: (fila) => renderizarBadgePrioridad(fila.prioridad),
    },
    {
      clave: "estado",
      titulo: "Estado",
      ancho: "125px",
      renderizar: (fila) => renderizarBadgeEstado(fila.estado),
    },
    {
      clave: "plmn_id",
      titulo: "Plan Mtto.",
      ancho: "110px",
      renderizar: (fila) =>
        fila.plmn_id ? (
          <span>Plan #{fila.plmn_id}</span>
        ) : (
          <span className={estilos.textoSinPlan}>Correctivo</span>
        ),
    },
    {
      clave: "fecha_alta",
      titulo: "Fecha Alta",
      ancho: "115px",
      renderizar: (fila) => formatearFecha(fila.fecha_alta),
    },
    {
      clave: "fecha_fin",
      titulo: "Fecha Fin",
      ancho: "115px",
      renderizar: (fila) =>
        fila.fecha_fin ? (
          formatearFecha(fila.fecha_fin)
        ) : (
          <span className={estilos.textoEnCurso}>En curso</span>
        ),
    },
  ];

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera titulo="Órdenes de Reparación" />

          <BarraFiltros
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por ID, equipo o descripción..."
            alHacerClicAgregar={() => setModalCrearAbierto(true)}
          />

          <Tabla
            filas={ordenesFiltradas}
            obtenerIdFila={(fila) => fila.or_id}
            columnas={columnasOR}
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={cargarDatos}
            alEliminar={(orden) => setOrAInhabilitar(orden)}
            alHacerClicFila={(orden) => setOrdenSeleccionada(orden)}
            idFilaSeleccionada={ordenSeleccionada?.or_id}
            textoVacio="No se encontraron órdenes de reparación"
            subtextoVacio="Crea una nueva orden de reparación presionando el botón '+' en la barra superior."
            iconoVacio={<Wrench size={36} />}
          />
        </div>
      </main>

      {/* Modal para creación de orden de reparación */}
      <FormularioOR
        estaAbierto={modalCrearAbierto}
        alCerrar={() => setModalCrearAbierto(false)}
        alGuardar={manejarGuardarOR}
        estaGuardando={estaGuardando}
        equipos={listaEquipos}
        tecnicos={listaTecnicos}
        tareasGenericas={listaTareasGenericas}
      />

      {/* Modal / Pop-up para ver y agregar tareas de la orden seleccionada */}
      <ModalTareasOR
        estaAbierto={ordenSeleccionada !== null}
        alCerrar={() => setOrdenSeleccionada(null)}
        orden={ordenSeleccionada}
        tecnicos={listaTecnicos}
        tareasGenericas={listaTareasGenericas}
      />

      {/* Modal de confirmación para inhabilitar */}
      <ModalConfirmacion
        estaAbierto={orAInhabilitar !== null}
        titulo="Inhabilitar orden de reparación"
        mensaje={`¿Estás seguro de que deseas inhabilitar la orden de reparación #${orAInhabilitar?.or_id}? Esta acción ocultará la orden y sus líneas de tarea asociadas.`}
        textoConfirmar="Inhabilitar"
        textoCancelar="Cancelar"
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
