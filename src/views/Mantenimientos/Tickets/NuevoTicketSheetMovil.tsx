import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X,
  Search,
  ScanBarcode,
  ChevronRight,
  Camera,
  Images,
  Check,
  Loader2,
} from 'lucide-react';
import type { FormularioNuevoTicket } from '../../../types/ticket';
import type { EquipoOpcionTicket } from './FormularioTicket';
import { BotonAccion } from '../../../components/BotonAccion';
import { EscanerCodigo } from '../../../components/EscanerCodigo';
import { prepararFotoEvidencia, MAX_FOTOS_POR_TICKET } from '../../../lib/evidencias';
import { useNotificacion } from '../../../context/ContextoNotificacion';
import { obtenerIconoTipoEquipo, buscarEquipoPorCodigo } from './utilsTickets';
import estilos from './NuevoTicketSheetMovil.module.css';

const FALLAS_RAPIDAS: string[] = [
  'No enciende',
  'Hace ruido extraño',
  'Pantalla rota / sin imagen',
  'Pérdida de líquido',
  'Falla intermitente',
  'Falla eléctrica',
];

export interface PropiedadesNuevoTicketSheetMovil {
  estaAbierto: boolean;
  alCerrar: () => void;
  alGuardar: (datos: FormularioNuevoTicket) => Promise<void>;
  estaGuardando: boolean;
  equipos: EquipoOpcionTicket[];
  equipoFijoId?: number | null;
}

