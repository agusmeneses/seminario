import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, Briefcase, Pencil, Trash2 } from "lucide-react";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioEspecialidad } from "./FormularioEspecialidad";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { ModalDetalleCatalogo } from "../../components/ModalDetalleCatalogo";
import { useEsMovil } from "../../hooks/useEsMovil";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";

import { EspecialidadTabla } from "../../types/database";
import { Especialidad, FormularioNuevaEspecialidad } from "../../types/especialidad";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import { MAPA_ICONOS_ESPECIALIDADES } from "../../utils/iconosEspecialidades";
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
import estilos from "./TabEspecialidades.module.css";

const formatearNombreEspecialidad = (especialidad: Especialidad): string => {
  const nombre = especialidad.nombre.trim();
  return nombre.length > 20 ? `${nombre.slice(0, 20).trimEnd()}...` : nombre;
};

const FilaEspecialidad = ({ 
  especialidad, 
  esMovil,
  alVerDetalle,
  alEditar, 
  alEliminar,
  alRestaurar
}: { 
  especialidad: Especialidad, 
  esMovil: boolean,
  alVerDetalle: (e: Especialidad) => void,
  alEditar: (e: Especialidad) => void,
  alEliminar: (e: Especialidad) => void,
  alRestaurar: (e: Especialidad) => void
}) => {
  const IconoComponente = especialidad.icono && MAPA_ICONOS_ESPECIALIDADES[especialidad.icono] ? MAPA_ICONOS_ESPECIALIDADES[especialidad.icono] : Briefcase;

  return (
    <FilaLista
      iconoLucide={IconoComponente}
      titulo={especialidad.nombre}
      subtitulo={especialidad.descripcion || "Sin descripción"}
      inhabilitado={especialidad.activo === false}
      onClick={esMovil ? () => alVerDetalle(especialidad) : undefined}
      acciones={esMovil ? [] : [
        {
          icono: Pencil,
          onClick: () => alEditar(especialidad),
          titulo: especialidad.activo === false
            ? "No se puede editar una especialidad inhabilitada"
            : "Editar",
          deshabilitado: especialidad.activo === false,
        },
        ...(especialidad.activo === false
          ? [{
              icono: RotateCcw,
              onClick: () => alRestaurar(especialidad),
              titulo: "Restaurar",
              variante: 'restaurar' as const,
            }]
          : [{ icono: Trash2, onClick: () => alEliminar(especialidad), titulo: "Eliminar" }])
      ]}
    />
  );
};

