import React, { useState, useCallback, useMemo } from 'react';
import {
  User,
  Briefcase,
  Layers,
  Truck,
  Monitor,
  Building2,
  Building,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Shield,
  Wrench,
  UserCheck,
  AlertTriangle,
  Library,
  ClipboardList,
  Boxes,
  LucideIcon,
  Ticket,
  Repeat,
  LayoutDashboard,
  Activity,
  X,
  TrendingUp,
} from 'lucide-react';
import { LogoPrisma } from './LogoPrisma';
import { BotonInstalarApp } from './BotonInstalarApp';
import { useAutenticacion } from '../context/ContextoAutenticacion';
import estilos from './BarraLateral.module.css';

export type TipoSeccionBarraLateral =
  | 'analitica'
  | 'analitica_mantenimientos'
  | 'analitica_tecnicos'
  | 'desempeno_tecnico'
  | 'usuarios'
  | 'usuarios_administradores'
  | 'usuarios_tecnicos'
  | 'usuarios_autorizados'
  | 'especialidades'
  | 'equipos'
  | 'equipos_gestion'
  | 'ordenes_reparacion'
  | 'tickets'
  | 'planes_preventivos'
  | 'proveedores'
  | 'edificios'
  | 'empresas_externas'
  | 'fallas_genericas'
  | 'tareas_genericas'
  | 'tareas_tecnico'
  | 'perfil';

interface PropiedadesBarraLateral {
  seccionActiva: TipoSeccionBarraLateral;
  alCambiarSeccion: (seccionSeleccionada: TipoSeccionBarraLateral) => void;
  abiertoEnMovil?: boolean;
  alCerrarMovil?: () => void;
}

const CLAVE_ANCLADA = 'prisma_barra_anclada';

function leerEstadoAnclada(): boolean {
  const valor = localStorage.getItem(CLAVE_ANCLADA);
  return valor !== 'false';
}

