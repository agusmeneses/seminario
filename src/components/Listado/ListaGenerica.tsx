import React from "react";
import { AlertCircle, RotateCcw } from "lucide-react";
import { CuboAnimado } from "../CuboAnimado";
import estilos from "./Listado.module.css";

interface ListaGenericaProps {
  estaCargando: boolean;
  mensajeError: string | null;
  alReintentar?: () => void;
  estaVacio: boolean;
  mensajeVacio?: string;
  subtextoVacio?: string;
  iconoVacio?: React.ReactNode;
  variante?: "default" | "transparente";
  children: React.ReactNode;
}

export const ListaGenerica: React.FC<ListaGenericaProps> = ({
  estaCargando,
  mensajeError,
  alReintentar,
  estaVacio,
  mensajeVacio = "No hay elementos para mostrar",
  subtextoVacio,
  iconoVacio,
  variante = "default",
  children,
}) => {
  if (estaCargando) {
    return (
      <div className={estilos.contenedorCargaGlobal}>
        <CuboAnimado size={40} modo="cargando" />
        <p className={estilos.textoCarga}>Cargando...</p>
      </div>
    );
  }

  if (mensajeError) {
    return (
      <div className={estilos.contenedorError}>
        <AlertCircle size={36} className={estilos.iconoError} />
        <p className={estilos.textoError}>Error al cargar la información</p>
        <span className={estilos.descripcionError}>{mensajeError}</span>
        {alReintentar && (
          <button className={estilos.botonReintentar} onClick={alReintentar}>
            <RotateCcw size={14} style={{ marginRight: "6px", verticalAlign: "middle" }} />
            Reintentar
          </button>
        )}
      </div>
    );
  }

  if (estaVacio) {
    return (
      <div className={estilos.contenedorEstadoVacio}>
        {iconoVacio && <div className={estilos.iconoVacio}>{iconoVacio}</div>}
        <p className={estilos.textoEstadoVacio}>{mensajeVacio}</p>
        {subtextoVacio && <span className={estilos.subtextoEstadoVacio}>{subtextoVacio}</span>}
      </div>
    );
  }

  return (
    <div className={variante === "transparente" ? estilos.contenedorListadoTransparente : estilos.contenedorListado}>
      {children}
    </div>
  );
};
