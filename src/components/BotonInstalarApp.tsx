import React, { useState, useEffect } from 'react';
import { Download, Share } from 'lucide-react';
import { Modal } from './Modal';
import { BotonAccion } from './BotonAccion';
import {
  consumirPedidoInstalacion,
  suscribirPedidoInstalacion,
  esIOS,
  appYaInstalada,
} from '../lib/pwaInstalacion';
import { useEsMovil } from '../hooks/useEsMovil';
import estilosBarra from './BarraLateral.module.css';

// Botón al pie del panel para instalar la app en cualquier celular
export const BotonInstalarApp: React.FC = () => {
  const esMovil = useEsMovil();
  const [, setVersion] = useState<number>(0);
  const [mostrarAyuda, setMostrarAyuda] = useState<boolean>(false);
  const [instalada, setInstalada] = useState<boolean>(false);

  useEffect(() => {
    const actualizar = () => {
      setInstalada(appYaInstalada());
      setVersion((v) => v + 1);
    };
    actualizar();
    return suscribirPedidoInstalacion(actualizar);
  }, []);

  if (instalada || !esMovil) return null;

  const instalar = async () => {
    const pedido = consumirPedidoInstalacion();
    if (pedido) {
      await pedido.prompt();
      await pedido.userChoice;
      return;
    }
    // iOS o navegador sin prompt: instrucciones manuales
    setMostrarAyuda(true);
  };

  return (
    <>
      <div className={estilosBarra.pieBarra}>
        <button
          type="button"
          className={estilosBarra.botonNavegacion}
          onClick={instalar}
          title="Instalar la app en el celular"
          aria-label="Instalar la app en el celular"
        >
          <Download size={20} className={estilosBarra.iconoNav} />
          <span className={estilosBarra.etiquetaNav}>Instalar app</span>
        </button>
      </div>

      <Modal
        estaAbierto={mostrarAyuda}
        alCerrar={() => setMostrarAyuda(false)}
        ariaLabelledby="tituloInstalarApp"
        anchoMaximo="380px"
      >
        <div className={estilosBarra.ayudaInstalar}>
          <h3 id="tituloInstalarApp" className={estilosBarra.tituloAyuda}>
            Instalar PRISMA
          </h3>
          {esIOS() ? (
            <ol className={estilosBarra.pasosAyuda}>
              <li>
                Tocá <Share size={13} /> Compartir en la barra del navegador.
              </li>
              <li>Elegí “Añadir a pantalla de inicio”.</li>
              <li>Confirmá con “Añadir” arriba a la derecha.</li>
            </ol>
          ) : (
            <ol className={estilosBarra.pasosAyuda}>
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

export default BotonInstalarApp;
