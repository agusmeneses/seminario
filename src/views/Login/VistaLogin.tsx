import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, Loader2, ArrowLeft } from 'lucide-react';
import { FondoAnimadoLogin } from '../../components/FondoAnimadoLogin/FondoAnimadoLogin';
import { LogoPrisma } from '../../components/LogoPrisma';
import { BotonAccion } from '../../components/BotonAccion';
import { useAutenticacion } from '../../context/ContextoAutenticacion';
import { supabaseCliente } from '../../lib/supabaseCliente';
import estilos from './VistaLogin.module.css';

type VistaActual = 'login' | 'recuperar';

export const VistaLogin: React.FC = () => {
  const { iniciarSesion } = useAutenticacion();

  // — Estado del Login —
  const [correo, setCorreo] = useState<string>('');
  const [contrasena, setContrasena] = useState<string>('');
  const [recordarme, setRecordarme] = useState<boolean>(true);
  const [mostrarContrasena, setMostrarContrasena] = useState<boolean>(false);
  const [estaEnviando, setEstaEnviando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  // — Estado de la vista (login ↔ recuperar) —
  const [vistaActual, setVistaActual] = useState<VistaActual>('login');

  // — Estado del formulario de recuperación —
  const [emailRecuperacion, setEmailRecuperacion] = useState<string>('');
  const [enviandoRecuperacion, setEnviandoRecuperacion] = useState<boolean>(false);
  const [recuperacionEnviada, setRecuperacionEnviada] = useState<boolean>(false);
  const [errorRecuperacion, setErrorRecuperacion] = useState<string | null>(null);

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
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Error inesperado al iniciar sesión';
      setMensajeError(msg);
    } finally {
      setEstaEnviando(false);
    }
  };

  const irARecuperar = () => {
    setMensajeError(null);
    setErrorRecuperacion(null);
    setRecuperacionEnviada(false);
    setEmailRecuperacion('');
    setVistaActual('recuperar');
  };

  const volverALogin = () => {
    setVistaActual('login');
    setRecuperacionEnviada(false);
    setErrorRecuperacion(null);
    setEmailRecuperacion('');
  };

  const manejarEnvioRecuperacion = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorRecuperacion(null);

    const email = emailRecuperacion.trim();
    if (!email) {
      setErrorRecuperacion('Ingresa tu correo electrónico.');
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setErrorRecuperacion('El formato del correo es incorrecto.');
      return;
    }

    setEnviandoRecuperacion(true);
    try {
      // 1. Verificar si el correo existe en alguna de las tablas de usuarios
      const [adminRes, tecnicoRes, authRes] = await Promise.all([
        supabaseCliente.from('Admin').select('ADM_correo').eq('ADM_correo', email).maybeSingle(),
        supabaseCliente.from('Tecnico').select('TEC_correo').eq('TEC_correo', email).maybeSingle(),
        supabaseCliente.from('Usuario_Autorizado').select('USRAUT_correo').eq('USRAUT_correo', email).maybeSingle()
      ]);

      const existeEnDb = adminRes.data || tecnicoRes.data || authRes.data;

      if (!existeEnDb) {
        // Si hay errores de RLS, los mostramos en consola para debug, pero al usuario le decimos que no existe
        if (adminRes.error || tecnicoRes.error || authRes.error) {
          console.error("Error validando correo:", adminRes.error || tecnicoRes.error || authRes.error);
        }
        setErrorRecuperacion('No existe ninguna cuenta activa con este correo en el sistema.');
        setEnviandoRecuperacion(false);
        return;
      }

      // 2. Si existe, enviar el link de recuperación
      const { error } = await supabaseCliente.auth.resetPasswordForEmail(
        email,
        { redirectTo: window.location.origin }
      );
      if (error) {
        setErrorRecuperacion(error.message);
      } else {
        setRecuperacionEnviada(true);
      }
    } catch (err) {
      setErrorRecuperacion(
        err instanceof Error ? err.message : 'Error inesperado. Intentá de nuevo.'
      );
    } finally {
      setEnviandoRecuperacion(false);
    }
  };

  return (
    <div className={estilos.contenedorLogin}>
      <FondoAnimadoLogin />

      <div className={estilos.envoltorioCentral}>
        <div className={estilos.etiquetaKicker}>ACCESO AL SISTEMA</div>

        <div className={estilos.shellBordeLuminoso}>
          <div className={estilos.tarjetaCard}>

            {/* — Pista deslizante — */}
            <div
              className={`${estilos.pistaDeslizante} ${
                vistaActual === 'recuperar' ? estilos.deslizarIzquierda : ''
              }`}
            >

              {/* ══════════ PANEL LOGIN ══════════ */}
              <div className={estilos.panel}>
                <div className={estilos.seccionMarca}>
                  <LogoPrisma
                    tamano="grande"
                    mostrarTexto={true}
                    subtitulo="Gestión de mantenimientos"
                  />
                </div>

                <div className={estilos.lineaDivisora} />

                <form onSubmit={manejarEnvioFormulario} className={estilos.formularioLogin} noValidate>
                  <div className={estilos.campoGrupo}>
                    <label className={estilos.etiquetaCampo}>Correo electrónico</label>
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
                        title={mostrarContrasena ? 'Ocultar contraseña' : 'Mostrar contraseña'}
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
                      onClick={irARecuperar}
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
                    texto={estaEnviando ? 'Ingresando...' : 'Ingresar'}
                    icono={estaEnviando ? <Loader2 size={18} className={estilos.iconoGiratorio} /> : undefined}
                  />
                </form>
              </div>

              {/* ══════════ PANEL RECUPERAR ══════════ */}
              <div className={estilos.panel}>
                <div className={estilos.seccionMarca}>
                  <LogoPrisma
                    tamano="grande"
                    mostrarTexto={true}
                    subtitulo="Gestión de mantenimientos"
                  />
                </div>

                <div className={estilos.lineaDivisora} />

                {recuperacionEnviada ? (
                  /* — Estado de éxito — */
                  <div className={estilos.contenedorExitoRecuperacion}>
                    <p className={estilos.tituloExitoRecuperacion}>Correo enviado</p>
                    <p className={estilos.textoExitoRecuperacion}>
                      Si <strong>{emailRecuperacion}</strong> está registrado en el sistema,
                      recibirás un enlace para restablecer tu contraseña en breve.
                    </p>
                    <button
                      type="button"
                      className={estilos.botonVolver}
                      onClick={volverALogin}
                    >
                      <ArrowLeft size={14} />
                      Volver al inicio de sesión
                    </button>
                  </div>
                ) : (
                  /* — Formulario de recuperación — */
                  <form onSubmit={manejarEnvioRecuperacion} className={estilos.formularioLogin} noValidate>
                    <p className={estilos.textoRecuperacion}>
                      Ingresá tu correo electrónico y te enviaremos un enlace para restablecer tu contraseña.
                    </p>

                    <div className={estilos.campoGrupo}>
                      <label className={estilos.etiquetaCampo}>Correo electrónico</label>
                      <div className={estilos.envoltorioInput}>
                        <Mail className={estilos.iconoCampo} size={16} />
                        <input
                          type="email"
                          className={estilos.inputTexto}
                          placeholder="email@gmail.com"
                          value={emailRecuperacion}
                          onChange={(e) => setEmailRecuperacion(e.target.value)}
                          disabled={enviandoRecuperacion}
                          required
                        />
                      </div>
                    </div>

                    {errorRecuperacion && (
                      <div className={estilos.mensajeError}>{errorRecuperacion}</div>
                    )}

                    <BotonAccion
                      type="submit"
                      variante="confirmar"
                      disabled={enviandoRecuperacion}
                      className={estilos.botonIngresar}
                      texto={enviandoRecuperacion ? 'Enviando...' : 'Enviar enlace'}
                      icono={enviandoRecuperacion ? <Loader2 size={18} className={estilos.iconoGiratorio} /> : undefined}
                    />

                    <button
                      type="button"
                      className={estilos.botonVolver}
                      onClick={volverALogin}
                      disabled={enviandoRecuperacion}
                    >
                      <ArrowLeft size={14} />
                      Volver al inicio de sesión
                    </button>
                  </form>
                )}
              </div>

            </div>{/* fin pista deslizante */}
          </div>
        </div>
      </div>
    </div>
  );
};

export default VistaLogin;
