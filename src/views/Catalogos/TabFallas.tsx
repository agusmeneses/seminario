import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, AlertTriangle, Pencil, Trash2 } from "lucide-react";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioFallaGenerica } from "./FormularioFallaGenerica";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { CuboAnimado } from "../../components/CuboAnimado";
import { supabaseCliente } from "../../lib/supabaseCliente";

import { FallaTabla } from "../../types/database";
import { Falla, FormularioNuevaFalla } from "../../types/falla";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import estilos from "./ListaCatalogos.module.css";

const formatearNombreFalla = (falla: Falla): string => {
  const nombre = falla.nombre.trim();
  return nombre.length > 10 ? `${nombre.slice(0, 10).trimEnd()}...` : nombre;
};

const FilaFalla = ({ 
  falla, 
  alEditar, 
  alEliminar 
}: { 
  falla: Falla, 
  alEditar: (f: Falla) => void,
  alEliminar: (f: Falla) => void 
}) => {
  return (
    <div className={estilos.filaContenedor}>
      <div className={estilos.iconoContenedor}>
        <AlertTriangle size={15} />
      </div>
      
      <div className={estilos.datosPrincipales}>
        <div className={estilos.tituloFila}>
          <h3 className={estilos.nombreFila}>{falla.nombre}</h3>
        </div>
        <div className={estilos.descripcionExpandida}>
          <span className={estilos.textoDescripcion}>
            {falla.descripcion || "Sin descripción"}
          </span>
        </div>
      </div>

      <div className={estilos.accionesFila}>
        <button className={estilos.botonAccion} onClick={() => alEditar(falla)}><Pencil size={13} /></button>
        <button className={estilos.botonAccion} onClick={() => alEliminar(falla)}><Trash2 size={13} /></button>
      </div>
    </div>
  );
};