export const NuevoTicketSheetMovil: React.FC<PropiedadesNuevoTicketSheetMovil> = ({
  estaAbierto,
  alCerrar,
  alGuardar,
  estaGuardando,
  equipos,
  equipoFijoId,
}) => {
  const { mostrarNotificacion } = useNotificacion();
  const [busquedaEquipo, setBusquedaEquipo] = useState<string>('');
  const [equipoSeleccionado, setEquipoSeleccionado] =
    useState<EquipoOpcionTicket | null>(null);
  const [texto, setTexto] = useState<string>('');
  const [fotos, setFotos] = useState<File[]>([]);
  const [previsualizaciones, setPrevisualizaciones] = useState<string[]>([]);
  const [procesandoFotos, setProcesandoFotos] = useState<boolean>(false);
  const [escanerAbierto, setEscanerAbierto] = useState<boolean>(false);
  const inputCamaraRef = useRef<HTMLInputElement>(null);
  const inputGaleriaRef = useRef<HTMLInputElement>(null);
  const estaAbiertoPrevioRef = useRef<boolean>(false);
  const previsualizacionesRef = useRef<string[]>([]);
  previsualizacionesRef.current = previsualizaciones;

  // Inicializar solo en la transición de cerrado -> abierto (excluyendo fuera de servicio o retirado).
  // Evita que un refresco silencioso en segundo plano (ej: al volver el foco desde
  // la cámara o la galería del celular, que recrea el array `equipos` en VistaTickets)
  // borre el equipo elegido, el texto escrito y las fotos recién adjuntadas.
  useEffect(() => {
    if (estaAbierto && !estaAbiertoPrevioRef.current) {
      if (equipoFijoId) {
        const hallado =
          equipos.find(
            (e) => e.id === equipoFijoId && e.estado !== 2 && e.estado !== 3
          ) || null;
        setEquipoSeleccionado(hallado);
      } else {
        setEquipoSeleccionado(null);
      }
      setBusquedaEquipo('');
      setTexto('');
      setFotos([]);
      setPrevisualizaciones((prev) => {
        prev.forEach((url) => URL.revokeObjectURL(url));
        return [];
      });
      setProcesandoFotos(false);
    } else if (estaAbierto && equipoFijoId && !equipoSeleccionado) {
      const hallado =
        equipos.find(
          (e) => e.id === equipoFijoId && e.estado !== 2 && e.estado !== 3
        ) || null;
      if (hallado) {
        setEquipoSeleccionado(hallado);
      }
    }
    estaAbiertoPrevioRef.current = estaAbierto;
  }, [estaAbierto, equipoFijoId, equipos, equipoSeleccionado]);

  // Limpiar object URLs únicamente al desmontar el componente (NO al agregar nuevas fotos)
  useEffect(() => {
    return () => {
      previsualizacionesRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Filtrado de equipos solo cuando hay texto en la búsqueda (excluyendo fuera de servicio y retirados)
  const equiposFiltrados = useMemo(() => {
    const q = busquedaEquipo.trim().toLowerCase();
    if (!q) return [];
    return equipos
      .filter(
        (e) =>
          e.estado !== 2 &&
          e.estado !== 3 &&
          (e.nombre.toLowerCase().includes(q) ||
            String(e.id).includes(q) ||
            String(e.id).padStart(3, '0').includes(q) ||
            (e.tipoNombre && e.tipoNombre.toLowerCase().includes(q)) ||
            e.ubiDescripcion.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [equipos, busquedaEquipo]);

  // Manejo de fotos (optimiza y achica fotos de cámara >5 MB antes de validar)
  const manejarSeleccionarFotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivos = Array.from(e.target.files || []);
    if (inputCamaraRef.current) {
      inputCamaraRef.current.value = '';
    }
    if (inputGaleriaRef.current) {
      inputGaleriaRef.current.value = '';
    }
    if (archivos.length === 0) return;

    const nuevasFotos: File[] = [];
    const nuevasPreviews: string[] = [];

    setProcesandoFotos(true);
    try {
      for (const archivo of archivos) {
        if (fotos.length + nuevasFotos.length >= MAX_FOTOS_POR_TICKET) {
          mostrarNotificacion(
            `Límite máximo de ${MAX_FOTOS_POR_TICKET} fotos por ticket alcanzado.`,
            'info'
          );
          break;
        }
        try {
          const archivoOptimizado = await prepararFotoEvidencia(archivo);
          nuevasFotos.push(archivoOptimizado);
          nuevasPreviews.push(URL.createObjectURL(archivoOptimizado));
        } catch (err) {
          const errorMsg =
            err instanceof Error ? err.message : 'No se pudo procesar la imagen.';
          mostrarNotificacion(errorMsg, 'error');
        }
      }

      if (nuevasFotos.length > 0) {
        setFotos((prev) => [...prev, ...nuevasFotos]);
        setPrevisualizaciones((prev) => [...prev, ...nuevasPreviews]);
      }
    } finally {
      setProcesandoFotos(false);
    }
  };

  const quitarFoto = (indice: number) => {
    const urlAQuitar = previsualizaciones[indice];
    if (urlAQuitar) {
      URL.revokeObjectURL(urlAQuitar);
    }
    setFotos((prev) => prev.filter((_, i) => i !== indice));
    setPrevisualizaciones((prev) => prev.filter((_, i) => i !== indice));
  };

  const alDetectarEscaner = (codigo: string) => {
    setEscanerAbierto(false);
    const hallado = buscarEquipoPorCodigo(codigo, equipos);
    if (hallado) {
      if (hallado.estado === 2 || hallado.estado === 3) {
        const textoEstado = hallado.estado === 2 ? 'fuera de servicio' : 'retirado';
        mostrarNotificacion(
          `No se pueden levantar tickets sobre el equipo "${hallado.nombre}" porque está ${textoEstado}.`,
          'error'
        );
        return;
      }
      setEquipoSeleccionado(hallado);
      setBusquedaEquipo('');
      mostrarNotificacion(`Equipo "${hallado.nombre}" seleccionado`, 'exito');
    } else {
      mostrarNotificacion(
        'El equipo escaneado no se encuentra operativo o no permite crear tickets.',
        'error'
      );
    }
  };

  const agregarFallaRapida = (falla: string) => {
    setTexto((prev) => (prev ? `${prev}. ${falla}` : falla));
  };

  const valido = Boolean(
    equipoSeleccionado &&
      equipoSeleccionado.estado !== 2 &&
      equipoSeleccionado.estado !== 3 &&
      texto.trim().length >= 5
  );

  const manejarEnviar = async () => {
    if (!valido || !equipoSeleccionado || estaGuardando || procesandoFotos) return;
    await alGuardar({
      eqpId: String(equipoSeleccionado.id),
      fotos,
      lineas: [{ descripcion: texto.trim() }],
    });
  };

  if (!estaAbierto) return null;

  const IconoEquipoSeleccionado = equipoSeleccionado
    ? obtenerIconoTipoEquipo(equipoSeleccionado.tipoNombre)
    : null;

  return (
    <>
      <div className={estilos.overlaySheet} onClick={alCerrar} role="dialog" aria-modal="true">
        <div className={estilos.contenedorSheet} onClick={(e) => e.stopPropagation()}>
          <div className={estilos.manijaArrastreContenedor}>
            <div className={estilos.manijaArrastre} />
          </div>

          <div className={estilos.cabeceraSheet}>
            <div>
              <div className={estilos.kicker}>REPORTAR UNA FALLA</div>
              <h2 className={estilos.titulo}>Nuevo ticket</h2>
            </div>
            <button
              type="button"
              className={estilos.botonCerrar}
              onClick={alCerrar}
              aria-label="Cerrar formulario"
            >
              <X size={20} />
            </button>
          </div>

          <div className={estilos.cuerpoScroll}>
            {/* Paso 1: Equipo */}
            <div className={estilos.seccionPaso}>
              <h3 className={estilos.tituloPaso}>1 · ¿Qué equipo tiene el problema?</h3>

              {equipoSeleccionado ? (
                <div className={estilos.tarjetaEquipoElegido}>
                  {IconoEquipoSeleccionado && (
                    <IconoEquipoSeleccionado
                      size={20}
                      className={estilos.iconoEquipoElegido}
                    />
                  )}
                  <div className={estilos.datosEquipoElegido}>
                    <div className={estilos.nombreEquipoElegido}>
                      {equipoSeleccionado.nombre}
                    </div>
                    <div className={estilos.metaEquipoElegido}>
                      {equipoSeleccionado.tipoNombre || 'Equipo'} · {equipoSeleccionado.ubiDescripcion}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={estilos.botonCambiarEquipo}
                    onClick={() => setEquipoSeleccionado(null)}
                  >
                    Cambiar
                  </button>
                </div>
              ) : (
                <>
                  <div className={estilos.filaBuscadorEquipo}>
                    <div className={estilos.cajaInputBusqueda}>
                      <Search size={16} color="var(--color-texto-atenuado)" />
                      <input
                        type="text"
                        value={busquedaEquipo}
                        onChange={(e) => setBusquedaEquipo(e.target.value)}
                        placeholder="Buscar equipo por nombre..."
                        className={estilos.inputBusqueda}
                        autoFocus
                      />
                    </div>
                    <BotonAccion
                      type="button"
                      onClick={() => setEscanerAbierto(true)}
                      aria-label="Escanear código del equipo"
                      title="Escanear código de barras o QR"
                      variante="cancelar"
                      icono={<ScanBarcode size={17} strokeWidth={1.5} />}
                    />
                  </div>

                  {busquedaEquipo.trim().length > 0 && (
                    <div className={estilos.listaSugerencias}>
                      {equiposFiltrados.map((eq) => {
                        const Icono = obtenerIconoTipoEquipo(eq.tipoNombre);
                        return (
                          <button
                            key={eq.id}
                            type="button"
                            className={estilos.itemEquipoSugerido}
                            onClick={() => {
                              setEquipoSeleccionado(eq);
                              setBusquedaEquipo('');
                            }}
                          >
                            <Icono size={18} className={estilos.iconoEquipoSugerido} />
                            <div className={estilos.datosEquipoSugerido}>
                              <div className={estilos.nombreEquipoSugerido}>
                                {eq.nombre}
                              </div>
                              <div className={estilos.metaEquipoSugerido}>
                                {eq.tipoNombre || 'Equipo'} · {eq.ubiDescripcion}
                              </div>
                            </div>
                            <ChevronRight size={16} className={estilos.flechaSugerido} />
                          </button>
                        );
                      })}
                      {equiposFiltrados.length === 0 && (
                        <div className={estilos.sinResultadosEquipo}>
                          No encontramos ese equipo. Probá con otra búsqueda o escaneá su código.
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Paso 2: Falla */}
            <div className={estilos.seccionPaso}>
              <h3 className={estilos.tituloPaso}>2 · ¿Qué está pasando?</h3>
              <div className={estilos.carruselFallas}>
                {FALLAS_RAPIDAS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={estilos.chipFalla}
                    onClick={() => agregarFallaRapida(f)}
                  >
                    + {f}
                  </button>
                ))}
              </div>
              <textarea
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                rows={4}
                placeholder="Contanos qué ves o qué dejó de funcionar…"
                className={estilos.areaTexto}
              />
            </div>

            {/* Paso 3: Fotos */}
            <div className={estilos.seccionPaso}>
              <h3 className={estilos.tituloPaso}>
                3 · Sumá una foto <span className={estilos.tituloPasoOpcional}>(opcional)</span>
              </h3>

              {previsualizaciones.length > 0 && (
                <div className={estilos.galeriaMiniaturas}>
                  {previsualizaciones.map((url, idx) => (
                    <div key={url} className={estilos.envoltorioMiniatura}>
                      <img src={url} alt={`Captura ${idx + 1}`} className={estilos.imagenMiniatura} />
                      <button
                        type="button"
                        className={estilos.botonQuitarMiniatura}
                        onClick={() => quitarFoto(idx)}
                        aria-label="Quitar foto"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {fotos.length < MAX_FOTOS_POR_TICKET ? (
                <div className={estilos.filaBotonesFoto}>
                  <button
                    type="button"
                    className={estilos.botonAccionFoto}
                    onClick={() => inputCamaraRef.current?.click()}
                    disabled={estaGuardando || procesandoFotos}
                  >
                    <Camera size={18} />
                    <span>{procesandoFotos ? 'Procesando...' : 'Sacar foto'}</span>
                  </button>

                  <button
                    type="button"
                    className={estilos.botonAccionFoto}
                    onClick={() => inputGaleriaRef.current?.click()}
                    disabled={estaGuardando || procesandoFotos}
                  >
                    <Images size={18} />
                    <span>{procesandoFotos ? 'Procesando...' : 'Galería'}</span>
                  </button>
                </div>
              ) : (
                <div className={estilos.limiteFotosAlcanzado}>
                  Límite máximo de {MAX_FOTOS_POR_TICKET} fotos alcanzado
                </div>
              )}

              <input
                ref={inputCamaraRef}
                type="file"
                accept="image/*"
                capture="environment"
                className={estilos.inputFotoOculto}
                onChange={manejarSeleccionarFotos}
              />
              <input
                ref={inputGaleriaRef}
                type="file"
                accept="image/*"
                multiple
                className={estilos.inputFotoOculto}
                onChange={manejarSeleccionarFotos}
              />
            </div>
          </div>

          <div className={estilos.pieSheet}>
            <button
              type="button"
              className={estilos.botonEnviar}
              disabled={!valido || estaGuardando || procesandoFotos}
              onClick={manejarEnviar}
            >
              {estaGuardando ? (
                <>
                  <Loader2 size={18} className="spin" />
                  <span>Enviando ticket...</span>
                </>
              ) : (
                <>
                  <Check size={18} />
                  <span>Enviar ticket</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <EscanerCodigo
        estaAbierto={escanerAbierto}
        alCerrar={() => setEscanerAbierto(false)}
        alDetectar={alDetectarEscaner}
      />
    </>
  );
};

export default NuevoTicketSheetMovil;
