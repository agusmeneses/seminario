import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Layers,
  ChevronDown,
  Repeat,
  Plus,
  X,
  Wrench,
  Building,
  ListChecks,
  User,
  Trash2,
  FileText,
} from 'lucide-react';
import { ModalFormulario } from '../../../components/ModalFormulario';
import { SelectorFecha } from '../../../components/SelectorFecha';
import { Avatar, obtenerIniciales } from '../../../components/Avatar';
import { PlanPreventivo, LineaTareaFormulario } from '../../../types/planPreventivo';
import { supabaseCliente } from '../../../lib/supabaseCliente';
import { useAutenticacion } from '../../../context/ContextoAutenticacion';
import { useNotificacion } from '../../../context/ContextoNotificacion';
import { normalizarTexto } from '../../../lib/utilsBusqueda';
import { MAPA_ICONOS } from '../../Inventario/TabTipos';
import estilos from './FormularioPlan.module.css';
import estilosModal from '../../../components/ModalFormulario.module.css';

export interface TipoEquipoOpcion {
  id: number;
  nombre: string;
  icono?: string | null;
}

export interface TareaGenericaOpcion {
  id: number;
  nombre: string;
  espId: number;
  espNombre?: string;
}

export interface TecnicoOpcion {
  legajo: number;
  nombre: string;
  especialidadesIds: number[];
  estaDisponible?: boolean;
}

export interface EmpresaExternaOpcion {
  cuit: number;
  nombre: string;
}

interface FormularioPlanProps {
  estaAbierto: boolean;
  alCerrar: () => void;
  planAEditar: PlanPreventivo | null;
  tiposEquipo: TipoEquipoOpcion[];
  tareasGenericas: TareaGenericaOpcion[];
  tecnicos: TecnicoOpcion[];
  empresasExternas: EmpresaExternaOpcion[];
  alGuardarExitoso: () => Promise<void>;
}

