import React from 'react';
import estilos from './TarjetasMetricas.module.css';

interface MetricaItem {
  id: string;
  valor: number;
  titulo: string;
}

interface PropiedadesTarjetasMetricas {
  metricas: MetricaItem[];
}

export const TarjetasMetricas: React.FC<PropiedadesTarjetasMetricas> = ({
  metricas,
}) => {
  return (
    <section className={estilos.rejillaMetricas} aria-label="Métricas">
      {metricas.map((metrica) => (
        <article key={metrica.id} className={estilos.tarjetaMetrica}>
          <span className={estilos.valorMetrica}>{metrica.valor}</span>
          <h3 className={estilos.tituloMetrica}>{metrica.titulo}</h3>
        </article>
      ))}
    </section>
  );
};

export default TarjetasMetricas;
