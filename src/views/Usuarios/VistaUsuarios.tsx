import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, UserX } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { TarjetasMetricas } from "../../components/TarjetasMetricas";
import { BarraFiltros } from "../../components/BarraFiltros";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { FormularioUsuario } from "./FormularioUsuario";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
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
import estilos from "./VistaUsuarios.module.css";

const CUIT_EMPRESA_POR_DEFECTO = 20429945284;

const formatearNombreUsuario = (usuario: Usuario): string => {
  const nombre = usuario.nombre.trim();
  return nombre.length > 10 ? `${nombre.slice(0, 10).trimEnd()}...` : nombre;
};

export const VistaUsuarios: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
  const { usuario } = useAutenticacion();
  const [listaUsuarios, setListaUsuarios] = useState<Usuario[]>([]);
  const [cuitEmpresaActual, setCuitEmpresaActual] = useState<number>(
    CUIT_EMPRESA_POR_DEFECTO,
  );

  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");
  const [filtroRol, setFiltroRol] = useState<TipoFiltroRol>("Administrador");

  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [usuarioEditando, setUsuarioEditando] = useState<Usuario | null>(null);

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
        supabaseCliente.from("Admin").select("*").eq("ADM_activo", true).order("ADM_LEG", { ascending: true }),
        supabaseCliente.from("Tecnico").select("*").eq("TEC_activo", true).order("TEC_LEG", { ascending: true }),
        supabaseCliente.from("Usuario_Autorizado").select("*").eq("USAUT_activo", true).order("USRAUT_LEG", { ascending: true }),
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
        legajo: String(registro.ADM_LEG),
        nombre: registro.ADM_nya,
        tipo: "Administrador" as RolUsuario,
        correo: registro.ADM_correo,
        telefono: registro.ADM_telefono || "Sin teléfono",
        cuitEmpresa: registro.EMP_CUIT,
      }));

      const respuestaEspecialidadesTecnicos = await supabaseCliente
        .from("Especialidades_Tecnicos")
        .select(`
          TEC_LEG,
          ESP_ID,
          Especialidad ( ESP_nombre )
        `)
        .eq("ESPTEC_activo", true);

      const especialidadesPorTecnico: Record<number, string[]> = {};
      const especialidadesIdsPorTecnico: Record<number, string[]> = {};
      if (respuestaEspecialidadesTecnicos.data) {
        respuestaEspecialidadesTecnicos.data.forEach((registro: any) => {
          const legajo = registro.TEC_LEG;
          const nombreEspecialidad = registro.Especialidad?.ESP_nombre;
          if (nombreEspecialidad) {
            if (!especialidadesPorTecnico[legajo]) {
              especialidadesPorTecnico[legajo] = [];
            }
            if (!especialidadesIdsPorTecnico[legajo]) {
              especialidadesIdsPorTecnico[legajo] = [];
            }
            especialidadesPorTecnico[legajo].push(nombreEspecialidad);
            especialidadesIdsPorTecnico[legajo].push(String(registro.ESP_ID));
          }
        });
      }

      const tecnicosMapeados: Usuario[] = (
        (respuestaTecnicos.data as TecnicoTabla[]) || []
      ).map((registro) => ({
        id: `tecnico-${registro.TEC_LEG}-${registro.EMP_CUIT}`,
        legajo: String(registro.TEC_LEG),
        nombre: registro.TEC_nya,
        tipo: "Técnico" as RolUsuario,
        correo: registro.TEC_correo,
        telefono: registro.TEC_telefono || "Sin teléfono",
        cuitEmpresa: registro.EMP_CUIT,
        estaDisponible: registro.TEC_estaDisponible,
        especialidades: especialidadesPorTecnico[registro.TEC_LEG] || [],
        especialidadesIds: especialidadesIdsPorTecnico[registro.TEC_LEG] || [],
      }));

      const autorizadosMapeados: Usuario[] = (
        (respuestaAutorizados.data as UsuarioAutorizadoTabla[]) || []
      ).map((registro) => ({
        id: `autorizado-${registro.USRAUT_LEG}-${registro.EMP_CUIT}`,
        legajo: String(registro.USRAUT_LEG),
        nombre: registro.USRAUT_nya,
        tipo: "Usuario autorizado" as RolUsuario,
        correo: registro.USRAUT_correo,
        telefono: registro.USRAUT_telefono || "Sin teléfono",
        cuitEmpresa: registro.EMP_CUIT,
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

  const metricasArray = useMemo(() => {
    const administradores = listaUsuarios.filter(
      (u) => u.tipo === "Administrador",
    ).length;
    const tecnicos = listaUsuarios.filter((u) => u.tipo === "Técnico").length;
    const autorizados = listaUsuarios.filter(
      (u) => u.tipo === "Usuario autorizado",
    ).length;

    return [
      {
        id: "totales",
        valor: listaUsuarios.length,
        titulo: "Usuarios totales",
      },
      {
        id: "administradores",
        valor: administradores,
        titulo: "Administradores",
      },
      { id: "tecnicos", valor: tecnicos, titulo: "Técnicos" },
      { id: "autorizados", valor: autorizados, titulo: "Usuarios autorizados" },
    ];
  }, [listaUsuarios]);

  const usuariosFiltrados = useMemo(() => {
    return listaUsuarios.filter((usuarioActual) => {
      const coincideRol = usuarioActual.tipo === filtroRol;
      const coincideTexto = coincideBusqueda(
        [usuarioActual.legajo, usuarioActual.nombre],
        terminoBusqueda
      );

      return coincideRol && coincideTexto;
    });
  }, [listaUsuarios, filtroRol, terminoBusqueda]);

  const manejarGuardarUsuario = async (datos: FormularioNuevoUsuario) => {
    setEstaGuardando(true);
    try {
      const legajoNumerico = Number(datos.legajo);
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
            })
            .eq("TEC_LEG", legajoOriginalNum);
          if (resp.error) throw new Error(resp.error.message);

          const especialidadesOriginales = usuarioEditando.especialidadesIds || [];
          const especialidadesNuevas = datos.especialidadesIds || [];

          // Compare arrays to see if they changed
          const arrayEquals = (a: string[], b: string[]) => a.length === b.length && a.every((v) => b.includes(v));
          
          if (!arrayEquals(especialidadesOriginales, especialidadesNuevas)) {
             await supabaseCliente
                .from("Especialidades_Tecnicos")
                .update({ ESPTEC_activo: false })
                .eq("TEC_LEG", legajoOriginalNum);
             
             if (especialidadesNuevas.length > 0) {
               const inserciones = especialidadesNuevas.map(idEsp => ({
                 TEC_LEG: legajoOriginalNum,
                 EMP_CUIT: cuitDestino,
                 ESP_ID: Number(idEsp),
                 ESPTEC_activo: true,
               }));
               await supabaseCliente
                  .from("Especialidades_Tecnicos")
                  .insert(inserciones);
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

      setListaUsuarios((previos) => {
        if (previos.some((usuario) => usuario.id === usuarioRecuperar.id)) {
          return previos;
        }
        return [...previos, usuarioRecuperar];
      });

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
        previos.filter((u) => u.id !== usuarioCopia.id),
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

  const columnas: ColumnaTabla<Usuario>[] = [
    { clave: "legajo", titulo: "Legajo", ancho: "80px" },
    {
      clave: "nombre",
      titulo: "Nombre y apellido",
      claseCelda: estilos.celdaNombre,
    },
    {
      clave: "correo",
      titulo: "Correo electrónico",
      claseCelda: estilos.celdaCorreo,
    },
    { clave: "telefono", titulo: "Teléfono" },
  ];

  if (filtroRol === "Técnico") {
    columnas.push(
      {
        clave: "especialidades",
        titulo: "Especialidad",
        renderizar: (fila) => fila.especialidades?.join(", ") || "Sin especialidad",
      },
      {
        clave: "estaDisponible",
        titulo: "Disponible",
        renderizar: (fila) => {
          const texto = fila.estaDisponible ? "Disponible" : "No disponible";
          return (
            <span
              className={fila.estaDisponible ? "" : estilos.textoNoDisponible}
            >
              {texto}
            </span>
          );
        },
      }
    );
  } else if (filtroRol === "Usuario autorizado") {
    columnas.push({
      clave: "tickets",
      titulo: "Tickets",
      renderizar: () => 0,
    });
  }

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
        }
      : undefined;
  }, [usuarioEditando]);

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera titulo="Usuarios" />
          <TarjetasMetricas metricas={metricasArray} />
          <BarraFiltros
            tooltipAgregar="Agregar nuevo usuario"
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            filtroActivo={filtroRol}
            opcionesFiltro={["Administrador", "Técnico", "Usuario autorizado"]}
            alCambiarFiltro={(nuevoRol) =>
              setFiltroRol(nuevoRol as TipoFiltroRol)
            }
            placeholderBusqueda="Buscar por ID, nombre o apellido..."
            alHacerClicAgregar={abrirModalCrear}
          />
          <Tabla
            filas={usuariosFiltrados}
            obtenerIdFila={(u) => u.id}
            columnas={columnas}
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={cargarUsuariosDesdeSupabase}
            alEditar={abrirModalEditar}
            alEliminar={abrirModalEliminar}
            deshabilitarEliminar={(fila) => fila.correo === usuario?.email}
            textoVacio="No se encontraron usuarios"
            subtextoVacio="Intenta cambiar los filtros o agrega un usuario nuevo."
            iconoVacio={<UserX size={32} />}
          />
        </div>
      </main>

      <FormularioUsuario
        estaAbierto={modalAbierto}
        alCerrar={() => setModalAbierto(false)}
        alGuardar={manejarGuardarUsuario}
        estaGuardando={estaGuardando}
        datosIniciales={datosFormularioIniciales}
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
    </>
  );
};

export default VistaUsuarios;
