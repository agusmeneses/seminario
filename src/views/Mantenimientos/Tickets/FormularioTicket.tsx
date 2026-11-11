import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Monitor, FileText, ChevronDown, MapPin, Camera, Images, X, Building2, ScanBarcode, AlertTriangle } from 'lucide-react';
import type { FormularioNuevoTicket } from '../../../types/ticket';
import { ModalFormulario } from '../../../components/ModalFormulario';
import { Ticket } from '../../../types/ticket';
import { BotonAccion } from '../../../components/BotonAccion';
import { EscanerCodigo } from '../../../components/EscanerCodigo';
import { VisorImagen } from '../../../components/VisorImagen';
import { prepararFotoEvidencia, MAX_FOTOS_POR_TICKET } from '../../../lib/evidencias';
import { normalizarTexto } from '../../../lib/utilsBusqueda';
import { useNotificacion } from '../../../context/ContextoNotificacion';
import { buscarEquipoPorCodigo } from './utilsTickets';
import estilos from '../../../components/ModalFormulario.module.css';
import estilosTicket from './FormularioTicket.module.css';

export interface EquipoOpcionTicket {
  id: number;
  nombre: string;
  ubiId: number;
  ubiDescripcion: string;
  edificioId: number | null;
  edificioNombre: string;
  modelo?: string | null;
  tipoNombre?: string;
  estado?: number | null;
}

export interface EdificioOpcionTicket {
  id: number;
  nombre: string;
}

export interface UbicacionOpcionTicket {
  id: number;
  descripcion: string;
  edificioId: number;
  piso?: number;
  oficina?: string;
}

interface FotoPrevia {
  id: string;
  archivo: File;
  vistaPrevia: string;
}

interface PropiedadesFormularioTicket {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardar?: (datos: FormularioNuevoTicket) => Promise<void> | void;
  equipos?: EquipoOpcionTicket[];
  edificios?: EdificioOpcionTicket[];
  ubicaciones?: UbicacionOpcionTicket[];
  equipoFijoId?: number | null;
  modoUsuario?: boolean;
  ticket?: Ticket | null;
  tickets?: Ticket[];
  modoDesestimacion?: boolean;
  alConfirmarDesestimacion?: (motivo: string) => Promise<void> | void;
  titulo?: string;
  textoBotonConfirmar?: string;
}

type SelectorAbierto = 'edificioId' | 'ubiId' | 'equipoId' | null;

const nombreUbicacion = (u: UbicacionOpcionTicket) =>
  u.oficina ? `Oficina ${u.oficina}` : u.descripcion;

const textoEquipo = (eq: EquipoOpcionTicket) =>
  `#${String(eq.id).padStart(3, '0')} · ${eq.nombre}${eq.tipoNombre ? ` (${eq.tipoNombre})` : ''}`;

/** Agrupa las ubicaciones por piso, ordenando los pisos numéricamente. */
const agruparPorPiso = (
  ubicaciones: UbicacionOpcionTicket[]
): [string, UbicacionOpcionTicket[]][] => {
  const agrupadas = ubicaciones.reduce(
    (acc, u) => {
      const clave = u.piso !== undefined ? `Piso ${u.piso}` : 'General';
      if (!acc[clave]) acc[clave] = [];
      acc[clave].push(u);
      return acc;
    },
    {} as Record<string, UbicacionOpcionTicket[]>
  );

  return Object.keys(agrupadas)
    .sort(
      (a, b) =>
        (parseInt(a.replace('Piso ', ''), 10) || 0) - (parseInt(b.replace('Piso ', ''), 10) || 0)
    )
    .map((piso) => [piso, agrupadas[piso]]);
};

