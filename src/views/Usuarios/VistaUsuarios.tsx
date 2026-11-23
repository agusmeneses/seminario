import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, UserX, Shield, Wrench, UserCheck, Pencil, Trash2, Briefcase, Mail, Phone, BookOpenText, MoreVertical, X, User } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioUsuario } from "./FormularioUsuario";
import { ListaGenerica, TablaDatos } from "../../components/Listado";
import { BotonIconoFila, AccionCelda } from "../../components/Listado/BotonIconoFila";
import { Avatar, obtenerIniciales } from "../../components/Avatar";
import { TabEspecialidades } from "../Catalogos/TabEspecialidades";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { ModalFichaLaboral } from "../../components/ModalFichaLaboral";
import { Modal } from "../../components/Modal";
import { BotonAccion } from "../../components/BotonAccion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { ModalFiltros } from "../../components/ModalFiltros";
import { useFiltrosSesion } from "../../lib/cacheFiltrosSesion";
import {
  GrupoFiltro,
  ValoresFiltro,
  GRUPO_REGISTRO,
  opcionesRegistro,
  filtrosIniciales,
  coincideRegistro,
  coincideMultiseleccion,
  contarFiltros,
} from "../../lib/utilsFiltros";
import {
  AdminTabla,
  TecnicoTabla,
  UsuarioAutorizadoTabla,
  EmpresaTabla,
} from "../../types/database";
import { useAutenticacion } from "../../context/ContextoAutenticacion";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import {
  Usuario,
  RolUsuario,
  TipoFiltroRol,
  FormularioNuevoUsuario,
} from "../../types/usuario";
import { Tabs, TabConfig } from "../../components/Tabs";
import { TipoSeccionBarraLateral } from "../../components/BarraLateral";
import estilos from "./VistaUsuarios.module.css";

const CUIT_EMPRESA_POR_DEFECTO = 20429945284;

const formatearNombreUsuario = (usuario: Usuario): string => {
  const nombre = usuario.nombre.trim();
  return nombre.length > 20 ? `${nombre.slice(0, 20).trimEnd()}...` : nombre;
};

