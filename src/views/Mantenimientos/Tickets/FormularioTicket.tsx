import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Monitor, FileText, ChevronDown, MapPin, Camera, X, Building2 } from 'lucide-react';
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
  tipoNombre?: string;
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
}) => {
  const [edificioId, setEdificioId] = useState<string>('');
  const [ubiId, setUbiId] = useState<string>('');
  const [equipoId, setEquipoId] = useState<string>('');
  const [busquedas, setBusquedas] = useState<{
    edificioId?: string;
    ubiId?: string;
    equipoId?: string;
  }>({});
  const [menuAbierto, setMenuAbierto] = useState<'edificioId' | 'ubiId' | 'equipoId' | null>(null);

  const [descripcion, setDescripcion] = useState<string>('');
  const [fotos, setFotos] = useState<FotoPrevia[]>([]);
  const [fotoAmpliada, setFotoAmpliada] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const refSelectEdificio = useRef<HTMLDivElement>(null);
  const refSelectUbi = useRef<HTMLDivElement>(null);
  const refSelectEquipo = useRef<HTMLDivElement>(null);
  const refInputFotos = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (estaAbierto) {
      fotos.forEach((f) => URL.revokeObjectURL(f.vistaPrevia));
      setEdificioId('');
      setUbiId('');
      setEquipoId(equipoFijoId ? String(equipoFijoId) : '');
      setBusquedas({});
      setDescripcion('');
      setFotos([]);
      setFotoAmpliada(null);
      setErrores({});
      setMenuAbierto(null);

      if (equipoFijoId) {
        const eqFijo = equipos.find((eq) => eq.id === equipoFijoId);
        if (eqFijo) {
          const textoEq = `${eqFijo.nombre}${eqFijo.codigo ? ` · ${eqFijo.codigo}` : ''}`;
          setBusquedas((prev) => ({ ...prev, equipoId: textoEq }));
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
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estaAbierto, equipoFijoId]);

  // Cierra los menús al hacer clic fuera
  useEffect(() => {
    const manejarClicFuera = (evento: MouseEvent) => {
      const objetivo = evento.target as Node;
      const clicDentroEdificio = refSelectEdificio.current?.contains(objetivo);
      const clicDentroUbi = refSelectUbi.current?.contains(objetivo);
      const clicDentroEquipo = refSelectEquipo.current?.contains(objetivo);

      if (!clicDentroEdificio && !clicDentroUbi && !clicDentroEquipo) {
        setMenuAbierto(null);
      }
    };
    document.addEventListener('mousedown', manejarClicFuera);
    return () => {
      document.removeEventListener('mousedown', manejarClicFuera);
    };
  }, []);

  // Equipos filtrados por ubicación, edificio y texto
  const equiposFiltrados = useMemo(() => {
    const texto = normalizarTexto(busquedas.equipoId || '');
    return equipos.filter((eq) => {
      if (ubiId && String(eq.ubiId) !== ubiId) return false;
      if (!ubiId && edificioId && eq.edificioId !== null && String(eq.edificioId) !== edificioId) return false;
      if (!texto) return true;
      return (
        normalizarTexto(eq.nombre).includes(texto) ||
        String(eq.id).includes(texto) ||
        normalizarTexto(eq.codigo || '').includes(texto)
      );
    });
  }, [equipos, ubiId, edificioId, busquedas.equipoId]);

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
    await alGuardar(datos);
  };

  const equipoSeleccionado = equipos.find((eq) => String(eq.id) === equipoId);

  return (
    <>
      <ModalFormulario
        estaAbierto={estaAbierto}
        alCerrar={alCerrar}
        titulo="Nuevo ticket de falla"
        alEnviar={manejarEnvio}
        estaGuardando={estaGuardando}
        textoBotonConfirmar="Crear"
        anchoMaximo="520px"
      >
        {/* Renglón 1: Edificio y Ubicación */}
        <div className={estilos.fieldRow}>
          <div className={estilos.halfField}>
            <p className={estilos.halfLabel}>
              <span className={estilos.labelText}>Edificio</span>
            </p>
            <div className={estilos.contenedorSelectPersonalizado} ref={refSelectEdificio}>
              <div
                className={`${estilos.input} ${estaGuardando ? estilos.inputDeshabilitado : ''}`}
                onClick={() => !estaGuardando && setMenuAbierto((prev) => (prev === 'edificioId' ? null : 'edificioId'))}
              >
                <Building2
                  size={14}
                  className={estilos.iconoInput}
                  style={{ color: edificioId ? 'var(--color-secundario-claro, #4fa89f)' : undefined }}
                />
                <input
                  type="text"
                  className={estilos.inputElemento}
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
                  style={{
                    cursor: estaGuardando ? 'not-allowed' : 'text',
                    paddingRight: 28,
                  }}
                />
                <ChevronDown
                  size={14}
                  className={`${estilos.dropdownIconPersonalizado} ${menuAbierto === 'edificioId' ? estilos.dropdownIconRotado : ''}`}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    cursor: estaGuardando ? 'not-allowed' : 'pointer',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!estaGuardando) {
                      setMenuAbierto((prev) => (prev === 'edificioId' ? null : 'edificioId'));
                    }
                  }}
                />
              </div>
              {menuAbierto === 'edificioId' && (
                <div className={estilos.listaOpcionesPersonalizada}>
                  {(() => {
                    const termino = normalizarTexto(busquedas.edificioId || '');
                    const edFiltrados = edificios.filter((ed) => normalizarTexto(ed.nombre).includes(termino));
                    if (edFiltrados.length === 0) {
                      return <div className={estilos.opcionVacia}>No hay edificios disponibles</div>;
                    }
                    return edFiltrados.map((ed) => {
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
                    });
                  })()}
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
                onClick={() => !estaGuardando && setMenuAbierto((prev) => (prev === 'ubiId' ? null : 'ubiId'))}
              >
                <MapPin
                  size={14}
                  className={estilos.iconoInput}
                  style={{ color: ubiId ? 'var(--color-secundario-claro, #4fa89f)' : undefined }}
                />
                <input
                  type="text"
                  className={estilos.inputElemento}
                  placeholder="Seleccionar ubicación..."
                  value={
                    busquedas.ubiId ??
                    (ubicaciones.find((u) => String(u.id) === ubiId)
                      ? ubicaciones.find((u) => String(u.id) === ubiId)?.oficina
                        ? `Oficina ${ubicaciones.find((u) => String(u.id) === ubiId)?.oficina}`
                        : ubicaciones.find((u) => String(u.id) === ubiId)?.descripcion
                      : '')
                  }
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
                  style={{
                    cursor: estaGuardando ? 'not-allowed' : 'text',
                    paddingRight: 28,
                  }}
                />
                <ChevronDown
                  size={14}
                  className={`${estilos.dropdownIconPersonalizado} ${menuAbierto === 'ubiId' ? estilos.dropdownIconRotado : ''}`}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    cursor: estaGuardando ? 'not-allowed' : 'pointer',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!estaGuardando) {
                      setMenuAbierto((prev) => (prev === 'ubiId' ? null : 'ubiId'));
                    }
                  }}
                />
              </div>
              {menuAbierto === 'ubiId' && (
                <div className={estilos.listaOpcionesPersonalizada} style={{ maxHeight: '180px' }}>
                  {!edificioId ? (
                    <div className={estilos.opcionVacia}>
                      Seleccionar edificio
                    </div>
                  ) : (
                    (() => {
                      const termino = normalizarTexto(busquedas.ubiId || '');
                      const ubiFiltradas = ubicaciones.filter((u) => {
                        if (String(u.edificioId) !== edificioId) return false;
                      const nombreBusqueda = u.oficina ? `Oficina ${u.oficina}` : u.descripcion;
                      return (
                        normalizarTexto(nombreBusqueda).includes(termino) ||
                        normalizarTexto(u.descripcion).includes(termino)
                      );
                    });

                    if (ubiFiltradas.length === 0) {
                      return <div className={estilos.opcionVacia}>No hay ubicaciones disponibles</div>;
                    }

                    const agrupadas = ubiFiltradas.reduce((acc, u) => {
                      const pisoStr = u.piso !== undefined ? `Piso ${u.piso}` : 'General';
                      if (!acc[pisoStr]) acc[pisoStr] = [];
                      acc[pisoStr].push(u);
                      return acc;
                    }, {} as Record<string, UbicacionOpcionTicket[]>);

                    const pisosOrdenados = Object.keys(agrupadas).sort((a, b) => {
                      const pA = parseInt(a.replace('Piso ', '')) || 0;
                      const pB = parseInt(b.replace('Piso ', '')) || 0;
                      return pA - pB;
                    });

                    return pisosOrdenados.map((piso) => (
                      <React.Fragment key={`grupo-${piso}`}>
                        <div className={estilos.separadorEdificio}>
                          {piso}
                        </div>
                        {agrupadas[piso].map((u) => {
                          const estaSeleccionado = String(u.id) === ubiId;
                          const nombreVisual = u.oficina ? `Oficina ${u.oficina}` : u.descripcion;
                          return (
                            <button
                              key={u.id}
                              type="button"
                              className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ''}`}
                              onClick={() => {
                                setUbiId(String(u.id));
                                setBusquedas((prev) => ({ ...prev, ubiId: nombreVisual }));
                                setMenuAbierto(null);
                              }}
                            >
                              {nombreVisual}
                            </button>
                          );
                        })}
                      </React.Fragment>
                    ));
                  })())}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Renglón 2: Selector de Equipo */}
        <div className={estilos.field}>
          <p className={estilos.label}>
            <span className={estilos.labelText}>Equipo</span>
            <span className={estilos.required}>*</span>
          </p>
          <div className={estilos.contenedorSelectPersonalizado} ref={refSelectEquipo}>
            <div
              className={`${estilos.input} ${errores.equipo ? estilos.inputConError : ''} ${estaGuardando || equipoFijoId !== null ? estilos.inputDeshabilitado : ''}`}
              onClick={() => !estaGuardando && equipoFijoId === null && setMenuAbierto((prev) => (prev === 'equipoId' ? null : 'equipoId'))}
            >
              <Monitor
                size={14}
                className={estilos.iconoInput}
                style={{ color: equipoId ? 'var(--color-secundario-claro, #4fa89f)' : undefined }}
              />
              <input
                type="text"
                className={estilos.inputElemento}
                placeholder="Seleccionar equipo..."
                value={
                  busquedas.equipoId ??
                  (equipoSeleccionado
                    ? `${equipoSeleccionado.nombre}${equipoSeleccionado.codigo ? ` · ${equipoSeleccionado.codigo}` : ''}`
                    : '')
                }
                onChange={(e) => {
                  const valor = e.target.value;
                  setBusquedas((prev) => ({ ...prev, equipoId: valor }));
                  setMenuAbierto('equipoId');
                  if (!valor) {
                    setEquipoId('');
                  }
                }}
                onFocus={() => {
                  if (equipoFijoId === null) {
                    setMenuAbierto('equipoId');
                  }
                }}
                disabled={estaGuardando || equipoFijoId !== null}
                style={{
                  cursor: estaGuardando || equipoFijoId !== null ? 'not-allowed' : 'text',
                  paddingRight: 28,
                }}
              />
              <ChevronDown
                size={14}
                className={`${estilos.dropdownIconPersonalizado} ${menuAbierto === 'equipoId' ? estilos.dropdownIconRotado : ''}`}
                style={{
                  position: 'absolute',
                  right: '8px',
                  cursor: estaGuardando || equipoFijoId !== null ? 'not-allowed' : 'pointer',
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!estaGuardando && equipoFijoId === null) {
                    setMenuAbierto((prev) => (prev === 'equipoId' ? null : 'equipoId'));
                  }
                }}
              />
            </div>
            {menuAbierto === 'equipoId' && (
              <div className={estilos.listaOpcionesPersonalizada} style={{ maxHeight: '200px' }}>
                {equiposFiltrados.length === 0 ? (
                  <div className={estilos.opcionVacia}>No se encontraron equipos</div>
                ) : (
                  equiposFiltrados.map((eq) => {
                    const estaSeleccionado = String(eq.id) === equipoId;
                    const textoEquipo = `${eq.nombre}${eq.codigo ? ` · ${eq.codigo}` : ''}`;
                    return (
                      <button
                        key={eq.id}
                        type="button"
                        className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ''}`}
                        onClick={() => {
                          setEquipoId(String(eq.id));
                          setBusquedas((prev) => ({ ...prev, equipoId: textoEquipo }));
                          if (eq.ubiId && !ubiId) {
                            setUbiId(String(eq.ubiId));
                            const ubiObj = ubicaciones.find((u) => u.id === eq.ubiId);
                            if (ubiObj) {
                              const textoUbi = ubiObj.oficina ? `Oficina ${ubiObj.oficina}` : ubiObj.descripcion;
                              const edObj = edificios.find((e) => e.id === ubiObj.edificioId);
                              setBusquedas((prev) => ({
                                ...prev,
                                equipoId: textoEquipo,
                                ubiId: textoUbi,
                                edificioId: edObj ? edObj.nombre : (prev.edificioId || ''),
                              }));
                              if (ubiObj.edificioId) {
                                setEdificioId(String(ubiObj.edificioId));
                              }
                            }
                          }
                          setMenuAbierto(null);
                          if (errores.equipo) {
                            setErrores((prev) => {
                              const copia = { ...prev };
                              delete copia.equipo;
                              return copia;
                            });
                          }
                        }}
                      >
                        {textoEquipo}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
          {errores.equipo && <span className={estilos.etiquetaErrorFormato}>{errores.equipo}</span>}
        </div>

        {/* Renglón 3: Descripción de la falla */}
        <div className={estilos.field}>
          <p className={estilos.label}>
            <span className={estilos.labelText}>Descripción de la falla</span>
            <span className={estilos.required}>*</span>
          </p>
          <div className={`${estilos.textareaContenedor} ${errores.descripcion ? estilos.inputConError : ''}`}>
            <FileText size={14} className={estilos.iconoInputTextarea} />
            <textarea
              rows={3}
              maxLength={500}
              className={estilos.textareaElemento}
              placeholder="Describa la falla detalladamente..."
              value={descripcion}
              onChange={(ev) => manejarCambioDescripcion(ev.target.value)}
              disabled={estaGuardando}
            />
          </div>
          {errores.descripcion && <span className={estilos.etiquetaErrorFormato}>{errores.descripcion}</span>}
        </div>

        {/* Capturas de la falla */}
        <div className={estilos.field}>
          <p className={estilos.label}>
            <span className={estilos.labelText}>Capturas de la falla ({fotos.length})</span>
          </p>
          <div className={estilosTicket.contenedorGaleria}>
            <div className={estilosTicket.galeriaScrolleable}>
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

              <input
                ref={refInputFotos}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                hidden
                onChange={manejarElegirFotos}
                disabled={estaGuardando}
              />

              {fotos.length < MAX_FOTOS_POR_TICKET && (
                <div
                  className={`${estilosTicket.botonAgregarFotoCuadrado} ${estaGuardando ? estilosTicket.disabled : ''}`}
                  onClick={() => !estaGuardando && refInputFotos.current?.click()}
                >
                  <Camera size={18} strokeWidth={1.5} />
                  <span>Agregar</span>
                </div>
              )}
            </div>
          </div>
          {errores.fotos && <span className={estilos.etiquetaErrorFormato}>{errores.fotos}</span>}
        </div>
      </ModalFormulario>

      <VisorImagen url={fotoAmpliada} alCerrar={() => setFotoAmpliada(null)} />
    </>
  );
};

export default FormularioTicket;
