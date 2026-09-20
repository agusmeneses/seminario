import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { FondoAnimadoLogin } from '../../components/FondoAnimadoLogin/FondoAnimadoLogin';
import { LogoPrisma } from '../../components/LogoPrisma';
import { CuboAnimado } from '../../components/CuboAnimado';
import { BotonAccion } from '../../components/BotonAccion';
import { useAutenticacion } from '../../context/ContextoAutenticacion';
import { useNotificacion } from '../../context/ContextoNotificacion';
import estilos from './VistaLogin.module.css';

export const VistaLogin: React.FC = () => {
  const { iniciarSesion } = useAutenticacion();
  const { mostrarNotificacion } = useNotificacion();

  const [correo, setCorreo] = useState<string>('');
  const [contrasena, setContrasena] = useState<string>('');
  const [recordarme, setRecordarme] = useState<boolean>(true);
  const [mostrarContrasena, setMostrarContrasena] = useState<boolean>(false);
  const [estaEnviando, setEstaEnviando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const manejarEnvioFormulario = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensajeError(null);

    if (!correo.trim()) {
      setMensajeError('Ingresa tu correo electrónico.');
      return;
    }
    if (!contrasena) {
      setMensajeError('Ingresa tu contraseña.');
      return;
    }

    setEstaEnviando(true);
    try {
      const resultado = await iniciarSesion(correo, contrasena);
      if (resultado.error) {
        let mensaje = resultado.error.message;
        if (
          mensaje.includes('Invalid login credentials') ||
          mensaje.includes('invalid_credentials')
        ) {
          mensaje = 'Credenciales inválidas. Verifica tu correo y contraseña.';
        } else if (mensaje.includes('Email not confirmed')) {
          mensaje = 'El correo electrónico no ha sido confirmado aún.';
        }
        setMensajeError(mensaje);
        mostrarNotificacion(mensaje, 'error');
      } else {
        mostrarNotificacion('¡Sesión iniciada con éxito!', 'exito');
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Error inesperado al iniciar sesión';
      setMensajeError(msg);
      mostrarNotificacion(msg, 'error');
    } finally {
      setEstaEnviando(false);
    }
  };

  const manejarOlvidoContrasena = (e: React.MouseEvent) => {
    e.preventDefault();
    mostrarNotificacion(
      'La recuperación de contraseña estará disponible próximamente en una versión posterior.',
      'info'
    );
  };

  return (
    <div className={estilos.contenedorLogin}>
      {/* Fondo Canvas 3D Interactivo */}
      <FondoAnimadoLogin />

      <div className={estilos.envoltorioCentral}>
        <div className={estilos.etiquetaKicker}>ACCESO AL SISTEMA</div>

        {/* Tarjeta con borde luminoso brillante y giratorio */}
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

            <form
              onSubmit={manejarEnvioFormulario}
              className={estilos.formularioLogin}
            >
              <div className={estilos.campoGrupo}>
                <label className={estilos.etiquetaCampo}>
                  Correo electrónico
                </label>
                <div className={estilos.envoltorioInput}>
                  <Mail className={estilos.iconoCampo} size={16} />
                  <input
                    type="email"
                    className={estilos.inputTexto}
                    placeholder="email@gmail.com"
                    autoComplete="username"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    disabled={estaEnviando}
                    required
                  />
                </div>
              </div>

              <div className={estilos.campoGrupo}>
                <label className={estilos.etiquetaCampo}>Contraseña</label>
                <div className={estilos.envoltorioInput}>
                  <Lock className={estilos.iconoCampo} size={16} />
                  <input
                    type={mostrarContrasena ? 'text' : 'password'}
                    className={estilos.inputTexto}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    value={contrasena}
                    onChange={(e) => setContrasena(e.target.value)}
                    disabled={estaEnviando}
                    required
                  />
                  <button
                    type="button"
                    className={estilos.botonOcultarClave}
                    onClick={() => setMostrarContrasena(!mostrarContrasena)}
                    title={
                      mostrarContrasena
                        ? 'Ocultar contraseña'
                        : 'Mostrar contraseña'
                    }
                  >
                    {mostrarContrasena ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className={estilos.filaOpciones}>
                <label className={estilos.etiquetaRecordarme}>
                  <input
                    type="checkbox"
                    className={estilos.checkboxPersonalizado}
                    checked={recordarme}
                    onChange={(e) => setRecordarme(e.target.checked)}
                  />
                  Recordarme
                </label>

                <button
                  type="button"
                  className={estilos.enlaceOlvido}
                  onClick={manejarOlvidoContrasena}
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>

              {mensajeError && (
                <div className={estilos.mensajeError}>{mensajeError}</div>
              )}

              <BotonAccion
                type="submit"
                variante="confirmar"
                disabled={estaEnviando}
                className={estilos.botonIngresar}
                texto={estaEnviando ? undefined : "Ingresar"}
                icono={estaEnviando ? <CuboAnimado size={20} modo="cargando" /> : undefined}
              />
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VistaLogin;
