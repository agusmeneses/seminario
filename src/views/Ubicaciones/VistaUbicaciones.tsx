import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { MapPin, RotateCcw } from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { Tabla, ColumnaTabla } from '../../components/Tabla';
import { BarraFiltros } from '../../components/BarraFiltros';
import { ModalConfirmacion } from '../../components/ModalConfirmacion';
import { FormularioUbicacion } from './FormularioUbicacion';
import { useNotificacion } from '../../context/ContextoNotificacion';
import { supabaseCliente } from '../../lib/supabaseCliente';

import { UbicacionTabla, EdificioTabla } from '../../types/database';
import { Ubicacion, FormularioNuevaUbicacion } from '../../types/ubicacion';
import { Edificio } from '../../types/edificio';
import estilos from './VistaUbicaciones.module.css';

const formatearNombreUbicacion = (ubicacion: Ubicacion): string => {
  const nombre = `Piso ${ubicacion.piso} - Oficina ${ubicacion.oficina}`.trim();
  return nombre.length > 10 ? `${nombre.slice(0, 10).trimEnd()}...` : nombre;
};

export const VistaUbicaciones: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
  const [listaUbicaciones, setListaUbicaciones] = useState<Ubicacion[]>([]);
  const [listaEdificios, setListaEdificios] = useState<Edificio[]>([]);
  
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>('');
  
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  const [ubicacionEditando, setUbicacionEditando] = useState<Ubicacion | null>(null);
  const [ubicacionAEliminar, setUbicacionAEliminar] = useState<Ubicacion | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

  const cargarUbicacionesDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [respuestaUbicaciones, respuestaEdificios] = await Promise.all([
        supabaseCliente.from('Ubicacion').select('*').eq('UBI_activo', true).order('UBI_ID', { ascending: true }),
        supabaseCliente.from('Edificio').select('*').eq('ED_activo', true).order('ED_ID', { ascending: true }),
      ]);

      if (respuestaUbicaciones.error) throw new Error(respuestaUbicaciones.error.message);
      if (respuestaEdificios.error) throw new Error(respuestaEdificios.error.message);

      const edificiosMapeados: Edificio[] = (respuestaEdificios.data as EdificioTabla[] || []).map((e) => ({
        id: Number(e.ED_ID),
        nombre: e.ED_nombre,
        direccion: e.ED_direccion,
        cuitEmpresa: Number(e.EMP_CUIT),
      }));

      setListaEdificios(edificiosMapeados);

      const mapaNombres = new Map<number, string>();
      edificiosMapeados.forEach((ed) => mapaNombres.set(ed.id, ed.nombre));

      const registrosMapeados: Ubicacion[] = (respuestaUbicaciones.data as UbicacionTabla[] || []).map((u) => ({
        id: Number(u.UBI_ID),
        piso: Number(u.UBI_piso),
        oficina: String(u.UBI_oficina),
        idEdificio: Number(u.ED_ID),
        nombreEdificio: mapaNombres.get(Number(u.ED_ID)),
      }));

      setListaUbicaciones(registrosMapeados);
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : 'Error inesperado';
      console.error(desc);
      setMensajeError(desc);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarUbicacionesDesdeSupabase();
  }, [cargarUbicacionesDesdeSupabase]);

  const ubicacionesFiltradas = useMemo(() => {
    const busquedaNormalizada = terminoBusqueda.toLowerCase().trim();
    if (!busquedaNormalizada) return listaUbicaciones;

    return listaUbicaciones.filter((item) => {
      return (
        String(item.id).includes(busquedaNormalizada) ||
        String(item.idEdificio).includes(busquedaNormalizada) ||
        (item.nombreEdificio && item.nombreEdificio.toLowerCase().includes(busquedaNormalizada)) ||
        String(item.piso).includes(busquedaNormalizada) ||
        String(item.oficina).includes(busquedaNormalizada)
      );
    });
  }, [listaUbicaciones, terminoBusqueda]);

  const manejarGuardarUbicacion = async (datos: FormularioNuevaUbicacion) => {
    setEstaGuardando(true);
    try {
      if (ubicacionEditando) {
        // UPDATE
        const { error } = await supabaseCliente
          .from('Ubicacion')
          .update({
            UBI_piso: parseInt(datos.piso.trim(), 10),
            UBI_oficina: datos.oficina.trim(),
            ED_ID: parseInt(datos.idEdificio.trim(), 10),
          })
          .eq('UBI_ID', ubicacionEditando.id);

        if (error) throw new Error(error.message);
      } else {
        // INSERT
        const { error } = await supabaseCliente.from('Ubicacion').insert([
          {
            UBI_piso: parseInt(datos.piso.trim(), 10),
            UBI_oficina: datos.oficina.trim(),
            ED_ID: parseInt(datos.idEdificio.trim(), 10),
          },
        ]);
        if (error) throw new Error(error.message);
      }

      await cargarUbicacionesDesdeSupabase();
      setModalAbierto(false);
      setUbicacionEditando(null);
      mostrarNotificacion(
        ubicacionEditando ? "Se editó el elemento con éxito" : "Se agregó el elemento con éxito",
        "exito"
      );
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : 'Error al guardar Ubicación.';
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  const verificarUbicacionPuedeEliminarse = async (ubicacionId: number) => {
    const { count, error } = await supabaseCliente
      .from('Equipo')
      .select('EQP_ID', { count: 'exact', head: true })
      .eq('UBI_ID', ubicacionId)
      .eq('EQP_activo', true);

    if (error) throw new Error(error.message);
    if (count && count > 0) {
      throw new Error('No se puede eliminar porque el elemento está relacionado a otros elementos activos.');
    }
  };

  const abrirModalEliminar = async (ubicacion: Ubicacion) => {
    try {
      await verificarUbicacionPuedeEliminarse(ubicacion.id);
      setUbicacionAEliminar(ubicacion);
    } catch (errorCapturado: unknown) {
      const desc = errorCapturado instanceof Error
        ? errorCapturado.message
        : 'Error al eliminar la ubicación.';
      console.error(desc);
      mostrarNotificacion(`Error al eliminar: ${desc}`, 'error');
    }
  };

  const cerrarModalEliminar = () => {
    if (estaEliminando) return;
    setUbicacionAEliminar(null);
  };

  const restaurarUbicacion = async (ubicacionRecuperar: Ubicacion) => {
    try {
      const { error } = await supabaseCliente
        .from('Ubicacion')
        .update({ UBI_activo: true })
        .eq('UBI_ID', ubicacionRecuperar.id);

      if (error) throw new Error(error.message);

      setListaUbicaciones((previas) => {
        if (previas.some((ubicacion) => ubicacion.id === ubicacionRecuperar.id)) {
          return previas;
        }

        return [...previas, ubicacionRecuperar].sort((a, b) => a.id - b.id);
      });

      mostrarNotificacion(
        `Se recuperó "${formatearNombreUbicacion(ubicacionRecuperar)}" con éxito`,
        'exito',
      );
    } catch (errorCapturado: unknown) {
      const desc = errorCapturado instanceof Error
        ? errorCapturado.message
        : 'Error al recuperar la ubicación.';
      console.error(desc);
      mostrarNotificacion(desc, 'error');
    }
  };

  const confirmarEliminarUbicacion = async () => {
    if (!ubicacionAEliminar) return;

    const ubicacionCopia = { ...ubicacionAEliminar };
    setEstaEliminando(true);
    try {
      await verificarUbicacionPuedeEliminarse(ubicacionCopia.id);

      const { error } = await supabaseCliente
        .from('Ubicacion')
        .update({ UBI_activo: false })
        .eq('UBI_ID', ubicacionCopia.id);

      if (error) throw new Error(error.message);

      setListaUbicaciones((previas) =>
        previas.filter((ubicacion) => ubicacion.id !== ubicacionCopia.id),
      );
      setUbicacionAEliminar(null);
      mostrarNotificacion(
        `Se borró "${formatearNombreUbicacion(ubicacionCopia)}" con éxito`,
        'exito',
        {
          textoBoton: 'Deshacer cambios',
          varianteBoton: 'cancelar',
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarUbicacion(ubicacionCopia),
        },
      );
    } catch (err: unknown) {
      if (err instanceof Error) {
        mostrarNotificacion(`Error al eliminar: ${err.message}`, "error");
      }
      setUbicacionAEliminar(null);
    } finally {
      setEstaEliminando(false);
    }
  };

  const abrirModalCrear = () => {
    setUbicacionEditando(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (ubicacion: Ubicacion) => {
    setUbicacionEditando(ubicacion);
    setModalAbierto(true);
  };

  const columnas: ColumnaTabla<Ubicacion>[] = [
    { clave: 'id', titulo: 'ID', ancho: "60px" },
    { 
      clave: 'idEdificio', 
      titulo: 'Edificio',
      renderizar: (fila: Ubicacion) => (
        <span>
          {fila.nombreEdificio}
        </span>
      )
    },
    { clave: 'piso', titulo: 'Piso' },
    { clave: 'oficina', titulo: 'Oficina' },
  ];

  const datosFormularioIniciales: Partial<FormularioNuevaUbicacion> | undefined = ubicacionEditando
    ? {
        idEdificio: String(ubicacionEditando.idEdificio),
        piso: String(ubicacionEditando.piso),
        oficina: String(ubicacionEditando.oficina),
      }
    : undefined;

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera
            titulo="Ubicaciones"
          />
          
          <BarraFiltros
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por edificio, piso u oficina..."
            alHacerClicAgregar={abrirModalCrear}
          />
          
          <Tabla
            filas={ubicacionesFiltradas}
            obtenerIdFila={(u) => String(u.id)}
            columnas={columnas}
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={cargarUbicacionesDesdeSupabase}
            alEditar={abrirModalEditar}
            alEliminar={abrirModalEliminar}
            textoVacio="No se encontraron ubicaciones"
            subtextoVacio="Agrega una nueva Ubicación para comenzar."
            iconoVacio={<MapPin size={32} />}
          />
        </div>
      </main>

      <FormularioUbicacion
        estaAbierto={modalAbierto}
        alCerrar={() => setModalAbierto(false)}
        alGuardar={manejarGuardarUbicacion}
        estaGuardando={estaGuardando}
        listaEdificios={listaEdificios}
        datosIniciales={datosFormularioIniciales}
        ubicacionesExistentes={listaUbicaciones}
        ubicacionIdActual={ubicacionEditando ? ubicacionEditando.id : undefined}
      />

      <ModalConfirmacion
        estaAbierto={ubicacionAEliminar !== null}
        titulo="Eliminar ubicación"
        mensaje={`¿Estás seguro de que deseas eliminar la ubicación "Piso ${ubicacionAEliminar?.piso ?? ''} - Oficina ${ubicacionAEliminar?.oficina ?? ''}"? Esta acción no se puede deshacer.`}
        textoConfirmar="Eliminar"
        textoCancelar="Cancelar"
        alConfirmar={confirmarEliminarUbicacion}
        alCancelar={cerrarModalEliminar}
        estaCargando={estaEliminando}
        variante="peligro"
      />

    </>
  );
};

export default VistaUbicaciones;
