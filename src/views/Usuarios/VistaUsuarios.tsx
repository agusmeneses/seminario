import React, { useState, useEffect, useMemo, useCallback } from "react";
import { UserX } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { TarjetasMetricas } from "../../components/TarjetasMetricas";
import { BarraFiltros } from "../../components/BarraFiltros";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { FormularioUsuario } from "./FormularioUsuario";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { extraerTablaDeErrorFK } from "../../lib/utilsErrores";
import {
  AdminTabla,
  TecnicoTabla,
  UsuarioAutorizadoTabla,
  EmpresaTabla,
} from "../../types/database";
import {
  Usuario,
  RolUsuario,
  TipoFiltroRol,
  FormularioNuevoUsuario,
} from "../../types/usuario";
import estilos from "./VistaUsuarios.module.css";

const CUIT_EMPRESA_POR_DEFECTO = 20429945284;

export const VistaUsuarios: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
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
  const [modalAvisoAbierto, setModalAvisoAbierto] = useState(false);
  const [mensajeAviso, setMensajeAviso] = useState("");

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
        legajo: String(registro.ADM_LEG),
        nombre: registro.ADM_nya,
        tipo: "Administrador" as RolUsuario,
        correo: registro.ADM_correo,
        telefono: registro.ADM_telefono || "Sin telÃ©fono",
        cuitEmpresa: registro.EMP_CUIT,
      }));

      const tecnicosMapeados: Usuario[] = (
        (respuestaTecnicos.data as TecnicoTabla[]) || []
      ).map((registro) => ({
        id: `tecnico-${registro.TEC_LEG}-${registro.EMP_CUIT}`,
        legajo: String(registro.TEC_LEG),
        nombre: registro.TEC_nya,
        tipo: "Técnico" as RolUsuario,
        correo: registro.TEC_correo,
        telefono: registro.TEC_telefono || "Sin telÃ©fono",
        cuitEmpresa: registro.EMP_CUIT,
        estaDisponible: registro.TEC_estaDisponible,
      }));

      const autorizadosMapeados: Usuario[] = (
        (respuestaAutorizados.data as UsuarioAutorizadoTabla[]) || []
      ).map((registro) => ({
        id: `autorizado-${registro.USRAUT_LEG}-${registro.EMP_CUIT}`,
        legajo: String(registro.USRAUT_LEG),
        nombre: registro.USRAUT_nya,
        tipo: "Usuario autorizado" as RolUsuario,
        correo: registro.USRAUT_correo,
        telefono: registro.USRAUT_telefono || "Sin telÃ©fono",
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
      const busquedaNormalizada = terminoBusqueda.toLowerCase().trim();
      const coincideBusqueda =
        busquedaNormalizada === "" ||
        usuarioActual.nombre.toLowerCase().includes(busquedaNormalizada) ||
        usuarioActual.correo.toLowerCase().includes(busquedaNormalizada) ||
        usuarioActual.legajo.toLowerCase().includes(busquedaNormalizada) ||
        usuarioActual.telefono.toLowerCase().includes(busquedaNormalizada);

      return coincideRol && coincideBusqueda;
    });
  }, [listaUsuarios, filtroRol, terminoBusqueda]);

  const manejarGuardarUsuario = async (datos: FormularioNuevoUsuario) => {
    setEstaGuardando(true);
    try {
      const legajoNumerico = Number(datos.legajo);
      const cuitDestino = cuitEmpresaActual;

      if (usuarioEditando) {
        // EDICIÃ“N
        const legajoOriginalNum = Number(usuarioEditando.legajo);
        if (usuarioEditando.tipo !== datos.tipo) {
          // CambiÃ³ de rol: borrar del anterior e insertar en el nuevo
          const respBorrado =
            usuarioEditando.tipo === "Administrador"
              ? await supabaseCliente
                  .from("Admin")
                  .delete()
                  .eq("ADM_LEG", legajoOriginalNum)
              : usuarioEditando.tipo === "Técnico"
                ? await supabaseCliente
                    .from("Tecnico")
                    .delete()
                    .eq("TEC_LEG", legajoOriginalNum)
                : await supabaseCliente
                    .from("Usuario_Autorizado")
                    .delete()
                    .eq("USRAUT_LEG", legajoOriginalNum);
          if (respBorrado.error) throw new Error(respBorrado.error.message);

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
        } else {
          // Mismo rol: UPDATE
          if (datos.tipo === "Administrador") {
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
          } else if (datos.tipo === "Técnico") {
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
        }
      } else {
        // CREACIÃ“N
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
      }

      await cargarUsuariosDesdeSupabase();
      setModalAbierto(false);
      setUsuarioEditando(null);
      mostrarNotificacion(
        usuarioEditando ? "Usuario editado correctamente." : "Usuario agregado correctamente.",
        "exito"
      );
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : "Error al guardar.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  const manejarEliminarUsuario = async (usuarioAEliminar: Usuario) => {
    try {
      const legajoNumerico = Number(usuarioAEliminar.legajo);
      const resp =
        usuarioAEliminar.tipo === "Administrador"
          ? await supabaseCliente
              .from("Admin")
              .delete()
              .eq("ADM_LEG", legajoNumerico)
          : usuarioAEliminar.tipo === "Técnico"
            ? await supabaseCliente
                .from("Tecnico")
                .delete()
                .eq("TEC_LEG", legajoNumerico)
            : await supabaseCliente
                .from("Usuario_Autorizado")
                .delete()
                .eq("USRAUT_LEG", legajoNumerico);
      
      if (resp.error) {
        if (resp.error.code === '23503') {
           const tablaRelacionada = extraerTablaDeErrorFK(resp.error);
           setMensajeAviso(`No se puede eliminar este elemento porque está relacionado a otros en la tabla de ${tablaRelacionada}. Elimínelos primero para continuar.`);
           setModalAvisoAbierto(true);
           return;
        }
        throw new Error(resp.error.message);
      }
      setListaUsuarios((previos) =>
        previos.filter((u) => u.id !== usuarioAEliminar.id),
      );
      mostrarNotificacion("Usuario eliminado correctamente.", "exito");
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : "Error al eliminar.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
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
    { clave: "legajo", titulo: "Legajo" },
    {
      clave: "nombre",
      titulo: "Nombre y apellido",
      claseCelda: estilos.celdaNombre,
    },
    { clave: "tipo", titulo: "Tipo de usuario" },
    {
      clave: "correo",
      titulo: "Correo electrónico",
      claseCelda: estilos.celdaCorreo,
    },
    { clave: "telefono", titulo: "Teléfono" },
  ];

  if (filtroRol === "Técnico") {
    columnas.push({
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
    });
  } else if (filtroRol === "Usuario autorizado") {
    columnas.push({
      clave: "tickets",
      titulo: "Tickets",
      renderizar: () => 0,
    });
  }

  const datosFormularioIniciales: Partial<FormularioNuevoUsuario> | undefined =
    usuarioEditando
      ? {
          nombre: usuarioEditando.nombre,
          correo: usuarioEditando.correo,
          legajo: usuarioEditando.legajo,
          telefono:
            usuarioEditando.telefono !== "Sin telÃ©fono"
              ? usuarioEditando.telefono
              : "",
          tipo: usuarioEditando.tipo,
          // especialidadId se buscarÃ­a si fuera necesario, pero la estructura simplificada lo ignora por ahora
        }
      : undefined;

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera titulo="Usuarios" />
          <TarjetasMetricas metricas={metricasArray} />
          <BarraFiltros
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            filtroActivo={filtroRol}
            opcionesFiltro={["Administrador", "Técnico", "Usuario autorizado"]}
            alCambiarFiltro={(nuevoRol) =>
              setFiltroRol(nuevoRol as TipoFiltroRol)
            }
            placeholderBusqueda="Buscar usuarios..."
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
            alEliminar={manejarEliminarUsuario}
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
        estaAbierto={modalAvisoAbierto}
        titulo="No se puede eliminar"
        mensaje={mensajeAviso}
        alConfirmar={() => setModalAvisoAbierto(false)}
        alCancelar={() => setModalAvisoAbierto(false)}
        soloAviso={true}
        variante="advertencia"
      />
    </>
  );
};

export default VistaUsuarios;
