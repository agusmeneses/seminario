import React from 'react';
import { Plus, Save } from 'lucide-react';
import { Modal } from './Modal';
import estilos from './ModalFormulario.module.css';

interface PropiedadesModalFormulario {
  estaAbierto: boolean;
  alCerrar: () => void;
  titulo: string;
  alEnviar: (e: React.FormEvent<HTMLFormElement>) => void;
  estaGuardando?: boolean;
  textoBotonConfirmar?: string;
  children: React.ReactNode;
}

export const ModalFormulario: React.FC<PropiedadesModalFormulario> = ({
  estaAbierto,
  alCerrar,
  titulo,
  alEnviar,
  estaGuardando = false,
  textoBotonConfirmar = 'Crear',
  children,
}) => {
  const esEdicion = textoBotonConfirmar !== 'Crear';

  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      ariaLabelledby="tituloModalForm"
    >
      {/* Cabecera */}
      <div className={estilos.header}>
        <div id="tituloModalForm" className={estilos.title}>
          {titulo}
        </div>
      </div>

      {/* Formulario */}
      <form onSubmit={alEnviar} className={estilos.formContent} noValidate>
        {children}

        {/* Footer */}
        <div className={estilos.footer}>
          <button
            type="button"
            className={estilos.cancelButton}
            onClick={alCerrar}
            disabled={estaGuardando}
          >
            <div className={estilos.buttonText}>Cancelar</div>
          </button>
          <button
            type="submit"
            className={estilos.createButton}
            disabled={estaGuardando}
          >
            {esEdicion ? (
              <Save size={14} className={estilos.createIcon} />
            ) : (
              <Plus size={14} className={estilos.createIcon} />
            )}
            <div className={estilos.createText}>
              {estaGuardando ? 'Guardando...' : textoBotonConfirmar}
            </div>
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default ModalFormulario;
