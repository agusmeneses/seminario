import React, { useState, useEffect } from 'react';
import {
  Mail,
  Phone,
  Shield,
  Wrench,
  UserCheck,
  Hash,
  Building2,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Check,
  X,
  Pencil,
  ArrowLeft,
  Briefcase,
  Circle,
  Loader2,
  User,
} from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { Avatar, obtenerIniciales, TipoAvatar } from '../../components/Avatar';
import { BotonAccion } from '../../components/BotonAccion';
import { useAutenticacion } from '../../context/ContextoAutenticacion';
import { useNotificacion } from '../../context/ContextoNotificacion';
import { supabaseCliente } from '../../lib/supabaseCliente';
import { MAPA_ICONOS_ESPECIALIDADES } from '../../utils/iconosEspecialidades';
import { TipoSeccionBarraLateral } from '../../components/BarraLateral';
import estilos from './VistaPerfil.module.css';

export interface PropiedadesVistaPerfil {
  alCambiarSeccion?: (seccion: TipoSeccionBarraLateral) => void;
}

interface ItemEspecialidad {
  id: number;
  nombre: string;
  icono: string | null;
}

export const VistaPerfil: React.FC<PropiedadesVistaPerfil> = ({
  alCambiarSeccion,
}) => {
  const { usuario, recargarPerfil } = useAutenticacion();
  const { mostrarNotificacion } = useNotificacion();

  // Estados de datos adicionales
  const [nombreEmpresa, setNombreEmpresa] = useState<string>('');
  const [especialidades, setEspecialidades] = useState<ItemEspecialidad[]>([]);
  const [_estaCargandoDatos, setEstaCargandoDatos] = useState<boolean>(true);

  // Estados para edición de teléfono
  const [editandoTelefono, setEditandoTelefono] = useState<boolean>(false);
  const [nuevoTelefono, setNuevoTelefono] = useState<string>('');
  const [guardandoTelefono, setGuardandoTelefono] = useState<boolean>(false);

  // Estados para cambio de contraseña
  const [nuevaContrasena, setNuevaContrasena] = useState<string>('');
  const [confirmarContrasena, setConfirmarContrasena] = useState<string>('');
  const [mostrarNueva, setMostrarNueva] = useState<boolean>(false);
  const [mostrarConfirmar, setMostrarConfirmar] = useState<boolean>(false);
  const [guardandoContrasena, setGuardandoContrasena] = useState<boolean>(false);
  const [errorContrasena, setErrorContrasena] = useState<string | null>(null);
  const [exitoContrasena, setExitoContrasena] = useState<boolean>(false);

  // Sincronizar el teléfono inicial
  useEffect(() => {
    if (usuario?.telefono) {
      setNuevoTelefono(usuario.telefono);
    } else {
      setNuevoTelefono('');
    }
  }, [usuario?.telefono]);

  // Cargar datos complementarios (empresa y especialidades si es técnico)
  useEffect(() => {
    let cancelado = false;

    const cargarDatosComplementarios = async () => {
      if (!usuario) return;
      setEstaCargandoDatos(true);

      try {
        // 1. Obtener nombre de la empresa
        const { data: datosEmpresa } = await supabaseCliente
          .from('Empresa')
          .select('EMP_nombre')
          .eq('EMP_CUIT', usuario.cuitEmpresa)
          .maybeSingle();

        if (!cancelado && datosEmpresa && datosEmpresa.EMP_nombre) {
          setNombreEmpresa(datosEmpresa.EMP_nombre);
        }

        // 2. Si el rol es Técnico, obtener sus especialidades activas
        if (usuario.rol === 'Técnico') {
          const { data: datosEspecialidades } = await supabaseCliente
            .from('Especialidades_Tecnicos')
            .select(`
              ESP_ID,
              Especialidad (
                ESP_nombre,
                ESP_icono
              )
            `)
            .eq('TEC_LEG', usuario.legajo)
            .eq('ESPTEC_activo', true);

          if (!cancelado && datosEspecialidades) {
            interface FilaEspecialidadTecnico {
              ESP_ID: number;
              Especialidad: {
                ESP_nombre: string;
                ESP_icono: string | null;
              } | null;
            }

            const lista = (datosEspecialidades as unknown as FilaEspecialidadTecnico[])
              .filter((item) => Boolean(item.Especialidad))
              .map((item) => ({
                id: item.ESP_ID,
                nombre: item.Especialidad!.ESP_nombre,
                icono: item.Especialidad!.ESP_icono,
              }));

            setEspecialidades(lista);
          }
        }
      } catch (err) {
        console.error('Error al cargar datos adicionales del perfil:', err);
      } finally {
        if (!cancelado) {
          setEstaCargandoDatos(false);
        }
      }
    };

    cargarDatosComplementarios();

    return () => {
      cancelado = true;
    };
  }, [usuario]);

  // Volver a la sección principal según el rol
  const manejarVolver = () => {
    if (alCambiarSeccion) {
      const seccionPorDefecto: TipoSeccionBarraLateral =
        usuario?.rol === 'Técnico'
          ? 'tareas_tecnico'
          : usuario?.rol === 'Usuario autorizado'
          ? 'tickets'
          : 'analitica';
      alCambiarSeccion(seccionPorDefecto);
    } else {
      window.history.back();
    }
  };

  // Guardar teléfono modificado
  const manejarGuardarTelefono = async () => {
    if (!usuario) return;
    setGuardandoTelefono(true);

    try {
      const valor = nuevoTelefono.trim() ? nuevoTelefono.trim() : null;
      let errorActualizacion = null;

      if (usuario.rol === 'Administrador') {
        const { error } = await supabaseCliente
          .from('Admin')
          .update({ ADM_telefono: valor })
          .eq('ADM_LEG', usuario.legajo)
          .eq('EMP_CUIT', usuario.cuitEmpresa);
        errorActualizacion = error;
      } else if (usuario.rol === 'Técnico') {
        const { error } = await supabaseCliente
          .from('Tecnico')
          .update({ TEC_telefono: valor })
          .eq('TEC_LEG', usuario.legajo)
          .eq('EMP_CUIT', usuario.cuitEmpresa);
        errorActualizacion = error;
      } else if (usuario.rol === 'Usuario autorizado') {
        const { error } = await supabaseCliente
          .from('Usuario_Autorizado')
          .update({ USRAUT_telefono: valor })
          .eq('USRAUT_LEG', usuario.legajo)
          .eq('EMP_CUIT', usuario.cuitEmpresa);
        errorActualizacion = error;
      }

      if (errorActualizacion) {
        mostrarNotificacion(
          `No se pudo actualizar el teléfono: ${errorActualizacion.message}`,
          'error'
        );
      } else {
        mostrarNotificacion('Teléfono de contacto actualizado.', 'exito');
        setEditandoTelefono(false);
        await recargarPerfil();
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Error inesperado al guardar el teléfono';
      mostrarNotificacion(msg, 'error');
    } finally {
      setGuardandoTelefono(false);
    }
  };

  // Cambiar contraseña en Supabase Auth
  const manejarCambiarContrasena = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorContrasena(null);
    setExitoContrasena(false);

    if (nuevaContrasena.length < 6) {
      setErrorContrasena('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (nuevaContrasena !== confirmarContrasena) {
      setErrorContrasena('Las contraseñas no coinciden.');
      return;
    }

    setGuardandoContrasena(true);
    try {
      const { error } = await supabaseCliente.auth.updateUser({
        password: nuevaContrasena,
      });

      if (error) {
        setErrorContrasena(error.message);
        mostrarNotificacion(error.message, 'error');
      } else {
        setExitoContrasena(true);
        mostrarNotificacion('¡Contraseña actualizada con éxito!', 'exito');
        setNuevaContrasena('');
        setConfirmarContrasena('');
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Error inesperado al actualizar la contraseña';
      setErrorContrasena(msg);
      mostrarNotificacion(msg, 'error');
    } finally {
      setGuardandoContrasena(false);
    }
  };

  // Avatar e Icono de rol
  const tipoAvatar: TipoAvatar =
    usuario?.rol === 'Administrador'
      ? 'administrador'
      : usuario?.rol === 'Técnico'
      ? 'tecnico'
      : 'autorizado';

  const IconoRol =
    usuario?.rol === 'Administrador'
      ? Shield
      : usuario?.rol === 'Técnico'
      ? Wrench
      : UserCheck;

  const claseBadgeRol =
    usuario?.rol === 'Administrador'
      ? estilos.badgeRolAdmin
      : usuario?.rol === 'Técnico'
      ? estilos.badgeRolTecnico
      : estilos.badgeRolAutorizado;

  const tieneLongitudValida = nuevaContrasena.length >= 6;
  const contrasenasCoinciden =
    nuevaContrasena.length > 0 && nuevaContrasena === confirmarContrasena;
  const formularioValido = tieneLongitudValida && contrasenasCoinciden;

  return (
    <main className={estilos.areaContenido}>
      <div className={estilos.envoltorioContenido}>
        {/* Cabecera unificada con la card de usuario oficial a la derecha */}
        <SeccionCabecera titulo="Mi Perfil" />

        {/* Tarjeta Hero / Identidad del usuario */}
        <section className={estilos.tarjetaHero} aria-label="Información del usuario">
          <div className={estilos.ladoHeroIzquierdo}>
            <div className={estilos.contenedorAvatar}>
              <Avatar
                initials={obtenerIniciales(usuario?.nombre)}
                title={usuario?.nombre}
                size={70}
                tipo={tipoAvatar}
              />
            </div>

            <div className={estilos.detallesHero}>
              <span className={estilos.subtituloHero}>Perfil de usuario</span>
              <h2 className={estilos.nombreHero}>
                {usuario?.nombre || 'Usuario de PRISMA'}
              </h2>

              <div className={estilos.filaBadgesHero}>
                <span className={`${estilos.badgeBase} ${claseBadgeRol}`}>
                  <IconoRol size={14} />
                  <span>{usuario?.rol || 'Administrador'}</span>
                </span>

                <span className={`${estilos.badgeBase} ${estilos.badgeEstadoActivo}`}>
                  <CheckCircle2 size={13} />
                  <span>Cuenta activa</span>
                </span>

                {usuario?.rol === 'Técnico' && (
                  <span
                    className={`${estilos.badgeBase} ${
                      usuario.estaDisponible !== false
                        ? estilos.badgeDisponible
                        : estilos.badgeNoDisponible
                    }`}
                  >
                    <Circle size={8} fill="currentColor" />
                    <span>
                      {usuario.estaDisponible !== false
                        ? 'Disponible para asignaciones'
                        : 'No disponible'}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className={estilos.ladoHeroDerecho}>
            <button
              type="button"
              className={estilos.botonVolver}
              onClick={manejarVolver}
            >
              <ArrowLeft size={16} />
              <span>Volver</span>
            </button>
          </div>
        </section>

        {/* Grilla con Tarjetas de Información y Seguridad */}
        <div className={estilos.cuadriculaTarjetas}>
          {/* Tarjeta 1: Información Personal y de Contacto */}
          <section className={estilos.tarjetaSeccion} aria-labelledby="tituloDatosCuenta">
            <div className={estilos.cabeceraTarjeta}>
              <User size={18} className={estilos.iconoCabecera} />
              <h3 id="tituloDatosCuenta" className={estilos.tituloTarjeta}>
                Datos de la cuenta
              </h3>
            </div>

            <div className={estilos.listaCampos}>
              <div className={estilos.itemCampo}>
                <span className={estilos.etiquetaCampo}>Correo electrónico</span>
                <div className={estilos.filaValorCampo}>
                  <div className={estilos.valorCampoConIcono}>
                    <Mail size={15} className={estilos.iconoCampo} />
                    <span>{usuario?.email || '—'}</span>
                  </div>
                </div>
              </div>

              <div className={estilos.itemCampo}>
                <span className={estilos.etiquetaCampo}>Teléfono de contacto</span>
                {!editandoTelefono ? (
                  <div className={estilos.filaValorCampo}>
                    <div className={estilos.valorCampoConIcono}>
                      <Phone size={15} className={estilos.iconoCampo} />
                      <span>{usuario?.telefono || 'Sin teléfono registrado'}</span>
                    </div>
                    <button
                      type="button"
                      className={estilos.botonEditarCampo}
                      onClick={() => setEditandoTelefono(true)}
                      title="Editar teléfono"
                    >
                      <Pencil size={13} />
                      <span>Editar</span>
                    </button>
                  </div>
                ) : (
                  <div className={estilos.formularioEdicionCampo}>
                    <input
                      type="tel"
                      className={estilos.inputEdicionCampo}
                      placeholder="Ej: +54 9 11 1234-5678"
                      value={nuevoTelefono}
                      onChange={(e) => setNuevoTelefono(e.target.value)}
                      disabled={guardandoTelefono}
                      autoFocus
                    />
                    <button
                      type="button"
                      className={estilos.botonGuardarEdicion}
                      onClick={manejarGuardarTelefono}
                      disabled={guardandoTelefono}
                      title="Guardar teléfono"
                    >
                      {guardandoTelefono ? (
                        <Loader2 size={14} className={estilos.girando} />
                      ) : (
                        <Check size={14} />
                      )}
                    </button>
                    <button
                      type="button"
                      className={estilos.botonCancelarEdicion}
                      onClick={() => {
                        setNuevoTelefono(usuario?.telefono || '');
                        setEditandoTelefono(false);
                      }}
                      disabled={guardandoTelefono}
                      title="Cancelar"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>

              <div className={estilos.itemCampo}>
                <span className={estilos.etiquetaCampo}>Número de legajo</span>
                <div className={estilos.filaValorCampo}>
                  <div className={estilos.valorCampoConIcono}>
                    <Hash size={15} className={estilos.iconoCampo} />
                    <span>Legajo #{usuario?.legajo || '—'}</span>
                  </div>
                </div>
              </div>

              <div className={estilos.itemCampo}>
                <span className={estilos.etiquetaCampo}>Rol y permisos</span>
                <div className={estilos.filaValorCampo}>
                  <div className={estilos.valorCampoConIcono}>
                    <IconoRol size={15} className={estilos.iconoCampo} />
                    <span>{usuario?.rol || '—'}</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Tarjeta 2: Información Institucional y Especialidades */}
          <section className={estilos.tarjetaSeccion} aria-labelledby="tituloDatosEmpresa">
            <div className={estilos.cabeceraTarjeta}>
              <Building2 size={18} className={estilos.iconoCabecera} />
              <h3 id="tituloDatosEmpresa" className={estilos.tituloTarjeta}>
                Información institucional
              </h3>
            </div>

            <div className={estilos.listaCampos}>
              <div className={estilos.itemCampo}>
                <span className={estilos.etiquetaCampo}>Empresa</span>
                <div className={estilos.filaValorCampo}>
                  <div className={estilos.valorCampoConIcono}>
                    <Building2 size={15} className={estilos.iconoCampo} />
                    <span>{nombreEmpresa || 'Empresa asignada'}</span>
                  </div>
                </div>
              </div>

              <div className={estilos.itemCampo}>
                <span className={estilos.etiquetaCampo}>CUIT de Empresa</span>
                <div className={estilos.filaValorCampo}>
                  <div className={estilos.valorCampoConIcono}>
                    <Hash size={15} className={estilos.iconoCampo} />
                    <span>{usuario?.cuitEmpresa || '—'}</span>
                  </div>
                </div>
              </div>

              {usuario?.rol === 'Técnico' && (
                <div className={estilos.itemCampo}>
                  <span className={estilos.etiquetaCampo}>Especialidades técnicas</span>
                  <div className={estilos.seccionEspecialidades}>
                    {especialidades.length > 0 ? (
                      <div className={estilos.contenedorChips}>
                        {especialidades.map((esp) => {
                          const IconoEspecialidad =
                            esp.icono && MAPA_ICONOS_ESPECIALIDADES[esp.icono]
                              ? MAPA_ICONOS_ESPECIALIDADES[esp.icono]
                              : Briefcase;

                          return (
                            <span key={esp.id} className={estilos.chipEspecialidad}>
                              <IconoEspecialidad size={14} />
                              <span>{esp.nombre}</span>
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <span className={estilos.textoSinEspecialidad}>
                        No posee especialidades técnicas asociadas actualmente.
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Tarjeta 3: Seguridad y Cambio de Contraseña */}
          <section className={estilos.tarjetaSeccion} aria-labelledby="tituloSeguridad">
            <div className={estilos.cabeceraTarjeta}>
              <KeyRound size={18} className={estilos.iconoCabecera} />
              <h3 id="tituloSeguridad" className={estilos.tituloTarjeta}>
                Cambiar contraseña
              </h3>
            </div>

            <p className={estilos.descripcionTarjeta}>
              Actualizá tu contraseña de acceso a PRISMA. La nueva clave debe tener al menos 6 caracteres.
            </p>

            <form onSubmit={manejarCambiarContrasena} className={estilos.formularioContrasena}>
              <div className={estilos.grupoInputContrasena}>
                <label htmlFor="inputNuevaContrasena" className={estilos.etiquetaInput}>
                  Nueva contraseña
                </label>
                <div className={estilos.envoltorioInput}>
                  <Lock size={16} className={estilos.iconoInputIzquierda} />
                  <input
                    id="inputNuevaContrasena"
                    type={mostrarNueva ? 'text' : 'password'}
                    className={estilos.inputContrasena}
                    placeholder="Mínimo 6 caracteres"
                    value={nuevaContrasena}
                    onChange={(e) => setNuevaContrasena(e.target.value)}
                    disabled={guardandoContrasena}
                    required
                  />
                  <button
                    type="button"
                    className={estilos.botonVerClave}
                    onClick={() => setMostrarNueva(!mostrarNueva)}
                    title={mostrarNueva ? 'Ocultar contraseña' : 'Ver contraseña'}
                  >
                    {mostrarNueva ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className={estilos.grupoInputContrasena}>
                <label htmlFor="inputConfirmarContrasena" className={estilos.etiquetaInput}>
                  Confirmar contraseña
                </label>
                <div className={estilos.envoltorioInput}>
                  <Lock size={16} className={estilos.iconoInputIzquierda} />
                  <input
                    id="inputConfirmarContrasena"
                    type={mostrarConfirmar ? 'text' : 'password'}
                    className={estilos.inputContrasena}
                    placeholder="Repetí la nueva contraseña"
                    value={confirmarContrasena}
                    onChange={(e) => setConfirmarContrasena(e.target.value)}
                    disabled={guardandoContrasena}
                    required
                  />
                  <button
                    type="button"
                    className={estilos.botonVerClave}
                    onClick={() => setMostrarConfirmar(!mostrarConfirmar)}
                    title={mostrarConfirmar ? 'Ocultar contraseña' : 'Ver contraseña'}
                  >
                    {mostrarConfirmar ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Lista de validaciones en tiempo real */}
              <div className={estilos.listaValidaciones}>
                <div
                  className={`${estilos.itemValidacion} ${
                    tieneLongitudValida ? estilos.itemValidacionCumplido : ''
                  }`}
                >
                  <CheckCircle2 size={14} />
                  <span>Al menos 6 caracteres</span>
                </div>
                <div
                  className={`${estilos.itemValidacion} ${
                    contrasenasCoinciden ? estilos.itemValidacionCumplido : ''
                  }`}
                >
                  <CheckCircle2 size={14} />
                  <span>Las contraseñas coinciden</span>
                </div>
              </div>

              {errorContrasena && (
                <div className={estilos.alertaError} role="alert">
                  <AlertCircle size={16} />
                  <span>{errorContrasena}</span>
                </div>
              )}

              {exitoContrasena && (
                <div className={estilos.alertaExito} role="status">
                  <CheckCircle2 size={16} />
                  <span>Contraseña actualizada correctamente.</span>
                </div>
              )}

              <div className={estilos.contenedorBotonEnvio}>
                <BotonAccion
                  type="submit"
                  variante="confirmar"
                  disabled={guardandoContrasena || !formularioValido}
                  texto={guardandoContrasena ? 'Actualizando...' : 'Actualizar contraseña'}
                  icono={
                    guardandoContrasena ? (
                      <Loader2 size={16} className={estilos.girando} />
                    ) : (
                      <KeyRound size={16} />
                    )
                  }
                />
              </div>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
};

export default VistaPerfil;
