import React from "react";
import estilos from "./Listado.module.css";
import { LucideIcon } from "lucide-react";
import { Avatar } from "../Avatar";

export interface AccionFila {
  icono: LucideIcon;
  onClick: () => void;
  titulo?: string;
  texto?: string;
  deshabilitado?: boolean;
  variante?: 'normal' | 'restaurar';
}

export interface FilaListaProps {
  icono?: React.ReactNode;
  iconoLucide?: React.FC<any> | LucideIcon;
  avatarProps?: { nombre: string; correo: string; tipo?: "administrador" | "tecnico" | "autorizado" | "empresa"; urlFoto?: string | null };
  titulo: string;
  prefijoTitulo?: string;
  subtitulo?: React.ReactNode;
  detallesAdicionales?: React.ReactNode[];
  badgesTitulo?: React.ReactNode[];
  badges?: React.ReactNode[];
  acciones?: AccionFila[];
  onClick?: () => void;
  contenidoExtraSinBorde?: boolean;
  claseFila?: string;
  accionesEnLineaMovil?: boolean;
  inhabilitado?: boolean;
  children?: React.ReactNode;
}

export const FilaLista: React.FC<FilaListaProps> = ({
  icono,
  iconoLucide: IconoLucide,
  avatarProps,
  titulo,
  prefijoTitulo,
  subtitulo,
  detallesAdicionales,
  badgesTitulo,
  badges,
  acciones,
  onClick,
  contenidoExtraSinBorde,
  claseFila,
  accionesEnLineaMovil = false,
  inhabilitado = false,
  children,
}) => {
  const tieneSeccionSecundaria = Boolean(
    (badges && badges.length > 0) || (acciones && acciones.length > 0)
  );

  return (
    <div className={`${estilos.filaContenedorWrapper}`}>
      <div 
        className={`${estilos.filaContenedor} ${onClick ? estilos.filaClicleable : ''} ${
          accionesEnLineaMovil ? estilos.filaContenedorEnLineaMovil : ''
        } ${!tieneSeccionSecundaria ? estilos.filaContenedorSinSecundaria : ''} ${
          claseFila || ''
        } ${inhabilitado ? estilos.filaInhabilitada : ''}`} 
        onClick={onClick}
      >
        <div className={estilos.seccionPrincipal}>
        {avatarProps ? (
          <Avatar 
            initials={avatarProps.nombre.substring(0, 2).toUpperCase()} 
            title={avatarProps.correo}
            size={32}
            tipo={avatarProps.tipo || "tecnico"}
            urlImagen={avatarProps.urlFoto}
          />
        ) : icono ? (
          <div className={estilos.iconoContenedor}>{icono}</div>
        ) : IconoLucide ? (
          <div className={estilos.iconoContenedor}>
            <IconoLucide size={16} />
          </div>
        ) : null}

        <div className={estilos.datosPrincipales}>
          <div className={estilos.tituloFilaContenedor}>
            {prefijoTitulo && <span className={estilos.prefijoNombre}>{prefijoTitulo}</span>}
            <h3 className={estilos.nombreFila}>{titulo}</h3>
            {badgesTitulo && badgesTitulo.length > 0 && (
              <div className={estilos.badgesTituloContenedor}>
                {badgesTitulo.map((badge, index) => (
                  <React.Fragment key={index}>{badge}</React.Fragment>
                ))}
              </div>
            )}
          </div>
          {subtitulo && <span className={estilos.subtituloFila}>{subtitulo}</span>}
          
          {detallesAdicionales && detallesAdicionales.length > 0 && (
            <div className={estilos.detallesAdicionales}>
              {detallesAdicionales.map((detalle, index) => (
                <div key={index} className={estilos.detalleItem}>
                  {detalle}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {tieneSeccionSecundaria && (
        <div className={estilos.seccionSecundaria}>
          {badges && badges.length > 0 && (
            <div className={estilos.badgesContenedor}>
              {badges.map((badge, index) => (
                <React.Fragment key={index}>{badge}</React.Fragment>
              ))}
            </div>
          )}

          {acciones && acciones.length > 0 && (
            <div className={estilos.accionesFila}>
              {acciones.map((accion, index) => {
                const Icon = accion.icono;
                const esRestaurar = accion.variante === 'restaurar';
                const clases = [
                  estilos.botonAccion,
                  accion.texto ? estilos.botonAccionConTexto : '',
                  esRestaurar ? estilos.botonAccionRestaurar : '',
                  accion.deshabilitado ? estilos.botonAccionDeshabilitado : '',
                ]
                  .filter(Boolean)
                  .join(' ');
                return (
                  <button
                    key={index}
                    className={clases}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!accion.deshabilitado) accion.onClick();
                    }}
                    disabled={accion.deshabilitado}
                    title={accion.titulo}
                    aria-label={accion.titulo}
                  >
                    {accion.texto && (
                      <span className={estilos.textoBotonAccion}>{accion.texto}</span>
                    )}
                    <Icon size={14} />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
      </div>
      {children && (
        <div
          className={`${estilos.filaContenidoExtra} ${
            contenidoExtraSinBorde ? estilos.filaContenidoExtraSinBorde : ""
          }`}
        >
          {children}
        </div>
      )}
    </div>
  );
};