export const FormularioTicket: React.FC<PropiedadesFormularioTicket> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardar,
  equipos = [],
  edificios = [],
  ubicaciones = [],
  equipoFijoId = null,
  modoUsuario = false,
  ticket = null,
  tickets = [],
  modoDesestimacion = false,
  alConfirmarDesestimacion,
  titulo: tituloProp,
  textoBotonConfirmar: textoBotonConfirmarProp,
}) => {
  const listaTickets = tickets.length > 0 ? tickets : ticket ? [ticket] : [];
  const ticketPrincipal = listaTickets[0] || null;
  const esSoloLectura = Boolean(listaTickets.length > 0 || modoDesestimacion);
  const [motivoDesestimacion, setMotivoDesestimacion] = useState<string>('');
  const refTextareaDesestimacion = useRef<HTMLTextAreaElement>(null);

  const evidenciasRemotas = useMemo(() => {
    if (!ticketPrincipal?.evidencias) return [];
    return ticketPrincipal.evidencias.filter((e) => e.activo !== false);
  }, [ticketPrincipal]);
  const [edificioId, setEdificioId] = useState<string>('');
  const [ubiId, setUbiId] = useState<string>('');
  const [equipoId, setEquipoId] = useState<string>('');
  const [busquedas, setBusquedas] = useState<{
    edificioId?: string;
    ubiId?: string;
    equipoId?: string;
  }>({});
  const [menuAbierto, setMenuAbierto] = useState<SelectorAbierto>(null);

  const [descripcion, setDescripcion] = useState<string>('');
  const [fotos, setFotos] = useState<FotoPrevia[]>([]);
  const [procesandoFotos, setProcesandoFotos] = useState<boolean>(false);
  const [fotoAmpliada, setFotoAmpliada] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const refSelectEdificio = useRef<HTMLDivElement>(null);
  const refSelectUbi = useRef<HTMLDivElement>(null);
  const refSelectEquipo = useRef<HTMLDivElement>(null);
  const { mostrarNotificacion } = useNotificacion();
  const refInputFotos = useRef<HTMLInputElement>(null);
  const refInputCamara = useRef<HTMLInputElement>(null);
  const claveAperturaPreviaRef = useRef<string>('');
  const fotosRef = useRef<FotoPrevia[]>([]);
  fotosRef.current = fotos;

  // Limpiar object URLs al desmontar
  useEffect(() => {
    return () => {
      fotosRef.current.forEach((f) => URL.revokeObjectURL(f.vistaPrevia));
    };
  }, []);

  useEffect(() => {
    if (!estaAbierto) {
      claveAperturaPreviaRef.current = '';
      return;
    }

    const claveActual = `${estaAbierto}|${equipoFijoId ?? ''}|${ticketPrincipal?.id ?? ''}|${modoDesestimacion}`;
    if (claveAperturaPreviaRef.current === claveActual) {
      return;
    }
    claveAperturaPreviaRef.current = claveActual;

    fotos.forEach((f) => URL.revokeObjectURL(f.vistaPrevia));
    setFotos([]);
    setProcesandoFotos(false);
    setFotoAmpliada(null);
    setErrores({});
    setMenuAbierto(null);
    setMotivoDesestimacion(ticketPrincipal?.motivoDesestimacion || '');

    if (ticketPrincipal) {
      setEquipoId(String(ticketPrincipal.eqpId));
      setBusquedas({
        equipoId: ticketPrincipal.eqpNombre || '',
        edificioId: ticketPrincipal.edificioNombre || '',
        ubiId: ticketPrincipal.ubiDescripcion || '',
      });
      const descTicket =
        ticketPrincipal.lineas && ticketPrincipal.lineas.length > 0
          ? ticketPrincipal.lineas.map((l) => l.descripcion).filter(Boolean).join('\n')
          : '';
      setDescripcion(descTicket);
    } else {
      setEdificioId('');
      setUbiId('');
      setEquipoId(equipoFijoId ? String(equipoFijoId) : '');
      setBusquedas({});
      setDescripcion('');

      if (equipoFijoId) {
        const eqFijo = equipos.find(
          (eq) => eq.id === equipoFijoId && eq.estado !== 2 && eq.estado !== 3
        );
        if (eqFijo) {
          setBusquedas({ equipoId: textoEquipo(eqFijo) });
          if (eqFijo.ubiId) {
            setUbiId(String(eqFijo.ubiId));
            const ubiObj = ubicaciones.find((u) => u.id === eqFijo.ubiId);
            if (ubiObj) {
              const textoUbi = ubiObj.oficina ? `Oficina ${ubiObj.oficina}` : ubiObj.descripcion;
              const edObj = edificios.find((e) => e.id === ubiObj.edificioId);
              setBusquedas((prev) => ({
                ...prev,
                ubiId: textoUbi,
                edificioId: edObj ? edObj.nombre : '',
              }));
              if (ubiObj.edificioId) {
                setEdificioId(String(ubiObj.edificioId));
              }
            }
          }
        } else {
          setEquipoId('');
        }
      }
    }

    if (modoDesestimacion) {
      setTimeout(() => {
        refTextareaDesestimacion.current?.focus();
      }, 50);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estaAbierto, equipoFijoId, ticketPrincipal?.id, modoDesestimacion]);

  // Cierra los menús al hacer clic fuera
  useEffect(() => {
    const manejarClicFuera = (evento: MouseEvent) => {
      const objetivo = evento.target as Node;
      const clicDentro =
        refSelectEdificio.current?.contains(objetivo) ||
        refSelectUbi.current?.contains(objetivo) ||
        refSelectEquipo.current?.contains(objetivo);

      if (!clicDentro) {
        setMenuAbierto(null);
      }
    };
    document.addEventListener('mousedown', manejarClicFuera);
    return () => {
      document.removeEventListener('mousedown', manejarClicFuera);
    };
  }, []);

  // Equipos filtrados por ubicación, edificio y texto (excluyendo fuera de servicio y retirados)
  const equiposFiltrados = useMemo(() => {
    const texto = normalizarTexto(busquedas.equipoId || '');
    return equipos.filter((eq) => {
      if (eq.estado === 2 || eq.estado === 3) return false;
      if (ubiId && String(eq.ubiId) !== ubiId) return false;
      if (!ubiId && edificioId && eq.edificioId !== null && String(eq.edificioId) !== edificioId) return false;
      if (!texto) return true;
      const idStr = String(eq.id);
      const idPadded = idStr.padStart(3, '0');
      return (
        normalizarTexto(eq.nombre).includes(texto) ||
        idStr.includes(texto) ||
        idPadded.includes(texto) ||
        normalizarTexto(eq.tipoNombre || '').includes(texto) ||
        normalizarTexto(eq.modelo || '').includes(texto)
      );
    });
  }, [equipos, ubiId, edificioId, busquedas.equipoId]);

  const edificiosFiltrados = useMemo(() => {
    const texto = normalizarTexto(busquedas.edificioId || '');
    return edificios.filter((ed) => normalizarTexto(ed.nombre).includes(texto));
  }, [edificios, busquedas.edificioId]);

  const ubicacionesFiltradas = useMemo(() => {
    const texto = normalizarTexto(busquedas.ubiId || '');
    return ubicaciones.filter((u) => {
      if (String(u.edificioId) !== edificioId) return false;
      const nombreBusqueda = u.oficina ? `Oficina ${u.oficina}` : u.descripcion;
      return (
        normalizarTexto(nombreBusqueda).includes(texto) ||
        normalizarTexto(u.descripcion).includes(texto)
      );
    });
  }, [ubicaciones, edificioId, busquedas.ubiId]);

  const manejarCambioDescripcion = (valor: string) => {
    setDescripcion(valor);
    if (errores.descripcion) {
      setErrores((prev) => {
        const copia = { ...prev };
        delete copia.descripcion;
        return copia;
      });
    }
  };

  const limpiarError = (campo: string) => {
    if (errores[campo]) {
      setErrores((prev) => {
        const copia = { ...prev };
        delete copia[campo];
        return copia;
      });
    }
  };

  const [escanerAbierto, setEscanerAbierto] = useState<boolean>(false);

  // Código leído con el escáner: busca el equipo por ID y lo selecciona con sus datos
  const aplicarEquipoEscaneado = (codigo: string) => {
    setEscanerAbierto(false);
    const encontrado = buscarEquipoPorCodigo(codigo, equipos);

    if (!encontrado) {
      setErrores((prev) => ({ ...prev, equipo: 'Equipo no disponible o fuera de servicio.' }));
      mostrarNotificacion('El equipo escaneado no se encuentra operativo o no permite crear tickets.', 'error');
      return;
    }

    if (encontrado.estado === 2 || encontrado.estado === 3) {
      const textoEstado = encontrado.estado === 2 ? 'fuera de servicio' : 'retirado';
      const mensajeBloqueo = `No se pueden levantar tickets sobre el equipo "${encontrado.nombre}" porque está ${textoEstado}.`;
      setErrores((prev) => ({ ...prev, equipo: mensajeBloqueo }));
      mostrarNotificacion(mensajeBloqueo, 'error');
      return;
    }

    setEquipoId(String(encontrado.id));
    setBusquedas((prev) => ({ ...prev, equipoId: textoEquipo(encontrado) }));

    if (encontrado.ubiId) {
      setUbiId(String(encontrado.ubiId));
      const ubiObj = ubicaciones.find((u) => u.id === encontrado.ubiId);
      if (ubiObj) {
        const edObj = edificios.find((e) => e.id === ubiObj.edificioId);
        setBusquedas((prev) => ({
          ...prev,
          equipoId: textoEquipo(encontrado),
          ubiId: nombreUbicacion(ubiObj),
          edificioId: edObj ? edObj.nombre : (prev.edificioId || ''),
        }));
        if (ubiObj.edificioId) {
          setEdificioId(String(ubiObj.edificioId));
        }
      }
    } else if (encontrado.edificioId) {
      setEdificioId(String(encontrado.edificioId));
      const edObj = edificios.find((e) => e.id === encontrado.edificioId);
      if (edObj) {
        setBusquedas((prev) => ({
          ...prev,
          equipoId: textoEquipo(encontrado),
          edificioId: edObj.nombre,
        }));
      }
    }
    limpiarError('equipo');
    mostrarNotificacion(`Equipo "${encontrado.nombre}" seleccionado`, 'exito');
  };

  const manejarElegirFotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const elegidos = Array.from(e.target.files || []);
    if (refInputFotos.current) refInputFotos.current.value = '';
    if (elegidos.length === 0) return;

    const lugar = MAX_FOTOS_POR_TICKET - fotos.length;
    if (lugar <= 0) return;

    setProcesandoFotos(true);
    let ultimoErrorFoto: string | null = null;
    const nuevasPrevias: FotoPrevia[] = [];

    try {
      for (const archivo of elegidos.slice(0, lugar)) {
        try {
          const archivoOptimizado = await prepararFotoEvidencia(archivo);
          nuevasPrevias.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            archivo: archivoOptimizado,
            vistaPrevia: URL.createObjectURL(archivoOptimizado),
          });
        } catch (err) {
          const motivo = err instanceof Error ? err.message : 'No se pudo procesar la imagen.';
          ultimoErrorFoto = `${archivo.name}: ${motivo}`;
        }
      }

      if (nuevasPrevias.length > 0) {
        setFotos((prev) => [...prev, ...nuevasPrevias]);
      }

      setErrores((prev) => {
        const copia = { ...prev };
        if (ultimoErrorFoto) {
          copia.fotos = ultimoErrorFoto;
        } else {
          delete copia.fotos;
        }
        return copia;
      });
    } finally {
      setProcesandoFotos(false);
    }
  };

  const quitarFoto = (id: string) => {
    setFotos((prev) => {
      const objetivo = prev.find((f) => f.id === id);
      if (objetivo) URL.revokeObjectURL(objetivo.vistaPrevia);
      return prev.filter((f) => f.id !== id);
    });
  };

  const manejarEnvio = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (procesandoFotos) return;
    if (modoDesestimacion) {
      const limpio = motivoDesestimacion.trim();
      if (!limpio) {
        setErrores((prev) => ({ ...prev, motivoDesestimacion: 'Debés ingresar la razón de desestimación.' }));
        return;
      }
      await alConfirmarDesestimacion?.(limpio);
      alCerrar();
      return;
    }
    const nuevosErrores: Record<string, string> = {};
    if (!equipoId) {
      nuevosErrores.equipo = 'Debe seleccionar un equipo.';
    } else {
      const eqElegido = equipos.find((eq) => String(eq.id) === equipoId);
      if (eqElegido && (eqElegido.estado === 2 || eqElegido.estado === 3)) {
        const textoEstado = eqElegido.estado === 2 ? 'fuera de servicio' : 'retirado';
        nuevosErrores.equipo = `No se pueden levantar tickets sobre un equipo ${textoEstado}.`;
      }
    }
    const textoDescripcion = descripcion.trim();
    if (!textoDescripcion) {
      nuevosErrores.descripcion = 'Debe proporcionar una descripción de la falla.';
    } else if (textoDescripcion.length > 500) {
      nuevosErrores.descripcion = 'Máximo 500 caracteres.';
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErrores(nuevosErrores);
      return;
    }

    const datos: FormularioNuevoTicket = {
      eqpId: equipoId,
      fotos: fotos.map((f) => f.archivo),
      lineas: [{ descripcion: textoDescripcion }],
    };
    await alGuardar?.(datos);
  };

  const equipoSeleccionado = equipos.find((eq) => String(eq.id) === equipoId);
  const ubicacionSeleccionada = ubicaciones.find((u) => String(u.id) === ubiId);

  const equipoBloqueado = estaGuardando || (!modoUsuario && equipoFijoId !== null) || esSoloLectura;
  const hayValorEdificio = Boolean(busquedas.edificioId ?? edificioId);
  const hayValorUbi = Boolean(busquedas.ubiId ?? ubiId);
  const hayValorEquipo = Boolean(busquedas.equipoId ?? equipoId);
  const nombreEquipoAMostrar =
    busquedas.equipoId ??
    (equipoSeleccionado
      ? textoEquipo(equipoSeleccionado)
      : ticketPrincipal
      ? ticketPrincipal.eqpNombre
      : '');

  return (
    <>
      <ModalFormulario
        estaAbierto={estaAbierto}
        alCerrar={alCerrar}
        titulo={
          tituloProp ||
          (modoDesestimacion
            ? 'Razón de desestimación'
            : esSoloLectura
            ? 'Detalle del Ticket'
            : 'Nuevo ticket de falla')
        }
        alEnviar={manejarEnvio}
        estaGuardando={estaGuardando || procesandoFotos}
        textoBotonConfirmar={
          textoBotonConfirmarProp ||
          (modoDesestimacion
            ? 'Cancelar OR'
            : 'Crear')
        }
        varianteBotonConfirmar={modoDesestimacion ? 'peligro' : 'confirmar'}
        iconoBotonConfirmar={modoDesestimacion ? <AlertTriangle size={14} /> : undefined}
        anchoMaximo="520px"
      >
        {/* Escáner primero (solo en modo admin): si lee bien rellena edificio, ubicación y equipo solo */}
        {!modoUsuario && equipoFijoId === null && !esSoloLectura && (
          <BotonAccion
            type="button"
            variante="cancelar"
            icono={<ScanBarcode size={14} />}
            texto="Escanear equipo"
            onClick={() => setEscanerAbierto(true)}
            disabled={estaGuardando || esSoloLectura}
            title="Escanear código de barras o número del equipo"
          />
        )}
        {/* Renglón 1: Edificio y Ubicación (se oculta en vista de usuarios autorizados) */}
        {!modoUsuario && !esSoloLectura && (
          <div className={estilos.fieldRow}>
            <div className={estilos.halfField}>
              <p className={estilos.halfLabel}>
                <span className={estilos.labelText}>Edificio</span>
              </p>
              <div className={estilos.contenedorSelectPersonalizado} ref={refSelectEdificio}>
                <div
                  className={`${estilos.input} ${estaGuardando ? estilos.inputDeshabilitado : ''}`}
                  onClick={() => {
                    if (!estaGuardando && menuAbierto !== 'edificioId') setMenuAbierto('edificioId');
                  }}
                >
                  <Building2
                    size={14}
                    className={`${estilos.iconoInput} ${hayValorEdificio ? estilosTicket.iconoInputConValor : ''}`}
                  />
                  <input
                    type="text"
                    className={`${estilos.inputElemento} ${estilosTicket.inputConFlecha}`}
                    placeholder="Seleccionar edificio..."
                    value={busquedas.edificioId ?? (edificios.find((e) => String(e.id) === edificioId)?.nombre || '')}
                    onChange={(e) => {
                      const valor = e.target.value;
                      setBusquedas((prev) => ({ ...prev, edificioId: valor }));
                      setMenuAbierto('edificioId');
                      if (!valor) {
                        setEdificioId('');
                        setUbiId('');
                        setBusquedas((prev) => ({ ...prev, edificioId: '', ubiId: '' }));
                      }
                    }}
                    onFocus={() => setMenuAbierto('edificioId')}
                    disabled={estaGuardando}
                  />
                  <ChevronDown
                    size={14}
                    className={`${estilos.dropdownIconPersonalizado} ${estilosTicket.flechaSelector} ${
                      menuAbierto === 'edificioId' ? estilos.dropdownIconRotado : ''
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!estaGuardando) {
                        setMenuAbierto((prev) => (prev === 'edificioId' ? null : 'edificioId'));
                      }
                    }}
                  />
                </div>
                {menuAbierto === 'edificioId' && (
                  <div className={`${estilos.listaOpcionesPersonalizada} ${estilosTicket.listaOpcionesAlta}`}>
                    {edificiosFiltrados.length === 0 ? (
                      <div className={estilos.opcionVacia}>No hay edificios disponibles</div>
                    ) : (
                      edificiosFiltrados.map((ed) => {
                        const estaSeleccionado = String(ed.id) === edificioId;
                        return (
                          <button
                            key={ed.id}
                            type="button"
                            className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ''}`}
                            onClick={() => {
                              setEdificioId(String(ed.id));
                              setBusquedas((prev) => ({ ...prev, edificioId: ed.nombre }));
                              if (ubiId) {
                                const ubiActual = ubicaciones.find((u) => String(u.id) === ubiId);
                                if (ubiActual && ubiActual.edificioId !== ed.id) {
                                  setUbiId('');
                                  setBusquedas((prev) => ({ ...prev, edificioId: ed.nombre, ubiId: '' }));
                                }
                              }
                              setMenuAbierto(null);
                            }}
                          >
                            {ed.nombre}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className={estilos.halfField}>
              <p className={estilos.halfLabel}>
                <span className={estilos.labelText}>Ubicación</span>
              </p>
              <div className={estilos.contenedorSelectPersonalizado} ref={refSelectUbi}>
                <div
                  className={`${estilos.input} ${estaGuardando ? estilos.inputDeshabilitado : ''}`}
                  onClick={() => {
                    if (!estaGuardando && menuAbierto !== 'ubiId') setMenuAbierto('ubiId');
                  }}
                >
                  <MapPin
                    size={14}
                    className={`${estilos.iconoInput} ${hayValorUbi ? estilosTicket.iconoInputConValor : ''}`}
                  />
                  <input
                    type="text"
                    className={`${estilos.inputElemento} ${estilosTicket.inputConFlecha}`}
                    placeholder="Seleccionar ubicación..."
                    value={busquedas.ubiId ?? (ubicacionSeleccionada ? nombreUbicacion(ubicacionSeleccionada) : '')}
                    onChange={(e) => {
                      const valor = e.target.value;
                      setBusquedas((prev) => ({ ...prev, ubiId: valor }));
                      setMenuAbierto('ubiId');
                      if (!valor) {
                        setUbiId('');
                      }
                    }}
                    onFocus={() => setMenuAbierto('ubiId')}
                    disabled={estaGuardando}
                  />
                  <ChevronDown
                    size={14}
                    className={`${estilos.dropdownIconPersonalizado} ${estilosTicket.flechaSelector} ${
                      menuAbierto === 'ubiId' ? estilos.dropdownIconRotado : ''
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!estaGuardando) {
                        setMenuAbierto((prev) => (prev === 'ubiId' ? null : 'ubiId'));
                      }
                    }}
                  />
                </div>
                {menuAbierto === 'ubiId' && (
                  <div className={estilos.listaOpcionesPersonalizada}>
                    {!edificioId ? (
                      <div className={estilos.opcionVacia}>Seleccionar edificio</div>
                    ) : ubicacionesFiltradas.length === 0 ? (
                      <div className={estilos.opcionVacia}>No hay ubicaciones disponibles</div>
                    ) : (
                      agruparPorPiso(ubicacionesFiltradas).map(([piso, offices]) => (
                        <React.Fragment key={`grupo-${piso}`}>
                          <div className={estilos.separadorEdificio}>{piso}</div>
                          {offices.map((u) => {
                            const estaSeleccionado = String(u.id) === ubiId;
                            return (
                              <button
                                key={u.id}
                                type="button"
                                className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ''}`}
                                onClick={() => {
                                  setUbiId(String(u.id));
                                  setBusquedas((prev) => ({ ...prev, ubiId: nombreUbicacion(u) }));
                                  setMenuAbierto(null);
                                }}
                              >
                                {nombreUbicacion(u)}
                              </button>
                            );
                          })}
                        </React.Fragment>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Renglón: Selector de Equipo */}
        <div className={estilos.field}>
          <p className={estilos.label}>
            <span className={estilos.labelText}>Equipo</span>
            {!esSoloLectura && <span className={estilos.required}>*</span>}
          </p>
          {modoUsuario ? (
            <div className={esSoloLectura ? undefined : estilosTicket.filaEquipoConEscaner}>
              {!esSoloLectura && (
                <button
                  type="button"
                  className={estilosTicket.botonEscanerEquipo}
                  onClick={() => setEscanerAbierto(true)}
                  disabled={equipoBloqueado}
                  title="Escanear código de barras del equipo"
                  aria-label="Escanear equipo"
                >
                  <ScanBarcode size={18} />
                </button>
              )}
              <div className={estilosTicket.contenedorSelectorEquipo} ref={refSelectEquipo}>
                <div
                  className={`${estilos.input} ${errores.equipo ? estilos.inputConError : ''} ${
                    equipoBloqueado ? estilos.inputDeshabilitado : ''
                  }`}
                  onClick={() => {
                    if (!equipoBloqueado && menuAbierto !== 'equipoId') setMenuAbierto('equipoId');
                  }}
                >
                  <Monitor
                    size={14}
                    className={`${estilos.iconoInput} ${hayValorEquipo ? estilosTicket.iconoInputConValor : ''}`}
                  />
                  <input
                    type="text"
                    className={`${estilos.inputElemento} ${!esSoloLectura ? estilosTicket.inputConFlecha : ''}`}
                    placeholder="Seleccionar equipo..."
                    value={nombreEquipoAMostrar}
                    onChange={(e) => {
                      const valor = e.target.value;
                      setBusquedas((prev) => ({ ...prev, equipoId: valor }));
                      setMenuAbierto('equipoId');
                      if (!valor) {
                        setEquipoId('');
                      }
                    }}
                    onFocus={() => {
                      if (!equipoBloqueado) {
                        setMenuAbierto('equipoId');
                      }
                    }}
                    disabled={equipoBloqueado}
                  />
                  {!esSoloLectura && (
                    <ChevronDown
                      size={14}
                      className={`${estilos.dropdownIconPersonalizado} ${estilosTicket.flechaSelector} ${
                        menuAbierto === 'equipoId' ? estilos.dropdownIconRotado : ''
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!equipoBloqueado) {
                          setMenuAbierto((prev) => (prev === 'equipoId' ? null : 'equipoId'));
                        }
                      }}
                    />
                  )}
                </div>
                {menuAbierto === 'equipoId' && (
                  <div className={`${estilos.listaOpcionesPersonalizada} ${estilosTicket.listaOpcionesAlta}`}>
                    {equiposFiltrados.length === 0 ? (
                      <div className={estilos.opcionVacia}>No se encontraron equipos</div>
                    ) : (
                      equiposFiltrados.map((eq) => {
                        const estaSeleccionado = String(eq.id) === equipoId;
                        return (
                          <button
                            key={eq.id}
                            type="button"
                            className={`${estilos.opcionPersonalizada} ${estilosTicket.opcionEquipo} ${
                              estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ''
                            }`}
                            onClick={() => {
                              setEquipoId(String(eq.id));
                              setBusquedas((prev) => ({ ...prev, equipoId: textoEquipo(eq) }));
                              if (eq.ubiId) {
                                setUbiId(String(eq.ubiId));
                                const ubiObj = ubicaciones.find((u) => u.id === eq.ubiId);
                                if (ubiObj) {
                                  const edObj = edificios.find((e) => e.id === ubiObj.edificioId);
                                  setBusquedas((prev) => ({
                                    ...prev,
                                    equipoId: textoEquipo(eq),
                                    ubiId: nombreUbicacion(ubiObj),
                                    edificioId: edObj ? edObj.nombre : (prev.edificioId || ''),
                                  }));
                                  if (ubiObj.edificioId) {
                                    setEdificioId(String(ubiObj.edificioId));
                                  }
                                }
                              } else if (eq.edificioId) {
                                setEdificioId(String(eq.edificioId));
                                const edObj = edificios.find((e) => e.id === eq.edificioId);
                                if (edObj) {
                                  setBusquedas((prev) => ({
                                    ...prev,
                                    equipoId: textoEquipo(eq),
                                    edificioId: edObj.nombre,
                                  }));
                                }
                              }
                              setMenuAbierto(null);
                              limpiarError('equipo');
                            }}
                          >
                            <span className={estilosTicket.opcionEquipoNombre}>{textoEquipo(eq)}</span>
                            <span className={estilosTicket.opcionEquipoMeta}>
                              {eq.edificioNombre} · {eq.ubiDescripcion}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className={estilos.contenedorSelectPersonalizado} ref={refSelectEquipo}>
              <div
                className={`${estilos.input} ${errores.equipo ? estilos.inputConError : ''} ${
                  equipoBloqueado ? estilos.inputDeshabilitado : ''
                }`}
                onClick={() => {
                  if (!equipoBloqueado && menuAbierto !== 'equipoId') setMenuAbierto('equipoId');
                }}
              >
                <Monitor
                  size={14}
                  className={`${estilos.iconoInput} ${hayValorEquipo ? estilosTicket.iconoInputConValor : ''}`}
                />
                <input
                  type="text"
                  className={`${estilos.inputElemento} ${!esSoloLectura ? estilosTicket.inputConFlecha : ''}`}
                  placeholder="Seleccionar equipo..."
                  value={nombreEquipoAMostrar}
                  onChange={(e) => {
                    const valor = e.target.value;
                    setBusquedas((prev) => ({ ...prev, equipoId: valor }));
                    setMenuAbierto('equipoId');
                    if (!valor) {
                      setEquipoId('');
                    }
                  }}
                  onFocus={() => {
                    if (!equipoBloqueado) {
                      setMenuAbierto('equipoId');
                    }
                  }}
                  disabled={equipoBloqueado}
                />
                {!esSoloLectura && (
                  <ChevronDown
                    size={14}
                    className={`${estilos.dropdownIconPersonalizado} ${estilosTicket.flechaSelector} ${
                      menuAbierto === 'equipoId' ? estilos.dropdownIconRotado : ''
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!equipoBloqueado) {
                        setMenuAbierto((prev) => (prev === 'equipoId' ? null : 'equipoId'));
                      }
                    }}
                  />
                )}
              </div>
              {menuAbierto === 'equipoId' && (
                <div className={`${estilos.listaOpcionesPersonalizada} ${estilosTicket.listaOpcionesAlta}`}>
                  {equiposFiltrados.length === 0 ? (
                    <div className={estilos.opcionVacia}>No se encontraron equipos</div>
                  ) : (
                    equiposFiltrados.map((eq) => {
                      const estaSeleccionado = String(eq.id) === equipoId;
                      return (
                        <button
                          key={eq.id}
                          type="button"
                          className={`${estilos.opcionPersonalizada} ${estilosTicket.opcionEquipo} ${
                            estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ''
                          }`}
                          onClick={() => {
                            setEquipoId(String(eq.id));
                            setBusquedas((prev) => ({ ...prev, equipoId: textoEquipo(eq) }));
                            if (eq.ubiId) {
                              setUbiId(String(eq.ubiId));
                              const ubiObj = ubicaciones.find((u) => u.id === eq.ubiId);
                              if (ubiObj) {
                                const edObj = edificios.find((e) => e.id === ubiObj.edificioId);
                                setBusquedas((prev) => ({
                                  ...prev,
                                  equipoId: textoEquipo(eq),
                                  ubiId: nombreUbicacion(ubiObj),
                                  edificioId: edObj ? edObj.nombre : (prev.edificioId || ''),
                                }));
                                if (ubiObj.edificioId) {
                                  setEdificioId(String(ubiObj.edificioId));
                                }
                              }
                            } else if (eq.edificioId) {
                              setEdificioId(String(eq.edificioId));
                              const edObj = edificios.find((e) => e.id === eq.edificioId);
                              if (edObj) {
                                setBusquedas((prev) => ({
                                  ...prev,
                                  equipoId: textoEquipo(eq),
                                  edificioId: edObj.nombre,
                                }));
                              }
                            }
                            setMenuAbierto(null);
                            limpiarError('equipo');
                          }}
                        >
                          <span className={estilosTicket.opcionEquipoNombre}>{textoEquipo(eq)}</span>
                          <span className={estilosTicket.opcionEquipoMeta}>
                            {eq.edificioNombre} · {eq.ubiDescripcion}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}
          {errores.equipo && <span className={estilos.etiquetaErrorFormato}>{errores.equipo}</span>}
          {(equipoSeleccionado || ticketPrincipal) && (
            <span className={estilosTicket.infoEquipo}>
              <MapPin size={12} />{' '}
              {equipoSeleccionado
                ? `${equipoSeleccionado.edificioNombre} · ${equipoSeleccionado.ubiDescripcion}${
                    equipoSeleccionado.tipoNombre ? ` · ${equipoSeleccionado.tipoNombre}` : ''
                  }`
                : `${ticketPrincipal?.edificioNombre || ''} · ${ticketPrincipal?.ubiDescripcion || ''}${
                    ticketPrincipal?.eqpTipoNombre ? ` · ${ticketPrincipal.eqpTipoNombre}` : ''
                  }`}
            </span>
          )}
        </div>

        {/* Renglón 3: Descripción de la falla */}
        <div className={estilos.field}>
          <p className={estilos.label}>
            <span className={estilos.labelText}>Descripción de la falla</span>
            {!esSoloLectura && <span className={estilos.required}>*</span>}
          </p>
          <div
            className={`${estilos.textareaContenedor} ${
              errores.descripcion ? estilos.inputConError : ''
            } ${esSoloLectura ? estilos.inputDeshabilitado : ''}`}
          >
            <FileText size={14} className={estilos.iconoInputTextarea} />
            <textarea
              rows={3}
              maxLength={500}
              className={estilos.textareaElemento}
              placeholder="Describa la falla detalladamente..."
              value={descripcion}
              onChange={(ev) => manejarCambioDescripcion(ev.target.value)}
              disabled={estaGuardando || esSoloLectura}
            />
          </div>
          {errores.descripcion && <span className={estilos.etiquetaErrorFormato}>{errores.descripcion}</span>}
        </div>

        {/* Capturas de la falla */}
        <div className={estilos.field}>
          <p className={estilos.label}>
            <span className={estilos.labelText}>
              Capturas de la falla ({evidenciasRemotas.length + fotos.length})
            </span>
          </p>
          {esSoloLectura && evidenciasRemotas.length === 0 && fotos.length === 0 ? (
            <p className={estilosTicket.textoSinFotos}>No se adjuntaron capturas de la falla.</p>
          ) : (
            <div className={estilosTicket.contenedorGaleria}>
              <div className={estilosTicket.galeriaScrolleable}>
                {/* Evidencias del ticket existente */}
                {evidenciasRemotas.map((ev) => (
                  <div key={ev.id} className={estilosTicket.marcoFoto}>
                    <img
                      src={ev.url}
                      alt="Captura de la falla"
                      className={estilosTicket.miniatura}
                      onClick={() => setFotoAmpliada(ev.url)}
                      title="Clic para ampliar imagen"
                    />
                  </div>
                ))}

                {/* Evidencias locales agregadas */}
                {fotos.map((f) => (
                  <div key={f.id} className={estilosTicket.marcoFoto}>
                    <img
                      src={f.vistaPrevia}
                      alt="Captura de la falla"
                      className={estilosTicket.miniatura}
                      onClick={() => setFotoAmpliada(f.vistaPrevia)}
                      title="Clic para ampliar imagen"
                    />
                    {!esSoloLectura && (
                      <button
                        type="button"
                        className={estilosTicket.botonQuitarFoto}
                        onClick={() => quitarFoto(f.id)}
                        disabled={estaGuardando || procesandoFotos}
                        title="Quitar foto"
                        aria-label="Quitar foto"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                ))}

                {!esSoloLectura && (
                  <>
                    <input
                      ref={refInputFotos}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      hidden
                      onChange={manejarElegirFotos}
                      disabled={estaGuardando || procesandoFotos}
                    />
                    <input
                      ref={refInputCamara}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      hidden
                      onChange={manejarElegirFotos}
                      disabled={estaGuardando || procesandoFotos}
                    />

                    {fotos.length < MAX_FOTOS_POR_TICKET && (
                      <>
                        <button
                          type="button"
                          className={`${estilosTicket.botonAgregarFotoCuadrado} ${estaGuardando || procesandoFotos ? estilosTicket.deshabilitado : ''}`}
                          onClick={() => !estaGuardando && !procesandoFotos && refInputCamara.current?.click()}
                          disabled={estaGuardando || procesandoFotos}
                          title="Tomar foto con la cámara"
                          aria-label="Tomar foto con la cámara"
                        >
                          <Camera size={18} strokeWidth={1.5} />
                          <span>Cámara</span>
                        </button>
                        <button
                          type="button"
                          className={`${estilosTicket.botonAgregarFotoCuadrado} ${estaGuardando || procesandoFotos ? estilosTicket.deshabilitado : ''}`}
                          onClick={() => !estaGuardando && !procesandoFotos && refInputFotos.current?.click()}
                          disabled={estaGuardando || procesandoFotos}
                          title="Elegir fotos de la galería o archivos"
                          aria-label="Elegir fotos de la galería o archivos"
                        >
                          <Images size={18} strokeWidth={1.5} />
                          <span>Galería</span>
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
          {errores.fotos && <span className={estilos.etiquetaErrorFormato}>{errores.fotos}</span>}
        </div>
        {/* Razón de desestimación (solo en modo desestimación) */}
        {modoDesestimacion && (
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>Razón de desestimación</span>
              <span className={estilos.required}>*</span>
            </p>
            <div className={`${estilos.textareaContenedor} ${errores.motivoDesestimacion ? estilos.inputConError : ''}`}>
              <FileText size={14} className={estilos.iconoInputTextarea} />
              <textarea
                ref={refTextareaDesestimacion}
                rows={3}
                maxLength={500}
                className={estilos.textareaElemento}
                placeholder="Explicá el motivo por el cual se desestima el ticket..."
                value={motivoDesestimacion}
                onChange={(ev) => {
                  setMotivoDesestimacion(ev.target.value);
                  if (errores.motivoDesestimacion) {
                    setErrores((prev) => {
                      const copia = { ...prev };
                      delete copia.motivoDesestimacion;
                      return copia;
                    });
                  }
                }}
                disabled={estaGuardando}
              />
            </div>
            {errores.motivoDesestimacion && (
              <span className={estilos.etiquetaErrorFormato}>{errores.motivoDesestimacion}</span>
            )}
          </div>
        )}
      </ModalFormulario>

      <VisorImagen url={fotoAmpliada} alCerrar={() => setFotoAmpliada(null)} />

      <EscanerCodigo
        estaAbierto={escanerAbierto}
        alCerrar={() => setEscanerAbierto(false)}
        alDetectar={aplicarEquipoEscaneado}
        alCargaManual={() => setEscanerAbierto(false)}
      />
    </>
  );
};

export default FormularioTicket;
