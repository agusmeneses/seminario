import React from "react";
import { Plus, Save } from "lucide-react";
import { Modal } from "./Modal";
import { BotonAccion } from "./BotonAccion";
import estilos from "./ModalFormulario.module.css";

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
  textoBotonConfirmar = "Crear",
  children,
}) => {
  const esEdicion = textoBotonConfirmar !== "Crear";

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
      </form>
      {/* Footer */}
      <div className={estilos.footer}>
        <BotonAccion
          variante="cancelar"
          type="button"
          texto="Cancelar"
          onClick={alCerrar}
          disabled={estaGuardando}
        />
        <BotonAccion
          variante="confirmar"
          type="submit"
          texto={estaGuardando ? "Guardando..." : textoBotonConfirmar}
          icono={esEdicion ? <Save size={14} /> : <Plus size={14} />}
          disabled={estaGuardando}
        />
      </div>
    </Modal>
  );
};

export default ModalFormulario;
