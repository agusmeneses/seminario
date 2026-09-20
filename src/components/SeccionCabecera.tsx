import React, { useState, useRef, useEffect } from "react";
import { User, Moon, LogOut, ChevronDown } from "lucide-react";
import { useAutenticacion } from "../context/ContextoAutenticacion";
import { useNotificacion } from "../context/ContextoNotificacion";
import estilos from "./SeccionCabecera.module.css";

interface PropiedadesSeccionCabecera {
  titulo: string;
  nombreUsuario?: string;
  rolUsuario?: string;
  inicialesUsuario?: string;
}

function obtenerIniciales(nombre: string): string {
  if (!nombre) return "PR";
  const partes = nombre.trim().split(/\s+/);
  if (partes.length === 1) return partes[0].substring(0, 2).toUpperCase();
  return (partes[0][0] + partes[1][0]).toUpperCase();
}

export const SeccionCabecera: React.FC<PropiedadesSeccionCabecera> = ({
  titulo,
  nombreUsuario: nombreProp,
  rolUsuario: rolProp,
  inicialesUsuario: inicialesProp,
}) => {
  const { usuario, cerrarSesion } = useAutenticacion();
  const { mostrarNotificacion } = useNotificacion();

  const [menuAbierto, setMenuAbierto] = useState<boolean>(false);
  const contenedorRef = useRef<HTMLDivElement>(null);

  const nombreMostrar = usuario?.nombre || nombreProp || "Usuario de PRISMA";
  const rolMostrar = usuario?.rol || rolProp || "Administrador";
  const inicialesMostrar =
    inicialesProp || obtenerIniciales(nombreMostrar);

  useEffect(() => {
    const manejarClicFuera = (e: MouseEvent) => {
      if (
        contenedorRef.current &&
        !contenedorRef.current.contains(e.target as Node)
      ) {
        setMenuAbierto(false);
      }
    };
    document.addEventListener("mousedown", manejarClicFuera);
    return () => {
      document.removeEventListener("mousedown", manejarClicFuera);
    };
  }, []);

  const manejarPerfil = () => {
    mostrarNotificacion(
      "La visualización y edición del perfil estará disponible en una versión posterior.",
      "info"
    );
    setMenuAbierto(false);
  };

  const manejarModoOscuro = () => {
    mostrarNotificacion(
      "El modo oscuro está activo como tema base por defecto.",
      "info"
    );
    setMenuAbierto(false);
  };

  const manejarCerrarSesion = async () => {
    setMenuAbierto(false);
    await cerrarSesion();
    mostrarNotificacion("Sesión cerrada correctamente.", "exito");
  };

  return (
    <header className={estilos.cabeceraSeccion}>
      <h1 className={estilos.tituloPrincipal}>{titulo}</h1>

      {/* Perfil del usuario autenticado con menú desplegable */}
      <div className={estilos.contenedorUsuario} ref={contenedorRef}>
        <div
          className={`${estilos.tarjetaUsuario} ${
            menuAbierto ? estilos.tarjetaUsuarioActive : ""
          }`}
          onClick={() => setMenuAbierto(!menuAbierto)}
          role="button"
          tabIndex={0}
          aria-expanded={menuAbierto}
          aria-haspopup="true"
        >
          <div className={estilos.informacionUsuario}>
            <span className={estilos.nombreUsuario}>{nombreMostrar}</span>
            <span className={estilos.rolUsuario}>{rolMostrar}</span>
          </div>
          <div className={estilos.avatar} aria-hidden="true">
            {inicialesMostrar}
          </div>
          <ChevronDown
            size={14}
            className={`${estilos.iconoFlecha} ${
              menuAbierto ? estilos.iconoFlechaRotado : ""
            }`}
          />
        </div>

        {/* Menú Desplegable */}
        {menuAbierto && (
          <div className={estilos.menuDesplegable}>
            <div className={estilos.menuEncabezado}>
              <span className={estilos.menuEncabezadoNombre}>
                {nombreMostrar}
              </span>
              <span className={estilos.menuEncabezadoRol}>{rolMostrar}</span>
            </div>

            <button
              type="button"
              className={`${estilos.opcionMenu} ${estilos.opcionMenuDeshabilitada}`}
              onClick={manejarPerfil}
            >
              <User size={15} />
              <span>Perfil</span>
              <span className={estilos.etiquetaProximamente}>Próximamente</span>
            </button>

            <button
              type="button"
              className={`${estilos.opcionMenu} ${estilos.opcionMenuDeshabilitada}`}
              onClick={manejarModoOscuro}
            >
              <Moon size={15} />
              <span>Modo oscuro</span>
              <span className={estilos.etiquetaProximamente}>Base</span>
            </button>

            <button
              type="button"
              className={`${estilos.opcionMenu} ${estilos.opcionMenuCerrarSesion}`}
              onClick={manejarCerrarSesion}
            >
              <LogOut size={15} />
              <span>Cerrar sesión</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
};

export default SeccionCabecera;
