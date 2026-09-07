import React, { useState } from 'react';
import { VistaUsuarios } from './views/Usuarios/VistaUsuarios';
import { VistaEspecialidades } from './views/Especialidades/VistaEspecialidades';
import { VistaTipoEquipo } from './views/TipoEquipo/VistaTipoEquipo';
import { VistaEquipos } from './views/Equipos/VistaEquipos';
import { VistaProveedores } from './views/Proveedores/VistaProveedores';
import { VistaEdificios } from './views/Edificios/VistaEdificios';
import { VistaUbicaciones } from './views/Ubicaciones/VistaUbicaciones';
import { TipoSeccionBarraLateral } from './components/BarraLateral';

export const App: React.FC = () => {
  // Estado para la sección actualmente seleccionada en el sistema
  const [seccionActiva, setSeccionActiva] = useState<TipoSeccionBarraLateral>('usuarios');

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

  if (seccionActiva === 'edificios') {
    return (
      <VistaEdificios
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
