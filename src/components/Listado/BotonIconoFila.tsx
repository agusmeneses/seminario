import React from "react";
import { LucideIcon } from "lucide-react";
import estilos from "./Listado.module.css";

export interface AccionCelda {
  icono: LucideIcon;
  onClick: () => void;
  titulo: string;
  deshabilitado?: boolean;
  variante?: "normal" | "restaurar";
}

interface PropiedadesBotonIconoFila {
  accion: AccionCelda;
  children: React.ReactNode;
}

/**
 * Botón de acción de una celda de tabla.
 * El botón Restaurar nunca se atenúa; el botón Editar se deshabilita en elementos
 * inhabilitados (ver `TablaDatos` con `esColumnaAcciones`).
 */
export const BotonIconoFila: React.FC<PropiedadesBotonIconoFila> = ({
  accion,
  children,
}) => {
  const clases = [
    estilos.botonAccion,
    accion.variante === "restaurar" ? estilos.botonAccionRestaurar : "",
    accion.deshabilitado ? estilos.botonAccionDeshabilitado : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type="button"
      className={clases}
      disabled={accion.deshabilitado}
      title={accion.titulo}
      aria-label={accion.titulo}
      onClick={(e) => {
        e.stopPropagation();
        if (!accion.deshabilitado) accion.onClick();
      }}
    >
      {children}
    </button>
  );
};