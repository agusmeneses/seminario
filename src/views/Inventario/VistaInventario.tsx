import React from 'react';
import { Monitor, Layers, Truck } from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { TabEquipos } from './TabEquipos';
import { TabTipos } from './TabTipos';
import { TabProveedores } from './TabProveedores';
import { TipoSeccionBarraLateral } from '../../components/BarraLateral';
import estilos from './VistaInventario.module.css';

interface VistaInventarioProps {
  seccionActiva: TipoSeccionBarraLateral;
  alCambiarSeccion: (seccionSeleccionada: TipoSeccionBarraLateral) => void;
}

export const VistaInventario: React.FC<VistaInventarioProps> = ({ seccionActiva, alCambiarSeccion }) => {
  // Asegurarnos de que la sección activa sea una de las pestañas válidas, por defecto 'equipos_gestion'
  const tabActivo = ['equipos_gestion', 'equipos', 'proveedores'].includes(seccionActiva) 
    ? seccionActiva 
    : 'equipos_gestion';

  return (
    <main className={estilos.areaContenido}>
      <div className={estilos.envoltorioContenido}>
        <SeccionCabecera titulo="Inventario" />

        <div className={estilos.contenedorTabs}>
          <button 
            className={`${estilos.botonTab} ${tabActivo === 'equipos_gestion' ? estilos.tabActivo : ''}`}
            onClick={() => alCambiarSeccion('equipos_gestion')}
          >
            <Monitor size={14} />
            Equipos
          </button>
          <button 
            className={`${estilos.botonTab} ${tabActivo === 'equipos' ? estilos.tabActivo : ''}`}
            onClick={() => alCambiarSeccion('equipos')}
          >
            <Layers size={14} />
            Tipos de equipos
          </button>
          <button 
            className={`${estilos.botonTab} ${tabActivo === 'proveedores' ? estilos.tabActivo : ''}`}
            onClick={() => alCambiarSeccion('proveedores')}
          >
            <Truck size={14} />
            Proveedores
          </button>
        </div>

        <div className={estilos.contenidoTab}>
          {tabActivo === 'equipos_gestion' && <TabEquipos />}
          {tabActivo === 'equipos' && <TabTipos />}
          {tabActivo === 'proveedores' && <TabProveedores />}
        </div>
      </div>
    </main>
  );
};
