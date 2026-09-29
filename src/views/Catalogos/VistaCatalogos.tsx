import React from 'react';
import { AlertTriangle, ClipboardList } from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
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

  return (
    <main className={estilos.areaContenido}>
      <div className={estilos.envoltorioContenido}>
        <SeccionCabecera titulo="Catálogos" />

        <div className={estilos.contenedorTabs}>
          <button 
            className={`${estilos.botonTab} ${tabActivo === 'fallas_genericas' ? estilos.tabActivo : ''}`}
            onClick={() => alCambiarSeccion('fallas_genericas')}
          >
            <AlertTriangle size={14} />
            Fallas genéricas
          </button>
          <button 
            className={`${estilos.botonTab} ${tabActivo === 'tareas_genericas' ? estilos.tabActivo : ''}`}
            onClick={() => alCambiarSeccion('tareas_genericas')}
          >
            <ClipboardList size={14} />
            Tareas genéricas
          </button>
        </div>

        <div className={estilos.contenidoTab}>
          {tabActivo === 'fallas_genericas' && <TabFallas />}
          {tabActivo === 'tareas_genericas' && <TabTareas />}
        </div>
      </div>
    </main>
  );
};
