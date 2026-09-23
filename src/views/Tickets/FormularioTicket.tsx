import React, { useState, useEffect, useRef } from 'react';
import { Monitor, FileText, Plus, Trash2, ChevronDown, User } from 'lucide-react';
import type { FormularioNuevoTicket } from '../../types/ticket';
import { ModalFormulario } from '../../components/ModalFormulario';
import estilos from '../../components/ModalFormulario.module.css';
import estilosTicket from './FormularioTicket.module.css';

export interface EquipoOpcionTicket {
  id: number;
  nombre: string;
  modelo?: string | null;
}

export interface ReporteroOpcionTicket {
  legajo: number;
  nombre: string;
}

interface PropiedadesFormularioTicket {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardar: (datos: FormularioNuevoTicket) => Promise<void> | void;
  equipos: EquipoOpcionTicket[];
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
  equipoFijoId = null,
  mostrarSelectorReportero = false,
  reporteros = [],
}) => {
  const [equipoId, setEquipoId] = useState<string>('');
  const [reporteroLeg, setReporteroLeg] = useState<string>('');
  const [lineas, setLineas] = useState<string[]>(['']);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [menuEquipoAbierto, setMenuEquipoAbierto] = useState<boolean>(false);
  const [menuReporteroAbierto, setMenuReporteroAbierto] = useState<boolean>(false);
  const refSelectEquipo = useRef<HTMLDivElement>(null);
  const refSelectReportero = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (estaAbierto) {
      setEquipoId(equipoFijoId ? String(equipoFijoId) : '');
      setReporteroLeg('');
      setLineas(['']);
      setErrores({});
      setMenuEquipoAbierto(false);
      setMenuReporteroAbierto(false);
    }
  }, [estaAbierto, equipoFijoId]);

  // Cierra los menús al hacer clic fuera (igual que FormularioTareaGenerica)
  useEffect(() => {
    const manejarClicFuera = (evento: MouseEvent) => {
      if (refSelectEquipo.current && !refSelectEquipo.current.contains(evento.target as Node)) {
        setMenuEquipoAbierto(false);
      }
      if (refSelectReportero.current && !refSelectReportero.current.contains(evento.target as Node)) {
        setMenuReporteroAbierto(false);
      }
    };
    document.addEventListener('mousedown', manejarClicFuera);
    return () => {
      document.removeEventListener('mousedown', manejarClicFuera);
    };
  }, []);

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

  const agregarLinea = () => {
    if (lineas.length >= 10) return;
    setLineas((prev) => [...prev, '']);
  };

  const quitarLinea = (indice: number) => {
    if (lineas.length <= 1) return;
    setLineas((prev) => prev.filter((_, i) => i !== indice));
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
      lineas: lineasLimpias.filter((t) => t).map((descripcion) => ({ descripcion })),
    });
  };

  const equipoSeleccionado = equipos.find((eq) => String(eq.id) === equipoId);
  const reporteroSeleccionado = reporteros.find((r) => String(r.legajo) === reporteroLeg);

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo="Nuevo ticket de falla"
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      textoBotonConfirmar="Crear"
    >
      {/* Selector de Equipo con menú personalizado del sistema */}
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Equipo</span>
          <span className={estilos.required}>*</span>
        </p>
        <div className={estilos.contenedorSelectPersonalizado} ref={refSelectEquipo}>
          <button
            type="button"
            className={`${estilos.botonSelectPersonalizado} ${errores.equipo ? estilos.inputConError : ''}`}
            onClick={() => setMenuEquipoAbierto((prev) => !prev)}
            disabled={estaGuardando || equipoFijoId !== null}
          >
            <Monitor size={14} className={estilos.iconoInputPersonalizado} />
            <span className={`${estilos.textoSelectPersonalizado} ${!equipoSeleccionado ? estilos.textoPlaceholder : ''}`}>
              {equipoSeleccionado ? equipoSeleccionado.nombre : 'Seleccione un equipo...'}
            </span>
            <ChevronDown
              size={14}
              className={`${estilos.dropdownIconPersonalizado} ${menuEquipoAbierto ? estilos.dropdownIconRotado : ''}`}
            />
          </button>

          {menuEquipoAbierto && (
            <div className={estilos.listaOpcionesPersonalizada}>
              {equipos.length === 0 ? (
                <div className={estilos.opcionVacia}>No hay equipos disponibles</div>
              ) : (
                equipos.map((eq) => {
                  const estaSeleccionado = String(eq.id) === equipoId;
                  return (
                    <button
                      key={eq.id}
                      type="button"
                      className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ''}`}
                      onClick={() => seleccionarEquipo(String(eq.id))}
                    >
                      {eq.nombre}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
        {errores.equipo && <span className={estilos.etiquetaErrorFormato}>{errores.equipo}</span>}
      </div>

      {/* Selector de reportero: solo lo ve el admin (elige el usuario autorizado que reporta) */}
      {mostrarSelectorReportero && (
        <div className={estilos.field}>
          <p className={estilos.label}>
            <span className={estilos.labelText}>Reportado por</span>
            <span className={estilos.required}>*</span>
          </p>
          <div className={estilos.contenedorSelectPersonalizado} ref={refSelectReportero}>
            <button
              type="button"
              className={`${estilos.botonSelectPersonalizado} ${errores.reportero ? estilos.inputConError : ''}`}
              onClick={() => setMenuReporteroAbierto((prev) => !prev)}
              disabled={estaGuardando}
            >
              <User size={14} className={estilos.iconoInputPersonalizado} />
              <span className={`${estilos.textoSelectPersonalizado} ${!reporteroSeleccionado ? estilos.textoPlaceholder : ''}`}>
                {reporteroSeleccionado ? `${reporteroSeleccionado.nombre} (#${reporteroSeleccionado.legajo})` : 'Seleccione quién reporta...'}
              </span>
              <ChevronDown
                size={14}
                className={`${estilos.dropdownIconPersonalizado} ${menuReporteroAbierto ? estilos.dropdownIconRotado : ''}`}
              />
            </button>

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
    </ModalFormulario>
  );
};

export default FormularioTicket;
