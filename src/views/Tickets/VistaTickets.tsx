import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Ticket as IconoTicket, RotateCcw, Wrench, ListChecks } from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { Tabla, ColumnaTabla } from '../../components/Tabla';
import { BarraFiltros } from '../../components/BarraFiltros';
import { BotonAccion } from '../../components/BotonAccion';
import { Modal } from '../../components/Modal';
import { ModalConfirmacion } from '../../components/ModalConfirmacion';
import estilosVista from './VistaTickets.module.css';
import estilosModal from '../../components/ModalFormulario.module.css';
import { useNotificacion } from '../../context/ContextoNotificacion';
import { useAutenticacion } from '../../context/ContextoAutenticacion';
import { supabaseCliente } from '../../lib/supabaseCliente';
import { coincideBusqueda } from '../../lib/utilsBusqueda';
import { FormularioTicket, EquipoOpcionTicket } from './FormularioTicket';
import { FormularioOR, EquipoOpcion, TecnicoOpcion, EmpresaExternaOpcion, TareaGenericaOpcion } from '../OR/FormularioOR';
import type { FormularioNuevoTicket, Ticket, EstadoTicket } from '../../types/ticket';
import { MAPA_ESTADO_TICKET } from '../../types/ticket';
import type { TicketTabla, LineaTicketTabla, EquipoTabla } from '../../types/database';
import type { FormularioOR as DatosFormularioOR, EstadoOR, PrioridadOR, EstadoLineaTarea } from '../../types/or';
import { vincularTicketsAOR } from '../../lib/propagacionTickets';

interface PropiedadesVistaTickets {
  modo: 'usuario' | 'admin';
}

const FILTROS = ['Todos', 'Abierta', 'En curso', 'Resueltos', 'Anulados'];

function estadoAFiltro(estado: EstadoTicket): string {
  switch (estado) {
    case 0:
      return 'Abierta';
    case 1:
      return 'En curso';
    case 2:
      return 'Resueltos';
    case 3:
      return 'Anulados';
    default:
      return 'Todos';
  }
}