export const TabFallas: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();

  const [listaFallas, setListaFallas] = useState<Falla[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  const [fallaEditando, setFallaEditando] = useState<Falla | null>(null);
  const [fallaAEliminar, setFallaAEliminar] = useState<Falla | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

  const cargarFallasDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const respuesta = await supabaseCliente
        .from("Falla")
        .select("*")
        .eq("FA_activo", true)
        .order("FA_nombre", { ascending: true });

      if (respuesta.error) {
        throw new Error(respuesta.error.message);
      }

      const registrosMapeados: Falla[] = ((respuesta.data as FallaTabla[]) || []).map((registro) => ({
        id: Number(registro.FA_ID),
        nombre: registro.FA_nombre,
        descripcion: registro.FA_descripcion || "",
        activo: registro.FA_activo,
      }));

      setListaFallas(registrosMapeados);
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error ? errorCapturado.message : "Error desconocido al cargar las fallas genéricas.";
      console.error(desc);
      setMensajeError(desc);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarFallasDesdeSupabase();
  }, [cargarFallasDesdeSupabase]);

  const fallasFiltradas = useMemo(() => {
    return listaFallas.filter((item) =>
      coincideBusqueda([item.nombre, item.descripcion], terminoBusqueda)
    );
  }, [listaFallas, terminoBusqueda]);

  const manejarGuardarFalla = async (datos: FormularioNuevaFalla) => {
    setEstaGuardando(true);
    try {
      if (fallaEditando) {
        const { error } = await supabaseCliente
          .from("Falla")
          .update({
            FA_nombre: datos.nombre.trim(),
            FA_descripcion: datos.descripcion.trim(),
          })
          .eq("FA_ID", Number(fallaEditando.id));

        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabaseCliente.from("Falla").insert([
          {
            FA_nombre: datos.nombre.trim(),
            FA_descripcion: datos.descripcion.trim(),
            FA_activo: true,
          },
        ]);
        if (error) throw new Error(error.message);
      }

      await cargarFallasDesdeSupabase();
      setModalAbierto(false);
      setFallaEditando(null);
      mostrarNotificacion(
        fallaEditando
          ? "Se editó el elemento con éxito"
          : "Se agregó el elemento con éxito",
        "exito"
      );
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : "Error al guardar la falla genérica.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  const restaurarFalla = async (fallaRecuperar: Falla) => {
    try {
      const { error } = await supabaseCliente
        .from("Falla")
        .update({ FA_activo: true })
        .eq("FA_ID", fallaRecuperar.id);

      if (error) throw new Error(error.message);

      setListaFallas((previos) => {
        if (previos.some((f) => f.id === fallaRecuperar.id)) {
          return previos;
        }
        return [...previos, fallaRecuperar].sort((a, b) => a.id - b.id);
      });

      mostrarNotificacion(
        `Se recuperó "${formatearNombreFalla(fallaRecuperar)}" con éxito`,
        "exito"
      );
    } catch (errorCapturado: unknown) {
      const desc = errorCapturado instanceof Error ? errorCapturado.message : "Error al recuperar la falla genérica.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const confirmarEliminarFalla = async () => {
    if (!fallaAEliminar) return;

    const fallaCopia = { ...fallaAEliminar };
    setEstaEliminando(true);
    try {
      const { count, error: errorVerificacion } = await supabaseCliente
        .from("FallaOR")
        .select("FA_ID", { count: "exact", head: true })
        .eq("FA_ID", fallaCopia.id);

      if (errorVerificacion) throw new Error(errorVerificacion.message);
      if (count && count > 0) {
        throw new Error("No se puede inhabilitar porque el elemento está relacionado a otros elementos activos.");
      }

      const { data, error } = await supabaseCliente
        .from("Falla")
        .update({ FA_activo: false })
        .eq("FA_ID", Number(fallaCopia.id))
        .select();

      if (error) {
        throw new Error(error.message);
      }

      if (!data || data.length === 0) {
        throw new Error("Supabase no permitió la inhabilitación (verifica permisos o restricciones de la tabla).");
      }

      setListaFallas((previos) => previos.filter((f) => f.id !== fallaCopia.id));
      setFallaAEliminar(null);

      mostrarNotificacion(
        `Se borró "${formatearNombreFalla(fallaCopia)}" con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarFalla(fallaCopia),
        }
      );
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : "Error al inhabilitar.";
      console.error(desc);
      mostrarNotificacion(`Error al inhabilitar: ${desc}`, "error");
      setFallaAEliminar(null);
    } finally {
      setEstaEliminando(false);
    }
  };

  const abrirModalCrear = () => {
    setFallaEditando(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (falla: Falla) => {
    setFallaEditando(falla);
    setModalAbierto(true);
  };

  return (
    <>
      <div className={estilos.vistaTipoEquipo}>
        <BarraFiltros
          tooltipAgregar="Agregar falla genérica"
          terminoBusqueda={terminoBusqueda}
          alCambiarBusqueda={setTerminoBusqueda}
          placeholderBusqueda="Buscar por nombre..."
          alHacerClicAgregar={abrirModalCrear}
        />

        <div className={estilos.contenedorLista}>
          {estaCargando ? (
            <div className={estilos.contenedorCarga}>
              <CuboAnimado modo="cargando" size={48} />
              <p className={estilos.textoCarga}>Cargando fallas genéricas...</p>
            </div>
          ) : mensajeError ? (
            <div className={estilos.errorDatos}>
              {mensajeError}
              <button onClick={cargarFallasDesdeSupabase} className={estilos.botonReintentar}>
                <RotateCcw size={16} /> Reintentar
              </button>
            </div>
          ) : fallasFiltradas.length === 0 ? (
            <div className={estilos.estadoVacio}>
              Ninguna falla coincide con tu búsqueda.
            </div>
          ) : (
            fallasFiltradas.map((falla) => (
              <FilaFalla
                key={falla.id}
                falla={falla}
                alEditar={abrirModalEditar}
                alEliminar={(f) => setFallaAEliminar(f)}
              />
            ))
          )}
        </div>
      </div>

      <FormularioFallaGenerica
        estaAbierto={modalAbierto}
        alCerrar={() => setModalAbierto(false)}
        alGuardar={manejarGuardarFalla}
        estaGuardando={estaGuardando}
        datosIniciales={
          fallaEditando
            ? {
                nombre: fallaEditando.nombre,
                descripcion: fallaEditando.descripcion,
              }
            : undefined
        }
        fallasExistentes={listaFallas}
        fallaIdActual={fallaEditando?.id}
      />

      <ModalConfirmacion
        estaAbierto={fallaAEliminar !== null}
        alCancelar={() => setFallaAEliminar(null)}
        alConfirmar={confirmarEliminarFalla}
        titulo="Confirmar Inhabilitación"
        mensaje={`¿Estás seguro de que deseas inhabilitar la falla genérica "${fallaAEliminar?.nombre}"? Esta acción se puede deshacer de forma inmediata o contactando al área de bases de datos.`}
        textoConfirmar="Inhabilitar"
        variante="peligro"
        estaCargando={estaEliminando}
      />
    </>
  );
};
