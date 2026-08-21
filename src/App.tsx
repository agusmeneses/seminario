import React, { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import { Empresa } from './types/database';

export const App: React.FC = () => {
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEmpresas = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error } = await supabase
        .from('Empresa')
        .select('*');

      if (error) {
        throw error;
      }

      setEmpresas(data || []);
    } catch (err: any) {
      console.error('Error:', err);
      setError(err.message || 'Error al consultar Supabase');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmpresas();
  }, []);

  return (
    <div style={{ padding: '24px', fontFamily: 'sans-serif' }}>
      <div style={{ marginBottom: '16px' }}>
        <h2 style={{ margin: '0 0 8px 0' }}>Listado de Empresas</h2>
        {!error && !loading && (
          <p style={{ color: 'green', margin: 0, fontWeight: 'bold' }}>
            ✓ Conexión exitosa con Supabase
          </p>
        )}
      </div>

      {loading && <p>Cargando empresas...</p>}

      {error && (
        <p style={{ color: 'red' }}>
          Error al conectar: {error}
        </p>
      )}

      {!loading && !error && empresas.length === 0 && (
        <p style={{ color: '#666' }}>
          No hay registros disponibles en la tabla Empresa.
        </p>
      )}

      {!loading && !error && empresas.length > 0 && (
        <table border={1} cellPadding={8} style={{ borderCollapse: 'collapse', width: '100%', maxWidth: '800px' }}>
          <thead>
            <tr style={{ backgroundColor: '#f2f2f2', textAlign: 'left' }}>
              <th>CUIT</th>
              <th>Nombre</th>
              <th>Teléfono</th>
              <th>Correo</th>
            </tr>
          </thead>
          <tbody>
            {empresas.map((empresa, idx) => (
              <tr key={empresa.EMP_CUIT || empresa.id || idx}>
                <td>{empresa.EMP_CUIT || empresa.cuit || '-'}</td>
                <td>{empresa.EMP_nombre || empresa.nombre || '-'}</td>
                <td>{empresa.EMP_telefono || empresa.telefono || '-'}</td>
                <td>{empresa.EMP_correo || empresa.email || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default App;
