import React, { useState } from 'react';
import { VistaUsuarios } from './components/VistaUsuarios/VistaUsuarios';
import { VistaTipoEquipo } from './components/VistaTipoEquipo/VistaTipoEquipo';
import { VistaProveedores } from './components/VistaProveedores/VistaProveedores';
import { TipoSeccionSidebar } from './components/Sidebar/Sidebar';

export const App: React.FC = () => {
  const [seccionActiva, setSeccionActiva] = useState<TipoSeccionSidebar>('usuarios');

  if (seccionActiva === 'equipos') {
    return (
      <VistaTipoEquipo
        alCambiarSeccionGlobal={(nuevaSeccion) => setSeccionActiva(nuevaSeccion)}
      />
    );
  }

  if (seccionActiva === 'proveedores') {
    return (
      <VistaProveedores
        alCambiarSeccionGlobal={(nuevaSeccion) => setSeccionActiva(nuevaSeccion)}
      />
    );
  }

  return (
    <VistaUsuarios
      alCambiarSeccionGlobal={(nuevaSeccion) => setSeccionActiva(nuevaSeccion)}
    />
  );
};

export default App;