export const FormularioPlan: React.FC<FormularioPlanProps> = ({
  estaAbierto,
  alCerrar,
  planAEditar,
  tiposEquipo,
  tareasGenericas,
  tecnicos,
  empresasExternas,
  alGuardarExitoso,
}) => {
  const { usuario } = useAutenticacion();
  const { mostrarNotificacion } = useNotificacion();

  // Estados del formulario principal
  const [teqId, setTeqId] = useState<number | ''>('');
  const [titulo, setTitulo] = useState<string>('');
  const [descripcion, setDescripcion] = useState<string>('');
  const [fechaInicio, setFechaInicio] = useState<string>('');
  const [periodoMeses, setPeriodoMeses] = useState<number | ''>('');
  const [tareas, setTareas] = useState<LineaTareaFormulario[]>([]);

  // Dropdown Tipo de Equipo
  const [dropdownTipoEquipoAbierto, setDropdownTipoEquipoAbierto] = useState<boolean>(false);
  const refDropdownTipoEquipo = useRef<HTMLDivElement>(null);

  // Estados para agregar una tarea inline
  const [tipoAsignacion, setTipoAsignacion] = useState<'Técnico' | 'Empresa externa'>('Técnico');
  const [tareaBuscada, setTareaBuscada] = useState<string>('');
  const [tareaSeleccionadaId, setTareaSeleccionadaId] = useState<number | ''>('');
  const [dropdownTareaAbierto, setDropdownTareaAbierto] = useState<boolean>(false);
  const refDropdownTarea = useRef<HTMLDivElement>(null);

  const [asignadoBuscado, setAsignadoBuscado] = useState<string>('');
  const [tecnicoSeleccionadoLeg, setTecnicoSeleccionadoLeg] = useState<number | null>(null);
  const [empresaSeleccionadaCuit, setEmpresaSeleccionadaCuit] = useState<number | null>(null);
  const [dropdownAsignadoAbierto, setDropdownAsignadoAbierto] = useState<boolean>(false);
  const refDropdownAsignado = useRef<HTMLDivElement>(null);

  const [errores, setErrores] = useState<Record<string, string>>({});
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);

  // Manejo de clics fuera para cerrar desplegables
  useEffect(() => {
    const manejarClicFuera = (e: MouseEvent) => {
      const target = e.target as Node;
      if (refDropdownTipoEquipo.current && !refDropdownTipoEquipo.current.contains(target)) {
        setDropdownTipoEquipoAbierto(false);
      }
      if (refDropdownTarea.current && !refDropdownTarea.current.contains(target)) {
        setDropdownTareaAbierto(false);
      }
      if (refDropdownAsignado.current && !refDropdownAsignado.current.contains(target)) {
        setDropdownAsignadoAbierto(false);
      }
    };

    document.addEventListener('mousedown', manejarClicFuera);
    return () => document.removeEventListener('mousedown', manejarClicFuera);
  }, []);

  // Inicializar valores al abrir o cambiar de modo
  useEffect(() => {
    if (!estaAbierto) return;

    if (planAEditar) {
      setTeqId(planAEditar.teqId);
      setTitulo(planAEditar.titulo || planAEditar.descripcion || '');
      setDescripcion(planAEditar.descripcion || '');
      setFechaInicio(planAEditar.fechaInicio || new Date().toISOString().split('T')[0]);
      setPeriodoMeses(planAEditar.periodoMeses);
      setTareas(
        planAEditar.tareas.map((t, idx) => ({
          tempId: `t-${t.targenplanId || idx}-${Date.now()}`,
          tarId: t.tarId,
          nombreTarea: t.nombreTarea,
          espId: t.espId,
          tipo: t.tipo,
          tecLeg: t.tecLeg,
          empexCuit: t.empexCuit,
          asignadoNombre: t.asignadoNombre,
        }))
      );
    } else {
      setTeqId('');
      setTitulo('');
      setDescripcion('');
      setFechaInicio(new Date().toISOString().split('T')[0]);
      setPeriodoMeses(1);
      setTareas([]);
    }

    setTipoAsignacion('Técnico');
    setTareaBuscada('');
    setTareaSeleccionadaId('');
    setAsignadoBuscado('');
    setTecnicoSeleccionadoLeg(null);
    setEmpresaSeleccionadaCuit(null);
    setDropdownTipoEquipoAbierto(false);
    setDropdownTareaAbierto(false);
    setDropdownAsignadoAbierto(false);
    setErrores({});
  }, [estaAbierto, planAEditar]);

  // Objeto de tipo de equipo seleccionado actualmente
  const tipoEquipoSeleccionado = useMemo(() => {
    return tiposEquipo.find((t) => t.id === teqId);
  }, [tiposEquipo, teqId]);

  // Tarea genérica actualmente seleccionada
  const tareaObj = useMemo(() => {
    return tareasGenericas.find((tg) => tg.id === Number(tareaSeleccionadaId));
  }, [tareasGenericas, tareaSeleccionadaId]);

  // Filtrar tareas genéricas por texto de búsqueda
  const tareasGenericasFiltradas = useMemo(() => {
    const textoNorm = normalizarTexto(tareaBuscada);
    if (!textoNorm) return tareasGenericas;
    return tareasGenericas.filter(
      (tg) =>
        normalizarTexto(tg.nombre).includes(textoNorm) ||
        (tg.espNombre && normalizarTexto(tg.espNombre).includes(textoNorm))
    );
  }, [tareasGenericas, tareaBuscada]);

  // Técnicos filtrados por la especialidad de la tarea seleccionada y texto de búsqueda
  const tecnicosFiltrados = useMemo(() => {
    const base = tareaObj
      ? tecnicos.filter((tec) => tec.especialidadesIds.includes(tareaObj.espId))
      : tecnicos;
    const textoNorm = normalizarTexto(asignadoBuscado);
    if (!textoNorm) return base;
    return base.filter((tec) => normalizarTexto(tec.nombre).includes(textoNorm));
  }, [tareaObj, tecnicos, asignadoBuscado]);

  // Empresas externas filtradas por texto de búsqueda
  const empresasFiltradas = useMemo(() => {
    const textoNorm = normalizarTexto(asignadoBuscado);
    if (!textoNorm) return empresasExternas;
    return empresasExternas.filter((emp) => normalizarTexto(emp.nombre).includes(textoNorm));
  }, [empresasExternas, asignadoBuscado]);

  // Cambiar pestaña de tipo de asignación (Técnico / Empresa externa)
  const cambiarTipoAsignacion = (nuevoTipo: 'Técnico' | 'Empresa externa') => {
    setTipoAsignacion(nuevoTipo);
    setAsignadoBuscado('');
    setTecnicoSeleccionadoLeg(null);
    setEmpresaSeleccionadaCuit(null);
    setDropdownAsignadoAbierto(false);
  };

  // Seleccionar tarea genérica del dropdown
  const seleccionarTarea = (tg: TareaGenericaOpcion) => {
    setTareaSeleccionadaId(tg.id);
    setTareaBuscada(tg.nombre);
    setDropdownTareaAbierto(false);
    // Limpiar asignado si cambia la tarea, para forzar coincidencia de especialidad
    setAsignadoBuscado('');
    setTecnicoSeleccionadoLeg(null);
    setEmpresaSeleccionadaCuit(null);
  };

  // Seleccionar técnico del dropdown
  const seleccionarTecnico = (tec: TecnicoOpcion) => {
    setTecnicoSeleccionadoLeg(tec.legajo);
    setAsignadoBuscado(tec.nombre);
    setDropdownAsignadoAbierto(false);
  };

  // Seleccionar empresa del dropdown
  const seleccionarEmpresa = (emp: EmpresaExternaOpcion) => {
    setEmpresaSeleccionadaCuit(emp.cuit);
    setAsignadoBuscado(emp.nombre);
    setDropdownAsignadoAbierto(false);
  };

  // Agregar la línea de tarea inline a la lista
  const manejarAgregarLinea = () => {
    if (!tareaObj) {
      mostrarNotificacion('Seleccioná una tarea genérica.', 'error');
      return;
    }

    let asignadoNombre = '';
    let tecLeg: number | null = null;
    let empexCuit: number | null = null;

    if (tipoAsignacion === 'Técnico') {
      if (!tecnicoSeleccionadoLeg) {
        mostrarNotificacion('Seleccioná un técnico con la especialidad requerida.', 'error');
        return;
      }
      const tec = tecnicos.find((t) => t.legajo === tecnicoSeleccionadoLeg);
      if (!tec) return;
      asignadoNombre = tec.nombre;
      tecLeg = tec.legajo;
    } else {
      if (!empresaSeleccionadaCuit) {
        mostrarNotificacion('Seleccioná una empresa externa.', 'error');
        return;
      }
      const emp = empresasExternas.find((e) => e.cuit === empresaSeleccionadaCuit);
      if (!emp) return;
      asignadoNombre = emp.nombre;
      empexCuit = emp.cuit;
    }

    const nuevaLinea: LineaTareaFormulario = {
      tempId: `t-${Date.now()}-${Math.random()}`,
      tarId: tareaObj.id,
      nombreTarea: tareaObj.nombre,
      espId: tareaObj.espId,
      tipo: tipoAsignacion,
      tecLeg,
      empexCuit,
      asignadoNombre,
    };

    setTareas((prev) => [...prev, nuevaLinea]);
    setTareaBuscada('');
    setTareaSeleccionadaId('');
    setAsignadoBuscado('');
    setTecnicoSeleccionadoLeg(null);
    setEmpresaSeleccionadaCuit(null);
    if (errores.tareas) {
      setErrores((prev) => ({ ...prev, tareas: '' }));
    }
  };

  const borrarLinea = (tempId: string) => {
    setTareas((prev) => prev.filter((t) => t.tempId !== tempId));
  };

  // Validaciones del formulario antes de enviar
  const validarFormulario = (): boolean => {
    const nuevosErrores: Record<string, string> = {};

    if (!teqId) nuevosErrores.teqId = 'Seleccioná un tipo de equipo.';
    if (!titulo.trim()) nuevosErrores.titulo = 'El nombre del plan es obligatorio.';
    if (!fechaInicio) nuevosErrores.fechaInicio = 'La fecha de inicio es obligatoria.';
    if (!periodoMeses || Number(periodoMeses) <= 0) {
      nuevosErrores.periodoMeses = 'El período debe ser mayor a 0 meses.';
    }
    if (tareas.length === 0) {
      nuevosErrores.tareas = 'Agregá al menos una línea de tarea al plan.';
    }

    setErrores(nuevosErrores);
    return Object.keys(nuevosErrores).length === 0;
  };

  const manejarGuardar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validarFormulario()) return;

    setEstaGuardando(true);
    try {
      const legajoAdmin = usuario?.legajo ? Number(usuario.legajo) : null;
      const tituloLimpio = titulo.trim();
      const descripcionLimpia = descripcion.trim();
      const textoCombinado = descripcionLimpia
        ? `${tituloLimpio}\n\n${descripcionLimpia}`
        : tituloLimpio;

      if (planAEditar) {
        // Salvaguarda: Verificar si el plan tiene órdenes de reparación abiertas
        const { data: orsAbiertas, error: errorVerif } = await supabaseCliente
          .from('OR')
          .select('OR_ID')
          .eq('PLMNTPR_ID', planAEditar.id)
          .eq('OR_activo', true)
          .in('OR_estado', [0, 2]);

        if (!errorVerif && orsAbiertas && orsAbiertas.length > 0) {
          mostrarNotificacion(
            `No se puede editar el plan porque tiene ${orsAbiertas.length} orden${orsAbiertas.length > 1 ? 'es' : ''} de reparación abierta${orsAbiertas.length > 1 ? 's' : ''} asociada${orsAbiertas.length > 1 ? 's' : ''}.`,
            'error'
          );
          setEstaGuardando(false);
          return;
        }

        // Actualizar plan existente (HU-56)
        const datosActualizarBase: Record<string, unknown> = {
          TEQ_ID: Number(teqId),
          PLMNTPR_descripcion: textoCombinado,
          PLMNTPR_periodo: Number(periodoMeses),
        };
        if (fechaInicio) {
          datosActualizarBase.PLMNTPR_fecha_inicio = fechaInicio;
        }

        // Intento 1: actualizar con columna PLMNTPR_titulo
        const resUpdateConTitulo = await supabaseCliente
          .from('PlanMantPrev')
          .update({
            ...datosActualizarBase,
            PLMNTPR_titulo: tituloLimpio,
            PLMNTPR_descripcion: descripcionLimpia || tituloLimpio,
          })
          .eq('PLMNTPR_ID', planAEditar.id);

        if (resUpdateConTitulo.error) {
          // Fallback en caso de que la columna no exista todavía en la BD
          const { error: errorUpdateFallback } = await supabaseCliente
            .from('PlanMantPrev')
            .update(datosActualizarBase)
            .eq('PLMNTPR_ID', planAEditar.id);

          if (errorUpdateFallback) throw new Error(errorUpdateFallback.message);
        }

        // Actualizar tareas asociadas
        const { error: errorBorrado } = await supabaseCliente
          .from('Tareas_Generica_Plan')
          .delete()
          .eq('PLNMNTPR_ID', planAEditar.id);

        if (errorBorrado) throw new Error(errorBorrado.message);

        const filasInsertar = tareas.map((t) => ({
          PLNMNTPR_ID: planAEditar.id,
          TAR_ID: t.tarId,
          TARGENPLAN_nombre: t.nombreTarea,
          TARGENPLAN_activo: true,
          TEC_LEG: t.tecLeg,
          EMPEX_CUIT: t.empexCuit,
        }));

        if (filasInsertar.length > 0) {
          const { error: errorInsertTareas } = await supabaseCliente
            .from('Tareas_Generica_Plan')
            .insert(filasInsertar);

          if (errorInsertTareas) throw new Error(errorInsertTareas.message);
        }

        mostrarNotificacion('Plan preventivo actualizado correctamente.', 'exito');
      } else {
        // Crear nuevo plan (HU-52)
        const datosInsercionBase: Record<string, unknown> = {
          TEQ_ID: Number(teqId),
          PLMNTPR_descripcion: textoCombinado,
          PLMNTPR_periodo: Number(periodoMeses),
          PLMNTPR_activo: true,
        };
        if (fechaInicio) {
          datosInsercionBase.PLMNTPR_fecha_inicio = fechaInicio;
        }
        if (legajoAdmin) {
          datosInsercionBase.ADM_LEG = legajoAdmin;
        }

        let nuevoPlanId: number | null = null;

        // Intento 1: insertar con columna PLMNTPR_titulo
        const resInsertConTitulo = await supabaseCliente
          .from('PlanMantPrev')
          .insert({
            ...datosInsercionBase,
            PLMNTPR_titulo: tituloLimpio,
            PLMNTPR_descripcion: descripcionLimpia || tituloLimpio,
          })
          .select('PLMNTPR_ID')
          .single();

        if (resInsertConTitulo.error) {
          // Fallback sin columna PLMNTPR_titulo
          const { data: nuevoPlanFallback, error: errorInsertFallback } =
            await supabaseCliente
              .from('PlanMantPrev')
              .insert(datosInsercionBase)
              .select('PLMNTPR_ID')
              .single();

          if (errorInsertFallback || !nuevoPlanFallback) {
            throw new Error(
              errorInsertFallback?.message ||
                'No se pudo crear el plan preventivo.'
            );
          }
          nuevoPlanId = nuevoPlanFallback.PLMNTPR_ID;
        } else {
          nuevoPlanId = resInsertConTitulo.data.PLMNTPR_ID;
        }

        const filasInsertar = tareas.map((t) => ({
          PLNMNTPR_ID: nuevoPlanId,
          TAR_ID: t.tarId,
          TARGENPLAN_nombre: t.nombreTarea,
          TARGENPLAN_activo: true,
          TEC_LEG: t.tecLeg,
          EMPEX_CUIT: t.empexCuit,
        }));

        const { error: errorInsertTareas } = await supabaseCliente
          .from('Tareas_Generica_Plan')
          .insert(filasInsertar);

        if (errorInsertTareas) throw new Error(errorInsertTareas.message);

        mostrarNotificacion('Plan preventivo registrado con éxito.', 'exito');
      }

      await alGuardarExitoso();
      alCerrar();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al guardar el plan preventivo.';
      mostrarNotificacion(msg, 'error');
    } finally {
      setEstaGuardando(false);
    }
  };

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={planAEditar ? 'Editar plan preventivo' : 'Nuevo plan preventivo'}
      alEnviar={manejarGuardar}
      estaGuardando={estaGuardando}
      textoBotonConfirmar={planAEditar ? 'Guardar cambios' : 'Crear'}
      anchoMaximo="620px"
    >
      {/* 1. Nombre del plan (40%) y Tipo de equipo (60%) en el mismo renglón */}
      <div className={estilos.filaNombreYTipo}>
        {/* Nombre del plan (40%) */}
        <div className={estilos.columnaNombrePlan}>
          <p className={estilosModal.label}>
            <span className={estilosModal.labelText}>Nombre del plan </span>
            <span className={estilosModal.required}>*</span>
          </p>
          <div
            className={`${estilosModal.input} ${
              errores.titulo ? estilosModal.inputConError : ''
            }`}
          >
            <FileText size={14} className={estilosModal.iconoInput} />
            <input
              type="text"
              value={titulo}
              onChange={(e) => {
                setTitulo(e.target.value);
                if (errores.titulo) {
                  setErrores((prev) => ({ ...prev, titulo: '' }));
                }
              }}
              placeholder="Ej. Chequeo térmico"
              className={estilosModal.inputElemento}
            />
          </div>
          {errores.titulo && (
            <span className={estilosModal.etiquetaErrorFormato}>{errores.titulo}</span>
          )}
        </div>

        {/* Tipo de equipo (60%) */}
        <div className={estilos.columnaTipoEquipo}>
          <p className={estilosModal.label}>
            <span className={estilosModal.labelText}>Tipo de equipo </span>
            <span className={estilosModal.required}>*</span>
          </p>
          <div
            className={estilosModal.contenedorSelectPersonalizado}
            ref={refDropdownTipoEquipo}
          >
            <div
              className={`${estilosModal.botonSelectPersonalizado} ${
                errores.teqId ? estilosModal.inputConError : ''
              }`}
              onClick={() => setDropdownTipoEquipoAbierto((prev) => !prev)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setDropdownTipoEquipoAbierto((prev) => !prev);
                }
              }}
            >
              {(() => {
                const Icono =
                  tipoEquipoSeleccionado?.icono && MAPA_ICONOS[tipoEquipoSeleccionado.icono]
                    ? MAPA_ICONOS[tipoEquipoSeleccionado.icono]
                    : Layers;
                return <Icono size={14} className={estilosModal.iconoInputPersonalizado} />;
              })()}
              <span
                className={`${estilosModal.textoSelectPersonalizado} ${
                  !teqId ? estilos.placeholderBlanco : ''
                }`}
              >
                {tipoEquipoSeleccionado
                  ? tipoEquipoSeleccionado.nombre
                  : 'Seleccionar tipo de equipo...'}
              </span>
              <ChevronDown
                size={14}
                className={`${estilosModal.dropdownIconPersonalizado} ${
                  dropdownTipoEquipoAbierto ? estilosModal.dropdownIconRotado : ''
                }`}
              />
            </div>

            {dropdownTipoEquipoAbierto && (
              <div className={estilosModal.listaOpcionesPersonalizada}>
                {tiposEquipo.length === 0 ? (
                  <div className={estilosModal.opcionVacia}>
                    No hay tipos de equipo disponibles
                  </div>
                ) : (
                  tiposEquipo.map((t) => {
                    const IconoOpcion =
                      t.icono && MAPA_ICONOS[t.icono] ? MAPA_ICONOS[t.icono] : Layers;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={`${estilosModal.opcionPersonalizada} ${estilos.opcionConIcono} ${
                          teqId === t.id ? estilosModal.opcionPersonalizadaSeleccionada : ''
                        }`}
                        onClick={() => {
                          setTeqId(t.id);
                          setDropdownTipoEquipoAbierto(false);
                          if (errores.teqId) {
                            setErrores((prev) => ({ ...prev, teqId: '' }));
                          }
                        }}
                      >
                        <IconoOpcion size={14} className={estilos.iconoOpcionTipo} />
                        <span className={estilos.textoOpcionTipo}>{t.nombre}</span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
          {errores.teqId && (
            <span className={estilosModal.etiquetaErrorFormato}>{errores.teqId}</span>
          )}
        </div>
      </div>

      {/* 3. Descripción */}
      <div className={estilosModal.field}>
        <p className={estilosModal.label}>
          <span className={estilosModal.labelText}>Descripción</span>
        </p>
        <div
          className={estilosModal.textareaContenedor}
        >
          <FileText size={14} className={estilosModal.iconoInputTextarea} />
          <textarea
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Detallá qué incluye este mantenimiento preventivo..."
            rows={3}
            className={estilosModal.textareaElemento}
          />
        </div>
      </div>

      {/* 3. Fila doble: Inicio del período y Duración */}
      <div className={estilosModal.fieldRow}>
        <div className={estilosModal.halfField}>
          <p className={estilosModal.halfLabel}>
            <span className={estilosModal.labelText}>Inicio del período </span>
            <span className={estilosModal.required}>*</span>
          </p>
          <SelectorFecha
            valor={fechaInicio}
            alCambiar={(nuevaFecha) => {
              setFechaInicio(nuevaFecha);
              if (errores.fechaInicio) {
                setErrores((prev) => ({ ...prev, fechaInicio: '' }));
              }
            }}
            placeholder="DD/MM/AAAA"
            conError={Boolean(errores.fechaInicio)}
          />
          {errores.fechaInicio && (
            <span className={estilosModal.etiquetaErrorFormato}>{errores.fechaInicio}</span>
          )}
        </div>

        <div className={estilosModal.halfField}>
          <p className={estilosModal.halfLabel}>
            <span className={estilosModal.labelText}>Duración del período (meses) </span>
            <span className={estilosModal.required}>*</span>
          </p>
          <div
            className={`${estilosModal.input} ${
              errores.periodoMeses ? estilosModal.inputConError : ''
            }`}
          >
            <Repeat size={14} className={estilosModal.iconoInput} />
            <input
              type="number"
              min="1"
              placeholder="Ej. 3"
              value={periodoMeses}
              onChange={(e) => {
                setPeriodoMeses(e.target.value ? Number(e.target.value) : '');
                if (errores.periodoMeses) {
                  setErrores((prev) => ({ ...prev, periodoMeses: '' }));
                }
              }}
              className={estilosModal.inputElemento}
            />
            <span className={estilos.sufijoTexto}>meses</span>
          </div>
          {errores.periodoMeses && (
            <span className={estilosModal.etiquetaErrorFormato}>{errores.periodoMeses}</span>
          )}
        </div>
      </div>

      {/* 4. Sección Línea de tarea (Compositor inline idéntico a FormularioOR) */}
      <div className={estilosModal.field}>
        <p className={estilosModal.label}>
          <span className={estilosModal.labelText}>Línea de tarea </span>
          <span className={estilosModal.required}>*</span>
        </p>

        {/* Pestañas de asignación: Técnico vs Empresa externa */}
        <div className={estilos.contenedorTabsAsignacion}>
          <button
            type="button"
            className={`${estilos.tabAsignacion} ${
              tipoAsignacion === 'Técnico' ? estilos.tabAsignacionActiva : ''
            }`}
            onClick={() => cambiarTipoAsignacion('Técnico')}
          >
            <Wrench size={13} />
            <span>Técnico</span>
          </button>
          <button
            type="button"
            className={`${estilos.tabAsignacion} ${
              tipoAsignacion === 'Empresa externa' ? estilos.tabAsignacionActiva : ''
            }`}
            onClick={() => cambiarTipoAsignacion('Empresa externa')}
          >
            <Building size={13} />
            <span>Empresa externa</span>
          </button>
        </div>

        {/* Contenedor completo de tareas con compositor inline y lista */}
        <div className={estilos.tareasSection}>
          {/* Fila Composer Inline */}
          <div className={estilos.inlineComposer}>
            <div className={estilos.inlineComposerInputs}>
              {/* Selector de tarea genérica */}
              <div
              className={`${estilos.composerColumna} ${estilos.composerColumnaTarea}`}
              ref={refDropdownTarea}
            >
              <div className={estilosModal.input}>
                <ListChecks size={14} className={estilosModal.iconoInput} />
                <input
                  type="text"
                  className={estilosModal.inputElemento}
                  placeholder="Buscar tarea genérica..."
                  value={tareaBuscada}
                  onChange={(e) => {
                    setTareaBuscada(e.target.value);
                    setTareaSeleccionadaId('');
                    setDropdownTareaAbierto(true);
                  }}
                  onFocus={() => setDropdownTareaAbierto(true)}
                />
                {(tareaBuscada || tareaSeleccionadaId !== '') && (
                  <button
                    type="button"
                    className={estilos.btnClearInput}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      setTareaBuscada('');
                      setTareaSeleccionadaId('');
                      setAsignadoBuscado('');
                      setTecnicoSeleccionadoLeg(null);
                      setEmpresaSeleccionadaCuit(null);
                      setDropdownTareaAbierto(false);
                    }}
                    title="Borrar tarea seleccionada"
                    aria-label="Borrar tarea seleccionada"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

                {dropdownTareaAbierto && (
                  <div
                    className={`${estilosModal.listaOpcionesPersonalizada} ${estilos.listaOpcionesFlotante}`}
                  >
                    {tareasGenericasFiltradas.length > 0 ? (
                      tareasGenericasFiltradas.map((tg) => (
                        <div
                          key={tg.id}
                          className={`${estilosModal.opcionPersonalizada} ${estilos.opcionTareaDropdown}`}
                          onClick={() => seleccionarTarea(tg)}
                        >
                          <span className={estilos.nombreTareaDropdown}>{tg.nombre}</span>
                          {tg.espNombre && (
                            <span className={estilos.especialidadTareaDropdown}>{tg.espNombre}</span>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className={estilosModal.opcionVacia}>
                        No se encontraron tareas genéricas
                      </div>
                    )}
                  </div>
                )}
            </div>

            {/* Selector de asignado (Técnico o Empresa Externa) */}
            <div
              className={`${estilos.composerColumna} ${estilos.composerColumnaAsignado}`}
              ref={refDropdownAsignado}
            >
              <div className={estilosModal.input}>
                {tipoAsignacion === 'Técnico' ? (
                  <User size={14} className={estilosModal.iconoInput} />
                ) : (
                  <Building size={14} className={estilosModal.iconoInput} />
                )}
                <input
                  type="text"
                  className={estilosModal.inputElemento}
                  placeholder={
                    tipoAsignacion === 'Técnico' ? 'Buscar técnico...' : 'Buscar empresa...'
                  }
                  value={asignadoBuscado}
                  onChange={(e) => {
                    setAsignadoBuscado(e.target.value);
                    setTecnicoSeleccionadoLeg(null);
                    setEmpresaSeleccionadaCuit(null);
                    setDropdownAsignadoAbierto(true);
                  }}
                  onFocus={() => setDropdownAsignadoAbierto(true)}
                />
                {(asignadoBuscado ||
                  tecnicoSeleccionadoLeg !== null ||
                  empresaSeleccionadaCuit !== null) && (
                  <button
                    type="button"
                    className={estilos.btnClearInput}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      setAsignadoBuscado('');
                      setTecnicoSeleccionadoLeg(null);
                      setEmpresaSeleccionadaCuit(null);
                      setDropdownAsignadoAbierto(false);
                    }}
                    title="Borrar asignado seleccionado"
                    aria-label="Borrar asignado seleccionado"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {dropdownAsignadoAbierto && (
                <div
                  className={`${estilosModal.listaOpcionesPersonalizada} ${estilos.listaOpcionesFlotante}`}
                >
                  {tipoAsignacion === 'Técnico' ? (
                    tecnicosFiltrados.length > 0 ? (
                      tecnicosFiltrados.map((tec) => {
                        const noDisponible = tec.estaDisponible === false;
                        return (
                          <div
                            key={tec.legajo}
                            className={`${estilosModal.opcionPersonalizada} ${estilos.opcionConAvatar} ${
                              noDisponible ? estilos.opcionInhabilitada : ''
                            }`}
                            onClick={() => !noDisponible && seleccionarTecnico(tec)}
                          >
                            <Avatar
                              initials={obtenerIniciales(tec.nombre)}
                              size={20}
                              tipo="tecnico"
                              title={tec.nombre}
                            />
                            <span className={noDisponible ? estilos.textoTecnicoInhabilitado : ''}>
                              {tec.nombre}
                              {noDisponible && ' (No disponible)'}
                            </span>
                          </div>
                        );
                      })
                    ) : (
                      <div className={estilosModal.opcionVacia}>
                        {tareaSeleccionadaId
                          ? 'Sin técnicos con la especialidad requerida'
                          : 'No se encontraron técnicos'}
                      </div>
                    )
                  ) : empresasFiltradas.length > 0 ? (
                    empresasFiltradas.map((emp) => (
                      <div
                        key={emp.cuit}
                        className={`${estilosModal.opcionPersonalizada} ${estilos.opcionConAvatar}`}
                        onClick={() => seleccionarEmpresa(emp)}
                      >
                        <Avatar
                          initials={obtenerIniciales(emp.nombre)}
                          size={20}
                          tipo="empresa"
                          title={emp.nombre}
                        />
                        <span>{emp.nombre}</span>
                      </div>
                    ))
                  ) : (
                    <div className={estilosModal.opcionVacia}>
                      No se encontraron empresas externas
                    </div>
                  )}
                </div>
              )}
            </div>

              {/* Botón agregar línea inline */}
              <button
                type="button"
                className={estilos.btnSaveInline}
                onClick={manejarAgregarLinea}
                disabled={
                  !tareaSeleccionadaId ||
                  (tipoAsignacion === 'Técnico'
                    ? !tecnicoSeleccionadoLeg
                    : !empresaSeleccionadaCuit) ||
                  estaGuardando
                }
                title="Agregar línea de tarea"
                aria-label="Agregar línea de tarea"
              >
                <Plus size={14} />
              </button>
            </div>

            {/* Especialidad requerida mostrada abajo de toda la fila de inputs */}
            {tareaObj && (
              <div className={estilos.avisoEspecialidadRow}>
                <span className={estilos.etiquetaEspecialidad}>Especialidad requerida:</span>
                <span className={estilos.valorEspecialidadGris}>
                  {tareaObj.espNombre || 'General'}
                </span>
                {tipoAsignacion === 'Técnico' && tecnicosFiltrados.length === 0 && (
                  <span className={estilos.alertaSinTecnicos}> (Sin técnicos disponibles)</span>
                )}
              </div>
            )}
          </div>

          {/* Lista de tareas agregadas */}
          <div className={tareas.length ? estilos.tareasList : estilos.tareasListEmpty}>
            {tareas.length === 0 ? (
              <div className={estilos.emptyText}>
                No se han agregado líneas de tarea a este plan.
              </div>
            ) : (
              tareas.map((l, index) => {
                const iniciales = obtenerIniciales(l.asignadoNombre);
                return (
                  <div key={l.tempId} className={estilos.taskItem}>
                    <div className={estilos.taskColumnaPrincipal}>
                      <div className={estilos.taskIcon}>
                        <span className={estilos.taskNumero}>{index + 1}</span>
                      </div>
                      <div className={estilos.taskInfo}>
                        <div className={estilos.taskName}>{l.nombreTarea}</div>
                      </div>
                    </div>

                    <div className={estilos.taskColumnaAsignado}>
                      <Avatar
                        initials={iniciales}
                        size={20}
                        tipo={l.tipo === 'Técnico' ? 'tecnico' : 'empresa'}
                        title={l.asignadoNombre}
                      />
                      <span className={estilos.asignadoTexto}>{l.asignadoNombre}</span>
                      <button
                        type="button"
                        onClick={() => borrarLinea(l.tempId)}
                        className={`${estilos.btnAction} ${estilos.btnActionDelete}`}
                        title="Quitar tarea"
                        aria-label="Quitar tarea"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {errores.tareas && (
          <span className={estilosModal.etiquetaErrorFormato}>{errores.tareas}</span>
        )}
      </div>
    </ModalFormulario>
  );
};
