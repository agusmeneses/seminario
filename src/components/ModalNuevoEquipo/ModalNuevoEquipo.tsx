import React, { useState, useEffect } from 'react';
import { Tag, FileText, Plus, Calendar, Package } from 'lucide-react';
import { FormularioNuevoEquipo } from '../../types/equipo';
import { TipoEquipo } from '../../types/tipoEquipo';
import { Proveedor } from '../../types/proveedor';
import { Ubicacion } from '../../types/ubicacion';
import estilos from './ModalNuevoEquipo.module.css';

interface PropiedadesModalNuevoEquipo {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardarEquipo: (datos: FormularioNuevoEquipo) => Promise<void> | void;
  tiposEquipo: TipoEquipo[];
  proveedores: Proveedor[];
  ubicaciones: Ubicacion[];
}

const estadoInicial: FormularioNuevoEquipo = {
  nombre: '',
  modelo: '',
  marca: '',
  ubiId: '',
  teqId: '',
  provCuit: '',
  fechaCompra: '',
  fechaVencGarantia: '',
  validezGarantia: false,
  tipoGarantia: '',
  estado: '',
  prioridad: '',
};

export const ModalNuevoEquipo: React.FC<PropiedadesModalNuevoEquipo> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardarEquipo,
  tiposEquipo,
  proveedores,
  ubicaciones,
}) => {
  const [datosFormulario, setDatosFormulario] = useState<FormularioNuevoEquipo>(estadoInicial);
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!estaAbierto) {
      setDatosFormulario(estadoInicial);
      setErroresValidacion({});
    }
  }, [estaAbierto]);

  if (!estaAbierto) return null;

  const manejarCambio = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const val = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;
    setDatosFormulario((prev) => ({ ...prev, [name]: val }));
    if (erroresValidacion[name]) {
      setErroresValidacion((prev) => { const n = { ...prev }; delete n[name]; return n; });
    }
  };

  const manejarEnvio = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errores: Record<string, string> = {};

    if (!datosFormulario.nombre.trim()) errores.nombre = 'El nombre es obligatorio.';
    else if (datosFormulario.nombre.trim().length > 120) errores.nombre = 'Maximo 120 caracteres.';

    if (!datosFormulario.modelo.trim()) errores.modelo = 'El modelo es obligatorio.';
    else if (datosFormulario.modelo.trim().length > 80) errores.modelo = 'Maximo 80 caracteres.';

    if (!datosFormulario.teqId) errores.teqId = 'Seleccione un tipo de equipo.';
    if (!datosFormulario.provCuit) errores.provCuit = 'Seleccione un proveedor.';
    if (!datosFormulario.ubiId) errores.ubiId = 'Seleccione una ubicacion.';
    if (!datosFormulario.fechaCompra) errores.fechaCompra = 'La fecha de compra es obligatoria.';

    if (Object.keys(errores).length > 0) { setErroresValidacion(errores); return; }

    await alGuardarEquipo(datosFormulario);
    setDatosFormulario(estadoInicial);
    setErroresValidacion({});
    alCerrar();
  };

  const manejarCancelar = () => {
    setDatosFormulario(estadoInicial);
    setErroresValidacion({});
    alCerrar();
  };

  return (
    <div className={estilos.overlayBackdrop} role="dialog" aria-modal="true" aria-labelledby="tituloModalEquipo" onClick={manejarCancelar}>
      <div className={estilos.formulario} onClick={(e) => e.stopPropagation()}>
        <div className={estilos.header}>
          <div id="tituloModalEquipo" className={estilos.title}>Nuevo equipo</div>
        </div>

        <form onSubmit={manejarEnvio} className={estilos.formContent} noValidate>
          {/* Nombre */}
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>Nombre </span><span className={estilos.required}>*</span>
              {erroresValidacion.nombre && <span className={estilos.validationText}> ({erroresValidacion.nombre})</span>}
            </p>
            <div className={`${estilos.input} ${erroresValidacion.nombre ? estilos.inputConError : ''}`}>
              <Tag size={14} className={estilos.iconoInput} />
              <input id="inputNombreEquipo" name="nombre" type="text" maxLength={120} className={estilos.inputElemento} placeholder="Ej: PC Administracion 01" value={datosFormulario.nombre} onChange={manejarCambio} disabled={estaGuardando} />
            </div>
          </div>

          {/* Modelo y Marca en fila */}
          <div className={estilos.fieldRow}>
            <div className={estilos.halfField}>
              <p className={estilos.halfLabel}>
                <span className={estilos.labelText}>Modelo </span><span className={estilos.required}>*</span>
                {erroresValidacion.modelo && <span className={estilos.validationText}> ({erroresValidacion.modelo})</span>}
              </p>
              <div className={`${estilos.input} ${erroresValidacion.modelo ? estilos.inputConError : ''}`}>
                <Package size={14} className={estilos.iconoInput} />
                <input name="modelo" type="text" maxLength={80} className={estilos.inputElemento} placeholder="Ej: OptiPlex 3080" value={datosFormulario.modelo} onChange={manejarCambio} disabled={estaGuardando} />
              </div>
            </div>
            <div className={estilos.halfField}>
              <p className={estilos.halfLabel}><span className={estilos.labelText}>Marca </span></p>
              <div className={estilos.input}>
                <FileText size={14} className={estilos.iconoInput} />
                <input name="marca" type="text" maxLength={60} className={estilos.inputElemento} placeholder="Ej: Dell" value={datosFormulario.marca} onChange={manejarCambio} disabled={estaGuardando} />
              </div>
            </div>
          </div>

          {/* Tipo de Equipo */}
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>Tipo de equipo </span><span className={estilos.required}>*</span>
              {erroresValidacion.teqId && <span className={estilos.validationText}> ({erroresValidacion.teqId})</span>}
            </p>
            <div className={`${estilos.inputSelect} ${erroresValidacion.teqId ? estilos.inputConError : ''}`}>
              <select name="teqId" className={estilos.selectElemento} value={datosFormulario.teqId} onChange={manejarCambio} disabled={estaGuardando}>
                <option value="">Seleccionar tipo...</option>
                {tiposEquipo.map((t) => (<option key={t.id} value={t.id}>{t.nombre}</option>))}
              </select>
            </div>
          </div>

          {/* Proveedor */}
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>Proveedor </span><span className={estilos.required}>*</span>
              {erroresValidacion.provCuit && <span className={estilos.validationText}> ({erroresValidacion.provCuit})</span>}
            </p>
            <div className={`${estilos.inputSelect} ${erroresValidacion.provCuit ? estilos.inputConError : ''}`}>
              <select name="provCuit" className={estilos.selectElemento} value={datosFormulario.provCuit} onChange={manejarCambio} disabled={estaGuardando}>
                <option value="">Seleccionar proveedor...</option>
                {proveedores.map((p) => (<option key={p.cuit} value={p.cuit}>{p.nombre}</option>))}
              </select>
            </div>
          </div>

          {/* Ubicacion */}
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>Ubicacion </span><span className={estilos.required}>*</span>
              {erroresValidacion.ubiId && <span className={estilos.validationText}> ({erroresValidacion.ubiId})</span>}
            </p>
            <div className={`${estilos.inputSelect} ${erroresValidacion.ubiId ? estilos.inputConError : ''}`}>
              <select name="ubiId" className={estilos.selectElemento} value={datosFormulario.ubiId} onChange={manejarCambio} disabled={estaGuardando}>
                <option value="">Seleccionar ubicacion...</option>
                {ubicaciones.map((u) => (<option key={u.id} value={u.id}>Piso {u.piso} - Oficina {u.oficina}</option>))}
              </select>
            </div>
          </div>

          {/* Fechas */}
          <div className={estilos.fieldRow}>
            <div className={estilos.halfField}>
              <p className={estilos.halfLabel}>
                <span className={estilos.labelText}>Fecha de compra </span><span className={estilos.required}>*</span>
                {erroresValidacion.fechaCompra && <span className={estilos.validationText}> ({erroresValidacion.fechaCompra})</span>}
              </p>
              <div className={`${estilos.input} ${erroresValidacion.fechaCompra ? estilos.inputConError : ''}`}>
                <Calendar size={14} className={estilos.iconoInput} />
                <input name="fechaCompra" type="date" className={estilos.inputElemento} value={datosFormulario.fechaCompra} onChange={manejarCambio} disabled={estaGuardando} />
              </div>
            </div>
            <div className={estilos.halfField}>
              <p className={estilos.halfLabel}><span className={estilos.labelText}>Venc. garantia </span></p>
              <div className={estilos.input}>
                <Calendar size={14} className={estilos.iconoInput} />
                <input name="fechaVencGarantia" type="date" className={estilos.inputElemento} value={datosFormulario.fechaVencGarantia} onChange={manejarCambio} disabled={estaGuardando} />
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className={estilos.footer}>
            <button type="button" className={estilos.cancelButton} onClick={manejarCancelar} disabled={estaGuardando}>
              <div className={estilos.buttonText}>Cancelar</div>
            </button>
            <button type="submit" className={estilos.createButton} disabled={estaGuardando}>
              <Plus size={14} className={estilos.createIcon} />
              <div className={estilos.createText}>{estaGuardando ? 'Guardando...' : 'Crear'}</div>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ModalNuevoEquipo;
