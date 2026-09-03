import React, { useState } from 'react';
import { VistaUsuarios } from './components/VistaUsuarios/VistaUsuarios';
import { VistaEspecialidades } from './components/VistaEspecialidades/VistaEspecialidades';
import { VistaTipoEquipo } from './components/VistaTipoEquipo/VistaTipoEquipo';
import { VistaEquipos } from './components/VistaEquipos/VistaEquipos';
import { VistaProveedores } from './components/VistaProveedores/VistaProveedores';
import { VistaUbicaciones } from './components/VistaUbicaciones/VistaUbicaciones';
import { TipoSeccionSidebar } from './components/Sidebar/Sidebar';

export const App: React.FC = () => {
  // Estado para la sección actualmente seleccionada en el sistema
  const [seccionActiva, setSeccionActiva] = useState<TipoSeccionSidebar>('usuarios');

  if (seccionActiva === 'especialidades') {
    return (
      <VistaEspecialidades
        alCambiarSeccionGlobal={(seccionSeleccionada) => setSeccionActiva(seccionSeleccionada)}
      />
    );
  }

  if (seccionActiva === 'equipos') {
    return (
      <VistaTipoEquipo
        alCambiarSeccionGlobal={(nuevaSeccion) => setSeccionActiva(nuevaSeccion)}
      />
    );
  }

  if (seccionActiva === 'equipos_gestion') {
    return (
      <VistaEquipos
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

  if (seccionActiva === 'ubicaciones') {
    return (
      <VistaUbicaciones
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