export const VistaTickets: React.FC<PropiedadesVistaTickets> = ({ modo }) => {
  const { mostrarNotificacion } = useNotificacion();
  const { usuario } = useAutenticacion();

  const [listaTickets, setListaTickets] = useState<Ticket[]>([]);
  const [listaEquipos, setListaEquipos] = useState<EquipoOpcionTicket[]>([]);
  const [listaReporteros, setListaReporteros] = useState<{ legajo: number; nombre: string }[]>([]);
  const [mapaCuitReporteros, setMapaCuitReporteros] = useState<Map<number, number>>(new Map());
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [terminoBusqueda, setTerminoBusqueda] = useState<string>('');
  const [filtroActivo, setFiltroActivo] = useState<string>('Todos');

  const [modalCrearAbierto, setModalCrearAbierto] = useState<boolean>(false);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [ticketDetalle, setTicketDetalle] = useState<Ticket | null>(null);
  const [ticketAAnular, setTicketAAnular] = useState<Ticket | null>(null);
  const [estaAnulando, setEstaAnulando] = useState<boolean>(false);

  // Selección múltiple solo en modo admin para crear OR (se activa con el botón especial)
  const [idsSeleccionados, setIdsSeleccionados] = useState<Set<number>>(new Set());
  const [modoSeleccion, setModoSeleccion] = useState<boolean>(false);
  const [ticketsParaOR, setTicketsParaOR] = useState<Ticket[]>([]);
  const [modalORAbierto, setModalORAbierto] = useState<boolean>(false);
  const [estaCreandoOR, setEstaCreandoOR] = useState<boolean>(false);
  const [equiposOR, setEquiposOR] = useState<EquipoOpcion[]>([]);
  const [tecnicosOR, setTecnicosOR] = useState<TecnicoOpcion[]>([]);
  const [empresasOR, setEmpresasOR] = useState<EmpresaExternaOpcion[]>([]);
  const [tareasOR, setTareasOR] = useState<TareaGenericaOpcion[]>([]);

  const esAdmin = modo === 'admin';

  const cargarTickets = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);
    try {
      let consulta = supabaseCliente
        .from('Ticket')
        .select('*, Linea_Ticket(LT_nro_linea, LT_fechaHora, LT_descripcion, LT_activo)')
        .eq('TCK_activo', true)
        .order('TCK_ID', { ascending: false });

      // Usuario solo ve los suyos; admin ve todos
      if (!esAdmin && usuario?.legajo !== undefined) {
        consulta = consulta.eq('USRAUT_LEG', Number(usuario.legajo));
      }

      const [resTickets, resEquipos, resUsuarios] = await Promise.all([
        consulta,
        supabaseCliente.from('Equipo').select('EQP_ID, EQP_nombre').eq('EQP_activo', true),
        supabaseCliente.from('Usuario_Autorizado').select('USRAUT_LEG, USRAUT_nya, EMP_CUIT'),
      ]);

      if (resTickets.error) throw new Error(resTickets.error.message);

      const mapaEquipos = new Map<number, string>();
      ((resEquipos.data as EquipoTabla[]) || []).forEach((eq) => mapaEquipos.set(eq.EQP_ID, eq.EQP_nombre));
      setListaEquipos(
        ((resEquipos.data as EquipoTabla[]) || []).map((eq) => ({ id: eq.EQP_ID, nombre: eq.EQP_nombre }))
      );

      const mapaUsuarios = new Map<number, string>();
      const mapaCuitUsuarios = new Map<number, number>();
      ((resUsuarios.data as { USRAUT_LEG: number; USRAUT_nya: string; EMP_CUIT: number }[]) || []).forEach((u) => {
        mapaUsuarios.set(u.USRAUT_LEG, u.USRAUT_nya);
        mapaCuitUsuarios.set(u.USRAUT_LEG, u.EMP_CUIT);
      });
      setMapaCuitReporteros(mapaCuitUsuarios);
      setListaReporteros(
        ((resUsuarios.data as { USRAUT_LEG: number; USRAUT_nya: string }[]) || []).map((u) => ({
          legajo: u.USRAUT_LEG,
          nombre: u.USRAUT_nya,
        }))
      );

      const mapeados: Ticket[] = ((resTickets.data as (TicketTabla & { Linea_Ticket: LineaTicketTabla[] })[]) || []).map(
        (reg) => ({
          id: reg.TCK_ID,
          eqpId: reg.EQP_ID,
          eqpNombre: mapaEquipos.get(reg.EQP_ID) || `Equipo #${reg.EQP_ID}`,
          usrautLeg: reg.USRAUT_LEG,
          usrautNombre: mapaUsuarios.get(reg.USRAUT_LEG) || `Legajo ${reg.USRAUT_LEG}`,
          empCuit: reg.EMP_CUIT,
          fechaCreado: reg.TCK_fecha_Hora_creado,
          estado: reg.TCK_estado as EstadoTicket,
          activo: reg.TCK_activo,
          orId: (reg as TicketTabla).OR_ID ?? null,
          lineas: (reg.Linea_Ticket || [])
            .filter((l) => l.LT_activo)
            .map((l) => ({
              nroLinea: l.LT_nro_linea,
              tckId: l.TCK_ID,
              descripcion: l.LT_descripcion,
              fechaHora: l.LT_fechaHora,
              activo: l.LT_activo,
            })),
        })
      );
      setListaTickets(mapeados);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al cargar tickets.';
      console.error(msg);
      setMensajeError(msg);
    } finally {
      setEstaCargando(false);
    }
  }, [esAdmin, usuario?.legajo]);

  useEffect(() => {
    cargarTickets();
  }, [cargarTickets]);

  const ticketsFiltrados = useMemo(() => {
    return listaTickets.filter((t) => {
      if (filtroActivo !== 'Todos' && estadoAFiltro(t.estado) !== filtroActivo) return false;
      return coincideBusqueda(
        [t.id, t.eqpNombre, t.usrautNombre, MAPA_ESTADO_TICKET[t.estado], t.orId ?? '', ...t.lineas.map((l) => l.descripcion)],
        terminoBusqueda
      );
    });
  }, [listaTickets, filtroActivo, terminoBusqueda]);

  // HU-42: crean tickets el Usuario autorizado (con su legajo) y el Admin
  // (eligiendo el usuario autorizado por el que reporta, porque USRAUT_LEG es FK
  // a Usuario_Autorizado y el legajo de Admin no existe ahí: devolvía 409).
  const puedeCrearTicket = usuario?.rol === 'Administrador' || usuario?.rol === 'Usuario autorizado';

  // HU-42: registrar ticket con líneas
  const manejarGuardarTicket = async (datos: FormularioNuevoTicket) => {
    if (!usuario) {
      mostrarNotificacion('No hay usuario autenticado.', 'error');
      return;
    }
    if (usuario.rol !== 'Administrador' && usuario.rol !== 'Usuario autorizado') {
      mostrarNotificacion('Solo un Usuario autorizado o un Administrador puede registrar tickets.', 'error');
      return;
    }
    const esAdminCreador = usuario.rol === 'Administrador';
    if (esAdminCreador && !datos.usrautLeg) {
      mostrarNotificacion('Selecciona el usuario autorizado que reporta.', 'error');
      return;
    }
    setEstaGuardando(true);
    try {
      const legajoReportero = esAdminCreador ? Number(datos.usrautLeg) : Number(usuario.legajo);
      const cuitReportero = esAdminCreador
        ? (mapaCuitReporteros.get(legajoReportero) ?? usuario.cuitEmpresa)
        : usuario.cuitEmpresa;
      const nuevoTicket = {
        USRAUT_LEG: legajoReportero,
        EQP_ID: Number(datos.eqpId),
        EMP_CUIT: cuitReportero,
        TCK_fecha_Hora_creado: new Date().toISOString(),
        TCK_estado: 0,
        TCK_activo: true,
      };
      const { data: creado, error: errTicket } = await supabaseCliente.from('Ticket').insert([nuevoTicket]).select();
      if (errTicket) {
        console.error('Error al registrar ticket:', errTicket);
        const detalle = errTicket.message || '';
        if (errTicket.code === '23503' || detalle.includes('foreign key') || detalle.includes('Ticket')) {
          throw new Error(
            `El legajo ${nuevoTicket.USRAUT_LEG} no existe en Usuario_Autorizado o el equipo/empresa no es válido.`
          );
        }
        throw new Error(`Error al registrar ticket: ${detalle}`);
      }
      if (!creado || creado.length === 0) throw new Error('No se pudo confirmar el ticket.');

      const idNuevo = (creado[0] as TicketTabla).TCK_ID;
      const lineas = datos.lineas.map((l) => ({
        TCK_ID: idNuevo,
        LT_descripcion: l.descripcion.trim(),
        LT_activo: true,
      }));
      const { error: errLineas } = await supabaseCliente.from('Linea_Ticket').insert(lineas);
      if (errLineas) {
        // Revierte cabecera huérfana para no dejar basura
        await supabaseCliente.from('Ticket').delete().eq('TCK_ID', idNuevo);
        throw new Error(`Error al guardar el detalle: ${errLineas.message}`);
      }
      await cargarTickets();
      setModalCrearAbierto(false);
      mostrarNotificacion(`Se registró el ticket #${idNuevo} con éxito`, 'exito');
    } catch (err: unknown) {
      mostrarNotificacion(err instanceof Error ? err.message : 'Error al guardar.', 'error');
    } finally {
      setEstaGuardando(false);
    }
  };

  const confirmarAnular = async () => {
    if (!ticketAAnular) return;
    // Diagrama: solo se anula desde Abierta (no se detectan fallas). En curso ya tiene OR.
    if (ticketAAnular.estado !== 0) {
      mostrarNotificacion('Solo se puede anular un ticket en Abierta sin OR.', 'error');
      setTicketAAnular(null);
      return;
    }
    setEstaAnulando(true);
    try {
      const { error } = await supabaseCliente
        .from('Ticket')
        .update({ TCK_estado: 3 })
        .eq('TCK_ID', ticketAAnular.id);
      if (error) throw new Error(error.message);
      setListaTickets((prev) => prev.map((t) => (t.id === ticketAAnular.id ? { ...t, estado: 3 as EstadoTicket } : t)));
      setTicketAAnular(null);
      mostrarNotificacion(`Se anuló el ticket #${ticketAAnular.id}`, 'exito', {
        textoBoton: 'Deshacer cambios',
        varianteBoton: 'cancelar',
        iconoBoton: <RotateCcw size={13} />,
        duracionMs: 10000,
        alHacerClicBoton: async () => {
          await supabaseCliente.from('Ticket').update({ TCK_estado: 0 }).eq('TCK_ID', ticketAAnular.id);
          cargarTickets();
        },
      });
    } catch (err: unknown) {
      mostrarNotificacion(err instanceof Error ? err.message : 'Error al anular.', 'error');
      setTicketAAnular(null);
    } finally {
      setEstaAnulando(false);
    }
  };

  const alternarSeleccion = (id: number) => {
    setIdsSeleccionados((prev) => {
      const copia = new Set(prev);
      if (copia.has(id)) copia.delete(id);
      else copia.add(id);
      return copia;
    });
  };

  const ticketsSeleccionados = useMemo(
    () => listaTickets.filter((t) => idsSeleccionados.has(t.id)),
    [listaTickets, idsSeleccionados]
  );

  const validarTicketsParaOR = (lista: Ticket[]): { ok: boolean; motivo: string } => {
    if (lista.length === 0) return { ok: false, motivo: 'Selecciona al menos un ticket.' };
    if (lista.some((t) => t.estado !== 0)) {
      return { ok: false, motivo: 'Solo tickets en Abierta y sin OR.' };
    }
    const equipos = new Set(lista.map((t) => t.eqpId));
    if (equipos.size > 1) {
      return { ok: false, motivo: 'Deben ser del mismo equipo.' };
    }
    return { ok: true, motivo: '' };
  };

  const puedeCrearOR = useMemo(
    () => validarTicketsParaOR(ticketsSeleccionados),
    [ticketsSeleccionados]
  );

  const salirModoSeleccion = () => {
    setIdsSeleccionados(new Set());
    setModoSeleccion(false);
  };

  const abrirCrearOR = async (lista: Ticket[] = ticketsSeleccionados) => {
    const validacion = validarTicketsParaOR(lista);
    if (!validacion.ok) {
      mostrarNotificacion(validacion.motivo, 'error');
      return;
    }
    // Carga auxiliares para FormularioOR (mismo patrón que VistaOR)
    try {
      const [resTec, resTar, resEmp] = await Promise.all([
        supabaseCliente.from('Tecnico').select('TEC_LEG, TEC_nya, EMP_CUIT, Especialidades_Tecnicos(ESP_ID)').eq('TEC_activo', true),
        supabaseCliente.from('Tarea_Generica').select('TAR_ID, TAR_nombre, ESP_ID').eq('TAR_activo', true),
        supabaseCliente.from('Empresa_Externa').select('EMPEX_CUIT, EMPEX_nombre, Especialidades_EmpresaExterna(ESP_ID)').eq('EMPEX_activo', true),
      ]);
      setEquiposOR(
        listaEquipos.map((e) => ({ id: e.id, nombre: e.nombre }))
      );
      setTecnicosOR(
        ((resTec.data as { TEC_LEG: number; TEC_nya: string; EMP_CUIT: number; Especialidades_Tecnicos?: { ESP_ID: number }[] }[]) || []).map(
          (t) => ({
            legajo: t.TEC_LEG,
            nombre: t.TEC_nya,
            cuitEmpresa: t.EMP_CUIT,
            especialidades: (t.Especialidades_Tecnicos || []).map((x) => x.ESP_ID),
          })
        )
      );
      setTareasOR(
        ((resTar.data as { TAR_ID: number; TAR_nombre: string; ESP_ID: number }[]) || []).map((t) => ({
          id: t.TAR_ID,
          nombre: t.TAR_nombre,
          especialidadId: t.ESP_ID,
        }))
      );
      setEmpresasOR(
        ((resEmp.data as { EMPEX_CUIT: number; EMPEX_nombre: string; Especialidades_EmpresaExterna?: { ESP_ID: number }[] }[]) || []).map(
          (e) => ({
            cuit: e.EMPEX_CUIT,
            nombre: e.EMPEX_nombre,
            especialidades: (e.Especialidades_EmpresaExterna || []).map((x) => x.ESP_ID),
          })
        )
      );
      setTicketsParaOR(lista);
      setModalORAbierto(true);
    } catch (err: unknown) {
      mostrarNotificacion(err instanceof Error ? err.message : 'Error al preparar OR.', 'error');
    }
  };

  // Desde el detalle: crea la OR solo con ese ticket
  const crearORdesdeDetalle = (ticket: Ticket) => {
    setTicketDetalle(null);
    abrirCrearOR([ticket]);
  };

  // Crea la OR y vincula los tickets (N tickets -> 1 OR) + los pasa a En curso (HU-44 parcial)
  const manejarGuardarORdesdeTickets = async (datos: DatosFormularioOR) => {
    const equipoId = ticketsParaOR[0]?.eqpId;
    if (!equipoId) return;
    setEstaCreandoOR(true);
    try {
      const nuevaOR = {
        EQUIPO_ID: equipoId,
        OR_descripcion: datos.descripcion.trim(),
        OR_prioridad: Number(datos.prioridad) as PrioridadOR,
        OR_estado: 0 as EstadoOR,
        OR_fecha_alta: new Date().toISOString(),
        OR_fecha_fin: null,
        OR_activo: true,
        PLMNTPR_ID: null,
      };
      const { data: creada, error: errOR } = await supabaseCliente.from('OR').insert([nuevaOR]).select();
      if (errOR) throw new Error(`Error al crear OR: ${errOR.message}`);
      if (!creada || creada.length === 0) throw new Error('No se confirmó la OR.');
      const idOR = (creada[0] as { OR_ID: number }).OR_ID;

      if (datos.tareas && datos.tareas.length > 0) {
        const lineas = datos.tareas.map((t, idx) => ({
          OR_ID: idOR,
          LINTAR_NRO: new Date(Date.now() + idx * 1000).toISOString(),
          TAR_ID: Number(t.tar_id),
          TEC_LEG: t.tec_leg ? Number(t.tec_leg) : null,
          EMPEX_CUIT: t.empex_cuit ? Number(t.empex_cuit) : null,
          EMP_CUIT: usuario?.cuitEmpresa ?? 20429945284,
          LINTAR_estado: (t.estado ?? 0) as EstadoLineaTarea,
          LINTAR_activo: true,
        }));
        const { error: errT } = await supabaseCliente.from('Linea_Tarea').insert(lineas);
        if (errT) throw new Error(`OR creada pero fallaron tareas: ${errT.message}`);
      }

      const resVinc = await vincularTicketsAOR(ticketsParaOR.map((t) => t.id), idOR, equipoId);
      await cargarTickets();
      setIdsSeleccionados(new Set());
      setTicketsParaOR([]);
      setModoSeleccion(false);
      setModalORAbierto(false);
      mostrarNotificacion(
        `Se creó la OR #${idOR} y se marcaron ${resVinc.vinculados} ticket(s) En curso${resVinc.modo === 'equipo' ? ' (modo por equipo: falta migración OR_ID)' : ''}`,
        'exito'
      );
    } catch (err: unknown) {
      mostrarNotificacion(err instanceof Error ? err.message : 'Error al crear OR.', 'error');
    } finally {
      setEstaCreandoOR(false);
    }
  };

  const descripcionInicialOR = useMemo(() => {
    if (ticketsParaOR.length === 0) return '';
    return ticketsParaOR
      .map((t) => `Ticket #${t.id}: ${t.lineas.map((l) => l.descripcion).join(' / ')}`)
      .join('; ')
      .slice(0, 1000);
  }, [ticketsParaOR]);

  const formatearFechaHora = (iso: string): string => {
    const fecha = new Date(iso);
    if (Number.isNaN(fecha.getTime())) return '—';
    return fecha.toLocaleString('es-AR', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const motivoNoAnulable = (fila: Ticket): string | undefined => {
    if (fila.estado === 0) return undefined;
    if (fila.orId) return `Tiene OR #${fila.orId}: se resuelve con la OR, no se anula`;
    if (fila.estado === 1) return 'En curso: ya tiene OR en atención';
    if (fila.estado === 2) return 'Resuelto: ticket finalizado';
    return 'Anulado: ticket finalizado';
  };

  const columnas: ColumnaTabla<Ticket>[] = useMemo(() => {
    const textoDetalle = (fila: Ticket): string =>
      fila.lineas.length > 0 ? fila.lineas.map((l) => l.descripcion).join(' / ') : '—';
    const base: ColumnaTabla<Ticket>[] = [
      { clave: 'id', titulo: 'Ticket', ancho: '64px' },
      {
        clave: 'eqpNombre',
        titulo: 'Equipo',
        ancho: '130px',
        renderizar: (fila) => <span title={fila.eqpNombre}>{fila.eqpNombre}</span>,
      },
      {
        clave: 'detalle',
        titulo: 'Detalle',
        renderizar: (fila) => <span title={textoDetalle(fila)}>{textoDetalle(fila)}</span>,
      },
      {
        clave: 'estado',
        titulo: 'Estado',
        ancho: '95px',
        renderizar: (fila) => MAPA_ESTADO_TICKET[fila.estado],
      },
      {
        clave: 'orId',
        titulo: 'OR',
        ancho: '60px',
        renderizar: (fila) => (fila.orId ? `#${fila.orId}` : '—'),
      },
    ];
    // Fecha y hora al lado de quien reportó (o del equipo en modo usuario)
    const columnaFecha: ColumnaTabla<Ticket> = {
      clave: 'fechaCreado',
      titulo: 'Fecha y hora',
      ancho: '125px',
      renderizar: (fila) => (
        <span title={new Date(fila.fechaCreado).toLocaleString('es-AR')}>{formatearFechaHora(fila.fechaCreado)}</span>
      ),
    };
    if (esAdmin) {
      base.splice(1, 0, { clave: 'usrautNombre', titulo: 'Reportó', ancho: '120px',
        renderizar: (fila) => <span title={fila.usrautNombre}>{fila.usrautNombre}</span> });
      base.splice(3, 0, columnaFecha);
      if (modoSeleccion) {
        base.unshift({
          clave: 'sel',
          titulo: 'Sel',
          ancho: '46px',
          renderizar: (fila) => (
            <input
              type="checkbox"
              className={estilosModal.checkboxPersonalizado}
              checked={idsSeleccionados.has(fila.id)}
              onChange={() => alternarSeleccion(fila.id)}
              disabled={fila.estado !== 0}
              aria-label={`Seleccionar ticket ${fila.id}`}
              onClick={(e) => e.stopPropagation()}
            />
          ),
        });
      }
    } else {
      base.splice(2, 0, columnaFecha);
    }
    return base;
  }, [esAdmin, modoSeleccion, idsSeleccionados]);

  return (
    <main className={estilosVista.areaContenido}>
      <div className={estilosVista.envoltorioContenido}>
      <SeccionCabecera titulo={esAdmin ? 'Tickets de falla' : 'Mis tickets de falla'} />
      <BarraFiltros
        terminoBusqueda={terminoBusqueda}
        alCambiarBusqueda={setTerminoBusqueda}
        filtroActivo={filtroActivo}
        opcionesFiltro={FILTROS}
        alCambiarFiltro={setFiltroActivo}
        placeholderBusqueda="Buscar por equipo, detalle, estado..."
        alHacerClicAgregar={puedeCrearTicket ? () => setModalCrearAbierto(true) : undefined}
      />

      {esAdmin && !modoSeleccion && (
        <div className={estilosVista.barraSeleccion}>
          <BotonAccion
            variante="cancelar"
            icono={<ListChecks size={14} />}
            texto="Seleccionar para OR"
            onClick={() => setModoSeleccion(true)}
            title="Mostrar casillas para elegir tickets del mismo equipo"
          />
        </div>
      )}

      {esAdmin && modoSeleccion && (
        <div className={estilosVista.barraSeleccion}>
          <span className={estilosVista.contadorSeleccion}>{ticketsSeleccionados.length} seleccionado(s)</span>
          <BotonAccion
            variante="confirmar"
            icono={<Wrench size={14} />}
            texto="Crear OR"
            onClick={() => abrirCrearOR()}
            disabled={!puedeCrearOR.ok}
            title={puedeCrearOR.motivo || 'Crear OR con los seleccionados'}
          />
          <BotonAccion
            variante="cancelar"
            texto="Cancelar"
            onClick={salirModoSeleccion}
            title="Salir del modo selección"
          />
          {!puedeCrearOR.ok && ticketsSeleccionados.length > 0 && (
            <span className={estilosVista.mensajeValidacion}>{puedeCrearOR.motivo}</span>
          )}
        </div>
      )}

      <Tabla<Ticket>
        filas={ticketsFiltrados}
        obtenerIdFila={(f) => f.id}
        columnas={columnas}
        estaCargando={estaCargando}
        mensajeError={mensajeError}
        alReintentar={cargarTickets}
        textoVacio="No hay tickets"
        subtextoVacio="Registra el primero con el botón +."
        iconoVacio={<IconoTicket size={32} />}
        alHacerClicFila={(f) => setTicketDetalle(f)}
        alEliminar={(f) => setTicketAAnular(f)}
        deshabilitarEliminar={(f) => f.estado !== 0}
        tituloEliminar="Anular"
        motivoDeshabilitarEliminar={motivoNoAnulable}
      />

      <FormularioTicket
        estaAbierto={modalCrearAbierto}
        estaGuardando={estaGuardando}
        alCerrar={() => setModalCrearAbierto(false)}
        alGuardar={manejarGuardarTicket}
        equipos={listaEquipos}
        mostrarSelectorReportero={esAdmin}
        reporteros={listaReporteros}
      />

      <Modal
        estaAbierto={ticketDetalle !== null}
        alCerrar={() => setTicketDetalle(null)}
        ariaLabelledby="tituloDetalleTicket"
        anchoMaximo="560px"
      >
        {ticketDetalle && (
          <div className={estilosVista.detalleTicket}>
            <h3 id="tituloDetalleTicket" className={estilosVista.tituloDetalle}>Ticket #{ticketDetalle.id} — {ticketDetalle.eqpNombre}</h3>
            <p className={estilosVista.metaDetalle}>Estado: {MAPA_ESTADO_TICKET[ticketDetalle.estado]} | OR: {ticketDetalle.orId ? `#${ticketDetalle.orId}` : '—'}</p>
            <p className={estilosVista.metaDetalle}>Reportó: {ticketDetalle.usrautNombre} | Fecha: {new Date(ticketDetalle.fechaCreado).toLocaleString('es-AR')}</p>
            <ul className={estilosVista.listaLineas}>
              {ticketDetalle.lineas.map((l) => (
                <li key={l.nroLinea}>{l.descripcion}</li>
              ))}
            </ul>
            {esAdmin && modoSeleccion && (
              <label className={estilosVista.opcionSeleccionDetalle}>
                <input
                  type="checkbox"
                  className={estilosModal.checkboxPersonalizado}
                  checked={idsSeleccionados.has(ticketDetalle.id)}
                  onChange={() => alternarSeleccion(ticketDetalle.id)}
                  disabled={ticketDetalle.estado !== 0}
                />
                Seleccionar para OR (solo en Abierta del mismo equipo)
              </label>
            )}
            <div className={estilosVista.pieDetalle}>
              <BotonAccion
                variante="cancelar"
                texto="Cancelar"
                onClick={() => setTicketDetalle(null)}
              />
              {esAdmin && ticketDetalle.estado === 0 && (
                <BotonAccion
                  variante="confirmar"
                  icono={<Wrench size={14} />}
                  texto="Crear OR"
                  onClick={() => crearORdesdeDetalle(ticketDetalle)}
                  title="Crear OR con este ticket"
                />
              )}
            </div>
          </div>
        )}
      </Modal>

      <ModalConfirmacion
        estaAbierto={ticketAAnular !== null}
        titulo="Anular ticket"
        mensaje={`¿Anular el ticket #${ticketAAnular?.id}? Esto solo debería hacerse si se revisó el equipo y no se encontró ninguna falla.`}
        textoConfirmar="Anular"
        alConfirmar={confirmarAnular}
        alCancelar={() => setTicketAAnular(null)}
        estaCargando={estaAnulando}
        variante="peligro"
      />

      {esAdmin && (
        <FormularioOR
          estaAbierto={modalORAbierto}
          alCerrar={() => setModalORAbierto(false)}
          alGuardar={manejarGuardarORdesdeTickets}
          estaGuardando={estaCreandoOR}
          equipos={equiposOR}
          tecnicos={tecnicosOR}
          empresasExternas={empresasOR}
          tareasGenericas={tareasOR}
          valoresIniciales={
            ticketsParaOR.length > 0
              ? {
                  eqp_id: String(ticketsParaOR[0].eqpId),
                  descripcion: descripcionInicialOR,
                  prioridad: 1 as PrioridadOR,
                  tareas: [],
                }
              : null
          }
        />
      )}
      </div>
    </main>
  );
};

export default VistaTickets;
