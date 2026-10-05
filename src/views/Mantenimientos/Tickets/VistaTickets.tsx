import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Ticket as IconoTicket, RotateCcw, Wrench, ListChecks, Camera, X, Monitor, FileText } from 'lucide-react';
import { ListaGenerica } from '../../../components/Listado/ListaGenerica';
import { TarjetaTicket } from '../../../components/TarjetaTicket';
import estilosOR from '../OR/ModalTareasOR.module.css';
import { BarraFiltros } from '../../../components/BarraFiltros';
import { BotonAccion } from '../../../components/BotonAccion';
import { Modal } from '../../../components/Modal';
import { ModalConfirmacion } from '../../../components/ModalConfirmacion';
import { ModalFiltros } from '../../../components/ModalFiltros';
import { GrupoFiltro, ValoresFiltro, contarFiltros, coincideRangoFecha } from '../../../lib/utilsFiltros';
import estilosVista from './VistaTickets.module.css';
import estilosModal from '../../../components/ModalFormulario.module.css';
import { useNotificacion } from '../../../context/ContextoNotificacion';
import { useAutenticacion } from '../../../context/ContextoAutenticacion';
import { supabaseCliente } from '../../../lib/supabaseCliente';
import { coincideBusqueda } from '../../../lib/utilsBusqueda';
import { FormularioTicket, EquipoOpcionTicket, UbicacionOpcionTicket } from './FormularioTicket';
import { FormularioOR, EquipoOpcion, TecnicoOpcion, EmpresaExternaOpcion, TareaGenericaOpcion } from '../OR/FormularioOR';
import type { FormularioNuevoTicket, Ticket, EstadoTicket } from '../../../types/ticket';
import { MAPA_ESTADO_TICKET } from '../../../types/ticket';
import type { TicketTabla, LineaTicketTabla, EvidenciaTicketTabla, UbicacionTabla, EdificioTabla } from '../../../types/database';
import type { FormularioOR as DatosFormularioOR, EstadoOR, PrioridadOR, EstadoLineaTarea } from '../../../types/or';
import { vincularTicketsAOR } from '../../../lib/propagacionTickets';
import { subirEvidencias, eliminarEvidencia, validarFoto, MAX_FOTOS_POR_TICKET } from '../../../lib/evidencias';
import { VisorImagen } from '../../../components/VisorImagen';
import estilosTicket from './FormularioTicket.module.css';

interface PropiedadesVistaTickets {
  modo: 'usuario' | 'admin';
}

const filtrosInicialesTickets: ValoresFiltro = {
  estado: ['0', '1'], // Por defecto no muestra "Resueltos" ('2') ni "Anulados" ('3')
};

