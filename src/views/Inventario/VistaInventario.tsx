import React from 'react';
import { Monitor, Layers, Truck, Building2 } from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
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
          {!esTecnico && (
            <>
              <button 
                className={`${estilos.botonTab} ${tabActivo === 'equipos' ? estilos.tabActivo : ''}`}
                onClick={() => alCambiarSeccion('equipos')}
              >
                <Layers size={14} />
                Tipos de equipos
              </button>
              <button 
                className={`${estilos.botonTab} ${tabActivo === 'edificios' ? estilos.tabActivo : ''}`}
                onClick={() => alCambiarSeccion('edificios')}
              >
                <Building2 size={14} />
                Ubicaciones
              </button>
              <button 
                className={`${estilos.botonTab} ${tabActivo === 'proveedores' ? estilos.tabActivo : ''}`}
                onClick={() => alCambiarSeccion('proveedores')}
              >
                <Truck size={14} />
                Proveedores
              </button>
            </>
          )}
        </div>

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
