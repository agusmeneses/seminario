import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Monitor, FileText, Plus, Trash2, ChevronDown, User, MapPin, Building2, Search, Camera, X } from 'lucide-react';
import type { FormularioNuevoTicket } from '../../../types/ticket';
import { ModalFormulario } from '../../../components/ModalFormulario';
import { VisorImagen } from '../../../components/VisorImagen';
import { validarFoto, MAX_FOTOS_POR_TICKET } from '../../../lib/evidencias';
import { normalizarTexto } from '../../../lib/utilsBusqueda';
import estilos from '../../../components/ModalFormulario.module.css';
import estilosTicket from './FormularioTicket.module.css';

export interface EquipoOpcionTicket {
  id: number;
  nombre: string;
  codigo: string | null;
  ubiId: number;
  ubiDescripcion: string;
  edificioId: number | null;
  edificioNombre: string;
  modelo?: string | null;
}

export interface EdificioOpcionTicket {
  id: number;
  nombre: string;
}

export interface UbicacionOpcionTicket {
  id: number;
  descripcion: string;
  edificioId: number;
}

export interface ReporteroOpcionTicket {
  legajo: number;
  nombre: string;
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
  alGuardar: (datos: FormularioNuevoTicket) => Promise<void> | void;
  equipos: EquipoOpcionTicket[];
  edificios: EdificioOpcionTicket[];
  ubicaciones: UbicacionOpcionTicket[];
  equipoFijoId?: number | null;
  // El admin crea por otro: elige el usuario autorizado que reporta (FK válida).
  mostrarSelectorReportero?: boolean;
  reporteros?: ReporteroOpcionTicket[];
}

