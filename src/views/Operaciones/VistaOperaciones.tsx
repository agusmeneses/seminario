import React from 'react';
import { Wrench, Ticket } from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { VistaOR } from '../OR/VistaOR';
import { VistaTickets } from '../Tickets/VistaTickets';
import { TipoSeccionBarraLateral } from '../../components/BarraLateral';
import estilos from '../Inventario/VistaInventario.module.css'; // Reusing styles from Inventario for tabs

interface VistaOperacionesProps {
  seccionActiva: TipoSeccionBarraLateral;
  alCambiarSeccion: (seccionSeleccionada: TipoSeccionBarraLateral) => void;
  idORInicial?: string | null;
  alLimpiarORInicial?: () => void;
}

export const VistaOperaciones: React.FC<VistaOperacionesProps> = ({
  seccionActiva,
  alCambiarSeccion,
  idORInicial,
  alLimpiarORInicial,
}) => {
  const tabActivo = ['ordenes_reparacion', 'tickets'].includes(seccionActiva)
    ? seccionActiva
    : 'ordenes_reparacion';

  return (
    <main className={estilos.areaContenido}>
      <div className={estilos.envoltorioContenido}>
        <SeccionCabecera titulo="Mantenimientos" />

        <div className={estilos.contenedorTabs}>
          <button
            className={`${estilos.botonTab} ${tabActivo === 'ordenes_reparacion' ? estilos.tabActivo : ''}`}
            onClick={() => alCambiarSeccion('ordenes_reparacion')}
          >
            <Wrench size={14} />
            Órdenes de reparación
          </button>
          <button
            className={`${estilos.botonTab} ${tabActivo === 'tickets' ? estilos.tabActivo : ''}`}
            onClick={() => alCambiarSeccion('tickets')}
          >
            <Ticket size={14} />
            Tickets
          </button>
        </div>

        <div className={estilos.contenidoTab}>
          {tabActivo === 'ordenes_reparacion' && (
            <VistaOR
              idORInicial={idORInicial}
              alLimpiarORInicial={alLimpiarORInicial}
            />
          )}
          {tabActivo === 'tickets' && <VistaTickets modo="admin" />}
        </div>
      </div>
    </main>
  );
};
