import React, { useState, useEffect, useRef } from 'react';
import { Building2, Building, ChevronDown } from 'lucide-react';
import { FormularioNuevoEdificio } from '../../types/edificio';
import { EmpresaTabla } from '../../types/database';
import { ModalFormulario } from '../../components/ModalFormulario';
import estilos from '../../components/ModalFormulario.module.css';

interface PropiedadesFormularioEdificio {
  estaAbierto: boolean;
  alCerrar: () => void;
  alGuardar: (datos: FormularioNuevoEdificio) => void;
  edificioEditando?: { id: number } & FormularioNuevoEdificio | null;
  estaGuardando?: boolean;
  empresas: EmpresaTabla[];
}

const estadoInicialFormulario: FormularioNuevoEdificio = {
  direccion: '',
  cuitEmpresa: '',
};

export const FormularioEdificio: React.FC<PropiedadesFormularioEdificio> = ({
  estaAbierto,
  alCerrar,
  alGuardar,
  edificioEditando,
  estaGuardando = false,
  empresas,
}) => {
  const [datosFormulario, setDatosFormulario] = useState<FormularioNuevoEdificio>(estadoInicialFormulario);
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});
  const [menuEmpresaAbierto, setMenuEmpresaAbierto] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (estaAbierto) {
      if (edificioEditando) {
        setDatosFormulario({
          direccion: edificioEditando.direccion,
          cuitEmpresa: String(edificioEditando.cuitEmpresa),
        });
      } else {
        setDatosFormulario(estadoInicialFormulario);
      }
      setErroresValidacion({});
      setMenuEmpresaAbierto(false);
    }
  }, [estaAbierto, edificioEditando]);

  useEffect(() => {
    const manejarClickFuera = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setMenuEmpresaAbierto(false);
      }
    };
    document.addEventListener('mousedown', manejarClickFuera);
    return () => document.removeEventListener('mousedown', manejarClickFuera);
  }, []);

  const manejarCambioInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setDatosFormulario((previo) => ({ ...previo, [name]: value }));
    
    if (erroresValidacion[name]) {
      setErroresValidacion((previo) => {
        const nuevos = { ...previo };
        delete nuevos[name];
        return nuevos;
      });
    }
  };

  const manejarSeleccionEmpresa = (cuit: number) => {
    setDatosFormulario((previo) => ({ ...previo, cuitEmpresa: String(cuit) }));
    setMenuEmpresaAbierto(false);
    if (erroresValidacion.cuitEmpresa) {
      setErroresValidacion((previo) => {
        const nuevos = { ...previo };
        delete nuevos.cuitEmpresa;
        return nuevos;
      });
    }
  };

  const manejarEnvio = () => {
    const nuevosErrores: Record<string, string> = {};

    if (!datosFormulario.direccion.trim()) nuevosErrores.direccion = 'Obligatorio.';
    if (!datosFormulario.cuitEmpresa) nuevosErrores.cuitEmpresa = 'Obligatorio.';

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    alGuardar(datosFormulario);
  };

  const empresaSeleccionada = empresas.find(e => String(e.EMP_CUIT) === datosFormulario.cuitEmpresa);

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={edificioEditando ? 'Editar Edificio' : 'Nuevo Edificio'}
      textoBotonConfirmar={edificioEditando ? 'Guardar' : 'Agregar Edificio'}
      alEnviar={(e) => { e.preventDefault(); manejarEnvio(); }}
      estaGuardando={estaGuardando}
    >
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Dirección </span>
          <span className={estilos.required}>*</span>
        </p>
          <div className={`${estilos.input} ${erroresValidacion.direccion ? estilos.inputConError : ''}`}>
            <Building size={14} className={estilos.iconoInput} />
            <input
              name="direccion"
              type="text"
              className={estilos.inputElemento}
              placeholder="Ej. Foo Street 12"
              value={datosFormulario.direccion}
              onChange={manejarCambioInput}
              disabled={estaGuardando}
            />
          </div>
      </div>

      <div className={estilos.field} ref={dropdownRef}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Empresa </span>
          <span className={estilos.required}>*</span>
        </p>
          <div className={estilos.contenedorSelectPersonalizado}>
            <button
              type="button"
              className={`${estilos.botonSelectPersonalizado} ${erroresValidacion.cuitEmpresa ? estilos.inputConError : ''}`}
              onClick={() => setMenuEmpresaAbierto(!menuEmpresaAbierto)}
              disabled={estaGuardando}
            >
              <Building2 size={14} className={estilos.iconoInputPersonalizado} />
              <span className={`${estilos.textoSelectPersonalizado} ${!empresaSeleccionada ? estilos.textoPlaceholderClaro : ''}`}>
                {empresaSeleccionada ? `${empresaSeleccionada.EMP_nombre} (CUIT: ${empresaSeleccionada.EMP_CUIT})` : 'Seleccione una empresa...'}
              </span>
              <ChevronDown size={14} className={`${estilos.dropdownIconPersonalizado} ${menuEmpresaAbierto ? estilos.dropdownIconRotado : ''}`} />
            </button>

            {menuEmpresaAbierto && (
              <div className={estilos.listaOpcionesPersonalizada}>
                {empresas.length === 0 ? (
                  <div className={estilos.opcionVacia}>No hay empresas disponibles</div>
                ) : (
                  empresas.map((empresa) => {
                    const estaSeleccionado = String(empresa.EMP_CUIT) === datosFormulario.cuitEmpresa;
                    return (
                      <button
                        key={empresa.EMP_CUIT}
                        type="button"
                        className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ''}`}
                        onClick={() => manejarSeleccionEmpresa(empresa.EMP_CUIT)}
                      >
                        {empresa.EMP_nombre} (CUIT: {empresa.EMP_CUIT})
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
    </ModalFormulario>
  );
};
