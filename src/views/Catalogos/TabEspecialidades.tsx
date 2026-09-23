import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, Briefcase, Pencil, Trash2 } from "lucide-react";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioEspecialidad } from "./FormularioEspecialidad";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { CuboAnimado } from "../../components/CuboAnimado";
import { supabaseCliente } from "../../lib/supabaseCliente";

import { EspecialidadTabla } from "../../types/database";
import { Especialidad, FormularioNuevaEspecialidad } from "../../types/usuario";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import { MAPA_ICONOS_ESPECIALIDADES } from "../../utils/iconosEspecialidades";
import estilos from "./ListaCatalogos.module.css";

const formatearNombreEspecialidad = (especialidad: Especialidad): string => {
  const nombre = especialidad.nombre.trim();
  return nombre.length > 10 ? `${nombre.slice(0, 10).trimEnd()}...` : nombre;
};

const FilaEspecialidad = ({ 
  especialidad, 
  alEditar, 
  alEliminar 
}: { 
  especialidad: Especialidad, 
  alEditar: (e: Especialidad) => void,
  alEliminar: (e: Especialidad) => void 
}) => {
  const IconoComponente = especialidad.icono && MAPA_ICONOS_ESPECIALIDADES[especialidad.icono] ? MAPA_ICONOS_ESPECIALIDADES[especialidad.icono] : Briefcase;

  return (
    <div className={estilos.filaContenedor}>
      <div className={estilos.iconoContenedor}>
        <IconoComponente size={15} />
      </div>
      
      <div className={estilos.datosPrincipales}>
        <div className={estilos.tituloFila}>
          <h3 className={estilos.nombreFila}>{especialidad.nombre}</h3>
        </div>
        <div className={estilos.descripcionExpandida}>
          <span className={estilos.textoDescripcion}>
            {especialidad.descripcion || "Sin descripción"}
          </span>
        </div>
      </div>

      <div className={estilos.accionesFila}>
        <button className={estilos.botonAccion} onClick={() => alEditar(especialidad)}><Pencil size={13} /></button>
        <button className={estilos.botonAccion} onClick={() => alEliminar(especialidad)}><Trash2 size={13} /></button>
      </div>
    </div>
  );
};

export const TabEspecialidades: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();

  const [listaEspecialidades, setListaEspecialidades] = useState<Especialidad[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  const [especialidadEditando, setEspecialidadEditando] = useState<Especialidad | null>(null);
  const [especialidadAEliminar, setEspecialidadAEliminar] = useState<Especialidad | null>(null);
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
          .eq("ESP_activo", true)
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

  const especialidadesFiltradas = useMemo(() => {
    return listaEspecialidades.filter((esp) =>
      coincideBusqueda([esp.nombre, esp.descripcion], terminoBusqueda)
    );
  }, [listaEspecialidades, terminoBusqueda]);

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

      setListaEspecialidades((previas) => {
        if (previas.some((especialidad) => especialidad.id === especialidadRecuperar.id)) {
          return previas;
        }
        return [...previas, especialidadRecuperar].sort((a, b) => Number(a.id) - Number(b.id));
      });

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
        throw new Error("No se puede inhabilitar porque el elemento está relacionado a otros elementos activos.");
      }

      const { error } = await supabaseCliente
        .from("Especialidad")
        .update({ ESP_activo: false })
        .eq("ESP_ID", Number(especialidadCopia.id));

      if (error) throw new Error(error.message);

      setListaEspecialidades((previas) =>
        previas.filter((especialidad) => especialidad.id !== especialidadCopia.id),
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
      <div className={estilos.vistaTipoEquipo}>
        <BarraFiltros
          tooltipAgregar="Agregar nueva especialidad"
          terminoBusqueda={terminoBusqueda}
          alCambiarBusqueda={setTerminoBusqueda}
          placeholderBusqueda="Buscar por nombre o descripción..."
          alHacerClicAgregar={abrirModalCrear}
        />

        <div className={estilos.contenedorLista}>
          {estaCargando ? (
            <div className={estilos.contenedorCarga}>
              <CuboAnimado modo="cargando" size={48} />
              <p className={estilos.textoCarga}>Cargando especialidades...</p>
            </div>
          ) : mensajeError ? (
            <div className={estilos.errorDatos}>
              {mensajeError}
              <button onClick={cargarEspecialidadesDesdeSupabase} className={estilos.botonReintentar}>
                <RotateCcw size={16} /> Reintentar
              </button>
            </div>
          ) : especialidadesFiltradas.length === 0 ? (
            <div className={estilos.estadoVacio}>
              Ninguna especialidad coincide con tu búsqueda.
            </div>
          ) : (
            especialidadesFiltradas.map((especialidad) => (
              <FilaEspecialidad
                key={especialidad.id}
                especialidad={especialidad}
                alEditar={abrirModalEditar}
                alEliminar={(e) => setEspecialidadAEliminar(e)}
              />
            ))
          )}
        </div>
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
    </>
  );
};
