import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, Layers, Monitor, Pencil, Trash2, Laptop, Server, Printer, Smartphone, HardDrive, Cpu, Database, Shield, Wifi, Router, Radio, Mouse, Keyboard, Tablet, LucideIcon } from "lucide-react";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioTipoEquipo } from "./FormularioTipoEquipo";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { ModalDetalleCatalogo } from "../../components/ModalDetalleCatalogo";
import { useEsMovil } from "../../hooks/useEsMovil";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";

import { TipoEquipoTabla } from "../../types/database";
import { TipoEquipo, FormularioNuevoTipoEquipo } from "../../types/tipoEquipo";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import { ListaGenerica, FilaLista } from "../../components/Listado";
import { ModalFiltros } from "../../components/ModalFiltros";
import {
  GrupoFiltro,
  ValoresFiltro,
  GRUPO_REGISTRO,
  opcionesRegistro,
  filtrosIniciales,
  coincideRegistro,
  contarFiltros,
} from "../../lib/utilsFiltros";

export const ICONOS_DISPONIBLES = [
  "Monitor", "Laptop", "Server", "Printer", "Smartphone", "Tablet", "HardDrive", "Cpu", "Database", "Shield", "Wifi", "Router", "Radio", "Mouse", "Keyboard"
];

export const MAPA_ICONOS: Record<string, LucideIcon> = {
  Layers, Monitor, Laptop, Server, Printer, Smartphone, Tablet, HardDrive, Cpu, Database, Shield, Wifi, Router, Radio, Mouse, Keyboard
};

const formatearNombreTipoEquipo = (tipoEquipo: TipoEquipo): string => {
  const nombre = tipoEquipo.nombre.trim();
  return nombre.length > 20 ? `${nombre.slice(0, 20).trimEnd()}...` : nombre;
};

const FilaTipoEquipo = ({ 
  tipo, 
  esMovil,
  alVerDetalle,
  alEditar, 
  alEliminar,
  alRestaurar
}: { 
  tipo: TipoEquipo, 
  esMovil: boolean,
  alVerDetalle: (t: TipoEquipo) => void,
  alEditar: (t: TipoEquipo) => void,
  alEliminar: (t: TipoEquipo) => void,
  alRestaurar: (t: TipoEquipo) => void
}) => {
  const IconoComponente = tipo.icono && MAPA_ICONOS[tipo.icono] ? MAPA_ICONOS[tipo.icono] : Layers;

  return (
    <FilaLista
      iconoLucide={IconoComponente}
      titulo={tipo.nombre}
      subtitulo={tipo.descripcion}
      inhabilitado={tipo.activo === false}
      onClick={esMovil ? () => alVerDetalle(tipo) : undefined}
      acciones={esMovil ? [] : [
        {
          icono: Pencil,
          onClick: () => alEditar(tipo),
          titulo: tipo.activo === false
            ? "No se puede editar un tipo de equipo inhabilitado"
            : "Editar",
          deshabilitado: tipo.activo === false,
        },
        ...(tipo.activo === false
          ? [{
              icono: RotateCcw,
              onClick: () => alRestaurar(tipo),
              titulo: "Restaurar",
              variante: 'restaurar' as const,
            }]
          : [{ icono: Trash2, onClick: () => alEliminar(tipo), titulo: "Eliminar" }])
      ]}
    />
  );
};

