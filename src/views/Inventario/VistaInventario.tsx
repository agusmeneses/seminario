import React from 'react';
import { Monitor, Layers, Truck, Building2 } from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { Tabs, TabConfig } from '../../components/Tabs';
import { TabEquipos } from './TabEquipos';
import { TabTipos } from './TabTipos';
import { TabProveedores } from './TabProveedores';
import { VistaUbicaciones } from '../Ubicaciones/VistaUbicaciones';
import { TipoSeccionBarraLateral } from '../../components/BarraLateral';
import { useAutenticacion } from '../../context/ContextoAutenticacion';
import estilos from './VistaInventario.module.css';

interface VistaInventarioProps {
  seccionActiva: TipoSeccionBarraLateral;
  alCambiarSeccion: (seccionSeleccionada: TipoSeccionBarraLateral) => void;
  alNavegarAOR?: (orId: string) => void;
}

export const VistaInventario: React.FC<VistaInventarioProps> = ({
  seccionActiva,
  alCambiarSeccion,
  alNavegarAOR,
}) => {
  const { usuario } = useAutenticacion();
  const esTecnico = usuario?.rol === 'Técnico';

  // Si el usuario es técnico, restringir exclusivamente a la pestaña de equipos
  const tabActivo = esTecnico
    ? 'equipos_gestion'
    : ['equipos_gestion', 'equipos', 'proveedores', 'edificios'].includes(seccionActiva)
      ? seccionActiva
      : 'equipos_gestion';

  const configTabs: TabConfig<TipoSeccionBarraLateral>[] = [
    { id: 'equipos_gestion', etiqueta: 'Equipos', Icono: Monitor },
    { id: 'equipos', etiqueta: 'Tipos de equipos', Icono: Layers },
    { id: 'edificios', etiqueta: 'Ubicaciones', Icono: Building2 },
    { id: 'proveedores', etiqueta: 'Proveedores', Icono: Truck },
  ];

  return (
    <main className={estilos.areaContenido}>
      <div className={estilos.envoltorioContenido}>
        <SeccionCabecera titulo="Inventario" />

        {!esTecnico ? (
          <Tabs
            tabs={configTabs}
            tabActivo={tabActivo}
            alCambiarTab={alCambiarSeccion}
          />
        ) : (
          <Tabs
            tabs={configTabs.filter(tab => tab.id === 'equipos_gestion')}
            tabActivo={tabActivo}
            alCambiarTab={alCambiarSeccion}
          />
        )}

        <div className={estilos.contenidoTab}>
          {tabActivo === 'equipos_gestion' && <TabEquipos alNavegarAOR={alNavegarAOR} />}
          {!esTecnico && tabActivo === 'equipos' && <TabTipos />}
          {!esTecnico && tabActivo === 'edificios' && <VistaUbicaciones />}
          {!esTecnico && tabActivo === 'proveedores' && <TabProveedores />}
        </div>
      </div>
    </main>
  );
};