export const TabEspecialidades: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
  const esMovil = useEsMovil();

  const [listaEspecialidades, setListaEspecialidades] = useState<Especialidad[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [valoresFiltros, setValoresFiltros] = useState<ValoresFiltro>({
    ...filtrosIniciales,
  });
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);

  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  const [especialidadEditando, setEspecialidadEditando] = useState<Especialidad | null>(null);
  const [especialidadAEliminar, setEspecialidadAEliminar] = useState<Especialidad | null>(null);
  const [especialidadDetalleMovil, setEspecialidadDetalleMovil] = useState<Especialidad | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

  const cargarEspecialidadesDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [
        respuestaEspecialidades,
        respuestaTecnicos,
        respuestaEmpresasExternas,
      ] = await Promise.all([
        supabaseCliente
          .from("Especialidad")
          .select("*")
          .order("ESP_nombre", { ascending: true }),
        supabaseCliente
          .from("Especialidades_Tecnicos")
          .select("ESP_ID")
          .eq("ESPTEC_activo", true),
        supabaseCliente
          .from("Especialidades_EmpresaExterna")
          .select("ESP_ID")
          .eq("ESPEMPEX_activo", true),
      ]);

      if (respuestaEspecialidades.error) throw new Error(respuestaEspecialidades.error.message);
      if (respuestaTecnicos.error) throw new Error(respuestaTecnicos.error.message);
      if (respuestaEmpresasExternas.error) throw new Error(respuestaEmpresasExternas.error.message);

      const recuentoTecnicos: Record<string, number> = {};
      (respuestaTecnicos.data as { ESP_ID: number }[]).forEach((tec) => {
        const id = String(tec.ESP_ID);
        recuentoTecnicos[id] = (recuentoTecnicos[id] || 0) + 1;
      });

      const recuentoEmpresasExternas: Record<string, number> = {};
      (respuestaEmpresasExternas.data as { ESP_ID: number }[]).forEach((emp) => {
        const id = String(emp.ESP_ID);
        recuentoEmpresasExternas[id] = (recuentoEmpresasExternas[id] || 0) + 1;
      });

      const especialidadesMapeadas: Especialidad[] = (
        respuestaEspecialidades.data as EspecialidadTabla[]
      ).map((reg) => ({
        id: String(reg.ESP_ID),
        nombre: reg.ESP_nombre || "Sin nombre",
        descripcion: reg.ESP_descripcion || "Sin descripción",
        icono: reg.ESP_icono || undefined,
        cantidadTecnicos: recuentoTecnicos[String(reg.ESP_ID)] || 0,
        cantidadEmpresasExternas: recuentoEmpresasExternas[String(reg.ESP_ID)] || 0,
        activo: reg.ESP_activo,
      }));

      setListaEspecialidades(especialidadesMapeadas);
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : "Error inesperado";
      console.error(desc);
      setMensajeError(desc);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarEspecialidadesDesdeSupabase();
  }, [cargarEspecialidadesDesdeSupabase]);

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

  const especialidadesFiltradas = useMemo(() => {
    return listaEspecialidades.filter((esp) => {
      const coincideRegistroFiltro = coincideRegistro(esp.activo, valoresFiltros);
      const coincideTexto = coincideBusqueda([esp.nombre], terminoBusqueda);
      return coincideRegistroFiltro && coincideTexto;
    });
  }, [listaEspecialidades, terminoBusqueda, valoresFiltros]);

  const manejarGuardarEspecialidad = async (datos: FormularioNuevaEspecialidad) => {
    setEstaGuardando(true);
    try {
      if (especialidadEditando) {
        const { error } = await supabaseCliente
          .from("Especialidad")
          .update({
            ESP_nombre: datos.nombre.trim(),
            ESP_descripcion: datos.descripcion.trim() || null,
            ESP_icono: datos.icono || null,
          })
          .eq("ESP_ID", Number(especialidadEditando.id));

        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabaseCliente.from("Especialidad").insert([
          {
            ESP_nombre: datos.nombre.trim(),
            ESP_descripcion: datos.descripcion.trim() || null,
            ESP_icono: datos.icono || null,
          },
        ]);
        if (error) throw new Error(error.message);
      }

      await cargarEspecialidadesDesdeSupabase();
      setModalAbierto(false);
      setEspecialidadEditando(null);
      mostrarNotificacion(
        especialidadEditando ? "Se editó el elemento con éxito" : "Se agregó el elemento con éxito",
        "exito"
      );
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : "Error al guardar especialidad.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  const restaurarEspecialidad = async (especialidadRecuperar: Especialidad) => {
    try {
      const { error } = await supabaseCliente
        .from("Especialidad")
        .update({ ESP_activo: true })
        .eq("ESP_ID", Number(especialidadRecuperar.id));

      if (error) throw new Error(error.message);

      setListaEspecialidades((previas) =>
        previas.map((especialidad) =>
          especialidad.id === especialidadRecuperar.id
            ? { ...especialidad, activo: true }
            : especialidad,
        ),
      );

      mostrarNotificacion(
        `Se recuperó "${formatearNombreEspecialidad(especialidadRecuperar)}" con éxito`,
        "exito",
      );
    } catch (errorCapturado: unknown) {
      const desc = errorCapturado instanceof Error ? errorCapturado.message : "Error al recuperar la especialidad.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const confirmarEliminarEspecialidad = async () => {
    if (!especialidadAEliminar) return;

    const especialidadCopia = { ...especialidadAEliminar };
    setEstaEliminando(true);
    try {
      const [respTecnicos, respEmpresas] = await Promise.all([
        supabaseCliente
          .from("Especialidades_Tecnicos")
          .select("TEC_LEG", { count: "exact", head: true })
          .eq("ESP_ID", Number(especialidadCopia.id))
          .eq("ESPTEC_activo", true),
        supabaseCliente
          .from("Especialidades_EmpresaExterna")
          .select("EMPEX_CUIT", { count: "exact", head: true })
          .eq("ESP_ID", Number(especialidadCopia.id))
          .eq("ESPEMPEX_activo", true),
      ]);

      if (respTecnicos.error) throw new Error(respTecnicos.error.message);
      if (respEmpresas.error) throw new Error(respEmpresas.error.message);

      const totalRelaciones = (respTecnicos.count || 0) + (respEmpresas.count || 0);
      if (totalRelaciones > 0) {
        throw new Error("existen registros activos asociados.");
      }

      const { error } = await supabaseCliente
        .from("Especialidad")
        .update({ ESP_activo: false })
        .eq("ESP_ID", Number(especialidadCopia.id));

      if (error) throw new Error(error.message);

      setListaEspecialidades((previas) =>
        previas.map((especialidad) =>
          especialidad.id === especialidadCopia.id
            ? { ...especialidad, activo: false }
            : especialidad,
        ),
      );
      setEspecialidadAEliminar(null);
      mostrarNotificacion(
        `Se borró "${formatearNombreEspecialidad(especialidadCopia)}" con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarEspecialidad(especialidadCopia),
        },
      );
    } catch (err: unknown) {
      if (err instanceof Error) {
        mostrarNotificacion(`Error al inhabilitar: ${err.message}`, "error");
      }
      setEspecialidadAEliminar(null);
    } finally {
      setEstaEliminando(false);
    }
  };

  const abrirModalCrear = () => {
    setEspecialidadEditando(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (especialidad: Especialidad) => {
    setEspecialidadEditando(especialidad);
    setModalAbierto(true);
  };

  return (
    <>
      <div className={estilos.contenedorFiltrosYLista}>
        <BarraFiltros
          tooltipAgregar="Nueva especialidad"
          terminoBusqueda={terminoBusqueda}
          alCambiarBusqueda={setTerminoBusqueda}
          placeholderBusqueda="Buscar por nombre..."
          alHacerClicAgregar={abrirModalCrear}
          alHacerClicFiltrar={() => setModalFiltrosAbierto((prev) => !prev)}
          tooltipFiltrar="Filtrar especialidades"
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
          alReintentar={cargarEspecialidadesDesdeSupabase}
          estaVacio={especialidadesFiltradas.length === 0}
          mensajeVacio={terminoBusqueda ? "Ninguna especialidad coincide con tu búsqueda" : "No hay especialidades registradas"}
          iconoVacio={<Briefcase size={32} />}
        >
          {especialidadesFiltradas.map((especialidad) => (
            <FilaEspecialidad
              key={especialidad.id}
              especialidad={especialidad}
              esMovil={esMovil}
              alVerDetalle={(e) => setEspecialidadDetalleMovil(e)}
              alEditar={abrirModalEditar}
              alEliminar={(e) => setEspecialidadAEliminar(e)}
              alRestaurar={restaurarEspecialidad}
            />
          ))}
        </ListaGenerica>
      </div>

      <FormularioEspecialidad
        estaAbierto={modalAbierto}
        alCerrar={() => setModalAbierto(false)}
        alGuardar={manejarGuardarEspecialidad}
        estaGuardando={estaGuardando}
        datosIniciales={
          especialidadEditando
            ? {
                nombre: especialidadEditando.nombre,
                descripcion: especialidadEditando.descripcion,
                icono: especialidadEditando.icono,
              }
            : undefined
        }
        especialidadesExistentes={listaEspecialidades}
        especialidadIdActual={especialidadEditando?.id}
      />

      <ModalConfirmacion
        estaAbierto={especialidadAEliminar !== null}
        alCancelar={() => setEspecialidadAEliminar(null)}
        alConfirmar={confirmarEliminarEspecialidad}
        titulo="Confirmar Inhabilitación"
        mensaje={`¿Estás seguro de que deseas inhabilitar la especialidad "${especialidadAEliminar?.nombre}"?`}
        textoConfirmar="Inhabilitar"
        variante="peligro"
        estaCargando={estaEliminando}
      />

      {especialidadDetalleMovil && (
        <ModalDetalleCatalogo
          estaAbierto={true}
          alCerrar={() => setEspecialidadDetalleMovil(null)}
          numeroId={especialidadDetalleMovil.id}
          etiquetaNumero="ESP. N.º"
          titulo={especialidadDetalleMovil.nombre}
          etiquetaTipo="ESPECIALIDAD"
          Icono={
            especialidadDetalleMovil.icono && MAPA_ICONOS_ESPECIALIDADES[especialidadDetalleMovil.icono]
              ? MAPA_ICONOS_ESPECIALIDADES[especialidadDetalleMovil.icono]
              : Briefcase
          }
          inhabilitado={especialidadDetalleMovil.activo === false}
          descripcion={especialidadDetalleMovil.descripcion}
          alEditar={() => {
            const e = especialidadDetalleMovil;
            setEspecialidadDetalleMovil(null);
            abrirModalEditar(e);
          }}
          tituloEditar={especialidadDetalleMovil.activo === false ? "No se puede editar una especialidad inhabilitada" : "Editar"}
          alEliminar={() => {
            const e = especialidadDetalleMovil;
            setEspecialidadDetalleMovil(null);
            setEspecialidadAEliminar(e);
          }}
          alRestaurar={() => {
            const e = especialidadDetalleMovil;
            setEspecialidadDetalleMovil(null);
            restaurarEspecialidad(e);
          }}
        />
      )}

    </>
  );
};
