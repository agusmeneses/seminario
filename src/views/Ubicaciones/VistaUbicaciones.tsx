import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { MapPin } from 'lucide-react';
import { BarraLateral, TipoSeccionBarraLateral } from '../../components/BarraLateral';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { Tabla, ColumnaTabla } from '../../components/Tabla';
import { BarraFiltros } from '../../components/BarraFiltros';
import { FormularioUbicacion } from './FormularioUbicacion';
import { ModalConfirmacion } from '../../components/ModalConfirmacion';
import { supabaseCliente } from '../../lib/supabaseCliente';
import { UbicacionTabla, EdificioTabla } from '../../types/database';
import { Ubicacion, FormularioNuevaUbicacion, Edificio } from '../../types/ubicacion';
import estilos from './VistaUbicaciones.module.css';

interface PropiedadesVistaUbicaciones {
  alCambiarSeccionGlobal?: (seccion: TipoSeccionBarraLateral) => void;
}

export const VistaUbicaciones: React.FC<PropiedadesVistaUbicaciones> = ({
  alCambiarSeccionGlobal,
}) => {
  const [seccionActiva, setSeccionActiva] = useState<TipoSeccionBarraLateral>('ubicaciones');

  const [listaUbicaciones, setListaUbicaciones] = useState<Ubicacion[]>([]);
  const [listaEdificios, setListaEdificios] = useState<Edificio[]>([]);
  
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>('');
  
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [ubicacionEditando, setUbicacionEditando] = useState<Ubicacion | null>(null);
  const [ubicacionAEliminar, setUbicacionAEliminar] = useState<Ubicacion | null>(null);

  const cargarUbicacionesDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [respuestaUbicaciones, respuestaEdificios] = await Promise.all([
        supabaseCliente.from('Ubicacion').select('*').order('UBI_ID', { ascending: true }),
        supabaseCliente.from('Edificio').select('*').order('ED_ID', { ascending: true }),
      ]);

      if (respuestaUbicaciones.error) throw new Error(respuestaUbicaciones.error.message);
      if (respuestaEdificios.error) throw new Error(respuestaEdificios.error.message);

      const edificiosMapeados: Edificio[] = (respuestaEdificios.data as EdificioTabla[] || []).map((e) => ({
        id: Number(e.ED_ID),
        direccion: e.ED_direccion,
        cuitEmpresa: Number(e.EMP_CUIT),
      }));

      setListaEdificios(edificiosMapeados);

      const mapaDirecciones = new Map<number, string>();
      edificiosMapeados.forEach((ed) => mapaDirecciones.set(ed.id, ed.direccion));

      const registrosMapeados: Ubicacion[] = (respuestaUbicaciones.data as UbicacionTabla[] || []).map((u) => ({
        id: Number(u.UBI_ID),
        piso: Number(u.UBI_piso),
        oficina: Number(u.UBI_oficina),
        idEdificio: Number(u.ED_ID),
        direccionEdificio: mapaDirecciones.get(Number(u.ED_ID)),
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
        (item.direccionEdificio && item.direccionEdificio.toLowerCase().includes(busquedaNormalizada)) ||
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
            UBI_oficina: parseInt(datos.oficina.trim(), 10),
            ED_ID: parseInt(datos.idEdificio.trim(), 10),
          })
          .eq('UBI_ID', ubicacionEditando.id);

        if (error) throw new Error(error.message);
      } else {
        // INSERT
        const { error } = await supabaseCliente.from('Ubicacion').insert([
          {
            UBI_piso: parseInt(datos.piso.trim(), 10),
            UBI_oficina: parseInt(datos.oficina.trim(), 10),
            ED_ID: parseInt(datos.idEdificio.trim(), 10),
          },
        ]);
        if (error) throw new Error(error.message);
      }

      await cargarUbicacionesDesdeSupabase();
      setModalAbierto(false);
      setUbicacionEditando(null);
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : 'Error al guardar ubicación.';
      console.error(desc);
      alert(desc);
    } finally {
      setEstaGuardando(false);
    }
  };

  const manejarEliminarUbicacion = (ubicacion: Ubicacion) => {
    setUbicacionAEliminar(ubicacion);
  };

  const confirmarEliminacion = async () => {
    if (!ubicacionAEliminar) return;

    try {
      const { data, error } = await supabaseCliente
        .from('Ubicacion')
        .delete()
        .eq('UBI_ID', ubicacionAEliminar.id)
        .select();

      if (error) throw new Error(error.message);
      if (!data || data.length === 0) {
        throw new Error('Supabase no permitió la eliminación (verifica RLS o referencias).');
      }

      setListaUbicaciones((previos) => previos.filter((item) => item.id !== ubicacionAEliminar.id));
    } catch (err: unknown) {
      const desc = err instanceof Error ? err.message : 'Error al eliminar.';
      console.error(desc);
      alert(desc);
    } finally {
      setUbicacionAEliminar(null);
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
      renderizar: (fila: Ubicacion, valor: unknown) => (
        <span>
          {fila.direccionEdificio} (ID: {valor as React.ReactNode})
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
    <div className={estilos.contenedorPrincipal}>
      <BarraLateral
        seccionActiva={seccionActiva}
        alCambiarSeccion={(s) => {
          setSeccionActiva(s);
          if (alCambiarSeccionGlobal) alCambiarSeccionGlobal(s);
        }}
      />
      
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
            subtextoVacio="Agrega una nueva ubicación para comenzar."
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
      />

      <ModalConfirmacion
        estaAbierto={!!ubicacionAEliminar}
        titulo="Confirmar eliminación"
        mensaje="¿Esta seguro de eliminar este elemento?"
        textoConfirmar="Eliminar"
        alConfirmar={confirmarEliminacion}
        alCancelar={() => setUbicacionAEliminar(null)}
        variante="peligro"
      />
    </div>
  );
};

export default VistaUbicaciones;
