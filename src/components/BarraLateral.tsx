import React, { useState, useCallback, useMemo } from 'react';
import {
  User,
  Briefcase,
  Layers,
  Truck,
  MapPin,
  Monitor,
  Building2,
  Building,
  ChevronLeft,
  ChevronRight,
  LucideIcon,
  AlertTriangle,
  Wrench,
  ClipboardList,
  Ticket,
} from 'lucide-react';
import { LogoPrisma } from './LogoPrisma';
import { useAutenticacion } from '../context/ContextoAutenticacion';
import estilos from './BarraLateral.module.css';

export type TipoSeccionBarraLateral =
  | 'usuarios'
  | 'especialidades'
  | 'equipos'
  | 'equipos_gestion'
  | 'ordenes_reparacion'
  | 'tickets'
  | 'proveedores'
  | 'edificios'
  | 'ubicaciones'
  | 'empresas_externas'
  | 'fallas_genericas'
  | 'tareas_genericas';

interface PropiedadesBarraLateral {
  seccionActiva: TipoSeccionBarraLateral;
  alCambiarSeccion: (seccionSeleccionada: TipoSeccionBarraLateral) => void;
}

const CLAVE_ANCLADA = 'prisma_barra_anclada';

function leerEstadoAnclada(): boolean {
  const valor = localStorage.getItem(CLAVE_ANCLADA);
  return valor !== 'false';
}

export const BarraLateral: React.FC<PropiedadesBarraLateral> = ({
  seccionActiva,
  alCambiarSeccion,
}) => {
  const { usuario } = useAutenticacion();
  const [estaAnclada, setEstaAnclada] = useState<boolean>(leerEstadoAnclada);

  // Lista de opciones de navegación del menú lateral
  const todosElementos: Array<{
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
      id: 'ordenes_reparacion',
      etiqueta: 'Órdenes de reparación',
      Icono: Wrench,
    },
    {
      id: 'tickets',
      etiqueta: 'Tickets de falla',
      Icono: Ticket,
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
    {
      id: 'empresas_externas',
      etiqueta: 'Empresas externas',
      Icono: Building,
    },
    {
      id: 'fallas_genericas',
      etiqueta: 'Fallas genéricas',
      Icono: AlertTriangle,
    },
    {
      id: 'tareas_genericas',
      etiqueta: 'Tareas genéricas',
      Icono: ClipboardList,
    },
  ];

  const elementosNavegacion = useMemo(() => {
    if (usuario?.rol === 'Técnico') {
      return todosElementos.filter((item) => item.id === 'equipos_gestion');
    }
    if (usuario?.rol === 'Usuario autorizado') {
      return [];
    }
    return todosElementos;
  }, [usuario]);

  const toggleAnclar = useCallback(() => {
    setEstaAnclada((prev) => {
      const nuevo = !prev;
      localStorage.setItem(CLAVE_ANCLADA, String(nuevo));
      return nuevo;
    });
  }, []);

  return (
    <>
      <div
        className={`${estilos.espaciadorBarra} ${
          estaAnclada ? estilos.espaciadorAnclado : estilos.espaciadorContraido
        }`}
      />

      <aside
        className={`${estilos.BarraLateral} ${
          !estaAnclada ? estilos.barraContraida : ''
        }`}
        aria-label="Navegación principal"
      >
        <div className={estilos.cabeceraLogo}>
          <LogoPrisma tamano="mediano" mostrarTexto={true} />
          <button
            type="button"
            className={estilos.botonContraer}
            onClick={toggleAnclar}
            aria-label={estaAnclada ? 'Contraer menú' : 'Anclar menú'}
          >
            {estaAnclada ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
          </button>
        </div>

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
                    <span className={estilos.etiquetaNav}>
                      {elemento.etiqueta}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
    </>
  );
};

export default BarraLateral;
