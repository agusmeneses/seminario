import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, AlertTriangle, Pencil, Trash2 } from "lucide-react";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioFallaGenerica } from "./FormularioFallaGenerica";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { ModalDetalleCatalogo } from "../../components/ModalDetalleCatalogo";
import { useEsMovil } from "../../hooks/useEsMovil";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";

import { FallaTabla } from "../../types/database";
import { Falla, FormularioNuevaFalla } from "../../types/falla";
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

const formatearNombreFalla = (falla: Falla): string => {
  const nombre = falla.nombre.trim();
  return nombre.length > 20 ? `${nombre.slice(0, 20).trimEnd()}...` : nombre;
};

const FilaFalla = ({ 
  falla, 
  esMovil,
  alVerDetalle,
  alEditar, 
  alEliminar,
  alRestaurar
}: { 
  falla: Falla, 
  esMovil: boolean,
  alVerDetalle: (f: Falla) => void,
  alEditar: (f: Falla) => void,
  alEliminar: (f: Falla) => void,
  alRestaurar: (f: Falla) => void
}) => {
  return (
    <FilaLista
      iconoLucide={AlertTriangle}
      titulo={falla.nombre}
      subtitulo={falla.descripcion || "Sin descripción"}
      inhabilitado={falla.activo === false}
      onClick={esMovil ? () => alVerDetalle(falla) : undefined}
      acciones={esMovil ? [] : [
        {
          icono: Pencil,
          onClick: () => alEditar(falla),
          titulo: falla.activo === false
            ? "No se puede editar una falla inhabilitada"
            : "Editar",
          deshabilitado: falla.activo === false,
        },
        ...(falla.activo === false
          ? [{
              icono: RotateCcw,
              onClick: () => alRestaurar(falla),
              titulo: "Restaurar",
              variante: 'restaurar' as const,
            }]
          : [{ icono: Trash2, onClick: () => alEliminar(falla), titulo: "Eliminar" }])
      ]}
    />
  );
};

export const TabFallas: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
  const esMovil = useEsMovil();

  const [listaFallas, setListaFallas] = useState<Falla[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [valoresFiltros, setValoresFiltros] = useState<ValoresFiltro>({
    ...filtrosIniciales,
  });
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);

  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  const [fallaEditando, setFallaEditando] = useState<Falla | null>(null);
  const [fallaAEliminar, setFallaAEliminar] = useState<Falla | null>(null);
  const [fallaDetalleMovil, setFallaDetalleMovil] = useState<Falla | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

  const cargarFallasDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const respuesta = await supabaseCliente
        .from("Falla")
        .select("*")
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

  const fallasFiltradas = useMemo(() => {
    return listaFallas.filter((item) => {
      const coincideRegistroFiltro = coincideRegistro(item.activo, valoresFiltros);
      const coincideTexto = coincideBusqueda([item.nombre], terminoBusqueda);
      return coincideRegistroFiltro && coincideTexto;
    });
  }, [listaFallas, terminoBusqueda, valoresFiltros]);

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

      setListaFallas((previos) =>
        previos.map((f) =>
          f.id === fallaRecuperar.id ? { ...f, activo: true } : f,
        ),
      );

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
        throw new Error("existen registros activos asociados.");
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

      setListaFallas((previos) =>
        previos.map((f) =>
          f.id === fallaCopia.id ? { ...f, activo: false } : f,
        ),
      );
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
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>
        <BarraFiltros
          tooltipAgregar="Nueva falla genérica"
          terminoBusqueda={terminoBusqueda}
          alCambiarBusqueda={setTerminoBusqueda}
          placeholderBusqueda="Buscar por nombre..."
          alHacerClicAgregar={abrirModalCrear}
          alHacerClicFiltrar={() => setModalFiltrosAbierto((prev) => !prev)}
          tooltipFiltrar="Filtrar fallas genéricas"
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
          alReintentar={cargarFallasDesdeSupabase}
          estaVacio={fallasFiltradas.length === 0}
          mensajeVacio={terminoBusqueda ? "Ninguna falla coincide con tu búsqueda" : "No hay fallas genéricas registradas"}
          iconoVacio={<AlertTriangle size={32} />}
        >
          {fallasFiltradas.map((falla) => (
            <FilaFalla
              key={falla.id}
              falla={falla}
              esMovil={esMovil}
              alVerDetalle={(f) => setFallaDetalleMovil(f)}
              alEditar={abrirModalEditar}
              alEliminar={(f) => setFallaAEliminar(f)}
              alRestaurar={restaurarFalla}
            />
          ))}
        </ListaGenerica>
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

      {fallaDetalleMovil && (
        <ModalDetalleCatalogo
          estaAbierto={true}
          alCerrar={() => setFallaDetalleMovil(null)}
          numeroId={fallaDetalleMovil.id}
          etiquetaNumero="FALLA N.º"
          titulo={fallaDetalleMovil.nombre}
          etiquetaTipo="FALLA GENÉRICA"
          Icono={AlertTriangle}
          inhabilitado={fallaDetalleMovil.activo === false}
          descripcion={fallaDetalleMovil.descripcion}
          alEditar={() => {
            const f = fallaDetalleMovil;
            setFallaDetalleMovil(null);
            abrirModalEditar(f);
          }}
          tituloEditar={fallaDetalleMovil.activo === false ? "No se puede editar una falla inhabilitada" : "Editar"}
          alEliminar={() => {
            const f = fallaDetalleMovil;
            setFallaDetalleMovil(null);
            setFallaAEliminar(f);
          }}
          alRestaurar={() => {
            const f = fallaDetalleMovil;
            setFallaDetalleMovil(null);
            restaurarFalla(f);
          }}
        />
      )}

    </>
  );
};
