import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { MapPin } from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { Tabla, ColumnaTabla } from '../../components/Tabla';
import { BarraFiltros } from '../../components/BarraFiltros';
import { FormularioUbicacion } from './FormularioUbicacion';
import { ModalConfirmacion } from '../../components/ModalConfirmacion';
import { useNotificacion } from '../../context/ContextoNotificacion';
import { supabaseCliente } from '../../lib/supabaseCliente';
import { extraerTablaDeErrorFK } from '../../lib/utilsErrores';
import { UbicacionTabla, EdificioTabla } from '../../types/database';
import { Ubicacion, FormularioNuevaUbicacion } from '../../types/ubicacion';
import { Edificio } from '../../types/edificio';
import estilos from './VistaUbicaciones.module.css';

export const VistaUbicaciones: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
  const [listaUbicaciones, setListaUbicaciones] = useState<Ubicacion[]>([]);
  const [listaEdificios, setListaEdificios] = useState<Edificio[]>([]);
  
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>('');
  
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [modalAvisoAbierto, setModalAvisoAbierto] = useState(false);
  const [mensajeAviso, setMensajeAviso] = useState("");
  const [ubicacionEditando, setUbicacionEditando] = useState<Ubicacion | null>(null);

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
        ubicacionEditando ? "Ubicación editada correctamente." : "Ubicación agregada correctamente.",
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

  const manejarEliminarUbicacion = async (ubicacionAEliminar: Ubicacion) => {
    try {
      const { data, error } = await supabaseCliente
        .from('Ubicacion')
        .update({ UBI_activo: false })
        .eq('UBI_ID', ubicacionAEliminar.id)
        .select();

      if (error) {
        if (error.code === '23503') {
           const tablaRelacionada = extraerTablaDeErrorFK(error);
           setMensajeAviso(`No se puede eliminar este elemento porque está relacionado a otros en la tabla de ${tablaRelacionada}. Elimínelos primero para continuar.`);
           setModalAvisoAbierto(true);
           return;
        }
        throw new Error(error.message);
      }
      
      if (!data || data.length === 0) {
        throw new Error('Supabase no permitió la eliminación (verifica RLS o referencias).');
      }

      setListaUbicaciones((previos) => previos.filter((item) => item.id !== ubicacionAEliminar.id));
      mostrarNotificacion("Ubicación eliminada correctamente.", "exito");
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : 'Error al eliminar.';
      console.error(desc);
      mostrarNotificacion(desc, "error");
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
    { clave: 'id', titulo: 'ID' },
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
            alEliminar={manejarEliminarUbicacion}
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

export default VistaUbicaciones;
