import estilos from "./Avatar.module.css";

export type TipoAvatar = "administrador" | "tecnico" | "autorizado" | "empresa";

interface Props {
  initials: string;
  size?: number;
  tipo?: TipoAvatar;
  title?: string;
  urlImagen?: string | null;
}

const MAPA_TIPO_CLASE: Record<TipoAvatar, string> = {
  administrador: estilos.administrador,
  tecnico: estilos.tecnico,
  autorizado: estilos.autorizado,
  empresa: estilos.empresa,
};

export function obtenerIniciales(nombre?: string | null, fallback = "US"): string {
  if (!nombre) return fallback;
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return fallback;
  if (partes.length === 1) return partes[0].substring(0, 2).toUpperCase();
  return (partes[0][0] + partes[1][0]).toUpperCase();
}

export function Avatar({
  initials,
  size = 26,
  tipo = "tecnico",
  title,
  urlImagen,
}: Props) {
  const tipoClase = MAPA_TIPO_CLASE[tipo] || estilos.tecnico;
  const textoIniciales = initials || (title ? obtenerIniciales(title) : "US");

  return (
    <div
      className={`${estilos.avatarCircle} ${tipoClase}`}
      title={title}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.4,
      }}
    >
      {urlImagen ? (
        <img
          src={urlImagen}
          alt={title || ""}
          className={estilos.avatarImagen}
        />
      ) : (
        textoIniciales
      )}
    </div>
  );
}
