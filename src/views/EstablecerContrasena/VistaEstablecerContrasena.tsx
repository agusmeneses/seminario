import React, { useState, useEffect } from 'react';
import { Lock, Eye, EyeOff, Loader2 } from 'lucide-react';
import { FondoAnimadoLogin } from '../../components/FondoAnimadoLogin/FondoAnimadoLogin';
import { LogoPrisma } from '../../components/LogoPrisma';
import { BotonAccion } from '../../components/BotonAccion';
import { supabaseCliente } from '../../lib/supabaseCliente';
import { useNotificacion } from '../../context/ContextoNotificacion';
import estilos from './VistaEstablecerContrasena.module.css';

export const VistaEstablecerContrasena: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();

  const [contrasena, setContrasena] = useState<string>('');
  const [confirmarContrasena, setConfirmarContrasena] = useState<string>('');
  const [mostrarContrasena, setMostrarContrasena] = useState<boolean>(false);
  const [mostrarConfirmar, setMostrarConfirmar] = useState<boolean>(false);
  const [estaEnviando, setEstaEnviando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [exitoso, setExitoso] = useState<boolean>(false);

  // Detectar si es recuperación de contraseña o primer establecimiento (invite)
  const esRecuperacion = window.location.hash.includes('type=recovery');

  // Al montar, verificar si la URL tiene los parámetros de recuperación de Supabase
  useEffect(() => {
    // Supabase redirige con un hash que contiene access_token y type=invite o recovery
    const hash = window.location.hash;
    if (hash) {
      // Supabase SDK maneja automáticamente el token del hash
      // Solo necesitamos asegurarnos de que la sesión se establezca
      supabaseCliente.auth.getSession();
    }
  }, []);

  const manejarEnvio = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensajeError(null);

    if (!contrasena) {
      setMensajeError('Ingresa una contraseña.');
      return;
    }

    if (contrasena.length < 6) {
      setMensajeError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (contrasena !== confirmarContrasena) {
      setMensajeError('Las contraseñas no coinciden.');
      return;
    }

    setEstaEnviando(true);
    try {
      const { error } = await supabaseCliente.auth.updateUser({
        password: contrasena,
      });

      if (error) {
        setMensajeError(error.message);
        mostrarNotificacion(error.message, 'error');
      } else {
        setExitoso(true);
        mostrarNotificacion(
          '¡Contraseña establecida con éxito! Redirigiendo al sistema...',
          'exito'
        );
        // Limpiar el hash y notificar a App.tsx que el flujo de invitación terminó
        setTimeout(() => {
          window.history.replaceState(null, '', window.location.pathname);
          window.dispatchEvent(new CustomEvent('prisma:passwordset'));
        }, 2500);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Error inesperado al establecer la contraseña';
      setMensajeError(msg);
      mostrarNotificacion(msg, 'error');
    } finally {
      setEstaEnviando(false);
    }
  };

  return (
    <div className={estilos.contenedorLogin}>
      <FondoAnimadoLogin />

      <div className={estilos.envoltorioCentral}>
        <div className={estilos.etiquetaKicker}>CONFIGURACIÓN DE CUENTA</div>

        <div className={estilos.shellBordeLuminoso}>
          <div className={estilos.tarjetaCard}>
            <div className={estilos.seccionMarca}>
              <LogoPrisma
                tamano="grande"
                mostrarTexto={true}
                subtitulo="Gestión de mantenimientos"
              />
            </div>

            <div className={estilos.lineaDivisora} />

            {exitoso ? (
              <div className={estilos.contenedorExito}>
                <h3 className={estilos.tituloExito}>
                  Contraseña creada
                </h3>
                <p className={estilos.textoExito}>
                  Serás redirigido al sistema en unos segundos...
                </p>
              </div>
            ) : (
              <>
                <p className={estilos.textoInstruccion}>
                  {esRecuperacion
                    ? 'Establecé tu nueva contraseña para recuperar el acceso.'
                    : 'Bienvenido, establece una contraseña segura para tu cuenta.'}
                </p>
                <form
                  onSubmit={manejarEnvio}
                  className={estilos.formularioLogin}
                >
                  <div className={estilos.campoGrupo}>
                    <label className={estilos.etiquetaCampo}>
                      Nueva contraseña
                    </label>
                    <div className={estilos.envoltorioInput}>
                      <Lock className={estilos.iconoCampo} size={16} />
                      <input
                        type={mostrarContrasena ? 'text' : 'password'}
                        className={estilos.inputTexto}
                        placeholder="Mínimo 6 caracteres"
                        value={contrasena}
                        onChange={(e) => setContrasena(e.target.value)}
                        disabled={estaEnviando}
                        required
                      />
                      <button
                        type="button"
                        className={estilos.botonOcultarClave}
                        onClick={() =>
                          setMostrarContrasena(!mostrarContrasena)
                        }
                        title={
                          mostrarContrasena
                            ? 'Ocultar contraseña'
                            : 'Mostrar contraseña'
                        }
                      >
                        {mostrarContrasena ? (
                          <EyeOff size={16} />
                        ) : (
                          <Eye size={16} />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className={estilos.campoGrupo}>
                    <label className={estilos.etiquetaCampo}>
                      Confirmar contraseña
                    </label>
                    <div className={estilos.envoltorioInput}>
                      <Lock className={estilos.iconoCampo} size={16} />
                      <input
                        type={mostrarConfirmar ? 'text' : 'password'}
                        className={estilos.inputTexto}
                        placeholder="Repite tu contraseña"
                        value={confirmarContrasena}
                        onChange={(e) =>
                          setConfirmarContrasena(e.target.value)
                        }
                        disabled={estaEnviando}
                        required
                      />
                      <button
                        type="button"
                        className={estilos.botonOcultarClave}
                        onClick={() => setMostrarConfirmar(!mostrarConfirmar)}
                        title={
                          mostrarConfirmar
                            ? 'Ocultar contraseña'
                            : 'Mostrar contraseña'
                        }
                      >
                        {mostrarConfirmar ? (
                          <EyeOff size={16} />
                        ) : (
                          <Eye size={16} />
                        )}
                      </button>
                    </div>
                  </div>

                  {mensajeError && (
                    <div className={estilos.mensajeError}>{mensajeError}</div>
                  )}

                  <BotonAccion
                    type="submit"
                    variante="confirmar"
                    disabled={estaEnviando}
                    className={estilos.botonIngresar}
                    texto={
                      estaEnviando
                        ? 'Guardando...'
                        : esRecuperacion
                          ? 'Guardar nueva contraseña'
                          : 'Establecer contraseña'
                    }
                    icono={
                      estaEnviando ? (
                        <Loader2
                          size={18}
                          className={estilos.iconoGiratorio}
                        />
                      ) : undefined
                    }
                  />
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default VistaEstablecerContrasena;
