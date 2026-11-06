import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabaseCliente } from '../lib/supabaseCliente';
import { limpiarFiltrosSesion } from '../lib/cacheFiltrosSesion';
import {
  AdminTabla,
  TecnicoTabla,
  UsuarioAutorizadoTabla,
} from '../types/database';

export type RolSistema = 'Administrador' | 'Técnico' | 'Usuario autorizado';

export interface UsuarioAutenticado {
  idAuth: string;
  email: string;
  nombre: string;
  rol: RolSistema;
  legajo: number | string;
  cuitEmpresa: number;
  telefono?: string | null;
  estaDisponible?: boolean;
  activo: boolean;
  urlFoto?: string | null;
}

interface ContextoAutenticacionValores {
  usuario: UsuarioAutenticado | null;
  sesion: Session | null;
  usuarioSupabase: User | null;
  estaCargando: boolean;
  iniciarSesion: (
    correo: string,
    contrasena: string
  ) => Promise<{ error: Error | null }>;
  cerrarSesion: () => Promise<void>;
  recargarPerfil: () => Promise<void>;
}

const ContextoAutenticacion = createContext<
  ContextoAutenticacionValores | undefined
>(undefined);

export const ProveedorAutenticacion: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [usuarioSupabase, setUsuarioSupabase] = useState<User | null>(null);
  const [usuario, setUsuario] = useState<UsuarioAutenticado | null>(null);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);

  // Busca el perfil del usuario en las 3 tablas del dominio (Admin, Tecnico, Usuario_Autorizado)
  const buscarPerfilPorEmail = useCallback(
    async (
      emailUsuario: string,
      idAuth: string
    ): Promise<UsuarioAutenticado | null> => {
      const emailNormalizado = emailUsuario.trim().toLowerCase();

      try {
        // 1. Buscar en tabla Admin
        const { data: dataAdmin, error: errorAdmin } = await supabaseCliente
          .from('Admin')
          .select('*')
          .ilike('ADM_correo', emailNormalizado)
          .maybeSingle();

        if (!errorAdmin && dataAdmin) {
          const adminObj = dataAdmin as AdminTabla;
          return {
            idAuth,
            email: emailUsuario,
            nombre: adminObj.ADM_nya,
            rol: 'Administrador',
            legajo: adminObj.ADM_LEG,
            cuitEmpresa: adminObj.EMP_CUIT,
            telefono: adminObj.ADM_telefono,
            activo: adminObj.ADM_activo,
            urlFoto: adminObj.url_foto ?? null,
          };
        }

        // 2. Buscar en tabla Tecnico
        const { data: dataTecnico, error: errorTecnico } = await supabaseCliente
          .from('Tecnico')
          .select('*')
          .ilike('TEC_correo', emailNormalizado)
          .maybeSingle();

        if (!errorTecnico && dataTecnico) {
          const tecObj = dataTecnico as TecnicoTabla;
          return {
            idAuth,
            email: emailUsuario,
            nombre: tecObj.TEC_nya,
            rol: 'Técnico',
            legajo: tecObj.TEC_LEG,
            cuitEmpresa: tecObj.EMP_CUIT,
            telefono: tecObj.TEC_telefono,
            estaDisponible: tecObj.TEC_estaDisponible,
            activo: tecObj.TEC_activo,
            urlFoto: tecObj.url_foto ?? null,
          };
        }

        // 3. Buscar en tabla Usuario_Autorizado
        const { data: dataAutorizado, error: errorAutorizado } =
          await supabaseCliente
            .from('Usuario_Autorizado')
            .select('*')
            .ilike('USRAUT_correo', emailNormalizado)
            .maybeSingle();

        if (!errorAutorizado && dataAutorizado) {
          const autObj = dataAutorizado as UsuarioAutorizadoTabla;
          return {
            idAuth,
            email: emailUsuario,
            nombre: autObj.USRAUT_nya,
            rol: 'Usuario autorizado',
            legajo: autObj.USRAUT_LEG,
            cuitEmpresa: autObj.EMP_CUIT,
            telefono: autObj.USRAUT_telefono,
            activo: autObj.USAUT_activo,
            urlFoto: autObj.url_foto ?? null,
          };
        }

        // Si no se encuentra en tablas de dominio pero la cuenta de Supabase existe,
        // generar perfil por defecto (Administrador para desarrollo o el email)
        const nombrePorDefecto =
          emailUsuario.split('@')[0] || 'Usuario del sistema';

        return {
          idAuth,
          email: emailUsuario,
          nombre: nombrePorDefecto,
          rol: 'Administrador',
          legajo: 9999,
          cuitEmpresa: 20429945284,
          telefono: null,
          activo: true, // Perfil por defecto de desarrollo
          urlFoto: null,
        };
      } catch (err) {
        console.error('Error buscando perfil de usuario:', err);
        return null;
      }
    },
    []
  );

  const cargarUsuarioYPerfil = useCallback(
    async (sesionActual: Session | null, esCargaInicial = false) => {
      if (esCargaInicial) {
        setEstaCargando(true);
      }
      if (!sesionActual || !sesionActual.user) {
        setSesion(null);
        setUsuarioSupabase(null);
        setUsuario(null);
        setEstaCargando(false);
        return;
      }

      setSesion(sesionActual);
      setUsuarioSupabase(sesionActual.user);

      const email = sesionActual.user.email;
      if (email) {
        const perfil = await buscarPerfilPorEmail(email, sesionActual.user.id);
        
        if (perfil && !perfil.activo) {
          await supabaseCliente.auth.signOut();
          setSesion(null);
          setUsuarioSupabase(null);
          setUsuario(null);
          setEstaCargando(false);
          return;
        }

        setUsuario(perfil);
      } else {
        setUsuario(null);
      }
      setEstaCargando(false);
    },
    [buscarPerfilPorEmail]
  );

  useEffect(() => {
    // Verificar sesión inicial
    supabaseCliente.auth.getSession().then(({ data: { session } }) => {
      cargarUsuarioYPerfil(session, true);
    });

    // Escuchar cambios de autenticación
    const {
      data: { subscription },
    } = supabaseCliente.auth.onAuthStateChange((_event, session) => {
      cargarUsuarioYPerfil(session, false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [cargarUsuarioYPerfil]);

  const iniciarSesion = async (
    correo: string,
    contrasena: string
  ): Promise<{ error: Error | null }> => {
    try {
      const { data, error } = await supabaseCliente.auth.signInWithPassword({
        email: correo.trim(),
        password: contrasena,
      });

      if (error) {
        return { error: new Error(error.message) };
      }

      if (data.session && data.user?.email) {
        const perfil = await buscarPerfilPorEmail(data.user.email, data.user.id);
        
        if (perfil && !perfil.activo) {
          await supabaseCliente.auth.signOut();
          return { error: new Error('Este perfil esta inhabilitado') };
        }
        
        await cargarUsuarioYPerfil(data.session);
      }

      return { error: null };
    } catch (err) {
      return {
        error:
          err instanceof Error
            ? err
            : new Error('Error inesperado al iniciar sesión'),
      };
    }
  };

  const cerrarSesion = async (): Promise<void> => {
    setEstaCargando(true);
    limpiarFiltrosSesion();
    sessionStorage.removeItem('prisma_seccion_activa');
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    await supabaseCliente.auth.signOut();
    setSesion(null);
    setUsuarioSupabase(null);
    setUsuario(null);
    setEstaCargando(false);
  };

  const recargarPerfil = async (): Promise<void> => {
    const {
      data: { session },
    } = await supabaseCliente.auth.getSession();
    await cargarUsuarioYPerfil(session);
  };

  return (
    <ContextoAutenticacion.Provider
      value={{
        usuario,
        sesion,
        usuarioSupabase,
        estaCargando,
        iniciarSesion,
        cerrarSesion,
        recargarPerfil,
      }}
    >
      {children}
    </ContextoAutenticacion.Provider>
  );
};

export const useAutenticacion = (): ContextoAutenticacionValores => {
  const contexto = useContext(ContextoAutenticacion);
  if (!contexto) {
    throw new Error(
      'useAutenticacion debe utilizarse dentro de un ProveedorAutenticacion'
    );
  }
  return contexto;
};
