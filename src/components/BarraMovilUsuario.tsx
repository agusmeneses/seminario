import React, { useState, useEffect } from 'react';
import {
  Ticket,
  Plus,
  Download,
  LogOut,
  Share,
  X,
  User,
  Menu,
  ClipboardList,
  Monitor,
  TrendingUp,
} from 'lucide-react';
import { LogoPrisma } from './LogoPrisma';
import { CampanaNotificaciones } from './CampanaNotificaciones';
import { Avatar, obtenerIniciales, TipoAvatar } from './Avatar';
import { Modal } from './Modal';
import { BotonAccion } from './BotonAccion';
import { TipoSeccionBarraLateral } from './BarraLateral';
import { useAutenticacion } from '../context/ContextoAutenticacion';
import {
  consumirPedidoInstalacion,
  suscribirPedidoInstalacion,
  esIOS,
  appYaInstalada,
} from '../lib/pwaInstalacion';
import estilos from './BarraMovilUsuario.module.css';

interface PropiedadesBarraSuperiorMovil {
  alAbrirMenu?: () => void;
  mostrarBotonPerfil?: boolean;
}

// Barra superior móvil con Logo, menú opcional y notificaciones/perfil
export const BarraSuperiorMovil: React.FC<PropiedadesBarraSuperiorMovil> = ({
  alAbrirMenu,
  mostrarBotonPerfil = false,
}) => {
  const { usuario, cerrarSesion } = useAutenticacion();
  const [perfilAbierto, setPerfilAbierto] = useState<boolean>(false);
  const [mostrarAyuda, setMostrarAyuda] = useState<boolean>(false);
  const [instalada, setInstalada] = useState<boolean>(false);

  useEffect(() => {
    const actualizar = () => setInstalada(appYaInstalada());
    actualizar();
    return suscribirPedidoInstalacion(actualizar);
  }, []);

  // Escuchar evento para abrir el perfil desde el dock inferior o acciones rápidas
  useEffect(() => {
    const alAbrirPerfil = () => setPerfilAbierto(true);
    window.addEventListener('prisma:abrir-perfil', alAbrirPerfil);
    return () => window.removeEventListener('prisma:abrir-perfil', alAbrirPerfil);
  }, []);

  const nombreCompleto = usuario?.nombre || 'Usuario';
  const iniciales = obtenerIniciales(nombreCompleto, 'US');
  const tipoAvatar: TipoAvatar =
    usuario?.rol === 'Administrador'
      ? 'administrador'
      : usuario?.rol === 'Técnico'
      ? 'tecnico'
      : 'autorizado';

  const manejarInstalar = async () => {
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
      <header className={estilos.barraSuperior}>
        <div className={estilos.grupoIzquierdoBarra}>
          {alAbrirMenu && (
            <button
              type="button"
              className={estilos.botonMenuMovil}
              onClick={alAbrirMenu}
              aria-label="Abrir menú de navegación"
            >
              <Menu size={22} />
            </button>
          )}
          <LogoPrisma tamano="mediano" mostrarTexto={true} />
        </div>
        <div className={estilos.grupoDerechoBarra}>
          <CampanaNotificaciones />
          {mostrarBotonPerfil && (
            <button
              type="button"
              className={estilos.botonPerfilSuperior}
              onClick={() => setPerfilAbierto(true)}
              aria-label="Abrir mi perfil"
            >
              <Avatar
                initials={iniciales}
                size={30}
                tipo={tipoAvatar}
                urlImagen={usuario?.urlFoto}
              />
            </button>
          )}
        </div>
      </header>

      {/* Sheet de Perfil en Móvil */}
      {perfilAbierto && (
        <div
          className={estilos.overlaySheetPerfil}
          onClick={() => setPerfilAbierto(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className={estilos.contenedorSheetPerfil}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={estilos.manijaArrastreContenedor}>
              <div className={estilos.manijaArrastre} />
            </div>

            <div className={estilos.cabeceraSheetPerfil}>
              <div className={estilos.infoUsuarioCabecera}>
                <span className={estilos.kickerPerfil}>MI CUENTA</span>
                <div className={estilos.filaDatosUsuario}>
                  <Avatar
                    initials={iniciales}
                    size={46}
                    tipo={tipoAvatar}
                    urlImagen={usuario?.urlFoto}
                  />
                  <div className={estilos.textosUsuario}>
                    <h3 className={estilos.nombreUsuarioGrande}>{nombreCompleto}</h3>
                    <div className={estilos.rolUsuarioSubtexto}>
                      {usuario?.rol || 'Usuario autorizado'} · Legajo {usuario?.legajo || '—'}
                    </div>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className={estilos.botonCerrarPerfil}
                onClick={() => setPerfilAbierto(false)}
                aria-label="Cerrar perfil"
              >
                <X size={20} />
              </button>
            </div>

            <div className={estilos.cuerpoSheetPerfil}>
              <div className={estilos.listaOpcionesPerfil}>
                <button
                  type="button"
                  className={estilos.botonFilaPerfil}
                  onClick={() => {
                    setPerfilAbierto(false);
                    window.dispatchEvent(
                      new CustomEvent('prisma:navegar', {
                        detail: { seccion: 'perfil' },
                      })
                    );
                  }}
                >
                  <User size={18} color="var(--color-primario-brillante, #4fa89f)" />
                  <div className={estilos.textosFilaPerfil}>
                    <span>Ver mi perfil</span>
                    <span className={estilos.subtextoFilaPerfil}>
                      Datos de cuenta y contraseña
                    </span>
                  </div>
                </button>
                {!instalada && (
                  <button
                    type="button"
                    className={estilos.botonFilaPerfil}
                    onClick={() => {
                      setPerfilAbierto(false);
                      manejarInstalar();
                    }}
                  >
                    <Download size={18} color="var(--color-primario-brillante, #4fa89f)" />
                    <div className={estilos.textosFilaPerfil}>
                      <span>Instalar Prisma</span>
                      <span className={estilos.subtextoFilaPerfil}>
                        Agregala a tu pantalla de inicio
                      </span>
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  className={`${estilos.botonFilaPerfil} ${estilos.botonFilaPeligro}`}
                  onClick={() => {
                    setPerfilAbierto(false);
                    cerrarSesion();
                  }}
                >
                  <LogOut size={18} color="#d0594c" />
                  <span className={estilos.textoCerrarSesion}>Cerrar sesión</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de ayuda para instalación manual de PWA */}
      <Modal
        estaAbierto={mostrarAyuda}
        alCerrar={() => setMostrarAyuda(false)}
        ariaLabelledby="tituloInstalarMovilBarra"
        anchoMaximo="380px"
      >
        <div className={estilos.ayudaInstalar}>
          <h3 id="tituloInstalarMovilBarra" className={estilos.tituloAyuda}>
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

interface PropiedadesPieMovilUsuario {
  seccionActiva: TipoSeccionBarraLateral;
  alCambiarSeccion: (seccion: TipoSeccionBarraLateral) => void;
}

// Pie móvil con dock flotante idéntico al mock (Tickets, Botón central +, Perfil)
export const PieMovilUsuario: React.FC<PropiedadesPieMovilUsuario> = ({
  seccionActiva,
  alCambiarSeccion,
}) => {
  const esPerfilActivo = seccionActiva === 'perfil';
  const esTicketsActivo = !esPerfilActivo;

  const nuevoTicket = () => {
    if (esPerfilActivo) {
      sessionStorage.setItem('prisma_nuevo_ticket_pendiente', '1');
      alCambiarSeccion('tickets');
      return;
    }
    window.dispatchEvent(new CustomEvent('prisma:nuevo-ticket'));
  };

  const irAPerfil = () => {
    alCambiarSeccion('perfil');
  };

  return (
    <nav className={estilos.navDockFlotante} aria-label="Navegación principal">
      <div className={estilos.dockContenedor}>
        <button
          type="button"
          className={`${estilos.botonDock} ${
            esTicketsActivo ? estilos.botonDockActivo : ''
          }`}
          onClick={() => alCambiarSeccion('tickets')}
          aria-label="Mis tickets"
          aria-current={esTicketsActivo ? 'page' : undefined}
        >
          <Ticket size={22} />
          <span>Tickets</span>
        </button>

        <div className={estilos.espaciadorDockCentral} />

        <button
          type="button"
          className={`${estilos.botonDock} ${
            esPerfilActivo ? estilos.botonDockActivo : ''
          }`}
          onClick={irAPerfil}
          aria-label="Mi perfil"
          aria-current={esPerfilActivo ? 'page' : undefined}
        >
          <User size={22} />
          <span>Perfil</span>
        </button>

        <button
          type="button"
          className={estilos.botonDockCentralFAB}
          onClick={nuevoTicket}
          aria-label="Crear nuevo ticket"
        >
          <Plus size={30} strokeWidth={2.4} />
        </button>
      </div>
    </nav>
  );
};

interface PropiedadesPieMovilTecnico {
  seccionActiva: TipoSeccionBarraLateral;
  alCambiarSeccion: (seccion: TipoSeccionBarraLateral) => void;
}

// Dock inferior móvil para Técnico (Mis tareas, Desempeño, Equipos, Perfil)
export const PieMovilTecnico: React.FC<PropiedadesPieMovilTecnico> = ({
  seccionActiva,
  alCambiarSeccion,
}) => {
  const esTareasActiva = seccionActiva === 'tareas_tecnico';
  const esDesempenoActiva = seccionActiva === 'desempeno_tecnico';
  const esEquiposActiva =
    seccionActiva === 'equipos_gestion' ||
    seccionActiva === 'equipos' ||
    seccionActiva === 'ordenes_reparacion';
  const esPerfilActivo = seccionActiva === 'perfil';

  return (
    <nav
      className={estilos.navDockFlotante}
      aria-label="Navegación principal del técnico"
    >
      <div className={estilos.dockContenedorTecnico}>
        <button
          type="button"
          className={`${estilos.botonDock} ${
            esTareasActiva ? estilos.botonDockActivo : ''
          }`}
          onClick={() => alCambiarSeccion('tareas_tecnico')}
          aria-label="Mis tareas"
          aria-current={esTareasActiva ? 'page' : undefined}
        >
          <ClipboardList size={21} />
          <span>Mis tareas</span>
        </button>

        <button
          type="button"
          className={`${estilos.botonDock} ${
            esDesempenoActiva ? estilos.botonDockActivo : ''
          }`}
          onClick={() => alCambiarSeccion('desempeno_tecnico')}
          aria-label="Mi desempeño"
          aria-current={esDesempenoActiva ? 'page' : undefined}
        >
          <TrendingUp size={21} />
          <span>Desempeño</span>
        </button>

        <button
          type="button"
          className={`${estilos.botonDock} ${
            esEquiposActiva ? estilos.botonDockActivo : ''
          }`}
          onClick={() => alCambiarSeccion('equipos_gestion')}
          aria-label="Equipos"
          aria-current={esEquiposActiva ? 'page' : undefined}
        >
          <Monitor size={21} />
          <span>Equipos</span>
        </button>

        <button
          type="button"
          className={`${estilos.botonDock} ${
            esPerfilActivo ? estilos.botonDockActivo : ''
          }`}
          onClick={() => alCambiarSeccion('perfil')}
          aria-label="Mi perfil"
          aria-current={esPerfilActivo ? 'page' : undefined}
        >
          <User size={21} />
          <span>Perfil</span>
        </button>
      </div>
    </nav>
  );
};

export default PieMovilUsuario;
