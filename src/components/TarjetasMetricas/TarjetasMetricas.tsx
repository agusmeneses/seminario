import React from 'react';
import { MetricasUsuarios } from '../../types/usuario';
import estilos from './TarjetasMetricas.module.css';

interface PropiedadesTarjetasMetricas {
  metricas: MetricasUsuarios;
}

export const TarjetasMetricas: React.FC<PropiedadesTarjetasMetricas> = ({
  metricas,
}) => {
  const listaMetricas = [
    {
      id: 'totales',
      valor: metricas.totales,
      titulo: 'Usuarios totales',
    },
    {
      id: 'administradores',
      valor: metricas.administradores,
      titulo: 'Administradores',
    },
    {
      id: 'tecnicos',
      valor: metricas.tecnicos,
      titulo: 'Técnicos',
    },
    {
      id: 'autorizados',
      valor: metricas.autorizados,
      titulo: 'Usuarios autorizados',
    },
  ];

  return (
    <section className={estilos.rejillaMetricas} aria-label="Métricas de usuarios">
      {listaMetricas.map((metrica) => (
        <article key={metrica.id} className={estilos.tarjetaMetrica}>
          <span className={estilos.valorMetrica}>{metrica.valor}</span>
          <h3 className={estilos.tituloMetrica}>{metrica.titulo}</h3>
        </article>
      ))}
    </section>
  );
};

export default TarjetasMetricas;
