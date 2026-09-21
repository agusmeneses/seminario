import estilos from "./Avatar.module.css";

interface Props {
  initials: string;
  size?: number;
  tipo?: "tecnico" | "empresa";
  title?: string;
}

export function Avatar({ initials, size = 26, tipo = "tecnico", title }: Props) {
  const tipoClase = tipo === "tecnico" ? estilos.tecnico : estilos.empresa;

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
