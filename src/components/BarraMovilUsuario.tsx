import React, { useState, useEffect } from 'react';
import { Ticket, Plus, Download, LogOut, Share } from 'lucide-react';
import { LogoPrisma } from './LogoPrisma';
import { CampanaNotificaciones } from './CampanaNotificaciones';
import { Modal } from './Modal';
import { BotonAccion } from './BotonAccion';
import { useAutenticacion } from '../context/ContextoAutenticacion';
import {
  consumirPedidoInstalacion,
  suscribirPedidoInstalacion,
  esIOS,
  appYaInstalada,
} from '../lib/pwaInstalacion';
import estilos from './BarraMovilUsuario.module.css';

// Barra superior móvil: solo logo a la izquierda (usuario autorizado en celular)
export const BarraSuperiorMovil: React.FC = () => {
  return (
    <header className={estilos.barraSuperior}>
      <LogoPrisma tamano="pequeno" mostrarTexto={true} />
      <CampanaNotificaciones />
    </header>
  );
};

// Pie móvil del usuario autorizado: nuevo ticket, instalar app y salir
export const PieMovilUsuario: React.FC = () => {
  const { cerrarSesion } = useAutenticacion();
  const [mostrarAyuda, setMostrarAyuda] = useState<boolean>(false);
  const [instalada, setInstalada] = useState<boolean>(false);

  useEffect(() => {
    const actualizar = () => setInstalada(appYaInstalada());
    actualizar();
    return suscribirPedidoInstalacion(actualizar);
  }, []);

  const nuevoTicket = () => {
    window.dispatchEvent(new CustomEvent('prisma:nuevo-ticket'));
  };

  const instalar = async () => {
    const pedido = consumirPedidoInstalacion();
    if (pedido) {
      await pedido.prompt();
      await pedido.userChoice;
      return;
    }
    setMostrarAyuda(true);
  };

  return (
    <>
      <nav className={estilos.pieMovil} aria-label="Acciones rápidas">
        <button
          type="button"
          className={`${estilos.botonPie} ${estilos.botonPieActivo}`}
          aria-current="page"
        >
          <Ticket size={22} />
          <span>Mis tickets</span>
        </button>
        <button
          type="button"
          className={`${estilos.botonPie} ${estilos.botonPieCentral}`}
          onClick={nuevoTicket}
          aria-label="Crear nuevo ticket"
        >
          <Plus size={26} />
        </button>
        {!instalada && (
          <button
            type="button"
            className={estilos.botonPie}
            onClick={instalar}
            aria-label="Instalar la app en el celular"
          >
            <Download size={22} />
            <span>Instalar</span>
          </button>
        )}
        <button
          type="button"
          className={estilos.botonPie}
          onClick={() => cerrarSesion()}
          aria-label="Cerrar sesión"
        >
          <LogOut size={22} />
          <span>Salir</span>
        </button>
      </nav>

      <Modal
        estaAbierto={mostrarAyuda}
        alCerrar={() => setMostrarAyuda(false)}
        ariaLabelledby="tituloInstalarMovil"
        anchoMaximo="380px"
      >
        <div className={estilos.ayudaInstalar}>
          <h3 id="tituloInstalarMovil" className={estilos.tituloAyuda}>
            Instalar PRISMA
          </h3>
          {esIOS() ? (
            <ol className={estilos.pasosAyuda}>
              <li>
                Tocá <Share size={13} /> Compartir en la barra del navegador.
              </li>
              <li>Elegí “Añadir a pantalla de inicio”.</li>
              <li>Confirmá con “Añadir” arriba a la derecha.</li>
            </ol>
          ) : (
            <ol className={estilos.pasosAyuda}>
              <li>Abrí el menú del navegador (⋮).</li>
              <li>Elegí “Instalar app” o “Añadir a pantalla de inicio”.</li>
              <li>Confirmá la instalación.</li>
            </ol>
          )}
          <BotonAccion
            variante="cancelar"
            texto="Cerrar"
            onClick={() => setMostrarAyuda(false)}
          />
        </div>
      </Modal>
    </>
  );
};

export default PieMovilUsuario;
