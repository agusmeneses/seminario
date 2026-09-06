import React, { useState, useEffect } from 'react';
import { Tag, FileText, Calendar, Package } from 'lucide-react';
import { Equipo, FormularioNuevoEquipo } from '../types/equipo';
import { TipoEquipo } from '../types/tipoEquipo';
import { Proveedor } from '../types/proveedor';
import { Ubicacion } from '../types/ubicacion';
import { ModalFormulario } from './ModalFormulario';
import estilos from './ModalFormulario.module.css';

interface PropiedadesFormularioEquipo {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  equipoAEditar?: Equipo | null;
  alCerrar: () => void;
  alGuardar: (datos: FormularioNuevoEquipo) => Promise<void> | void;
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
  tipoGarantia: '1',
  estado: '',
  prioridad: '',
};

export const FormularioEquipo: React.FC<PropiedadesFormularioEquipo> = ({
  estaAbierto,
  estaGuardando = false,
  equipoAEditar,
  alCerrar,
  alGuardar,
  tiposEquipo,
  proveedores,
  ubicaciones,
}) => {
  const [datosFormulario, setDatosFormulario] = useState<FormularioNuevoEquipo>(estadoInicial);
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});

  const esEdicion = !!equipoAEditar;

  useEffect(() => {
    if (estaAbierto) {
      if (equipoAEditar) {
        setDatosFormulario({
          nombre: equipoAEditar.nombre,
          modelo: equipoAEditar.modelo || '',
          marca: equipoAEditar.marca || '',
          ubiId: String(equipoAEditar.ubiId),
          teqId: String(equipoAEditar.teqId),
          provCuit: String(equipoAEditar.provCuit),
          fechaCompra: equipoAEditar.fechaCompra || '',
          fechaVencGarantia: equipoAEditar.fechaVencGarantia || '',
          validezGarantia: equipoAEditar.validezGarantia,
          tipoGarantia: String(equipoAEditar.tipoGarantia || '1'),
          estado: equipoAEditar.estado ? String(equipoAEditar.estado) : '',
          prioridad: equipoAEditar.prioridad ? String(equipoAEditar.prioridad) : '',
        });
      } else {
        setDatosFormulario(estadoInicial);
      }
      setErroresValidacion({});
    }
  }, [estaAbierto, equipoAEditar]);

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

    if (!datosFormulario.nombre.trim()) errores.nombre = 'Obligatorio.';
    else if (datosFormulario.nombre.trim().length > 120) errores.nombre = 'Max 120 carac.';

    if (!datosFormulario.modelo.trim()) errores.modelo = 'Obligatorio.';
    else if (datosFormulario.modelo.trim().length > 80) errores.modelo = 'Max 80 carac.';

    if (!datosFormulario.teqId) errores.teqId = 'Obligatorio.';
    if (!datosFormulario.provCuit) errores.provCuit = 'Obligatorio.';
    if (!datosFormulario.ubiId) errores.ubiId = 'Obligatorio.';
    if (!datosFormulario.fechaCompra) errores.fechaCompra = 'Obligatorio.';

    if (Object.keys(errores).length > 0) {
      setErroresValidacion(errores);
      return;
    }

    await alGuardar(datosFormulario);
  };

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={esEdicion ? 'Editar equipo' : 'Nuevo equipo'}
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      textoBotonConfirmar={esEdicion ? 'Guardar cambios' : 'Crear'}
    >
      {/* Nombre */}
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Nombre </span><span className={estilos.required}>*</span>
          {erroresValidacion.nombre && <span className={estilos.validationText}> ({erroresValidacion.nombre})</span>}
        </p>
        <div className={`${estilos.input} ${erroresValidacion.nombre ? estilos.inputConError : ''}`}>
          <Tag size={14} className={estilos.iconoInput} />
          <input name="nombre" type="text" maxLength={120} className={estilos.inputElemento} placeholder="Ej: PC Administracion 01" value={datosFormulario.nombre} onChange={manejarCambio} disabled={estaGuardando} />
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
          <span className={estilos.labelText}>Ubicación </span><span className={estilos.required}>*</span>
          {erroresValidacion.ubiId && <span className={estilos.validationText}> ({erroresValidacion.ubiId})</span>}
        </p>
        <div className={`${estilos.inputSelect} ${erroresValidacion.ubiId ? estilos.inputConError : ''}`}>
          <select name="ubiId" className={estilos.selectElemento} value={datosFormulario.ubiId} onChange={manejarCambio} disabled={estaGuardando}>
            <option value="">Seleccionar ubicación...</option>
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
          <p className={estilos.halfLabel}><span className={estilos.labelText}>Venc. garantía </span></p>
          <div className={estilos.input}>
            <Calendar size={14} className={estilos.iconoInput} />
            <input name="fechaVencGarantia" type="date" className={estilos.inputElemento} value={datosFormulario.fechaVencGarantia} onChange={manejarCambio} disabled={estaGuardando} />
          </div>
        </div>
      </div>
    </ModalFormulario>
  );
};

export default FormularioEquipo;
