import React, { useState, useEffect } from 'react';
import { Tag, FileText, Check, Calendar, Package } from 'lucide-react';
import { Equipo, FormularioNuevoEquipo } from '../../types/equipo';
import { TipoEquipo } from '../../types/tipoEquipo';
import { Proveedor } from '../../types/proveedor';
import { Ubicacion } from '../../types/ubicacion';
import estilos from './ModalEditarEquipo.module.css';

interface PropiedadesModalEditarEquipo {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  equipo: Equipo | null;
  alCerrar: () => void;
  alGuardarCambios: (id: number, datos: FormularioNuevoEquipo) => Promise<void> | void;
  tiposEquipo: TipoEquipo[];
  proveedores: Proveedor[];
  ubicaciones: Ubicacion[];
}

export const ModalEditarEquipo: React.FC<PropiedadesModalEditarEquipo> = ({
  estaAbierto,
  estaGuardando = false,
  equipo,
  alCerrar,
  alGuardarCambios,
  tiposEquipo,
  proveedores,
  ubicaciones,
}) => {
  const [datosFormulario, setDatosFormulario] = useState<FormularioNuevoEquipo>({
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
  });
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});

  useEffect(() => {
    if (equipo && estaAbierto) {
      setDatosFormulario({
        nombre: equipo.nombre,
        modelo: equipo.modelo,
        marca: equipo.marca || '',
        ubiId: String(equipo.ubiId),
        teqId: String(equipo.teqId),
        provCuit: String(equipo.provCuit),
        fechaCompra: equipo.fechaCompra ? equipo.fechaCompra.split('T')[0] : '',
        fechaVencGarantia: equipo.fechaVencGarantia ? equipo.fechaVencGarantia.split('T')[0] : '',
        validezGarantia: equipo.validezGarantia,
        tipoGarantia: String(equipo.tipoGarantia ?? 1),
        estado: String(equipo.estado ?? ''),
        prioridad: String(equipo.prioridad ?? ''),
      });
      setErroresValidacion({});
    }
  }, [equipo, estaAbierto]);

  if (!estaAbierto || !equipo) return null;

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
    else if (datosFormulario.nombre.trim().length > 120) errores.nombre = 'Máximo 120 caracteres.';

    if (!datosFormulario.modelo.trim()) errores.modelo = 'El modelo es obligatorio.';
    else if (datosFormulario.modelo.trim().length > 80) errores.modelo = 'Máximo 80 caracteres.';

    if (!datosFormulario.teqId) errores.teqId = 'Seleccione un tipo de equipo.';
    if (!datosFormulario.provCuit) errores.provCuit = 'Seleccione un proveedor.';
    if (!datosFormulario.ubiId) errores.ubiId = 'Seleccione una ubicación.';
    if (!datosFormulario.fechaCompra) errores.fechaCompra = 'La fecha de compra es obligatoria.';

    if (Object.keys(errores).length > 0) { setErroresValidacion(errores); return; }

    await alGuardarCambios(equipo.id, datosFormulario);
  };

  const manejarCancelar = () => {
    setErroresValidacion({});
    alCerrar();
  };

  return (
    <div className={estilos.overlayBackdrop} role="dialog" aria-modal="true" aria-labelledby="tituloModalEditarEquipo" onClick={manejarCancelar}>
      <div className={estilos.formulario} onClick={(e) => e.stopPropagation()}>
        <div className={estilos.header}>
          <div id="tituloModalEditarEquipo" className={estilos.title}>Modificar equipo</div>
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
              <input id="inputEditarNombreEquipo" name="nombre" type="text" maxLength={120} className={estilos.inputElemento} placeholder="Nombre del equipo" value={datosFormulario.nombre} onChange={manejarCambio} disabled={estaGuardando} autoFocus />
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
                <input name="modelo" type="text" maxLength={80} className={estilos.inputElemento} placeholder="Modelo" value={datosFormulario.modelo} onChange={manejarCambio} disabled={estaGuardando} />
              </div>
            </div>
            <div className={estilos.halfField}>
              <p className={estilos.halfLabel}><span className={estilos.labelText}>Marca </span></p>
              <div className={estilos.input}>
                <FileText size={14} className={estilos.iconoInput} />
                <input name="marca" type="text" maxLength={60} className={estilos.inputElemento} placeholder="Marca" value={datosFormulario.marca} onChange={manejarCambio} disabled={estaGuardando} />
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

          {/* Footer */}
          <div className={estilos.footer}>
            <button type="button" className={estilos.cancelButton} onClick={manejarCancelar} disabled={estaGuardando}>
              <div className={estilos.buttonText}>Cancelar</div>
            </button>
            <button type="submit" className={estilos.createButton} disabled={estaGuardando}>
              <Check size={14} className={estilos.createIcon} />
              <div className={estilos.createText}>{estaGuardando ? 'Guardando...' : 'Guardar cambios'}</div>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ModalEditarEquipo;
