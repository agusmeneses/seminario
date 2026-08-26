import React, { useState } from 'react';
import { VistaUsuarios } from './components/VistaUsuarios/VistaUsuarios';
import { VistaEspecialidades } from './components/VistaEspecialidades/VistaEspecialidades';
import { TipoSeccionSidebar } from './components/Sidebar/Sidebar';

export const App: React.FC = () => {
  // Estado para la sección actualmente seleccionada en el sistema
  const [seccionActiva, setSeccionActiva] = useState<TipoSeccionSidebar>('especialidades');

  if (seccionActiva === 'usuarios') {
    return (
      <VistaUsuarios
        alCambiarSeccionGlobal={(seccionSeleccionada) => setSeccionActiva(seccionSeleccionada)}
      />
    );
  }

  return (
    <VistaEspecialidades
      alCambiarSeccionGlobal={(seccionSeleccionada) => setSeccionActiva(seccionSeleccionada)}
    />
  );
};

export default App;
