import React from 'react';
import { Monitor, Layers, Truck, Building2 } from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { Tabs, TabConfig } from '../../components/Tabs';
import { TabEquipos } from './TabEquipos';
import { TabTipos } from './TabTipos';
import { TabProveedores } from './TabProveedores';
import { VistaUbicaciones } from '../Ubicaciones/VistaUbicaciones';
import { TipoSeccionBarraLateral } from '../../components/BarraLateral';
import estilos from './VistaInventario.module.css';

interface VistaInventarioProps {
  seccionActiva: TipoSeccionBarraLateral;
  alCambiarSeccion: (seccionSeleccionada: TipoSeccionBarraLateral) => void;
}

export const VistaInventario: React.FC<VistaInventarioProps> = ({ seccionActiva, alCambiarSeccion }) => {
  // Asegurarnos de que la sección activa sea una de las pestañas válidas, por defecto 'equipos_gestion'
  const tabActivo = ['equipos_gestion', 'equipos', 'proveedores', 'edificios'].includes(seccionActiva) 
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

        <Tabs
          tabs={configTabs}
          tabActivo={tabActivo}
          alCambiarTab={alCambiarSeccion}
        />

        <div className={estilos.contenidoTab}>
          {tabActivo === 'equipos_gestion' && <TabEquipos />}
          {tabActivo === 'equipos' && <TabTipos />}
          {tabActivo === 'edificios' && <VistaUbicaciones />}
          {tabActivo === 'proveedores' && <TabProveedores />}
        </div>
      </div>
    </main>
  );
};
