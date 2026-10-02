import React from 'react';
import { Wrench, Ticket } from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { Tabs, TabConfig } from '../../components/Tabs';
import { VistaOR } from './OR/VistaOR';
import { VistaTickets } from './Tickets/VistaTickets';
import { TipoSeccionBarraLateral } from '../../components/BarraLateral';
import estilos from './VistaMantenimientos.module.css';

interface VistaMantenimientosProps {
  seccionActiva: TipoSeccionBarraLateral;
  alCambiarSeccion: (seccionSeleccionada: TipoSeccionBarraLateral) => void;
}

export const VistaMantenimientos: React.FC<VistaMantenimientosProps> = ({ seccionActiva, alCambiarSeccion }) => {
  const tabActivo = ['ordenes_reparacion', 'tickets'].includes(seccionActiva)
    ? seccionActiva
    : 'ordenes_reparacion';

  const configTabs: TabConfig<TipoSeccionBarraLateral>[] = [
    { id: 'ordenes_reparacion', etiqueta: 'Órdenes de reparación', Icono: Wrench },
    { id: 'tickets', etiqueta: 'Tickets', Icono: Ticket },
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
          {tabActivo === 'ordenes_reparacion' && <VistaOR />}
          {tabActivo === 'tickets' && <VistaTickets modo="admin" />}
        </div>
      </div>
    </main>
  );
};
