import React, { useId } from "react";
import { Plus, Check } from "lucide-react";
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
  varianteBotonConfirmar?: 'confirmar' | 'cancelar' | 'peligro' | 'peligroOutline';
  iconoBotonConfirmar?: React.ReactNode;
  textoBotonCancelar?: string;
  anchoMaximo?: string;
  className?: string;
  children: React.ReactNode;
}

export const ModalFormulario: React.FC<PropiedadesModalFormulario> = ({
  estaAbierto,
  alCerrar,
  titulo,
  alEnviar,
  estaGuardando = false,
  textoBotonConfirmar = "Crear",
  varianteBotonConfirmar = "confirmar",
  iconoBotonConfirmar,
  textoBotonCancelar = "Cancelar",
  anchoMaximo,
  className,
  children,
}) => {
  const esEdicion = textoBotonConfirmar !== "Crear";
  const idFormulario = useId();

  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      ariaLabelledby="tituloModalForm"
      anchoMaximo={anchoMaximo}
      className={className}
    >
      {/* Cabecera */}
      <div className={estilos.header}>
        <div id="tituloModalForm" className={estilos.title}>
          {titulo}
        </div>
      </div>

      {/* Formulario */}
      <form
        id={idFormulario}
        onSubmit={alEnviar}
        className={estilos.formContent}
        noValidate
      >
        {children}
      </form>
      {/* Footer */}
      <div className={estilos.footer}>
        <BotonAccion
          variante="cancelar"
          type="button"
          texto={textoBotonCancelar}
          onClick={alCerrar}
          disabled={estaGuardando}
        />
        <BotonAccion
          variante={varianteBotonConfirmar}
          type="submit"
          form={idFormulario}
          texto={estaGuardando ? "Guardando..." : (esEdicion ? textoBotonConfirmar : "Crear")}
          icono={iconoBotonConfirmar ?? (esEdicion ? <Check size={14} /> : <Plus size={14} />)}
          posicionIcono="derecha"
          disabled={estaGuardando}
        />
      </div>
    </Modal>
  );
};

export default ModalFormulario;
