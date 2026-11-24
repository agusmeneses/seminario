import React from "react";
import { FileText, LucideIcon, Pencil, RotateCcw, Trash2, X } from "lucide-react";
import { Modal } from "./Modal";
import { BotonAccion } from "./BotonAccion";
import estilos from "./ModalDetalleCatalogo.module.css";

export interface CampoDetalleCatalogo {
  etiqueta: string;
  valor: React.ReactNode;
}

interface ModalDetalleCatalogoProps {
  estaAbierto: boolean;
  alCerrar: () => void;
  numeroId?: string | number;
  etiquetaNumero?: string;
  titulo: string;
  etiquetaTipo: string;
  Icono: LucideIcon;
  inhabilitado?: boolean;
  descripcion?: string | null;
  camposExtra?: CampoDetalleCatalogo[];
  alEditar?: () => void;
  deshabilitarEditar?: boolean;
  tituloEditar?: string;
  alEliminar?: () => void;
  tituloEliminar?: string;
  alRestaurar?: () => void;
  tituloRestaurar?: string;
}

export const ModalDetalleCatalogo: React.FC<ModalDetalleCatalogoProps> = ({
  estaAbierto,
  alCerrar,
  numeroId,
  etiquetaNumero = "ITEM N.º",
  titulo,
  etiquetaTipo,
  Icono,
  inhabilitado = false,
  descripcion,
  camposExtra = [],
  alEditar,
  deshabilitarEditar = false,
  tituloEditar = "Editar",
  alEliminar,
  tituloEliminar = "Inhabilitar",
  alRestaurar,
  tituloRestaurar = "Restaurar",
}) => {
  const numeroFormateado =
    numeroId !== undefined && numeroId !== null
      ? String(numeroId).padStart(3, "0")
      : null;

  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      anchoMaximo="600px"
      className={estilos.contenedorModal}
      ariaLabelledby="tituloDetalleCatalogo"
      cerrarAlClicFuera
    >
      {/* Header estilo talón idéntico a ModalTareasOR / DetallePlan / ModalDetallesEquipo */}
      <div
        className={`${estilos.ticketHeader} ${
          inhabilitado ? estilos.ticketHeaderInhabilitado : ""
        }`}
      >
        {numeroFormateado && (
          <>
            <div className={estilos.ticketNumberBlock}>
              <div className={estilos.ticketNumberLabel}>{etiquetaNumero}</div>
              <div className={estilos.ticketNumberValue}>{numeroFormateado}</div>
            </div>
            <div className={estilos.ticketDivider} />
          </>
        )}

        <div className={estilos.ticketInfo}>
          <div className={estilos.ticketType}>
            <Icono size={12} strokeWidth={2} />
            <span>{etiquetaTipo}</span>
          </div>
          <h2
            id="tituloDetalleCatalogo"
            className={estilos.ticketTitle}
            title={titulo}
          >
            {titulo}
          </h2>
        </div>

        <div className={estilos.columnaDerechaHeader}>
          <div className={estilos.ticketStatusGroup}>
            <span
              className={`${estilos.badgeEstado} ${
                inhabilitado ? estilos.estadoInhabilitado : estilos.estadoActivo
              }`}
            >
              {inhabilitado ? "Inhabilitado" : "Activo"}
            </span>
          </div>
          <button
            type="button"
            className={estilos.botonCerrarHeader}
            onClick={alCerrar}
            title="Cerrar"
            aria-label="Cerrar detalle"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Cuerpo del modal */}
      <div className={estilos.modalBody}>
        <div className={estilos.seccionDescripcionFila}>
          <div className={estilos.columnaDescripcion}>
            <div className={estilos.sectionHeader}>
              <FileText size={12} /> DESCRIPCIÓN
            </div>
            <p className={estilos.descriptionText}>
              {descripcion && descripcion.trim()
                ? descripcion
                : "Sin descripción."}
            </p>
          </div>
        </div>

        {camposExtra.length > 0 && (
          <div className={estilos.metaGrid}>
            {camposExtra.map((campo, indice) => (
              <div key={indice} className={estilos.metaColumna}>
                <div className={estilos.metaLabel}>{campo.etiqueta}</div>
                <div className={estilos.metaValue}>{campo.valor}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pie de modal con acciones */}
      {(alEditar || alEliminar || alRestaurar) && (
        <div className={estilos.modalFooter}>
          {inhabilitado && alRestaurar ? (
            <BotonAccion
              variante="confirmar"
              texto="Restaurar"
              icono={<RotateCcw size={14} />}
              posicionIcono="derecha"
              onClick={alRestaurar}
              title={tituloRestaurar}
            />
          ) : (
            alEliminar && (
              <BotonAccion
                variante="peligro"
                texto="Inhabilitar"
                icono={<Trash2 size={14} />}
                posicionIcono="derecha"
                onClick={alEliminar}
                title={tituloEliminar}
              />
            )
          )}

          {alEditar && (
            <BotonAccion
              variante="confirmar"
              texto="Editar"
              icono={<Pencil size={14} />}
              posicionIcono="derecha"
              disabled={deshabilitarEditar || inhabilitado}
              onClick={alEditar}
              title={tituloEditar}
            />
          )}
        </div>
      )}
    </Modal>
  );
};
