import { User, Briefcase, Layers, Truck, MapPin, Monitor, Building2, LucideIcon } from 'lucide-react';
import { LogoPrisma } from './LogoPrisma';
import estilos from './BarraLateral.module.css';

export type TipoSeccionBarraLateral =
  | 'usuarios'
  | 'especialidades'
  | 'equipos'
  | 'equipos_gestion'
  | 'proveedores'
  | 'edificios'
  | 'ubicaciones';

interface PropiedadesBarraLateral {
  seccionActiva: TipoSeccionBarraLateral;
  alCambiarSeccion: (seccionSeleccionada: TipoSeccionBarraLateral) => void;
}

export const BarraLateral: React.FC<PropiedadesBarraLateral> = ({
  seccionActiva,
  alCambiarSeccion,
}) => {
  // Lista de opciones de navegación del menú lateral
  const elementosNavegacion: Array<{
    id: TipoSeccionBarraLateral;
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
      id: 'edificios',
      etiqueta: 'Edificios',
      Icono: Building2,
    },
    {
      id: 'ubicaciones',
      etiqueta: 'Ubicaciones',
      Icono: MapPin,
    },
  ];

  return (
    <aside className={estilos.BarraLateral} aria-label="Navegación principal">
      {/* Cabecera del BarraLateral con el logotipo de Prisma */}
      <div className={estilos.cabeceraLogo}>
        <LogoPrisma tamano="mediano" mostrarTexto={true} />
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

    </aside>
  );
};

export default BarraLateral;