export const VistaTickets: React.FC<PropiedadesVistaTickets> = ({ modo }) => {
  const { mostrarNotificacion } = useNotificacion();
  const { usuario } = useAutenticacion();

  const [listaTickets, setListaTickets] = useState<Ticket[]>([]);
  const [listaEquipos, setListaEquipos] = useState<EquipoOpcionTicket[]>([]);
  const [listaEdificios, setListaEdificios] = useState<{ id: number; nombre: string }[]>([]);
  const [listaUbicaciones, setListaUbicaciones] = useState<UbicacionOpcionTicket[]>([]);
  const [listaReporteros, setListaReporteros] = useState<{ legajo: number; nombre: string }[]>([]);
  const [mapaCuitReporteros, setMapaCuitReporteros] = useState<Map<number, number>>(new Map());
  const [fotoAmpliada, setFotoAmpliada] = useState<string | null>(null);
  const [estaAgregandoFotos, setEstaAgregandoFotos] = useState<boolean>(false);
  const refInputFotosDetalle = useRef<HTMLInputElement>(null);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [terminoBusqueda, setTerminoBusqueda] = useState<string>('');
  const [valoresFiltros, setValoresFiltros] = useState<ValoresFiltro>({ ...filtrosInicialesTickets });
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);

  const gruposFiltros = useMemo<GrupoFiltro[]>(
    () => [
      {
        id: "estado",
        etiqueta: "Estado",
        tipo: "select",
        opciones: [
          { valor: "0", etiqueta: "Abierto" },
          { valor: "1", etiqueta: "En curso" },
          { valor: "2", etiqueta: "Resuelto" },
          { valor: "3", etiqueta: "Anulado" },
        ],
      },
      {
        id: "periodo",
        etiqueta: "Período",
        tipo: "rangoFecha",
        placeholder: "Período",
      },
    ],
    []
  );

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

      const [resTickets, resEquipos, resUsuarios, resUbis, resEdificios, resEvidencias] = await Promise.all([
        consulta,
        supabaseCliente.from('Equipo').select('EQP_ID, EQP_nombre, EQP_codigo, UBI_ID, Tipo_Equipo(TEQ_nombre)').eq('EQP_activo', true),
        supabaseCliente.from('Usuario_Autorizado').select('USRAUT_LEG, USRAUT_nya, EMP_CUIT'),
        supabaseCliente.from('Ubicacion').select('UBI_ID, UBI_piso, UBI_oficina, ED_ID').eq('UBI_activo', true),
        supabaseCliente.from('Edificio').select('ED_ID, ED_nombre, ED_direccion').eq('ED_activo', true),
        supabaseCliente.from('Evidencia_Ticket').select('EVT_ID, TCK_ID, EVT_url').eq('EVT_activo', true),
      ]);

      if (resTickets.error) throw new Error(resTickets.error.message);
      if (resEvidencias.error) throw new Error(resEvidencias.error.message);

      const mapaEdificios = new Map<number, { nombre: string; direccion: string }>();
      ((resEdificios.data as EdificioTabla[]) || []).forEach((ed) =>
        mapaEdificios.set(ed.ED_ID, { nombre: ed.ED_nombre, direccion: ed.ED_direccion })
      );
      setListaEdificios(
        ((resEdificios.data as EdificioTabla[]) || []).map((ed) => ({ id: ed.ED_ID, nombre: ed.ED_nombre }))
      );

      const mapaUbis = new Map<number, { descripcion: string; edificioId: number }>();
      ((resUbis.data as UbicacionTabla[]) || []).forEach((u) =>
        mapaUbis.set(u.UBI_ID, { descripcion: `Piso ${u.UBI_piso} - Of ${u.UBI_oficina}`, edificioId: u.ED_ID })
      );
      setListaUbicaciones(
        ((resUbis.data as UbicacionTabla[]) || []).map((u) => ({
          id: u.UBI_ID,
          descripcion: `Piso ${u.UBI_piso} - Of ${u.UBI_oficina}`,
          edificioId: u.ED_ID,
          piso: u.UBI_piso,
          oficina: u.UBI_oficina,
        }))
      );

      const mapaEquipos = new Map<number, any>();
      ((resEquipos.data as any[]) || []).forEach((eq) => mapaEquipos.set(eq.EQP_ID, eq));
      setListaEquipos(
        ((resEquipos.data as any[]) || []).map((eq) => {
          const ubi = mapaUbis.get(eq.UBI_ID);
          const ed = ubi ? mapaEdificios.get(ubi.edificioId) : undefined;
          return {
            id: eq.EQP_ID,
            nombre: eq.EQP_nombre,
            tipoNombre: Array.isArray((eq as any).Tipo_Equipo) ? (eq as any).Tipo_Equipo[0]?.TEQ_nombre : (eq as any).Tipo_Equipo?.TEQ_nombre || 'Equipo',
            codigo: eq.EQP_codigo || null,
            ubiId: eq.UBI_ID,
            ubiDescripcion: ubi?.descripcion || `Ubicación #${eq.UBI_ID}`,
            edificioId: ubi?.edificioId ?? null,
            edificioNombre: ed?.nombre || '—',
            modelo: eq.EQP_modelo,
          };
        })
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

      const mapaEvidencias = new Map<number, { id: number; tckId: number; url: string }[]>();
      ((resEvidencias.data as EvidenciaTicketTabla[]) || []).forEach((ev) => {
        const lista = mapaEvidencias.get(ev.TCK_ID) || [];
        lista.push({ id: ev.EVT_ID, tckId: ev.TCK_ID, url: ev.EVT_url });
        mapaEvidencias.set(ev.TCK_ID, lista);
      });

      const mapeados: Ticket[] = ((resTickets.data as (TicketTabla & { Linea_Ticket: LineaTicketTabla[] })[]) || []).map(
        (reg) => {
          const eq = mapaEquipos.get(reg.EQP_ID);
          const ubi = eq ? mapaUbis.get(eq.UBI_ID) : undefined;
          const ed = ubi ? mapaEdificios.get(ubi.edificioId) : undefined;
          return {
            id: reg.TCK_ID,
            eqpId: reg.EQP_ID,
            eqpNombre: eq?.EQP_nombre || `Equipo #${reg.EQP_ID}`,
            eqpTipoNombre: eq ? (Array.isArray((eq as any).Tipo_Equipo) ? (eq as any).Tipo_Equipo[0]?.TEQ_nombre : (eq as any).Tipo_Equipo?.TEQ_nombre || 'Equipo') : 'Equipo',
            eqpCodigo: eq?.EQP_codigo || null,
            ubiDescripcion: ubi?.descripcion || '—',
            edificioNombre: ed?.nombre || '—',
            edificioDireccion: ed?.direccion || '',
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
            evidencias: (mapaEvidencias.get(reg.TCK_ID) || []).map((ev) => ({
              id: ev.id,
              tckId: ev.tckId,
              url: ev.url,
              activo: true,
            })),
          };
        }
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
      // Filtrar por estado (incluye 3: Anulado)
      const pEstado = valoresFiltros.estado;
      if (pEstado && pEstado.length > 0) {
        if (!pEstado.includes(String(t.estado))) return false;
      }

      // Filtrar por rango de fecha / período
      if (!coincideRangoFecha(t.fechaCreado, valoresFiltros.periodo)) {
        return false;
      }

      return coincideBusqueda(
        [t.id, t.orId ?? '', t.eqpNombre, t.eqpCodigo || ''],
        terminoBusqueda
      );
    });
  }, [listaTickets, valoresFiltros, terminoBusqueda]);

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
      // Capturas: se suben después de creado el ticket (suplementarias, no bloquean)
      let avisoFotos = '';
      if (datos.fotos.length > 0) {
        try {
          const urls = await subirEvidencias(idNuevo, datos.fotos);
          const filas = urls.map((url) => ({ TCK_ID: idNuevo, EVT_url: url, EVT_activo: true }));
          const { error: errEv } = await supabaseCliente.from('Evidencia_Ticket').insert(filas);
          if (errEv) throw new Error(errEv.message);
        } catch (errFotos: unknown) {
          avisoFotos = ` Pero hubo un problema con las capturas: ${errFotos instanceof Error ? errFotos.message : 'error al subir'}`;
        }
      }
      await cargarTickets();
      setModalCrearAbierto(false);
      mostrarNotificacion(
        `Se registró el ticket #${idNuevo} con éxito${avisoFotos}`,
        avisoFotos ? 'error' : 'exito'
      );
    } catch (err: unknown) {
      mostrarNotificacion(err instanceof Error ? err.message : 'Error al guardar.', 'error');
    } finally {
      setEstaGuardando(false);
    }
  };

  const confirmarAnular = async () => {
    if (!ticketAAnular) return;
    // Solo se pueden anular manualmente tickets que están en "Abierto" (0)
    if (ticketAAnular.estado !== 0) {
      mostrarNotificacion('Solo se pueden anular manualmente tickets que están en Abierto.', 'error');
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

  // Agrega capturas a un ticket ya creado (respeta el tope por ticket)
  const manejarAgregarFotosDetalle = async (ticket: Ticket, archivos: File[]) => {
    const lugar = MAX_FOTOS_POR_TICKET - ticket.evidencias.length;
    if (lugar <= 0 || archivos.length === 0) return;
    setEstaAgregandoFotos(true);
    try {
      const validos: File[] = [];
      for (const archivo of archivos.slice(0, lugar)) {
        const motivo = validarFoto(archivo);
        if (motivo) {
          mostrarNotificacion(`${archivo.name}: ${motivo}`, 'error');
          continue;
        }
        validos.push(archivo);
      }
      if (validos.length === 0) return;
      const urls = await subirEvidencias(ticket.id, validos);
      const filas = urls.map((url) => ({ TCK_ID: ticket.id, EVT_url: url, EVT_activo: true }));
      const { error } = await supabaseCliente.from('Evidencia_Ticket').insert(filas);
      if (error) throw new Error(error.message);
      const { data: recientes } = await supabaseCliente
        .from('Evidencia_Ticket')
        .select('EVT_ID, TCK_ID, EVT_url')
        .eq('TCK_ID', ticket.id)
        .eq('EVT_activo', true);
      const listaActualizada = ((recientes as EvidenciaTicketTabla[]) || []).map((ev) => ({
        id: ev.EVT_ID,
        tckId: ev.TCK_ID,
        url: ev.EVT_url,
        activo: true,
      }));
      setListaTickets((prev) => prev.map((t) => (t.id === ticket.id ? { ...t, evidencias: listaActualizada } : t)));
      setTicketDetalle((prev) =>
        prev && prev.id === ticket.id ? { ...prev, evidencias: listaActualizada } : prev
      );
      mostrarNotificacion('Se agregaron las capturas con éxito', 'exito');
    } catch (err: unknown) {
      mostrarNotificacion(err instanceof Error ? err.message : 'Error al subir capturas.', 'error');
    } finally {
      setEstaAgregandoFotos(false);
      if (refInputFotosDetalle.current) refInputFotosDetalle.current.value = '';
    }
  };

  const manejarQuitarEvidencia = async (ticket: Ticket, evidenciaId: number, url: string) => {
    try {
      await eliminarEvidencia(evidenciaId, url);
      await cargarTickets();
      setTicketDetalle((prev) =>
        prev && prev.id === ticket.id
          ? { ...prev, evidencias: prev.evidencias.filter((ev) => ev.id !== evidenciaId) }
          : prev
      );
      mostrarNotificacion('Se quitó la captura', 'exito');
    } catch (err: unknown) {
      mostrarNotificacion(err instanceof Error ? err.message : 'Error al quitar la captura.', 'error');
    }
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


  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>
      <BarraFiltros
        terminoBusqueda={terminoBusqueda}
        alCambiarBusqueda={setTerminoBusqueda}
        placeholderBusqueda="Buscar por equipo o número de ticket/OR..."
        tooltipAgregar="Nuevo ticket"
        alHacerClicAgregar={puedeCrearTicket ? () => setModalCrearAbierto(true) : undefined}
        alHacerClicFiltrar={() => setModalFiltrosAbierto((prev) => !prev)}
        tooltipFiltrar="Filtrar tickets"
        cantidadFiltrosAplicados={contarFiltros(gruposFiltros, valoresFiltros)}
        estaFiltrosAbierto={modalFiltrosAbierto}
        accionesIzquierda={
          esAdmin && !modoSeleccion && (
            <BotonAccion
              variante="cancelar"
              icono={<ListChecks size={14} />}
              texto="Seleccionar para OR"
              onClick={() => setModoSeleccion(true)}
              title="Mostrar casillas para elegir tickets del mismo equipo"
            />
          )
        }
      />

      <ModalFiltros
        estaAbierto={modalFiltrosAbierto}
        grupos={gruposFiltros}
        valores={valoresFiltros}
        valoresIniciales={filtrosInicialesTickets}
        alCerrar={() => setModalFiltrosAbierto(false)}
        alAplicar={setValoresFiltros}
      />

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

      <ListaGenerica
        estaCargando={estaCargando}
        mensajeError={mensajeError}
        alReintentar={cargarTickets}
        estaVacio={ticketsFiltrados.length === 0}
        mensajeVacio="No hay tickets"
        iconoVacio={<IconoTicket size={32} />}
        variante="transparente"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
          {ticketsFiltrados.map((ticket) => (
            <TarjetaTicket
              key={ticket.id}
              ticket={ticket}
              esAdmin={esAdmin}
              alEliminar={(t) => setTicketAAnular(t)}
              alEditar={(t) => setTicketDetalle(t)}
              alHacerClic={(t) => setTicketDetalle(t)}
              modoSeleccion={modoSeleccion && esAdmin}
              estaSeleccionado={idsSeleccionados.has(ticket.id)}
              alAlternarSeleccion={alternarSeleccion}
              motivoDeshabilitarEliminar={undefined}
            />
          ))}
        </div>
      </ListaGenerica>

      <FormularioTicket
        estaAbierto={modalCrearAbierto}
        estaGuardando={estaGuardando}
        alCerrar={() => setModalCrearAbierto(false)}
        alGuardar={manejarGuardarTicket}
        equipos={listaEquipos}
        edificios={listaEdificios}
        ubicaciones={listaUbicaciones}
        mostrarSelectorReportero={esAdmin}
        reporteros={listaReporteros}
      />

      <Modal
        estaAbierto={ticketDetalle !== null}
        alCerrar={() => setTicketDetalle(null)}
        ariaLabelledby="tituloDetalleTicket"
        anchoMaximo="620px"
        className={estilosOR.contenedorModal}
      >
        {ticketDetalle && (
          <>
            {/* Header — mismo estilo que ModalTareasOR ticketHeader */}
            <div
              className={estilosOR.ticketHeader}
              style={{ background: `linear-gradient(135deg, rgba(60,194,194,0.17) 0%, #081b1d 60%)` }}
            >
              <div className={estilosOR.ticketNumberBlock}>
                <div className={estilosOR.ticketNumberLabel}>TICKET N.º</div>
                <div className={estilosOR.ticketNumberValue}>{String(ticketDetalle.id).padStart(3, "0")}</div>
              </div>
              <div className={estilosOR.ticketDivider} />
              <div className={estilosOR.ticketInfo}>
                <div className={estilosOR.ticketType}>
                  <Monitor size={12} strokeWidth={2} />
                  {ticketDetalle.eqpTipoNombre.toUpperCase()}
                </div>
                <h2 className={estilosOR.ticketTitle} id="tituloDetalleTicket">
                  {ticketDetalle.eqpNombre}
                </h2>
                <div className={estilosOR.filaAutorHeader}>
                  <span className={estilosOR.etiquetaAutorInline}>REPORTADO POR:</span>
                  <span className={estilosOR.valorAutorInline} title={ticketDetalle.usrautNombre}>
                    {ticketDetalle.usrautNombre}
                  </span>
                </div>
              </div>

              <div className={estilosOR.ticketStatusGroup}>
                <div
                  className={estilosOR.badgeStatus}
                  style={{
                    border: `1px solid ${ticketDetalle.estado === 3 ? 'var(--color-borde-sutil)' : ticketDetalle.estado === 2 ? '#256c66' : ticketDetalle.estado === 1 ? '#c9754f' : '#4fa89f'}`,
                    color: ticketDetalle.estado === 3 ? 'rgba(255,255,255,0.46)' : ticketDetalle.estado === 2 ? '#fff' : ticketDetalle.estado === 1 ? '#c9754f' : '#4fa89f',
                    background: ticketDetalle.estado === 2 ? 'linear-gradient(135deg, var(--color-primario), #14413d)' : ticketDetalle.estado === 3 ? 'transparent' : `${ticketDetalle.estado === 1 ? '#c9754f' : '#4fa89f'}18`,
                  }}
                >
                  {MAPA_ESTADO_TICKET[ticketDetalle.estado]}
                </div>
                {ticketDetalle.orId ? (
                  <div
                    className={estilosOR.badgePriority}
                    style={{ color: 'var(--color-primario-brillante)', border: '1px solid rgba(60,194,194,0.55)' }}
                  >
                    OR #{ticketDetalle.orId}
                  </div>
                ) : (
                  <div
                    className={estilosOR.badgePriority}
                    style={{ color: 'rgba(255,255,255,0.4)', border: '1px solid rgba(255,255,255,0.1)' }}
                  >
                    Sin OR asociada
                  </div>
                )}
              </div>
            </div>

            {/* Body — mismo estilo que ModalTareasOR modalBody */}
            <div className={estilosOR.modalBody}>
              {/* Descripción y ubicación */}
              <div className={estilosOR.seccionDescripcionFila}>
                <div className={estilosOR.columnaDescripcion}>
                  <div className={estilosOR.sectionHeader}>
                    <FileText size={12} /> DESCRIPCIÓN DE LA FALLA
                  </div>
                  <div className={estilosOR.descriptionText}>
                    {ticketDetalle.lineas.length > 0
                      ? ticketDetalle.lineas.map((l) => l.descripcion).join(' / ')
                      : 'Sin descripción proporcionada.'}
                  </div>
                </div>
              </div>

              {/* Meta grid: Ubicación, Fecha alta, Estado/Fin */}
              <div className={estilosOR.metaGrid}>
                <div>
                  <div className={estilosOR.metaLabel}>UBICACIÓN</div>
                  <div className={estilosOR.metaValue}>
                    {ticketDetalle.edificioNombre} — {ticketDetalle.ubiDescripcion}
                  </div>
                </div>
                <div>
                  <div className={estilosOR.metaLabel}>FECHA ALTA</div>
                  <div className={`${estilosOR.metaValue} ${estilosOR.metaValueMono}`}>
                    {new Date(ticketDetalle.fechaCreado).toLocaleDateString("es-AR")}
                  </div>
                </div>
                <div>
                  <div className={estilosOR.metaLabel}>FECHA FIN</div>
                  <div className={`${estilosOR.metaValue} ${ticketDetalle.estado === 2 || ticketDetalle.estado === 3 ? '' : estilosOR.metaValueFaint}`}>
                    {ticketDetalle.estado === 2 ? 'Resuelto' : ticketDetalle.estado === 3 ? 'Anulado' : 'En curso'}
                  </div>
                </div>
              </div>

              {/* Capturas */}
              <div>
                <div className={estilosOR.sectionHeader} style={{ marginBottom: '10px' }}>
                  <Camera size={12} /> CAPTURAS ({ticketDetalle.evidencias.length})
                </div>
                
                <div style={{ display: 'flex', width: '100%' }}>
                  <div className={estilosTicket.galeriaScrolleable}>
                    {ticketDetalle.evidencias.map((ev) => (
                      <div key={ev.id} className={estilosTicket.marcoFoto}>
                        <img
                          src={ev.url}
                          alt={`Captura del ticket #${ticketDetalle.id}`}
                          className={estilosTicket.miniatura}
                          onClick={() => setFotoAmpliada(ev.url)}
                        />
                        <button
                          type="button"
                          className={estilosTicket.botonQuitarFoto}
                          onClick={() => manejarQuitarEvidencia(ticketDetalle, ev.id, ev.url)}
                          title="Quitar captura"
                          aria-label="Quitar captura"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                    
                    <input
                      ref={refInputFotosDetalle}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      hidden
                      onChange={(e) => {
                        manejarAgregarFotosDetalle(ticketDetalle, Array.from(e.target.files || []));
                        e.target.value = '';
                      }}
                      disabled={estaAgregandoFotos}
                    />
                    {ticketDetalle.evidencias.length < MAX_FOTOS_POR_TICKET && (
                      <div
                        className={`${estilosTicket.botonAgregarFotoCuadrado} ${estaAgregandoFotos ? estilosTicket.disabled : ''}`}
                        onClick={() => !estaAgregandoFotos && refInputFotosDetalle.current?.click()}
                      >
                        <Camera size={18} strokeWidth={1.5} /> 
                        <span>{estaAgregandoFotos ? 'Subiendo...' : 'Agregar'}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer — mismo estilo que ModalTareasOR modalFooter */}
            <div className={estilosOR.modalFooter}>
              {esAdmin && modoSeleccion ? (
                <label className={estilosVista.opcionSeleccionDetalleFooter}>
                  <input
                    type="checkbox"
                    className={estilosModal.checkboxPersonalizado}
                    checked={idsSeleccionados.has(ticketDetalle.id)}
                    onChange={() => alternarSeleccion(ticketDetalle.id)}
                    disabled={ticketDetalle.estado !== 0}
                  />
                  Seleccionar para OR
                </label>
              ) : <div />}

              <div className={estilosOR.grupoAccionesFooter}>
                <button
                  type="button"
                  onClick={() => setTicketDetalle(null)}
                  className={estilosOR.botonCerrar}
                >
                  Cerrar
                </button>
                {esAdmin && ticketDetalle.estado === 0 && !modoSeleccion && (
                  <button
                    type="button"
                    className={estilosOR.botonCrearORFooter}
                    onClick={() => crearORdesdeDetalle(ticketDetalle)}
                    title="Crear OR con este ticket"
                  >
                    <Wrench size={14} />
                    <span>Crear OR</span>
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </Modal>

      <ModalConfirmacion
        estaAbierto={ticketAAnular !== null}
        titulo="Anular ticket"
        mensaje="¿Estás seguro de anular este ticket?"
        textoConfirmar="Anular"
        textoCancelar="Volver"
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
                  eqp_nombre: ticketsParaOR[0].eqpNombre,
                  descripcion: descripcionInicialOR,
                  prioridad: 1 as PrioridadOR,
                  tareas: [],
                }
              : null
          }
        />
      )}
      <VisorImagen url={fotoAmpliada} alCerrar={() => setFotoAmpliada(null)} />
      </div>
    </>
  );
};

export default VistaTickets;
