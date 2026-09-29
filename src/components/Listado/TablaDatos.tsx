import React from 'react';
import estilos from './TablaDatos.module.css';

export interface ColumnaTabla<T> {
  id: string;
  cabecera: React.ReactNode;
  renderCelda: (item: T) => React.ReactNode;
  ancho?: string;
  alineacion?: 'left' | 'center' | 'right';
}

interface TablaDatosProps<T> {
  columnas: ColumnaTabla<T>[];
  datos: T[];
  claveFila: (item: T) => string | number;
  inhabilitado?: (item: T) => boolean;
  claseFilaEspecial?: (item: T) => string;
}

export function TablaDatos<T>({ columnas, datos, claveFila, inhabilitado, claseFilaEspecial }: TablaDatosProps<T>) {
  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <table className={estilos.tablaEstructurada}>
        <thead>
          <tr>
            {columnas.map(col => (
              <th 
                key={col.id} 
                style={{ 
                  width: col.ancho, 
                  textAlign: col.alineacion || 'left'
                }}
              >
                {col.cabecera}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {datos.map(item => {
            const estaInhabilitada = inhabilitado ? inhabilitado(item) : false;
            const claseEspecial = claseFilaEspecial ? claseFilaEspecial(item) : '';
            return (
              <tr 
                key={claveFila(item)} 
                className={`${estilos.filaTabla} ${estaInhabilitada ? estilos.filaInhabilitada : ''} ${claseEspecial}`}
              >
                {columnas.map(col => (
                  <td 
                    key={col.id}
                    style={{ textAlign: col.alineacion || 'left' }}
                  >
                    {col.renderCelda(item)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
