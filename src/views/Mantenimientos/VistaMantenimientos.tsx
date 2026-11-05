import React from 'react';
import { Wrench, Ticket, Repeat } from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { Tabs, TabConfig } from '../../components/Tabs';
import { VistaOR } from './OR/VistaOR';
import { VistaTickets } from './Tickets/VistaTickets';
import { VistaPlanesPreventivos } from './Planes/VistaPlanesPreventivos';
import { TipoSeccionBarraLateral } from '../../components/BarraLateral';
import estilos from './VistaMantenimientos.module.css';

interface VistaMantenimientosProps {
  seccionActiva: TipoSeccionBarraLateral;
  alCambiarSeccion: (seccionSeleccionada: TipoSeccionBarraLateral) => void;
  idORInicial?: string | null;
  alLimpiarORInicial?: () => void;
}

export const VistaMantenimientos: React.FC<VistaMantenimientosProps> = ({ 
  seccionActiva, 
  alCambiarSeccion,
  idORInicial,
  alLimpiarORInicial
}) => {
  const tabActivo = ['ordenes_reparacion', 'tickets', 'planes_preventivos'].includes(seccionActiva)
    ? seccionActiva
    : 'ordenes_reparacion';

  const configTabs: TabConfig<TipoSeccionBarraLateral>[] = [
    { id: 'ordenes_reparacion', etiqueta: 'Órdenes de reparación', Icono: Wrench },
    { id: 'tickets', etiqueta: 'Tickets', Icono: Ticket },
    { id: 'planes_preventivos', etiqueta: 'Planes preventivos', Icono: Repeat },
  ];

  return (
    <main className={estilos.areaContenido}>
      <div className={estilos.envoltorioContenido}>
        <SeccionCabecera titulo="Mantenimientos" />

        <Tabs
          tabs={configTabs}
          tabActivo={tabActivo}
          alCambiarTab={alCambiarSeccion}
        />

        <div className={estilos.contenidoTab}>
          {tabActivo === 'ordenes_reparacion' && (
            <VistaOR 
              idORInicial={idORInicial}
              alLimpiarORInicial={alLimpiarORInicial}
            />
          )}
          {tabActivo === 'tickets' && <VistaTickets modo="admin" />}
          {tabActivo === 'planes_preventivos' && <VistaPlanesPreventivos />}
        </div>
      </div>
    </main>
  );
};