export const FormularioTicket: React.FC<PropiedadesFormularioTicket> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardar,
  equipos,
  edificios,
  ubicaciones,
  equipoFijoId = null,
  mostrarSelectorReportero = false,
  reporteros = [],
}) => {
  const [edificioId, setEdificioId] = useState<string>('');
  const [ubiId, setUbiId] = useState<string>('');
  const [busquedaEquipo, setBusquedaEquipo] = useState<string>('');
  const [equipoId, setEquipoId] = useState<string>('');
  const [reporteroLeg, setReporteroLeg] = useState<string>('');
  const [lineas, setLineas] = useState<string[]>(['']);
  const [fotos, setFotos] = useState<FotoPrevia[]>([]);
  const [fotoAmpliada, setFotoAmpliada] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [menuEquipoAbierto, setMenuEquipoAbierto] = useState<boolean>(false);
  const [menuEdificioAbierto, setMenuEdificioAbierto] = useState<boolean>(false);
  const [menuUbiAbierto, setMenuUbiAbierto] = useState<boolean>(false);
  const [menuReporteroAbierto, setMenuReporteroAbierto] = useState<boolean>(false);
  const refSelectEquipo = useRef<HTMLDivElement>(null);
  const refSelectEdificio = useRef<HTMLDivElement>(null);
  const refSelectUbi = useRef<HTMLDivElement>(null);
  const refSelectReportero = useRef<HTMLDivElement>(null);
  const refInputFotos = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (estaAbierto) {
      fotos.forEach((f) => URL.revokeObjectURL(f.vistaPrevia));
      setEdificioId('');
      setUbiId('');
      setBusquedaEquipo('');
      setEquipoId(equipoFijoId ? String(equipoFijoId) : '');
      setReporteroLeg('');
      setLineas(['']);
      setFotos([]);
      setFotoAmpliada(null);
      setErrores({});
      setMenuEquipoAbierto(false);
      setMenuEdificioAbierto(false);
      setMenuUbiAbierto(false);
      setMenuReporteroAbierto(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estaAbierto, equipoFijoId]);

  // Cierra los menús al hacer clic fuera (igual que FormularioTareaGenerica)
  useEffect(() => {
    const manejarClicFuera = (evento: MouseEvent) => {
      const objetivo = evento.target as Node;
      if (refSelectEquipo.current && !refSelectEquipo.current.contains(objetivo)) setMenuEquipoAbierto(false);
      if (refSelectEdificio.current && !refSelectEdificio.current.contains(objetivo)) setMenuEdificioAbierto(false);
      if (refSelectUbi.current && !refSelectUbi.current.contains(objetivo)) setMenuUbiAbierto(false);
      if (refSelectReportero.current && !refSelectReportero.current.contains(objetivo)) setMenuReporteroAbierto(false);
    };
    document.addEventListener('mousedown', manejarClicFuera);
    return () => {
      document.removeEventListener('mousedown', manejarClicFuera);
    };
  }, []);

  // Ubicaciones filtradas por edificio
  const ubicacionesFiltradas = useMemo(() => {
    if (!edificioId) return ubicaciones;
    return ubicaciones.filter((u) => String(u.edificioId) === edificioId);
  }, [ubicaciones, edificioId]);

  // Equipos filtrados por edificio, ubicación y texto (nombre, ID o código)
  const equiposFiltrados = useMemo(() => {
    const texto = normalizarTexto(busquedaEquipo);
    return equipos.filter((eq) => {
      if (edificioId && String(eq.edificioId) !== edificioId) return false;
      if (ubiId && String(eq.ubiId) !== ubiId) return false;
      if (!texto) return true;
      return (
        normalizarTexto(eq.nombre).includes(texto) ||
        String(eq.id).includes(texto) ||
        normalizarTexto(eq.codigo).includes(texto)
      );
    });
  }, [equipos, edificioId, ubiId, busquedaEquipo]);

  const seleccionarEdificio = (id: string) => {
    setEdificioId(id);
    setUbiId('');
    setMenuEdificioAbierto(false);
  };

  const seleccionarUbi = (id: string) => {
    setUbiId(id);
    setMenuUbiAbierto(false);
  };

  const seleccionarEquipo = (id: string) => {
    setEquipoId(id);
    setMenuEquipoAbierto(false);
    if (errores.equipo) {
      setErrores((prev) => {
        const copia = { ...prev };
        delete copia.equipo;
        return copia;
      });
    }
  };

  const seleccionarReportero = (leg: string) => {
    setReporteroLeg(leg);
    setMenuReporteroAbierto(false);
    if (errores.reportero) {
      setErrores((prev) => {
        const copia = { ...prev };
        delete copia.reportero;
        return copia;
      });
    }
  };

  const manejarCambioLinea = (indice: number, valor: string) => {
    setLineas((prev) => prev.map((l, i) => (i === indice ? valor : l)));
    if (errores[`linea_${indice}`]) {
      setErrores((prev) => {
        const copia = { ...prev };
        delete copia[`linea_${indice}`];
        return copia;
      });
    }
  };

  const agregarLinea = () => {
    if (lineas.length >= 10) return;
    setLineas((prev) => [...prev, '']);
  };

  const quitarLinea = (indice: number) => {
    if (lineas.length <= 1) return;
    setLineas((prev) => prev.filter((_, i) => i !== indice));
  };

  const manejarElegirFotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const elegidos = Array.from(e.target.files || []);
    e.target.value = '';
    if (elegidos.length === 0) return;
    const lugar = MAX_FOTOS_POR_TICKET - fotos.length;
    for (const archivo of elegidos.slice(0, lugar)) {
      const motivo = validarFoto(archivo);
      if (motivo) {
        setErrores((prev) => ({ ...prev, fotos: `${archivo.name}: ${motivo}` }));
        continue;
      }
      const previa: FotoPrevia = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        archivo,
        vistaPrevia: URL.createObjectURL(archivo),
      };
      setFotos((prev) => [...prev, previa]);
    }
    setErrores((prev) => {
      if (!prev.fotos) return prev;
      const copia = { ...prev };
      delete copia.fotos;
      return copia;
    });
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
    const nuevosErrores: Record<string, string> = {};
    if (!equipoId) {
      nuevosErrores.equipo = 'Debe seleccionar un equipo.';
    }
    if (mostrarSelectorReportero && !reporteroLeg) {
      nuevosErrores.reportero = 'Debe seleccionar quién reporta.';
    }
    const lineasLimpias = lineas.map((l) => l.trim());
    lineasLimpias.forEach((texto, i) => {
      if (!texto) {
        nuevosErrores[`linea_${i}`] = 'Campo obligatorio.';
      } else if (texto.length > 500) {
        nuevosErrores[`linea_${i}`] = 'Máx 500 carac.';
      }
    });
    if (lineasLimpias.every((t) => !t)) {
      nuevosErrores.lineas = 'Agrega al menos una descripción de falla.';
    }
    if (Object.keys(nuevosErrores).length > 0) {
      setErrores(nuevosErrores);
      return;
    }
    await alGuardar({
      eqpId: equipoId,
      ...(mostrarSelectorReportero ? { usrautLeg: reporteroLeg } : {}),
      fotos: fotos.map((f) => f.archivo),
      lineas: lineasLimpias.filter((t) => t).map((descripcion) => ({ descripcion })),
    });
  };

  const equipoSeleccionado = equipos.find((eq) => String(eq.id) === equipoId);
  const edificioSeleccionado = edificios.find((ed) => String(ed.id) === edificioId);
  const ubiSeleccionada = ubicaciones.find((u) => String(u.id) === ubiId);
  const reporteroSeleccionado = reporteros.find((r) => String(r.legajo) === reporteroLeg);

  return (
    <>
      <ModalFormulario
        estaAbierto={estaAbierto}
        alCerrar={alCerrar}
        titulo="Nuevo ticket de falla"
        alEnviar={manejarEnvio}
        estaGuardando={estaGuardando}
        textoBotonConfirmar="Crear"
      >
        {/* Dónde está el equipo: edificio y ubicación para acotar la búsqueda */}
        <div className={estilos.fieldRow}>
          <div className={estilos.halfField}>
            <p className={estilos.halfLabel}>
              <span className={estilos.labelText}>Edificio (¿dónde está?)</span>
            </p>
            <div className={estilos.contenedorSelectPersonalizado} ref={refSelectEdificio}>
              <div
                role="button"
                tabIndex={0}
                className={`${estilos.botonSelectPersonalizado} ${estaGuardando ? estilos.inputDeshabilitado : ''}`}
                onClick={() => !estaGuardando && setMenuEdificioAbierto((prev) => !prev)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (!estaGuardando) setMenuEdificioAbierto((prev) => !prev);
                  }
                }}
              >
                <Building2 size={14} className={estilos.iconoInputPersonalizado} />
                <span className={`${estilos.textoSelectPersonalizado} ${!edificioSeleccionado ? estilos.textoPlaceholder : ''}`}>
                  {edificioSeleccionado ? edificioSeleccionado.nombre : 'Todos los edificios'}
                </span>
                {edificioId && !estaGuardando && (
                  <button
                    type="button"
                    className={estilos.btnClearInputRelativo}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      seleccionarEdificio('');
                      setMenuEdificioAbierto(true);
                    }}
                    title="Borrar selección de edificio"
                    aria-label="Borrar selección de edificio"
                  >
                    <X size={13} />
                  </button>
                )}
                <ChevronDown size={14} className={`${estilos.dropdownIconPersonalizado} ${menuEdificioAbierto ? estilos.dropdownIconRotado : ''}`} />
              </div>
              {menuEdificioAbierto && (
                <div className={estilos.listaOpcionesPersonalizada}>
                  <button type="button" className={estilos.opcionPersonalizada} onClick={() => seleccionarEdificio('')}>
                    Todos los edificios
                  </button>
                  {edificios.map((ed) => (
                    <button
                      key={ed.id}
                      type="button"
                      className={`${estilos.opcionPersonalizada} ${String(ed.id) === edificioId ? estilos.opcionPersonalizadaSeleccionada : ''}`}
                      onClick={() => seleccionarEdificio(String(ed.id))}
                    >
                      {ed.nombre}
                    </button>
                  ))}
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
                role="button"
                tabIndex={0}
                className={`${estilos.botonSelectPersonalizado} ${estaGuardando ? estilos.inputDeshabilitado : ''}`}
                onClick={() => !estaGuardando && setMenuUbiAbierto((prev) => !prev)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (!estaGuardando) setMenuUbiAbierto((prev) => !prev);
                  }
                }}
              >
                <MapPin size={14} className={estilos.iconoInputPersonalizado} />
                <span className={`${estilos.textoSelectPersonalizado} ${!ubiSeleccionada ? estilos.textoPlaceholder : ''}`}>
                  {ubiSeleccionada ? ubiSeleccionada.descripcion : 'Todas las ubicaciones'}
                </span>
                {ubiId && !estaGuardando && (
                  <button
                    type="button"
                    className={estilos.btnClearInputRelativo}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      seleccionarUbi('');
                      setMenuUbiAbierto(true);
                    }}
                    title="Borrar selección de ubicación"
                    aria-label="Borrar selección de ubicación"
                  >
                    <X size={13} />
                  </button>
                )}
                <ChevronDown size={14} className={`${estilos.dropdownIconPersonalizado} ${menuUbiAbierto ? estilos.dropdownIconRotado : ''}`} />
              </div>
              {menuUbiAbierto && (
                <div className={estilos.listaOpcionesPersonalizada}>
                  <button type="button" className={estilos.opcionPersonalizada} onClick={() => seleccionarUbi('')}>
                    Todas las ubicaciones
                  </button>
                  {ubicacionesFiltradas.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      className={`${estilos.opcionPersonalizada} ${String(u.id) === ubiId ? estilos.opcionPersonalizadaSeleccionada : ''}`}
                      onClick={() => seleccionarUbi(String(u.id))}
                    >
                      {u.descripcion}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Selector de Equipo con búsqueda por nombre, ID o código */}
        <div className={estilos.field}>
          <p className={estilos.label}>
            <span className={estilos.labelText}>Equipo</span>
            <span className={estilos.required}>*</span>
          </p>
          <div className={estilos.contenedorSelectPersonalizado} ref={refSelectEquipo}>
            <div
              role="button"
              tabIndex={0}
              className={`${estilos.botonSelectPersonalizado} ${errores.equipo ? estilos.inputConError : ''} ${estaGuardando || equipoFijoId !== null ? estilos.inputDeshabilitado : ''}`}
              onClick={() => !estaGuardando && equipoFijoId === null && setMenuEquipoAbierto((prev) => !prev)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (!estaGuardando && equipoFijoId === null) setMenuEquipoAbierto((prev) => !prev);
                }
              }}
            >
              <Monitor size={14} className={estilos.iconoInputPersonalizado} />
              <span className={`${estilos.textoSelectPersonalizado} ${!equipoSeleccionado ? estilos.textoPlaceholder : ''}`}>
                {equipoSeleccionado
                  ? `${equipoSeleccionado.nombre}${equipoSeleccionado.codigo ? ` · ${equipoSeleccionado.codigo}` : ''}`
                  : 'Seleccione un equipo...'}
              </span>
              {equipoId && !estaGuardando && equipoFijoId === null && (
                <button
                  type="button"
                  className={estilos.btnClearInputRelativo}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    seleccionarEquipo('');
                    setBusquedaEquipo('');
                    setMenuEquipoAbierto(true);
                  }}
                  title="Borrar selección de equipo"
                  aria-label="Borrar selección de equipo"
                >
                  <X size={13} />
                </button>
              )}
              <ChevronDown size={14} className={`${estilos.dropdownIconPersonalizado} ${menuEquipoAbierto ? estilos.dropdownIconRotado : ''}`} />
            </div>
            {menuEquipoAbierto && (
              <div className={estilos.listaOpcionesPersonalizada}>
                <div className={estilosTicket.buscadorEquipo}>
                  <Search size={14} className={estilosTicket.iconoBuscador} />
                  <input
                    type="text"
                    className={estilosTicket.inputBuscador}
                    placeholder="Buscar por nombre, ID o código..."
                    value={busquedaEquipo}
                    onChange={(ev) => setBusquedaEquipo(ev.target.value)}
                    onClick={(ev) => ev.stopPropagation()}
                  />
                </div>
                {equiposFiltrados.length === 0 ? (
                  <div className={estilos.opcionVacia}>No se encontraron equipos</div>
                ) : (
                  equiposFiltrados.map((eq) => {
                    const estaSeleccionado = String(eq.id) === equipoId;
                    return (
                      <button
                        key={eq.id}
                        type="button"
                        className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ''}`}
                        onClick={() => seleccionarEquipo(String(eq.id))}
                      >
                        <span className={estilosTicket.opcionEquipoNombre}>
                          {eq.nombre} (#{eq.id}){eq.codigo ? ` · ${eq.codigo}` : ''}
                        </span>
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
          {errores.equipo && <span className={estilos.etiquetaErrorFormato}>{errores.equipo}</span>}
          {equipoSeleccionado && (
            <span className={estilosTicket.infoEquipo}>
              <MapPin size={12} /> {equipoSeleccionado.edificioNombre} · {equipoSeleccionado.ubiDescripcion}
              {equipoSeleccionado.codigo ? ` · ${equipoSeleccionado.codigo}` : ''}
            </span>
          )}
        </div>

        {/* Selector de reportero: solo lo ve el admin (elige el usuario autorizado que reporta) */}
        {mostrarSelectorReportero && (
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>Reportado por</span>
              <span className={estilos.required}>*</span>
            </p>
            <div className={estilos.contenedorSelectPersonalizado} ref={refSelectReportero}>
              <div
                role="button"
                tabIndex={0}
                className={`${estilos.botonSelectPersonalizado} ${errores.reportero ? estilos.inputConError : ''} ${estaGuardando ? estilos.inputDeshabilitado : ''}`}
                onClick={() => !estaGuardando && setMenuReporteroAbierto((prev) => !prev)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (!estaGuardando) setMenuReporteroAbierto((prev) => !prev);
                  }
                }}
              >
                <User size={14} className={estilos.iconoInputPersonalizado} />
                <span className={`${estilos.textoSelectPersonalizado} ${!reporteroSeleccionado ? estilos.textoPlaceholder : ''}`}>
                  {reporteroSeleccionado ? `${reporteroSeleccionado.nombre} (#${reporteroSeleccionado.legajo})` : 'Seleccione quién reporta...'}
                </span>
                {reporteroLeg && !estaGuardando && (
                  <button
                    type="button"
                    className={estilos.btnClearInputRelativo}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      seleccionarReportero('');
                      setMenuReporteroAbierto(true);
                    }}
                    title="Borrar selección de reportero"
                    aria-label="Borrar selección de reportero"
                  >
                    <X size={13} />
                  </button>
                )}
                <ChevronDown size={14} className={`${estilos.dropdownIconPersonalizado} ${menuReporteroAbierto ? estilos.dropdownIconRotado : ''}`} />
              </div>
              {menuReporteroAbierto && (
                <div className={estilos.listaOpcionesPersonalizada}>
                  {reporteros.length === 0 ? (
                    <div className={estilos.opcionVacia}>No hay usuarios autorizados</div>
                  ) : (
                    reporteros.map((rep) => {
                      const estaSeleccionado = String(rep.legajo) === reporteroLeg;
                      return (
                        <button
                          key={rep.legajo}
                          type="button"
                          className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ''}`}
                          onClick={() => seleccionarReportero(String(rep.legajo))}
                        >
                          {rep.nombre} (#{rep.legajo})
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
            {errores.reportero && <span className={estilos.etiquetaErrorFormato}>{errores.reportero}</span>}
          </div>
        )}

        {/* Líneas de falla con estilos del sistema */}
        <div className={estilos.field}>
          <p className={estilos.label}>
            <span className={estilos.labelText}>Fallas reportadas (una línea por falla)</span>
            <span className={estilos.required}>*</span>
          </p>
          <span className={estilosTicket.contadorLineas}>{lineas.length}/10 líneas</span>
          <div className={estilosTicket.listaLineas}>
            {lineas.map((texto, i) => (
              <div key={i} className={estilosTicket.filaLinea}>
                <div className={`${estilos.textareaContenedor} ${estilosTicket.contenedorLinea} ${errores[`linea_${i}`] ? estilos.inputConError : ''}`}>
                  <FileText size={14} className={estilos.iconoInputTextarea} />
                  <textarea
                    rows={2}
                    maxLength={500}
                    className={estilos.textareaElemento}
                    placeholder={`Línea ${i + 1}: describa la falla del equipo...`}
                    value={texto}
                    onChange={(ev) => manejarCambioLinea(i, ev.target.value)}
                    disabled={estaGuardando}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => quitarLinea(i)}
                  disabled={estaGuardando || lineas.length <= 1}
                  title="Quitar línea"
                  aria-label={`Quitar línea ${i + 1}`}
                  className={estilosTicket.botonQuitar}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          {Object.entries(errores)
            .filter(([k]) => k.startsWith('linea_'))
            .map(([k, v]) => (
              <span key={k} className={estilos.etiquetaErrorFormato}>{v}</span>
            ))}
          {errores.lineas && <span className={estilos.etiquetaErrorFormato}>{errores.lineas}</span>}
          <button
            type="button"
            onClick={agregarLinea}
            disabled={estaGuardando || lineas.length >= 10}
            className={estilosTicket.botonAgregar}
          >
            <Plus size={14} /> Agregar otra falla
          </button>
        </div>

        {/* Capturas de la falla */}
        <div className={estilos.field}>
          <p className={estilos.label}>
            <span className={estilos.labelText}>Capturas de la falla</span>
          </p>
          <input
            ref={refInputFotos}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            hidden
            onChange={manejarElegirFotos}
            disabled={estaGuardando}
          />
          {fotos.length > 0 && (
            <div className={estilosTicket.galeria}>
              {fotos.map((f) => (
                <div key={f.id} className={estilosTicket.marcoFoto}>
                  <img
                    src={f.vistaPrevia}
                    alt="Captura de la falla"
                    className={estilosTicket.miniatura}
                    onClick={() => setFotoAmpliada(f.vistaPrevia)}
                  />
                  <button
                    type="button"
                    className={estilosTicket.botonQuitarFoto}
                    onClick={() => quitarFoto(f.id)}
                    disabled={estaGuardando}
                    title="Quitar foto"
                    aria-label="Quitar foto"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
          {errores.fotos && <span className={estilos.etiquetaErrorFormato}>{errores.fotos}</span>}
          {fotos.length < MAX_FOTOS_POR_TICKET && (
            <button
              type="button"
              onClick={() => refInputFotos.current?.click()}
              disabled={estaGuardando}
              className={estilosTicket.botonAgregar}
            >
              <Camera size={14} /> Agregar capturas
            </button>
          )}
        </div>
      </ModalFormulario>

      <VisorImagen url={fotoAmpliada} alCerrar={() => setFotoAmpliada(null)} />
    </>
  );
};

export default FormularioTicket;
