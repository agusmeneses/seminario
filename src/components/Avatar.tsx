import estilos from "./Avatar.module.css";

export type TipoAvatar = "administrador" | "tecnico" | "autorizado" | "empresa";

interface Props {
  initials: string;
  size?: number;
  tipo?: TipoAvatar;
  title?: string;
}

const MAPA_TIPO_CLASE: Record<TipoAvatar, string> = {
  administrador: estilos.administrador,
  tecnico: estilos.tecnico,
  autorizado: estilos.autorizado,
  empresa: estilos.empresa,
};

export function Avatar({ initials, size = 26, tipo = "tecnico", title }: Props) {
  const tipoClase = MAPA_TIPO_CLASE[tipo] || estilos.tecnico;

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
      {initials}
    </div>
  );
}
