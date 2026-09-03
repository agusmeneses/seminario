import { User, Briefcase, Layers, Truck, MapPin, Monitor, LucideIcon } from 'lucide-react';
import { PrismaLogo } from '../PrismaLogo/PrismaLogo';
import estilos from './Sidebar.module.css';

export type TipoSeccionSidebar =
  | 'usuarios'
  | 'especialidades'
  | 'equipos'
  | 'equipos_gestion'
  | 'proveedores'
  | 'ubicaciones';

interface PropiedadesSidebar {
  seccionActiva: TipoSeccionSidebar;
  alCambiarSeccion: (seccionSeleccionada: TipoSeccionSidebar) => void;
  nombreUsuario?: string;
  rolUsuario?: string;
  inicialesUsuario?: string;
}

export const Sidebar: React.FC<PropiedadesSidebar> = ({
  seccionActiva,
  alCambiarSeccion,
  nombreUsuario = 'Maria Fernanda Sosa',
  rolUsuario = 'Administrador',
  inicialesUsuario = 'MS',
}) => {
  // Lista de opciones de navegación del menú lateral
  const elementosNavegacion: Array<{
    id: TipoSeccionSidebar;
    etiqueta: string;
    Icono: LucideIcon;
  }> = [
    {
      id: 'usuarios',
      etiqueta: 'Usuarios',
      Icono: User,
    },
    {
      id: 'especialidades',
      etiqueta: 'Especialidades',
      Icono: Briefcase,
    },
    {
      id: 'equipos',
      etiqueta: 'Tipos de equipos',
      Icono: Layers,
    },
    {
      id: 'equipos_gestion',
      etiqueta: 'Equipos',
      Icono: Monitor,
    },
    {
      id: 'proveedores',
      etiqueta: 'Proveedores',
      Icono: Truck,
    },
    {
      id: 'ubicaciones',
      etiqueta: 'Ubicaciones',
      Icono: MapPin,
    },
  ];

  return (
    <aside className={estilos.sidebar} aria-label="Navegación principal">
      {/* Cabecera del sidebar con el logotipo de Prisma */}
      <div className={estilos.cabeceraLogo}>
        <PrismaLogo tamano="mediano" mostrarTexto={true} />
      </div>

      {/* Menú de enlaces de navegación */}
      <nav className={estilos.navegacion}>
        <ul className={estilos.listaNavegacion}>
          {elementosNavegacion.map((elemento) => {
            const ComponenteIcono = elemento.Icono;
            const estaActivo = seccionActiva === elemento.id;

            return (
              <li key={elemento.id} className={estilos.itemNavegacion}>
                <button
                  type="button"
                  className={`${estilos.botonNavegacion} ${
                    estaActivo ? estilos.botonActivo : ''
                  }`}
                  onClick={() => alCambiarSeccion(elemento.id)}
                  aria-current={estaActivo ? 'page' : undefined}
                >
                  <ComponenteIcono size={20} className={estilos.iconoNav} />
                  <span className={estilos.etiquetaNav}>{elemento.etiqueta}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Perfil del usuario autenticado en la parte inferior */}
      <footer className={estilos.pieUsuario}>
        <div className={estilos.tarjetaUsuario}>
          <div className={estilos.avatar} aria-hidden="true">
            {inicialesUsuario}
          </div>
          <div className={estilos.informacionUsuario}>
            <span className={estilos.nombreUsuario}>{nombreUsuario}</span>
            <span className={estilos.rolUsuario}>{rolUsuario}</span>
          </div>
        </div>
      </footer>
    </aside>
  );
};

export default Sidebar;