export const TabTipos: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
  const esMovil = useEsMovil();

  const [listaTiposEquipo, setListaTiposEquipo] = useState<TipoEquipo[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [valoresFiltros, setValoresFiltros] = useState<ValoresFiltro>({
    ...filtrosIniciales,
  });
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);

  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  const [tipoEquipoEditando, setTipoEquipoEditando] =
    useState<TipoEquipo | null>(null);

  const [tipoEquipoAEliminar, setTipoEquipoAEliminar] = useState<TipoEquipo | null>(null);
  const [tipoDetalleMovil, setTipoDetalleMovil] = useState<TipoEquipo | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

  // Datos pendientes cuando se intenta renombrar un tipo con equipos asociados
  const [datosPendientesRenombre, setDatosPendientesRenombre] =
    useState<FormularioNuevoTipoEquipo | null>(null);


  const cargarTiposEquipoDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [respuestaTipos, respuestaEquipos] = await Promise.all([
        supabaseCliente
          .from("Tipo_Equipo")
          .select("*")
          .order("TEQ_nombre", { ascending: true }),
        supabaseCliente.from("Equipo").select("TEQ_ID")
      ]);

      if (respuestaTipos.error) {
        throw new Error(respuestaTipos.error.message);
      }

      const conteoEquipos: Record<number, number> = {};
      if (respuestaEquipos.data) {
        respuestaEquipos.data.forEach((eq: any) => {
          if (eq.TEQ_ID) {
            conteoEquipos[eq.TEQ_ID] = (conteoEquipos[eq.TEQ_ID] || 0) + 1;
          }
        });
      }

      const registrosMapeados: TipoEquipo[] = (
        (respuestaTipos.data as TipoEquipoTabla[]) || []
      ).map((registro) => ({
        id: Number(registro.TEQ_ID),
        nombre: registro.TEQ_nombre,
        descripcion: registro.TEQ_descripcion || "Sin descripción",
        cantidadEquipos: conteoEquipos[Number(registro.TEQ_ID)] || 0,
        icono: registro.TEQ_icono || undefined,
        activo: registro.TEQ_activo,
      }));

      setListaTiposEquipo(registrosMapeados);
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : "Error inesperado";
      console.error(desc);
      setMensajeError(desc);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarTiposEquipoDesdeSupabase();
  }, [cargarTiposEquipoDesdeSupabase]);

  const gruposFiltros = useMemo<GrupoFiltro[]>(
    () => [
      {
        id: GRUPO_REGISTRO,
        etiqueta: "Registro",
        tipo: "chips",
        opciones: opcionesRegistro,
      },
    ],
    [],
  );

  const tiposEquipoFiltrados = useMemo(() => {
    return listaTiposEquipo.filter((item) => {
      const coincideRegistroFiltro = coincideRegistro(item.activo, valoresFiltros);
      const coincideTexto = coincideBusqueda([item.nombre], terminoBusqueda);
      return coincideRegistroFiltro && coincideTexto;
    });
  }, [listaTiposEquipo, terminoBusqueda, valoresFiltros]);

  const ejecutarGuardadoTipoEquipo = async (datos: FormularioNuevoTipoEquipo) => {
    setEstaGuardando(true);
    try {
      if (tipoEquipoEditando) {
        // UPDATE
        const { error } = await supabaseCliente
          .from("Tipo_Equipo")
          .update({
            TEQ_nombre: datos.nombre.trim(),
            TEQ_descripcion: datos.descripcion.trim() || null,
            TEQ_icono: datos.icono || null,
          })
          .eq("TEQ_ID", Number(tipoEquipoEditando.id));

        if (error) throw new Error(error.message);
      } else {
        // INSERT
        const { error } = await supabaseCliente.from("Tipo_Equipo").insert([
          {
            TEQ_nombre: datos.nombre.trim(),
            TEQ_descripcion: datos.descripcion.trim() || null,
            TEQ_icono: datos.icono || null,
          },
        ]);
        if (error) throw new Error(error.message);
      }

      await cargarTiposEquipoDesdeSupabase();
      setModalAbierto(false);
      setTipoEquipoEditando(null);
      setDatosPendientesRenombre(null);
      mostrarNotificacion(
        tipoEquipoEditando
          ? "Se editó el elemento con éxito"
          : "Se agregó el elemento con éxito",
        "exito",
      );
    } catch (err: unknown) {
      const desc =
        err instanceof Error ? err.message : "Error al guardar tipo de equipo.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  const manejarGuardarTipoEquipo = async (datos: FormularioNuevoTipoEquipo) => {
    // Criterio de aceptación: si se cambia el nombre de un tipo con equipos
    // asociados, mostrar un mensaje de alerta antes de guardar
    if (tipoEquipoEditando) {
      const nombreOriginal = tipoEquipoEditando.nombre.trim().toLowerCase();
      const nombreNuevo = datos.nombre.trim().toLowerCase();
      const cambioNombre = nombreOriginal !== nombreNuevo;
      const cantidadAsociada = tipoEquipoEditando.cantidadEquipos || 0;

      if (cambioNombre && cantidadAsociada > 0) {
        setDatosPendientesRenombre(datos);
        return;
      }
    }

    await ejecutarGuardadoTipoEquipo(datos);
  };

  const cancelarRenombreTipoEquipo = () => {
    if (estaGuardando) return;
    setDatosPendientesRenombre(null);
  };

  const confirmarRenombreTipoEquipo = async () => {
    if (!datosPendientesRenombre) return;
    await ejecutarGuardadoTipoEquipo(datosPendientesRenombre);
  };

  const restaurarTipoEquipo = async (tipoEquipoRecuperar: TipoEquipo) => {
    try {
      const { error } = await supabaseCliente
        .from("Tipo_Equipo")
        .update({ TEQ_activo: true })
        .eq("TEQ_ID", tipoEquipoRecuperar.id);

      if (error) throw new Error(error.message);

      setListaTiposEquipo((previos) =>
        previos.map((tipoEquipo) =>
          tipoEquipo.id === tipoEquipoRecuperar.id
            ? { ...tipoEquipo, activo: true }
            : tipoEquipo,
        ),
      );

      mostrarNotificacion(
        `Se recuperó "${formatearNombreTipoEquipo(tipoEquipoRecuperar)}" con éxito`,
        "exito",
      );
    } catch (errorCapturado: unknown) {
      const desc = errorCapturado instanceof Error
        ? errorCapturado.message
        : "Error al recuperar el tipo de equipo.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const cerrarModalEliminar = () => {
    if (estaEliminando) return;
    setTipoEquipoAEliminar(null);
  };

  const confirmarEliminarTipoEquipo = async () => {
    if (!tipoEquipoAEliminar) return;

    const tipoEquipoCopia = { ...tipoEquipoAEliminar };
    setEstaEliminando(true);
    try {
      const { count, error: errorVerificacion } = await supabaseCliente
        .from("Equipo")
        .select("EQP_ID", { count: "exact", head: true })
        .eq("TEQ_ID", tipoEquipoCopia.id)
        .eq("EQP_activo", true);

      if (errorVerificacion) throw new Error(errorVerificacion.message);
      if (count && count > 0) {
        throw new Error("existen registros activos asociados.");
      }

      const { data, error } = await supabaseCliente
        .from("Tipo_Equipo")
        .update({ TEQ_activo: false })
        .eq("TEQ_ID", Number(tipoEquipoCopia.id))
        .select();

      if (error) {
        throw new Error(error.message);
      }

      if (!data || data.length === 0) {
        throw new Error(
          "Supabase no permitió la inhabilitación (verifica RLS o FKs).",
        );
      }

      setListaTiposEquipo((previos) =>
        previos.map((tipoEquipo) =>
          tipoEquipo.id === tipoEquipoCopia.id
            ? { ...tipoEquipo, activo: false }
            : tipoEquipo,
        ),
      );
      setTipoEquipoAEliminar(null);
      mostrarNotificacion(
        `Se borró "${formatearNombreTipoEquipo(tipoEquipoCopia)}" con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarTipoEquipo(tipoEquipoCopia),
        },
      );
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : "Error al inhabilitar.";
      console.error(desc);
      mostrarNotificacion(`Error al inhabilitar: ${desc}`, "error");
      setTipoEquipoAEliminar(null);
    } finally {
      setEstaEliminando(false);
    }
  };

  const abrirModalCrear = () => {
    setTipoEquipoEditando(null);
    setDatosPendientesRenombre(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (tipoEquipo: TipoEquipo) => {
    setTipoEquipoEditando(tipoEquipo);
    setDatosPendientesRenombre(null);
    setModalAbierto(true);
  };

  const cerrarModalFormulario = () => {
    if (estaGuardando) return;
    setModalAbierto(false);
    setTipoEquipoEditando(null);
    setDatosPendientesRenombre(null);
  };


  const datosFormularioIniciales = useMemo<Partial<FormularioNuevoTipoEquipo> | undefined>(() => {
    return tipoEquipoEditando
      ? {
          nombre: tipoEquipoEditando.nombre,
          descripcion:
            tipoEquipoEditando.descripcion !== "Sin descripción"
              ? tipoEquipoEditando.descripcion
              : "",
          icono: tipoEquipoEditando.icono
        }
      : undefined;
  }, [tipoEquipoEditando]);

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>
        <BarraFiltros
          tooltipAgregar="Nuevo tipo de equipo"
          terminoBusqueda={terminoBusqueda}
          alCambiarBusqueda={setTerminoBusqueda}
          placeholderBusqueda="Buscar por nombre..."
          alHacerClicAgregar={abrirModalCrear}
          alHacerClicFiltrar={() => setModalFiltrosAbierto((prev) => !prev)}
          tooltipFiltrar="Filtrar tipos de equipo"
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
          alReintentar={cargarTiposEquipoDesdeSupabase}
          estaVacio={tiposEquipoFiltrados.length === 0}
          mensajeVacio={terminoBusqueda ? "Ningún tipo coincide con tu búsqueda" : "No hay tipos de equipo registrados"}
          iconoVacio={<Layers size={32} />}
        >
          {tiposEquipoFiltrados.map((tipo) => (
            <FilaTipoEquipo
              key={tipo.id}
              tipo={tipo}
              esMovil={esMovil}
              alVerDetalle={(t) => setTipoDetalleMovil(t)}
              alEditar={abrirModalEditar}
              alEliminar={(t) => setTipoEquipoAEliminar(t)}
              alRestaurar={restaurarTipoEquipo}
            />
          ))}
        </ListaGenerica>
      </div>

      <FormularioTipoEquipo
        estaAbierto={modalAbierto}
        alCerrar={cerrarModalFormulario}
        alGuardar={manejarGuardarTipoEquipo}
        estaGuardando={estaGuardando}
        datosIniciales={datosFormularioIniciales}
        tiposEquipoExistentes={listaTiposEquipo}
        tipoEquipoIdActual={tipoEquipoEditando?.id}
      />

      <ModalConfirmacion
        estaAbierto={datosPendientesRenombre !== null}
        titulo="Confirmar cambio de nombre"
        mensaje={`El tipo de equipo "${tipoEquipoEditando?.nombre || ""}" tiene ${tipoEquipoEditando?.cantidadEquipos || 0} equipo(s) asociado(s). Si cambias el nombre se reflejará en esos equipos. ¿Deseas continuar?`}
        textoConfirmar="Guardar cambios"
        textoCancelar="Cancelar"
        alConfirmar={confirmarRenombreTipoEquipo}
        alCancelar={cancelarRenombreTipoEquipo}
        estaCargando={estaGuardando}
        variante="advertencia"
      />

      <ModalConfirmacion
        estaAbierto={tipoEquipoAEliminar !== null}
        titulo="Inhabilitar tipo de equipo"
        mensaje={`¿Estás seguro de que deseas inhabilitar el tipo de equipo "${tipoEquipoAEliminar?.nombre || ""}"?`}
        textoConfirmar="Inhabilitar"
        textoCancelar="Cancelar"
        alConfirmar={confirmarEliminarTipoEquipo}
        alCancelar={cerrarModalEliminar}
        estaCargando={estaEliminando}
        variante="peligro"
      />

      {tipoDetalleMovil && (
        <ModalDetalleCatalogo
          estaAbierto={true}
          alCerrar={() => setTipoDetalleMovil(null)}
          numeroId={tipoDetalleMovil.id}
          etiquetaNumero="TIPO N.º"
          titulo={tipoDetalleMovil.nombre}
          etiquetaTipo="TIPO DE EQUIPO"
          Icono={tipoDetalleMovil.icono && MAPA_ICONOS[tipoDetalleMovil.icono] ? MAPA_ICONOS[tipoDetalleMovil.icono] : Layers}
          inhabilitado={tipoDetalleMovil.activo === false}
          descripcion={tipoDetalleMovil.descripcion}
          alEditar={() => {
            const t = tipoDetalleMovil;
            setTipoDetalleMovil(null);
            abrirModalEditar(t);
          }}
          tituloEditar={tipoDetalleMovil.activo === false ? "No se puede editar un tipo de equipo inhabilitado" : "Editar"}
          alEliminar={() => {
            const t = tipoDetalleMovil;
            setTipoDetalleMovil(null);
            setTipoEquipoAEliminar(t);
          }}
          alRestaurar={() => {
            const t = tipoDetalleMovil;
            setTipoDetalleMovil(null);
            restaurarTipoEquipo(t);
          }}
        />
      )}

    </>
  );
};

export default TabTipos;