export const VistaUsuarios: React.FC<{
  filtroRolInicial?: TipoFiltroRol;
  alCambiarSeccion?: (seccion: TipoSeccionBarraLateral) => void;
  alNavegarAOR?: (orId: string) => void;
  alNavegarATicket?: (ticketId: number) => void;
}> = ({ filtroRolInicial, alCambiarSeccion, alNavegarAOR, alNavegarATicket }) => {
  const { mostrarNotificacion } = useNotificacion();
  const { usuario } = useAutenticacion();
  const [listaUsuarios, setListaUsuarios] = useState<Usuario[]>([]);
  const [cuitEmpresaActual, setCuitEmpresaActual] = useState<number>(
    CUIT_EMPRESA_POR_DEFECTO,
  );

  const [estaCargando, setEstaCargando] = useState<boolean>(true);

  const configTabs: TabConfig<TipoFiltroRol>[] = [
    { id: 'Administrador', etiqueta: 'Administradores', Icono: Shield },
    { id: 'Técnico', etiqueta: 'Técnicos', Icono: Wrench },
    { id: 'Usuario autorizado', etiqueta: 'Usuarios autorizados', Icono: UserCheck },
    { id: 'Especialidades', etiqueta: 'Especialidades', Icono: Briefcase },
  ];
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useFiltrosSesion<string>("filtro_usuarios_busqueda", "");
  const [filtroRol, setFiltroRol] = useState<TipoFiltroRol>(
    filtroRolInicial || "Administrador",
  );

  const [valoresFiltros, setValoresFiltros] = useFiltrosSesion<ValoresFiltro>("filtro_usuarios_valores", {
    ...filtrosIniciales,
  });
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);

  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [usuarioEditando, setUsuarioEditando] = useState<Usuario | null>(null);
  const [usuarioFichaLaboral, setUsuarioFichaLaboral] = useState<Usuario | null>(null);
  const [adminDetalle, setAdminDetalle] = useState<Usuario | null>(null);

  const [usuarioAEliminar, setUsuarioAEliminar] = useState<Usuario | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);


  const cargarUsuariosDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [
        respuestaAdministradores,
        respuestaTecnicos,
        respuestaAutorizados,
        respuestaEmpresas,
      ] = await Promise.all([
        supabaseCliente.from("Admin").select("*").order("ADM_LEG", { ascending: true }),
        supabaseCliente.from("Tecnico").select("*").order("TEC_LEG", { ascending: true }),
        supabaseCliente.from("Usuario_Autorizado").select("*").order("USRAUT_LEG", { ascending: true }),
        supabaseCliente.from("Empresa").select("*").limit(1),
      ]);

      if (respuestaAdministradores.error)
        throw new Error(respuestaAdministradores.error.message);
      if (respuestaTecnicos.error)
        throw new Error(respuestaTecnicos.error.message);
      if (respuestaAutorizados.error)
        throw new Error(respuestaAutorizados.error.message);

      const listaEmpresasObtenidas =
        (respuestaEmpresas.data as EmpresaTabla[]) || [];
      if (
        listaEmpresasObtenidas.length > 0 &&
        listaEmpresasObtenidas[0].EMP_CUIT
      ) {
        setCuitEmpresaActual(listaEmpresasObtenidas[0].EMP_CUIT);
      }

      const administradoresMapeados: Usuario[] = (
        (respuestaAdministradores.data as AdminTabla[]) || []
      ).map((registro) => ({
        id: `admin-${registro.ADM_LEG}-${registro.EMP_CUIT}`,
        legajo: String(registro.ADM_LEG).replace(/^0+/, "") || "0",
        nombre: registro.ADM_nya,
        tipo: "Administrador" as RolUsuario,
        correo: registro.ADM_correo,
        telefono: registro.ADM_telefono || "Sin teléfono",
        cuitEmpresa: registro.EMP_CUIT,
        activo: registro.ADM_activo,
        urlFoto: registro.url_foto ?? null,
      }));

      const respuestaEspecialidadesTecnicos = await supabaseCliente
        .from("Especialidades_Tecnicos")
        .select(`
          TEC_LEG,
          ESP_ID,
          Especialidad ( ESP_nombre, ESP_icono )
        `)
        .eq("ESPTEC_activo", true);

      interface FilaEspecialidadTecnico {
        TEC_LEG: number;
        ESP_ID: number;
        Especialidad: {
          ESP_nombre: string;
          ESP_icono: string | null;
        } | null;
      }

      const especialidadesPorTecnico: Record<number, string[]> = {};
      const especialidadesIdsPorTecnico: Record<number, string[]> = {};
      const especialidadesIconosPorTecnico: Record<number, string[]> = {};
      if (respuestaEspecialidadesTecnicos.data) {
        (respuestaEspecialidadesTecnicos.data as unknown as FilaEspecialidadTecnico[]).forEach((registro) => {
          const legajo = registro.TEC_LEG;
          const nombreEspecialidad = registro.Especialidad?.ESP_nombre;
          const iconoEspecialidad = registro.Especialidad?.ESP_icono;
          if (nombreEspecialidad) {
            if (!especialidadesPorTecnico[legajo]) {
              especialidadesPorTecnico[legajo] = [];
            }
            if (!especialidadesIdsPorTecnico[legajo]) {
              especialidadesIdsPorTecnico[legajo] = [];
            }
            if (!especialidadesIconosPorTecnico[legajo]) {
              especialidadesIconosPorTecnico[legajo] = [];
            }
            especialidadesPorTecnico[legajo].push(nombreEspecialidad);
            especialidadesIdsPorTecnico[legajo].push(String(registro.ESP_ID));
            especialidadesIconosPorTecnico[legajo].push(iconoEspecialidad || "");
          }
        });
      }

      const tecnicosMapeados: Usuario[] = (
        (respuestaTecnicos.data as TecnicoTabla[]) || []
      ).map((registro) => ({
        id: `tecnico-${registro.TEC_LEG}-${registro.EMP_CUIT}`,
        legajo: String(registro.TEC_LEG).replace(/^0+/, "") || "0",
        nombre: registro.TEC_nya,
        tipo: "Técnico" as RolUsuario,
        correo: registro.TEC_correo,
        telefono: registro.TEC_telefono || "Sin teléfono",
        cuitEmpresa: registro.EMP_CUIT,
        estaDisponible: registro.TEC_estaDisponible,
        especialidades: especialidadesPorTecnico[registro.TEC_LEG] || [],
        especialidadesIds: especialidadesIdsPorTecnico[registro.TEC_LEG] || [],
        especialidadesIconos: especialidadesIconosPorTecnico[registro.TEC_LEG] || [],
        activo: registro.TEC_activo,
        urlFoto: registro.url_foto ?? null,
      }));

      const autorizadosMapeados: Usuario[] = (
        (respuestaAutorizados.data as UsuarioAutorizadoTabla[]) || []
      ).map((registro) => ({
        id: `autorizado-${registro.USRAUT_LEG}-${registro.EMP_CUIT}`,
        legajo: String(registro.USRAUT_LEG).replace(/^0+/, "") || "0",
        nombre: registro.USRAUT_nya,
        tipo: "Usuario autorizado" as RolUsuario,
        correo: registro.USRAUT_correo,
        telefono: registro.USRAUT_telefono || "Sin teléfono",
        cuitEmpresa: registro.EMP_CUIT,
        activo: registro.USAUT_activo,
        urlFoto: registro.url_foto ?? null,
      }));

      const todosLosUsuarios: Usuario[] = [
        ...administradoresMapeados,
        ...tecnicosMapeados,
        ...autorizadosMapeados,
      ];

      setListaUsuarios(todosLosUsuarios);
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : "Error inesperado";
      console.error("Error:", desc);
      setMensajeError(desc);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarUsuariosDesdeSupabase();
  }, [cargarUsuariosDesdeSupabase]);

  // Mantiene sincronizada la foto del usuario autenticado en la lista
  useEffect(() => {
    if (!usuario?.email) return;

    setListaUsuarios((previos) =>
      previos.map((usuarioListado) =>
        usuarioListado.correo === usuario.email
          ? { ...usuarioListado, urlFoto: usuario.urlFoto ?? null }
          : usuarioListado,
      ),
    );
  }, [usuario?.email, usuario?.urlFoto]);

  useEffect(() => {
    if (filtroRolInicial) {
      setFiltroRol(filtroRolInicial);
    }
  }, [filtroRolInicial]);

  const todasEspecialidades = useMemo(() => {
    const mapa = new Map<string, string>();
    listaUsuarios.forEach((u) => {
      if (u.tipo === "Técnico") {
        (u.especialidadesIds || []).forEach((id, idx) => {
          const nombre = u.especialidades?.[idx];
          if (id && nombre && !mapa.has(id)) mapa.set(id, nombre);
        });
      }
    });
    return Array.from(mapa, ([id, nombre]) => ({ valor: id, etiqueta: nombre }));
  }, [listaUsuarios]);

  const gruposFiltros = useMemo<GrupoFiltro[]>(() => {
    const grupos: GrupoFiltro[] = [
      {
        id: GRUPO_REGISTRO,
        etiqueta: "Registro",
        tipo: "chips",
        opciones: opcionesRegistro,
      },
    ];
    if (filtroRol === "Técnico") {
      grupos.push(
        {
          id: "especialidad",
          etiqueta: "Especialidad",
          tipo: "select",
          opciones: todasEspecialidades,
        },
        {
          id: "disponibilidad",
          etiqueta: "Disponibilidad",
          tipo: "select",
          opciones: [
            { valor: "disponible", etiqueta: "Disponible" },
            { valor: "indisponible", etiqueta: "No disponible" },
          ],
        },
      );
    }
    return grupos;
  }, [filtroRol, todasEspecialidades]);

  const usuariosFiltrados = useMemo(() => {
    return listaUsuarios.filter((usuarioActual) => {
      const coincideRol = usuarioActual.tipo === filtroRol;
      const coincideRegistroFiltro = coincideRegistro(
        usuarioActual.activo,
        valoresFiltros,
      );
      const filtroEspecialidad = valoresFiltros["especialidad"];
      const coincideEspecialidad =
        usuarioActual.tipo === "Técnico" && filtroEspecialidad && filtroEspecialidad.length > 0
          ? (usuarioActual.especialidadesIds || []).some((id) =>
            filtroEspecialidad.includes(String(id)),
          )
          : true;
      const coincideDisponibilidad =
        usuarioActual.tipo === "Técnico"
          ? coincideMultiseleccion(
            valoresFiltros["disponibilidad"],
            usuarioActual.estaDisponible ? "disponible" : "indisponible",
          )
          : true;
      const coincideTexto = coincideBusqueda(
        [usuarioActual.legajo, String(usuarioActual.legajo).padStart(4, "0"), usuarioActual.nombre],
        terminoBusqueda
      );

      return (
        coincideRol &&
        coincideRegistroFiltro &&
        coincideEspecialidad &&
        coincideDisponibilidad &&
        coincideTexto
      );
    });
  }, [listaUsuarios, filtroRol, terminoBusqueda, valoresFiltros]);

  const manejarGuardarUsuario = async (datos: FormularioNuevoUsuario) => {
    setEstaGuardando(true);
    try {
      const legajoLimpio = datos.legajo.trim().replace(/^0+/, "");
      const legajoNumerico = Number(legajoLimpio);

      if (!usuarioEditando) {
        const yaExisteLegajo = listaUsuarios.some(
          (u) => Number(u.legajo.replace(/^0+/, "")) === legajoNumerico
        );
        if (yaExisteLegajo) {
          throw new Error(`El legajo ${legajoNumerico} ya se encuentra asignado a otro usuario.`);
        }
      }
      const cuitDestino = cuitEmpresaActual;

      if (usuarioEditando) {
        // EDICIÓN
        const legajoOriginalNum = Number(usuarioEditando.legajo);
        if (usuarioEditando.tipo === "Administrador") {
          const resp = await supabaseCliente
            .from("Admin")
            .update({
              ADM_LEG: legajoNumerico,
              ADM_nya: datos.nombre,
              ADM_correo: datos.correo,
              ADM_telefono: datos.telefono || null,
            })
            .eq("ADM_LEG", legajoOriginalNum);
          if (resp.error) throw new Error(resp.error.message);
        } else if (usuarioEditando.tipo === "Técnico") {
          const resp = await supabaseCliente
            .from("Tecnico")
            .update({
              TEC_LEG: legajoNumerico,
              TEC_nya: datos.nombre,
              TEC_correo: datos.correo,
              TEC_telefono: datos.telefono || null,
              TEC_estaDisponible: datos.estaDisponible,
            })
            .eq("TEC_LEG", legajoOriginalNum);
          if (resp.error) throw new Error(resp.error.message);

          if (datos.estaDisponible === false) {
            const resLineas = await supabaseCliente
              .from("Linea_Tarea")
              .select("OR_ID")
              .eq("TEC_LEG", legajoOriginalNum)
              .in("LINTAR_estado", [0, 1, 2])
              .eq("LINTAR_activo", true);

            if (resLineas.data && resLineas.data.length > 0) {
              const orIds = Array.from(new Set(resLineas.data.map((d: { OR_ID: number }) => d.OR_ID)));
              const resUpdate = await supabaseCliente
                .from("OR")
                .update({ OR_estado: 2 }) // 2 = Suspendida / Pausado
                .in("OR_ID", orIds)
                .neq("OR_estado", 1) // Do not pause if already closed
                .neq("OR_estado", 3); // Do not pause if cancelled

              if (resUpdate.error) {
                console.error("Error al pausar ORs:", resUpdate.error);
              }
            }
          }

          const especialidadesOriginales = usuarioEditando.especialidadesIds || [];
          const especialidadesNuevas = datos.especialidadesIds || [];

          // Comparamos arrays para ver si cambiaron
          const sonArraysIguales = (a: string[], b: string[]) =>
            a.length === b.length && a.every((v) => b.includes(v));

          if (!sonArraysIguales(especialidadesOriginales, especialidadesNuevas)) {
            // Consultar las especialidades existentes para este legajo (activas o inactivas)
            const { data: registrosExistentes, error: errConsulta } = await supabaseCliente
              .from("Especialidades_Tecnicos")
              .select("ESP_ID")
              .eq("TEC_LEG", legajoOriginalNum);

            if (errConsulta) throw new Error(errConsulta.message);

            const idsExistentes = new Set(
              (registrosExistentes || []).map((r: { ESP_ID: number }) => Number(r.ESP_ID))
            );
            const idsNuevos = especialidadesNuevas.map((id) => Number(id));

            // 1. Desactivar las existentes que ya no están seleccionadas
            const idsParaDesactivar = Array.from(idsExistentes).filter(
              (id) => !idsNuevos.includes(id)
            );
            if (idsParaDesactivar.length > 0) {
              const { error: errDesactivar } = await supabaseCliente
                .from("Especialidades_Tecnicos")
                .update({ ESPTEC_activo: false })
                .eq("TEC_LEG", legajoOriginalNum)
                .in("ESP_ID", idsParaDesactivar);
              if (errDesactivar) throw new Error(errDesactivar.message);
            }

            // 2. Reactivar las existentes que están seleccionadas
            const idsParaReactivar = idsNuevos.filter((id) => idsExistentes.has(id));
            if (idsParaReactivar.length > 0) {
              const { error: errReactivar } = await supabaseCliente
                .from("Especialidades_Tecnicos")
                .update({ ESPTEC_activo: true })
                .eq("TEC_LEG", legajoOriginalNum)
                .in("ESP_ID", idsParaReactivar);
              if (errReactivar) throw new Error(errReactivar.message);
            }

            // 3. Insertar las que nunca antes existieron para este técnico
            const idsParaInsertar = idsNuevos.filter((id) => !idsExistentes.has(id));
            if (idsParaInsertar.length > 0) {
              const inserciones = idsParaInsertar.map((idEsp) => ({
                TEC_LEG: legajoOriginalNum,
                EMP_CUIT: cuitDestino,
                ESP_ID: idEsp,
                ESPTEC_activo: true,
              }));
              const { error: errInsert } = await supabaseCliente
                .from("Especialidades_Tecnicos")
                .insert(inserciones);
              if (errInsert) throw new Error(errInsert.message);
            }
          }
        } else {
          const resp = await supabaseCliente
            .from("Usuario_Autorizado")
            .update({
              USRAUT_LEG: legajoNumerico,
              USRAUT_nya: datos.nombre,
              USRAUT_correo: datos.correo,
              USRAUT_telefono: datos.telefono || null,
            })
            .eq("USRAUT_LEG", legajoOriginalNum);
          if (resp.error) throw new Error(resp.error.message);
        }

        // Si el correo fue modificado, debemos actualizar Supabase Auth
        if (datos.correo !== usuarioEditando.correo) {
          const resAuth = await supabaseCliente.functions.invoke('actualizar-auth-usuario', {
            body: {
              oldEmail: usuarioEditando.correo,
              newEmail: datos.correo,
            }
          });

          if (resAuth.error) {
            throw new Error(`Error al actualizar el correo en Auth: ${resAuth.error.message}`);
          }

          // Verificar si la función devolvió un error en el body
          const bodyData = resAuth.data as { error?: string } | null;
          if (bodyData?.error) {
            throw new Error(`Error al actualizar el correo en Auth: ${bodyData.error}`);
          }
        }
      } else {
        // CREACIÓN
        if (datos.tipo === "Administrador") {
          const resp = await supabaseCliente
            .from("Admin")
            .insert([
              {
                ADM_LEG: legajoNumerico,
                EMP_CUIT: cuitDestino,
                ADM_nya: datos.nombre,
                ADM_correo: datos.correo,
                ADM_telefono: datos.telefono || null,
              },
            ]);
          if (resp.error) throw new Error(resp.error.message);
        } else if (datos.tipo === "Técnico") {
          const resp = await supabaseCliente
            .from("Tecnico")
            .insert([
              {
                TEC_LEG: legajoNumerico,
                EMP_CUIT: cuitDestino,
                TEC_nya: datos.nombre,
                TEC_correo: datos.correo,
                TEC_telefono: datos.telefono || null,
                TEC_estaDisponible: true,
              },
            ]);
          if (resp.error) throw new Error(resp.error.message);

          if (datos.especialidadesIds && datos.especialidadesIds.length > 0) {
            const inserciones = datos.especialidadesIds.map(idEsp => ({
              TEC_LEG: legajoNumerico,
              EMP_CUIT: cuitDestino,
              ESP_ID: Number(idEsp),
              ESPTEC_activo: true,
            }));
            const respEsp = await supabaseCliente
              .from("Especialidades_Tecnicos")
              .insert(inserciones);
            if (respEsp.error) throw new Error(respEsp.error.message);
          }
        } else {
          const resp = await supabaseCliente
            .from("Usuario_Autorizado")
            .insert([
              {
                USRAUT_LEG: legajoNumerico,
                EMP_CUIT: cuitDestino,
                USRAUT_nya: datos.nombre,
                USRAUT_correo: datos.correo,
                USRAUT_telefono: datos.telefono || null,
              },
            ]);
          if (resp.error) throw new Error(resp.error.message);
        }

        // Invitar al usuario mediante Edge Function (recibirá un correo para crear su contraseña)
        try {
          const resAuth = await supabaseCliente.functions.invoke('crear-usuario', {
            body: {
              email: datos.correo,
              user_metadata: {
                nombre: datos.nombre,
                legajo: legajoNumerico,
                rol: datos.tipo,
              }
            }
          });
          if (resAuth.error) {
            console.warn("Advertencia al invitar usuario:", resAuth.error.message);
          }
        } catch (errAuth) {
          console.warn("Error inesperado al invitar el usuario:", errAuth);
        }
      }

      await cargarUsuariosDesdeSupabase();
      setModalAbierto(false);
      setUsuarioEditando(null);
      mostrarNotificacion(
        usuarioEditando
          ? "Se editó el elemento con éxito"
          : "Se creó el usuario con éxito.",
        "exito"
      );
    } catch (errorCapturado: unknown) {
      let desc =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : "Error al guardar.";

      if (desc.includes("duplicate key value violates unique constraint")) {
        desc = "Error: Valor duplicado en un elemento inactivo";
      }

      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  const restaurarUsuario = async (usuarioRecuperar: Usuario) => {
    try {
      const legajoNumerico = Number(usuarioRecuperar.legajo);
      const resp =
        usuarioRecuperar.tipo === "Administrador"
          ? await supabaseCliente
            .from("Admin")
            .update({ ADM_activo: true })
            .eq("ADM_LEG", legajoNumerico)
          : usuarioRecuperar.tipo === "Técnico"
            ? await supabaseCliente
              .from("Tecnico")
              .update({ TEC_activo: true })
              .eq("TEC_LEG", legajoNumerico)
            : await supabaseCliente
              .from("Usuario_Autorizado")
              .update({ USAUT_activo: true })
              .eq("USRAUT_LEG", legajoNumerico);

      if (resp.error) throw new Error(resp.error.message);

      setListaUsuarios((previos) =>
        previos.map((usuario) =>
          usuario.id === usuarioRecuperar.id
            ? { ...usuario, activo: true }
            : usuario,
        ),
      );

      mostrarNotificacion(
        `Se recuperó "${formatearNombreUsuario(usuarioRecuperar)}" con éxito`,
        "exito",
      );
    } catch (errorCapturado: unknown) {
      const desc = errorCapturado instanceof Error
        ? errorCapturado.message
        : "Error al recuperar el usuario.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const abrirModalEliminar = (usuarioAEliminarProp: Usuario) => {
    if (usuarioAEliminarProp.correo === usuario?.email) {
      mostrarNotificacion("No puedes inhabilitar tu propio perfil.", "error");
      return;
    }
    setUsuarioAEliminar(usuarioAEliminarProp);
  };

  const cerrarModalEliminar = () => {
    if (estaEliminando) return;
    setUsuarioAEliminar(null);
  };

  const confirmarEliminarUsuario = async () => {
    if (!usuarioAEliminar) return;

    const usuarioCopia = { ...usuarioAEliminar };
    setEstaEliminando(true);
    try {
      const legajoNumerico = Number(usuarioCopia.legajo);

      // Si es técnico, verificar que no tenga tareas activas asignadas en Linea_Tarea ni en Tareas_Generica_Plan
      if (usuarioCopia.tipo === "Técnico") {
        const { count, error: errorVerificacion } = await supabaseCliente
          .from("Linea_Tarea")
          .select("LINTAR_NRO", { count: "exact", head: true })
          .eq("TEC_LEG", legajoNumerico)
          .eq("LINTAR_activo", true);

        if (errorVerificacion) throw new Error(errorVerificacion.message);
        if (count && count > 0) {
          throw new Error("el técnico tiene tareas activas.");
        }

        // Verificar si el técnico está asociado a un plan preventivo activo
        const { data: tareasPlan, error: errorPlan } = await supabaseCliente
          .from("Tareas_Generica_Plan")
          .select("TARGENPLAN_ID, PlanMantPrev!inner(PLMNTPR_activo)")
          .eq("TEC_LEG", legajoNumerico)
          .eq("TARGENPLAN_activo", true)
          .eq("PlanMantPrev.PLMNTPR_activo", true);

        if (!errorPlan && tareasPlan && tareasPlan.length > 0) {
          throw new Error("el técnico está asociado a un plan de mantenimiento preventivo activo.");
        }
      }

      const resp =
        usuarioCopia.tipo === "Administrador"
          ? await supabaseCliente
            .from("Admin")
            .update({ ADM_activo: false })
            .eq("ADM_LEG", legajoNumerico)
          : usuarioCopia.tipo === "Técnico"
            ? await supabaseCliente
              .from("Tecnico")
              .update({ TEC_activo: false })
              .eq("TEC_LEG", legajoNumerico)
            : await supabaseCliente
              .from("Usuario_Autorizado")
              .update({ USAUT_activo: false })
              .eq("USRAUT_LEG", legajoNumerico);

      if (resp.error) {
        throw new Error(resp.error.message);
      }
      setListaUsuarios((previos) =>
        previos.map((u) =>
          u.id === usuarioCopia.id ? { ...u, activo: false } : u,
        ),
      );
      setUsuarioAEliminar(null);
      mostrarNotificacion(
        `Se inhabilitó "${formatearNombreUsuario(usuarioCopia)}" con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarUsuario(usuarioCopia),
        },
      );
    } catch (err: unknown) {
      if (err instanceof Error) {
        mostrarNotificacion(`Error al inhabilitar: ${err.message}`, "error");
      } else {
        mostrarNotificacion("Error al inhabilitar: No se pudo inhabilitar el usuario.", "error");
      }
      setUsuarioAEliminar(null);
    } finally {
      setEstaEliminando(false);
    }
  };

  const abrirModalCrear = () => {
    setUsuarioEditando(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (usuario: Usuario) => {
    setUsuarioEditando(usuario);
    setModalAbierto(true);
  };

  const datosFormularioIniciales: Partial<FormularioNuevoUsuario> | undefined = useMemo(() => {
    return usuarioEditando
      ? {
        nombre: usuarioEditando.nombre,
        correo: usuarioEditando.correo,
        legajo: usuarioEditando.legajo,
        telefono:
          usuarioEditando.telefono !== "Sin teléfono"
            ? usuarioEditando.telefono
            : "",
        tipo: usuarioEditando.tipo,
        especialidadesIds: usuarioEditando.especialidadesIds || [],
        estaDisponible: usuarioEditando.estaDisponible ?? true,
      }
      : undefined;
  }, [usuarioEditando]);

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera titulo="Usuarios" />

          <Tabs<TipoFiltroRol>
            tabs={configTabs}
            tabActivo={filtroRol}
            alCambiarTab={(tabId) => {
              setFiltroRol(tabId);
              if (alCambiarSeccion) {
                if (tabId === 'Administrador') alCambiarSeccion('usuarios_administradores');
                if (tabId === 'Técnico') alCambiarSeccion('usuarios_tecnicos');
                if (tabId === 'Usuario autorizado') alCambiarSeccion('usuarios_autorizados');
                if (tabId === 'Especialidades') alCambiarSeccion('especialidades');
              }
            }}
          />

          {filtroRol === 'Especialidades' ? (
            <TabEspecialidades />
          ) : (
            <div className={estilos.contenidoTab}>
              <BarraFiltros
                tooltipAgregar={filtroRol === 'Administrador' ? 'Nuevo administrador' : filtroRol === 'Técnico' ? 'Nuevo técnico' : 'Nuevo usuario autorizado'}
                terminoBusqueda={terminoBusqueda}
                alCambiarBusqueda={setTerminoBusqueda}
                placeholderBusqueda="Buscar por legajo o nombre..."
                alHacerClicAgregar={abrirModalCrear}
                alHacerClicFiltrar={() => setModalFiltrosAbierto((prev) => !prev)}
                tooltipFiltrar="Filtrar usuarios"
                cantidadFiltrosAplicados={contarFiltros(gruposFiltros, valoresFiltros)}
                estaFiltrosAbierto={modalFiltrosAbierto}
              />

              <ModalFiltros
                estaAbierto={modalFiltrosAbierto}
                grupos={gruposFiltros}
                valores={valoresFiltros}
                alCerrar={() => setModalFiltrosAbierto(false)}
                alAplicar={setValoresFiltros}
              />

              <ListaGenerica
                estaCargando={estaCargando}
                mensajeError={mensajeError}
                alReintentar={cargarUsuariosDesdeSupabase}
                estaVacio={usuariosFiltrados.length === 0}
                mensajeVacio={terminoBusqueda ? "Ningún usuario coincide con tu búsqueda" : "No hay usuarios registrados"}
                iconoVacio={<UserX size={32} />}
              >
                <TablaDatos
                  claseContenedor={estilos.tablaUsuariosCompactaMovil}
                  alHacerClicFila={(u) => {
                    if (window.matchMedia('(max-width: 768px)').matches) {
                      if (u.tipo === 'Administrador') {
                        setAdminDetalle(u);
                      } else {
                        setUsuarioFichaLaboral(u);
                      }
                    }
                  }}
                  columnas={([
                    {
                      id: 'legajo',
                      cabecera: 'Legajo',
                      direccionInicial: 'desc',
                      obtenerValorOrden: (u: Usuario) => {
                        const num = Number(u.legajo);
                        return isNaN(num) ? u.legajo : num;
                      },
                      renderCelda: (u: Usuario) => u.legajo,
                    },
                    {
                      id: 'usuario',
                      cabecera: 'Nombre y Apellido',
                      direccionInicial: 'asc',
                      obtenerValorOrden: (u: Usuario) => u.nombre,
                      renderCelda: (u: Usuario) => {
                        const tipoAvatar = u.tipo === "Administrador" ? "administrador" : u.tipo === "Técnico" ? "tecnico" : "autorizado";
                        return (
                          <div className={estilos.celdaUsuario}>
                            <Avatar
                              initials={obtenerIniciales(u.nombre)}
                              title={u.nombre}
                              size={28}
                              tipo={tipoAvatar}
                              urlImagen={u.urlFoto}
                            />
                            <div className={estilos.infoUsuarioMovil}>
                              <span className={estilos.nombreUsuario}>
                                {u.nombre}
                                {u.tipo === "Técnico" && u.estaDisponible === false && (
                                  <span className={estilos.etiquetaNoDisponible}>
                                    (No disponible)
                                  </span>
                                )}
                              </span>
                              <span className={estilos.legajoSecundarioMovil}>
                                <Mail size={12} className={estilos.iconoSecundarioMovil} aria-hidden="true" />
                                <span className={estilos.textoSecundarioMovil}>{u.correo}</span>
                              </span>
                            </div>
                            <MoreVertical size={16} className={estilos.iconoChevronMovil} aria-hidden="true" />
                          </div>
                        );
                      }
                    },
                    {
                      id: 'correo',
                      cabecera: 'Correo electrónico',
                      etiquetaMovil: 'Correo',
                      direccionInicial: 'asc',
                      obtenerValorOrden: (u: Usuario) => u.correo,
                      renderCelda: (u: Usuario) => (
                        <div className={estilos.celdaConIcono}>
                          <Mail size={14} className={estilos.iconoCelda} />
                          <span>{u.correo}</span>
                        </div>
                      )
                    },
                    {
                      id: 'telefono',
                      cabecera: 'Teléfono',
                      direccionInicial: 'asc',
                      obtenerValorOrden: (u: Usuario) => u.telefono,
                      renderCelda: (u: Usuario) => (
                        <div className={estilos.celdaConIcono}>
                          <Phone size={14} className={estilos.iconoCelda} />
                          <span>{u.telefono || '-'}</span>
                        </div>
                      )
                    },
                    {
                      id: 'acciones',
                      cabecera: '',
                      ordenable: false,
                      alineacion: 'right',
                      esColumnaAcciones: true,
                      renderCelda: (u: Usuario) => {
                        const estaInhabilitado = u.activo === false;
                        const acciones: AccionCelda[] = [];
                        if (u.tipo === 'Técnico' || u.tipo === 'Usuario autorizado') {
                          acciones.push({
                            icono: BookOpenText,
                            onClick: () => setUsuarioFichaLaboral(u),
                            titulo: u.tipo === 'Técnico' ? "Ficha laboral" : "Ficha de usuario",
                          });
                        }
                        acciones.push({
                          icono: Pencil,
                          onClick: () => abrirModalEditar(u),
                          titulo: estaInhabilitado
                            ? "No se puede editar un usuario inhabilitado"
                            : "Editar",
                          deshabilitado: estaInhabilitado,
                        });
                        if (u.correo !== usuario?.email) {
                          if (estaInhabilitado) {
                            acciones.push({
                              icono: RotateCcw,
                              onClick: () => restaurarUsuario(u),
                              titulo: "Restaurar",
                              variante: 'restaurar',
                            });
                          } else {
                            acciones.push({
                              icono: Trash2,
                              onClick: () => abrirModalEliminar(u),
                              titulo: "Eliminar",
                            });
                          }
                        }
                        return (
                          <div className={estilos.celdaAcciones}>
                            {acciones.map((acc, idx) => {
                              const Icono = acc.icono;
                              return (
                                <BotonIconoFila key={idx} accion={acc}>
                                  <Icono size={14} />
                                </BotonIconoFila>
                              );
                            })}
                          </div>
                        );
                      }
                    }
                  ]).filter(Boolean) as any[]}
                  datos={usuariosFiltrados}
                  claveFila={(u) => u.id}
                  inhabilitado={(u) => u.activo === false}
                  claseFilaEspecial={(u) => (u.tipo === 'Técnico' && u.estaDisponible === false) ? estilos.filaNoDisponible : ''}
                />
              </ListaGenerica>
            </div>
          )}
        </div>
      </main>

      <FormularioUsuario
        estaAbierto={modalAbierto}
        alCerrar={() => setModalAbierto(false)}
        alGuardar={manejarGuardarUsuario}
        estaGuardando={estaGuardando}
        datosIniciales={datosFormularioIniciales}
        tipoPorDefecto={filtroRol === "Todos" || filtroRol === "Especialidades" ? undefined : filtroRol}
        usuariosExistentes={listaUsuarios}
      />

      <ModalConfirmacion
        estaAbierto={usuarioAEliminar !== null}
        titulo="Inhabilitar usuario"
        mensaje={`¿Estás seguro de que deseas inhabilitar al usuario "${usuarioAEliminar?.nombre || ""}"?`}
        textoConfirmar="Inhabilitar"
        textoCancelar="Cancelar"
        alConfirmar={confirmarEliminarUsuario}
        alCancelar={cerrarModalEliminar}
        estaCargando={estaEliminando}
        variante="peligro"
      />


      <ModalFichaLaboral
        estaAbierto={usuarioFichaLaboral !== null}
        alCerrar={() => setUsuarioFichaLaboral(null)}
        tipo={
          usuarioFichaLaboral?.tipo === 'Usuario autorizado'
            ? 'autorizado'
            : usuarioFichaLaboral?.tipo === 'Administrador'
              ? 'administrador'
              : 'tecnico'
        }
        usuario={usuarioFichaLaboral}
        alEditar={(u) => {
          const usr = u as Usuario;
          setUsuarioFichaLaboral(null);
          abrirModalEditar(usr);
        }}
        alInhabilitar={
          usuarioFichaLaboral?.correo !== usuario?.email
            ? (u) => {
              const usr = u as Usuario;
              setUsuarioFichaLaboral(null);
              abrirModalEliminar(usr);
            }
            : undefined
        }
        alRestaurar={(u) => {
          setUsuarioFichaLaboral(null);
          restaurarUsuario(u as Usuario);
        }}
        alNavegarAOR={alNavegarAOR}
        alNavegarATicket={
          alNavegarATicket ||
          ((ticketId: number) => {
            sessionStorage.setItem('prisma_ticket_abrir', String(ticketId));
            if (alCambiarSeccion) {
              alCambiarSeccion('tickets');
            } else {
              window.dispatchEvent(
                new CustomEvent('prisma:navegar', {
                  detail: { seccion: 'tickets', ticketId },
                })
              );
            }
            window.dispatchEvent(
              new CustomEvent('prisma:abrir-ticket', {
                detail: { ticketId },
              })
            );
          })
        }
      />

      <Modal
        estaAbierto={adminDetalle !== null}
        alCerrar={() => setAdminDetalle(null)}
        ariaLabelledby="titulo-detalle-admin"
        anchoMaximo="480px"
        cerrarAlClicFuera
      >
        {adminDetalle && (
          <div className={estilos.detalleAdminContenedor}>
            <div
              className={`${estilos.detalleAdminCabecera} ${
                adminDetalle.activo === false
                  ? estilos.detalleAdminCabeceraInactiva
                  : estilos.detalleAdminCabeceraActiva
              }`}
            >
              <div className={estilos.detalleAdminAvatarWrapper}>
                <Avatar
                  initials={obtenerIniciales(adminDetalle.nombre)}
                  title={adminDetalle.nombre}
                  size={44}
                  tipo="administrador"
                  urlImagen={adminDetalle.urlFoto}
                />
              </div>
              <div className={estilos.detalleAdminTitulos}>
                <div className={estilos.detalleAdminTipo}>
                  <Shield size={11} aria-hidden="true" />
                  <span>Administrador</span>
                </div>
                <h3 id="titulo-detalle-admin" className={estilos.detalleAdminNombre}>
                  {adminDetalle.nombre}
                </h3>
              </div>
              <div className={estilos.detalleAdminDerechaCabecera}>
                <button
                  type="button"
                  className={estilos.botonCerrarDetalleAdmin}
                  onClick={() => setAdminDetalle(null)}
                  aria-label="Cerrar detalle de administrador"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className={estilos.detalleAdminCuerpo}>
              <div className={estilos.detalleAdminMetaGrid}>
                <div className={estilos.detalleAdminItem}>
                  <div className={estilos.detalleAdminEtiqueta}>
                    <User size={11} strokeWidth={2} aria-hidden="true" />
                    <span>NOMBRE Y APELLIDO</span>
                  </div>
                  <div className={estilos.detalleAdminValor}>{adminDetalle.nombre}</div>
                </div>
                <div className={estilos.detalleAdminItem}>
                  <div className={estilos.detalleAdminEtiqueta}>
                    <Mail size={11} strokeWidth={2} aria-hidden="true" />
                    <span>CORREO ELECTRÓNICO</span>
                  </div>
                  <div className={estilos.detalleAdminValor}>
                    {adminDetalle.correo || "No registrado"}
                  </div>
                </div>
                <div className={estilos.detalleAdminItem}>
                  <div className={estilos.detalleAdminEtiqueta}>
                    <Phone size={11} strokeWidth={2} aria-hidden="true" />
                    <span>TELÉFONO</span>
                  </div>
                  <div className={estilos.detalleAdminValor}>
                    {adminDetalle.telefono || "No registrado"}
                  </div>
                </div>
              </div>
            </div>

            <div className={estilos.detalleAdminPie}>
              {adminDetalle.activo === false ? (
                adminDetalle.correo !== usuario?.email && (
                  <BotonAccion
                    texto="Restaurar administrador"
                    variante="confirmar"
                    icono={<RotateCcw size={15} />}
                    onClick={() => {
                      const adm = adminDetalle;
                      setAdminDetalle(null);
                      restaurarUsuario(adm);
                    }}
                  />
                )
              ) : (
                <>
                  {adminDetalle.correo !== usuario?.email && (
                    <BotonAccion
                      texto="Inhabilitar"
                      variante="peligro"
                      icono={<Trash2 size={15} />}
                      onClick={() => {
                        const adm = adminDetalle;
                        setAdminDetalle(null);
                        abrirModalEliminar(adm);
                      }}
                    />
                  )}
                  <BotonAccion
                    texto="Editar administrador"
                    variante="confirmar"
                    icono={<Pencil size={15} />}
                    onClick={() => {
                      const adm = adminDetalle;
                      setAdminDetalle(null);
                      abrirModalEditar(adm);
                    }}
                  />
                </>
              )}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};

export default VistaUsuarios;
