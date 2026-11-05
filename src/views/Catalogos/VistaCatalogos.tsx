import React from 'react';
import { AlertTriangle, ClipboardList } from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { Tabs, TabConfig } from '../../components/Tabs';
import { TabFallas } from './TabFallas';
import { TabTareas } from './TabTareas';
import { TipoSeccionBarraLateral } from '../../components/BarraLateral';
import estilos from './VistaCatalogos.module.css';

interface VistaCatalogosProps {
  seccionActiva: TipoSeccionBarraLateral;
  alCambiarSeccion: (seccionSeleccionada: TipoSeccionBarraLateral) => void;
}

export const VistaCatalogos: React.FC<VistaCatalogosProps> = ({ seccionActiva, alCambiarSeccion }) => {
  const tabActivo = ['fallas_genericas', 'tareas_genericas'].includes(seccionActiva) 
    ? seccionActiva 
    : 'fallas_genericas';

  const configTabs: TabConfig<TipoSeccionBarraLateral>[] = [
    { id: 'fallas_genericas', etiqueta: 'Fallas genéricas', Icono: AlertTriangle },
    { id: 'tareas_genericas', etiqueta: 'Tareas genéricas', Icono: ClipboardList },
  ];

  return (
    <main className={estilos.areaContenido}>
      <div className={estilos.envoltorioContenido}>
        <SeccionCabecera titulo="Catálogos" />

        <Tabs
          tabs={configTabs}
          tabActivo={tabActivo}
          alCambiarTab={alCambiarSeccion}
        />

        <div className={estilos.contenidoTab}>
          {tabActivo === 'fallas_genericas' && <TabFallas />}
          {tabActivo === 'tareas_genericas' && <TabTareas />}
        </div>
      </div>
    </main>
  );
};