export const BarraLateral: React.FC<PropiedadesBarraLateral> = ({
  seccionActiva,
  alCambiarSeccion,
  abiertoEnMovil = false,
  alCerrarMovil,
}) => {
  const { usuario } = useAutenticacion();
  const [estaAnclada, setEstaAnclada] = useState<boolean>(leerEstadoAnclada);

  type ItemNav = {
    tipo: 'simple';
    id: TipoSeccionBarraLateral;
    etiqueta: string;
    Icono: LucideIcon;
  };

  type GrupoNav = {
    tipo: 'grupo';
    idGrupo: string;
    etiqueta: string;
    Icono: LucideIcon;
    items: {
      id: TipoSeccionBarraLateral;
      etiqueta: string;
      Icono: LucideIcon;
    }[];
  };

  type ElementoNav = ItemNav | GrupoNav;

  const todosElementos: ElementoNav[] = [
    {
      tipo: 'grupo',
      idGrupo: 'analitica',
      etiqueta: 'Panel de Análisis',
      Icono: LayoutDashboard,
      items: [
        { id: 'analitica_mantenimientos', etiqueta: 'Mantenimientos y Equipos', Icono: Activity },
        { id: 'analitica_tecnicos', etiqueta: 'Desempeño de Técnicos', Icono: Wrench },
      ],
    },
    {
      tipo: 'grupo',
      idGrupo: 'mantenimientos',
      etiqueta: 'Mantenimientos',
      Icono: Wrench,
      items: [
        { id: 'ordenes_reparacion', etiqueta: 'Órdenes de reparación', Icono: Wrench },
        { id: 'tickets', etiqueta: 'Tickets', Icono: Ticket },
        { id: 'planes_preventivos', etiqueta: 'Planes preventivos', Icono: Repeat },
      ],
    },
    {
      tipo: 'grupo',
      idGrupo: 'usuarios',
      etiqueta: 'Usuarios',
      Icono: User,
      items: [
        { id: 'usuarios_administradores', etiqueta: 'Administradores', Icono: Shield },
        { id: 'usuarios_tecnicos', etiqueta: 'Técnicos', Icono: Wrench },
        { id: 'usuarios_autorizados', etiqueta: 'Usuarios autorizados', Icono: UserCheck },
        { id: 'especialidades', etiqueta: 'Especialidades', Icono: Briefcase },
      ],
    },
    {
      tipo: 'grupo',
      idGrupo: 'inventario',
      etiqueta: 'Inventario',
      Icono: Boxes,
      items: [
        { id: 'equipos_gestion', etiqueta: 'Equipos', Icono: Monitor },
        { id: 'equipos', etiqueta: 'Tipos de equipos', Icono: Layers },
        { id: 'edificios', etiqueta: 'Ubicaciones', Icono: Building2 },
        { id: 'proveedores', etiqueta: 'Proveedores', Icono: Truck },
      ],
    },
    {
      tipo: 'simple',
      id: 'empresas_externas',
      etiqueta: 'Empresas externas',
      Icono: Building,
    },
    {
      tipo: 'grupo',
      idGrupo: 'plantillas',
      etiqueta: 'Plantillas',
      Icono: Library,
      items: [
        { id: 'fallas_genericas', etiqueta: 'Fallas genéricas', Icono: AlertTriangle },
        { id: 'tareas_genericas', etiqueta: 'Tareas genéricas', Icono: ClipboardList },
      ],
    },
  ];

  const elementosNavegacion = useMemo<ElementoNav[]>(() => {
    if (usuario?.rol === 'Técnico') {
      return [
        {
          tipo: 'simple',
          id: 'tareas_tecnico',
          etiqueta: 'Mis tareas',
          Icono: ClipboardList,
        },
        {
          tipo: 'simple',
          id: 'desempeno_tecnico',
          etiqueta: 'Mi desempeño',
          Icono: TrendingUp,
        },
        {
          tipo: 'simple',
          id: 'equipos_gestion',
          etiqueta: 'Equipos',
          Icono: Monitor,
        },
      ];
    }
    if (usuario?.rol === 'Usuario autorizado') {
      // Solo ve su sección de tickets (además del logo, para poder cerrar sesión)
      return [
        {
          tipo: 'simple',
          id: 'tickets',
          etiqueta: 'Mis tickets',
          Icono: Ticket,
        },
      ];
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

  // Los grupos de navegación inician cerrados al cargar la página
  const [gruposAbiertos, setGruposAbiertos] = useState<Record<string, boolean>>({});

  const toggleGrupo = (idGrupo: string) => {
    setGruposAbiertos((prev) => ({ ...prev, [idGrupo]: !prev[idGrupo] }));
  };

  const manejarSeleccionSeccion = (id: TipoSeccionBarraLateral) => {
    alCambiarSeccion(id);
    if (alCerrarMovil) {
      alCerrarMovil();
    }
  };

  return (
    <>
      <div
        className={`${estilos.espaciadorBarra} ${
          estaAnclada ? estilos.espaciadorAnclado : estilos.espaciadorContraido
        }`}
      />

      {abiertoEnMovil && (
        <div
          className={estilos.overlayDrawerMovil}
          onClick={alCerrarMovil}
          aria-hidden="true"
        />
      )}

      <aside
        className={`${estilos.BarraLateral} ${
          !estaAnclada ? estilos.barraContraida : ''
        } ${abiertoEnMovil ? estilos.barraAbiertaMovil : ''}`}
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
          {alCerrarMovil && (
            <button
              type="button"
              className={estilos.botonCerrarDrawerMovil}
              onClick={alCerrarMovil}
              aria-label="Cerrar menú"
            >
              <X size={20} />
            </button>
          )}
        </div>

        <nav className={estilos.navegacion}>
          <ul className={estilos.listaNavegacion}>
            {elementosNavegacion.map((elemento) => {
              if (elemento.tipo === 'simple') {
                const ComponenteIcono = elemento.Icono;
                const estaActivo = seccionActiva === elemento.id;

                return (
                  <li key={elemento.id} className={estilos.itemNavegacion}>
                    <button
                      type="button"
                      className={`${estilos.botonNavegacion} ${
                        estaActivo ? estilos.botonActivo : ''
                      }`}
                      onClick={() => manejarSeleccionSeccion(elemento.id)}
                      aria-current={estaActivo ? 'page' : undefined}
                    >
                      <ComponenteIcono size={20} className={estilos.iconoNav} />
                      <span className={estilos.etiquetaNav}>
                        {elemento.etiqueta}
                      </span>
                    </button>
                  </li>
                );
              }

              // Es un grupo
              const estaAbierto = Boolean(gruposAbiertos[elemento.idGrupo]);
              const GrupoIcono = elemento.Icono;
              const tieneHijoActivo =
                elemento.items.some((i) => i.id === seccionActiva) ||
                (elemento.idGrupo === 'analitica' && seccionActiva === 'analitica');

              return (
                <li key={elemento.idGrupo} className={estilos.itemNavegacion}>
                  <button
                    type="button"
                    className={`${estilos.botonGrupo} ${tieneHijoActivo ? estilos.botonGrupoActivo : ''}`}
                    onClick={() => toggleGrupo(elemento.idGrupo)}
                  >
                    <GrupoIcono size={20} className={estilos.iconoNav} />
                    <span className={estilos.etiquetaNavGrupo}>{elemento.etiqueta}</span>
                    <ChevronDown size={14} className={`${estilos.iconoGrupoChevron} ${estaAbierto ? estilos.iconoGrupoChevronAbierto : estilos.iconoGrupoChevronCerrado}`} />
                  </button>
                  
                  {estaAbierto && (
                    <ul className={estilos.listaSubItems}>
                      {elemento.items.map((subItem) => {
                        const estaActivo =
                          seccionActiva === subItem.id ||
                          (seccionActiva === 'analitica' && subItem.id === 'analitica_mantenimientos');
                        return (
                          <li key={subItem.id} className={estilos.subItemNavegacion}>
                            <button
                              type="button"
                              className={`${estilos.botonSubNavegacion} ${estaActivo ? estilos.botonSubActivo : ''}`}
                              onClick={() => manejarSeleccionSeccion(subItem.id)}
                            >
                              <span className={estilos.etiquetaSubNav}>{subItem.etiqueta}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        <BotonInstalarApp />
      </aside>
    </>
  );
};

export default BarraLateral;
