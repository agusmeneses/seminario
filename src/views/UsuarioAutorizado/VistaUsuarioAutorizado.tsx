import React from 'react';
import { Ticket } from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { useAutenticacion } from '../../context/ContextoAutenticacion';
import estilos from './VistaUsuarioAutorizado.module.css';

export const VistaUsuarioAutorizado: React.FC = () => {
  const { usuario } = useAutenticacion();

  return (
    <main className={estilos.contenedorPrincipal}>
      <SeccionCabecera titulo="Portal de Usuario Autorizado" />

      <div className={estilos.tarjetaBienvenida}>
        <Ticket size={48} className={estilos.iconoCubo} />
        <h2 className={estilos.titulo}>
          ¡Hola, {usuario?.nombre || 'Usuario Autorizado'}!
        </h2>
        <p className={estilos.descripcion}>
          Tu perfil ha sido autenticado correctamente. Esta sección se encuentra
          actualmente en desarrollo. Próximamente podrás crear nuevos tickets de
          falla, realizar el seguimiento de tus solicitudes y consultar su estado en
          tiempo real.
        </p>

        <div className={estilos.insigniaEstado}>
          <span className={estilos.puntoParpadeante} />
          Módulo de Tickets en desarrollo
        </div>
      </div>
    </main>
  );
};

export default VistaUsuarioAutorizado;
