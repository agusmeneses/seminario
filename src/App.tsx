import React, { useState } from 'react';
import { ProveedorNotificacion } from './context/ContextoNotificacion';
import { BarraLateral, TipoSeccionBarraLateral } from './components/BarraLateral';
import { VistaUsuarios } from './views/Usuarios/VistaUsuarios';
import { VistaEspecialidades } from './views/Especialidades/VistaEspecialidades';
import { VistaTipoEquipo } from './views/TipoEquipo/VistaTipoEquipo';
import { VistaEquipos } from './views/Equipos/VistaEquipos';
import { VistaProveedores } from './views/Proveedores/VistaProveedores';
import { VistaEdificios } from './views/Edificios/VistaEdificios';
import { VistaUbicaciones } from './views/Ubicaciones/VistaUbicaciones';
import { VistaOR } from './views/OR/VistaOR';
import { VistaEmpresasExternas } from './views/EmpresasExternas/VistaEmpresasExternas';
import { VistaFallasGenericas } from './views/FallasGenericas/VistaFallasGenericas';
import { VistaTareasGenericas } from './views/TareasGenericas/VistaTareasGenericas';
import estilos from './App.module.css';

export const App: React.FC = () => {
  const [seccionActiva, setSeccionActiva] = useState<TipoSeccionBarraLateral>('usuarios');

  const renderizarVista = () => {
    switch (seccionActiva) {
      case 'especialidades':
        return <VistaEspecialidades />;
      case 'equipos':
        return <VistaTipoEquipo />;
      case 'equipos_gestion':
        return <VistaEquipos />;
      case 'ordenes_reparacion':
        return <VistaOR />;
      case 'proveedores':
        return <VistaProveedores />;
      case 'edificios':
        return <VistaEdificios />;
      case 'ubicaciones':
        return <VistaUbicaciones />;
      case 'empresas_externas':
        return <VistaEmpresasExternas />;
      case 'fallas_genericas':
        return <VistaFallasGenericas />;
      case 'tareas_genericas':
        return <VistaTareasGenericas />;
      default:
        return <VistaUsuarios />;
    }
  };

  return (
    <ProveedorNotificacion>
      <div className={estilos.layoutPrincipal}>
        <BarraLateral
          seccionActiva={seccionActiva}
          alCambiarSeccion={setSeccionActiva}
        />
        <div className={estilos.areaContenidoPrincipal}>
          {renderizarVista()}
        </div>
      </div>
    </ProveedorNotificacion>
  );
};

export default App;
