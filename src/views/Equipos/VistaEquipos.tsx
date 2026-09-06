import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { BarraLateral, TipoSeccionBarraLateral } from '../../components/BarraLateral';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { BarraFiltros } from '../../components/BarraFiltros';
import { TablaEquipos } from '../../components/TablaEquipos';
import { ModalNuevoEquipo } from '../../components/ModalNuevoEquipo';
import { ModalEditarEquipo } from '../../components/ModalEditarEquipo';
import { supabaseCliente } from '../../lib/supabaseCliente';
import { EquipoTabla, TipoEquipoTabla, ProveedorTabla, UbicacionTabla } from '../../types/database';
import { Equipo, FormularioNuevoEquipo } from '../../types/equipo';
import { TipoEquipo } from '../../types/tipoEquipo';
import { Proveedor } from '../../types/proveedor';
import { Ubicacion } from '../../types/ubicacion';
import estilos from './VistaEquipos.module.css';

interface PropiedadesVistaEquipos {
  alCambiarSeccionGlobal?: (seccion: TipoSeccionBarraLateral) => void;
}

export const VistaEquipos: React.FC<PropiedadesVistaEquipos> = ({
  alCambiarSeccionGlobal,
}) => {
  const [seccionActiva, setSeccionActiva] = useState<TipoSeccionBarraLateral>('equipos_gestion');

  const [listaEquipos, setListaEquipos] = useState<Equipo[]>([]);
  const [tiposEquipo, setTiposEquipo] = useState<TipoEquipo[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);

  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>('');
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  // Modal de edición de equipos
  const [modalEditarAbierto, setModalEditarAbierto] = useState<boolean>(false);
  const [equipoAEditar, setEquipoAEditar] = useState<Equipo | null>(null);

  const [modoBorrado, setModoBorrado] = useState<boolean>(false);
  const [idsSeleccionados, setIdsSeleccionados] = useState<number[]>([]);

  const cargarDatos = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [resEquipos, resTipos, resProv, resUbi] = await Promise.all([
        supabaseCliente.from('Equipo').select('*').order('EQP_ID', { ascending: true }),
        supabaseCliente.from('Tipo_Equipo').select('*').order('TEQ_ID', { ascending: true }),
        supabaseCliente.from('Proveedor').select('*').order('PROV_nombre', { ascending: true }),
        supabaseCliente.from('Ubicacion').select('*').order('UBI_ID', { ascending: true }),
      ]);

      if (resEquipos.error) throw new Error(`Error en tabla Equipo: ${resEquipos.error.message}`);
      if (resTipos.error) throw new Error(`Error en tabla Tipo_Equipo: ${resTipos.error.message}`);
      if (resProv.error) throw new Error(`Error en tabla Proveedor: ${resProv.error.message}`);
      if (resUbi.error) throw new Error(`Error en tabla Ubicacion: ${resUbi.error.message}`);

      const mapeadosEquipos: Equipo[] = ((resEquipos.data as EquipoTabla[]) || []).map((e) => ({
        id: e.EQP_ID,
        ubiId: e.UBI_ID,
        teqId: e.TEQ_ID,
        provCuit: e.PROV_CUIT,
        nombre: e.EQP_nombre,
        modelo: e.EQP_modelo,
        marca: e.EQP_marca || '',
        prioridad: e.EQP_prioridad,
        estado: e.EQP_estado,
        tipoGarantia: e.EQP_tipo_garantia,
        fechaCompra: e.EQP_fecha_compra,
        fechaVencGarantia: e.EQP_fecha_venc_garantia || '',
        validezGarantia: e.EQP_validez_garantia,
        activo: e.EQP_activo ?? true,
      }));

      const mapeadosTipos: TipoEquipo[] = ((resTipos.data as TipoEquipoTabla[]) || []).map((t) => ({
        id: t.TEQ_ID,
        nombre: t.TEQ_nombre,
        descripcion: t.TEQ_descripcion || '',
      }));

      const mapeadosProv: Proveedor[] = ((resProv.data as ProveedorTabla[]) || []).map((p) => ({
        cuit: p.PROV_CUIT,
        nombre: p.PROV_nombre,
        correo: p.PROV_correo,
        telefono: p.PROV_telefono || '',
        direccion: p.PROV_direccion || '',
      }));

      const mapeadosUbi: Ubicacion[] = ((resUbi.data as UbicacionTabla[]) || []).map((u) => ({
        id: u.UBI_ID,
        piso: u.UBI_piso,
        oficina: u.UBI_oficina,
        idEdificio: u.ED_ID,
      }));

      setListaEquipos(mapeadosEquipos);
      setTiposEquipo(mapeadosTipos);
      setProveedores(mapeadosProv);
      setUbicaciones(mapeadosUbi);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error inesperado al consultar Supabase.';
      console.error(msg);
      setMensajeError(msg);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const equiposFiltrados = useMemo(() => {
    const q = terminoBusqueda.toLowerCase().trim();
    if (!q) return listaEquipos;

    return listaEquipos.filter((item) => {
      return (
        item.nombre.toLowerCase().includes(q) ||
        item.modelo.toLowerCase().includes(q) ||
        item.marca.toLowerCase().includes(q) ||
        String(item.id).includes(q)
      );
    });
  }, [listaEquipos, terminoBusqueda]);

  const manejarCrearEquipo = async (nuevo: FormularioNuevoEquipo) => {
    setEstaGuardando(true);
    try {
      const { error } = await supabaseCliente.from('Equipo').insert([
        {
          EQP_nombre: nuevo.nombre.trim(),
          EQP_modelo: nuevo.modelo.trim(),
          EQP_marca: nuevo.marca.trim() || null,
          TEQ_ID: Number(nuevo.teqId),
          PROV_CUIT: Number(nuevo.provCuit),
          UBI_ID: Number(nuevo.ubiId),
          EQP_fecha_compra: nuevo.fechaCompra,
          EQP_fecha_venc_garantia: nuevo.fechaVencGarantia || null,
          EQP_validez_garantia: nuevo.validezGarantia,
          EQP_tipo_garantia: nuevo.tipoGarantia ? Number(nuevo.tipoGarantia) : 1,
          EQP_activo: true,
        },
      ]);

      if (error) throw new Error(`Error al registrar equipo: ${error.message}`);
      await cargarDatos();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al registrar el equipo.';
      console.error(msg);
      alert(msg);
    } finally {
      setEstaGuardando(false);
    }
  };

  const manejarAbrirModalEditar = (equipo: Equipo) => {
    setEquipoAEditar(equipo);
    setModalEditarAbierto(true);
  };

  const manejarGuardarEdicionEquipo = async (id: number, datos: FormularioNuevoEquipo) => {
    setEstaGuardando(true);
    try {
      const { error } = await supabaseCliente
        .from('Equipo')
        .update({
          EQP_nombre: datos.nombre.trim(),
          EQP_modelo: datos.modelo.trim(),
          EQP_marca: datos.marca.trim() || null,
          TEQ_ID: Number(datos.teqId),
          PROV_CUIT: Number(datos.provCuit),
          UBI_ID: Number(datos.ubiId),
          EQP_fecha_compra: datos.fechaCompra,
          EQP_fecha_venc_garantia: datos.fechaVencGarantia || null,
          EQP_validez_garantia: datos.validezGarantia,
          EQP_tipo_garantia: datos.tipoGarantia ? Number(datos.tipoGarantia) : 1,
        })
        .eq('EQP_ID', id);

      if (error) throw new Error(`Error al actualizar equipo: ${error.message}`);
      await cargarDatos();
      setModalEditarAbierto(false);
      setEquipoAEditar(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al actualizar el equipo.';
      console.error(msg);
      alert(msg);
    } finally {
      setEstaGuardando(false);
    }
  };

  const manejarEliminarEquipo = async (idEliminar: number) => {
    try {
      const { error } = await supabaseCliente
        .from('Equipo')
        .delete()
        .eq('EQP_ID', idEliminar);

      if (error) throw new Error(`Error al eliminar equipo: ${error.message}`);

      setListaEquipos((prev) => prev.filter((e) => e.id !== idEliminar));
      setIdsSeleccionados((prev) => prev.filter((id) => id !== idEliminar));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al eliminar el equipo.';
      console.error(msg);
      alert(msg);
    }
  };

  const manejarActivarModoBorrado = () => {
    setModoBorrado(true);
    setIdsSeleccionados([]);
  };

  const manejarCancelarBorradoMasivo = () => {
    setModoBorrado(false);
    setIdsSeleccionados([]);
  };

  const manejarAlternarSeleccion = (id: number) => {
    setIdsSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const manejarAlternarSeleccionarTodos = () => {
    const todos =
      equiposFiltrados.length > 0 &&
      equiposFiltrados.every((e) => idsSeleccionados.includes(e.id));
    setIdsSeleccionados(todos ? [] : equiposFiltrados.map((e) => e.id));
  };

  const manejarConfirmarBorradoMasivo = async () => {
    if (idsSeleccionados.length === 0) return;
    setEstaEliminando(true);
    try {
      const { error } = await supabaseCliente
        .from('Equipo')
        .delete()
        .in('EQP_ID', idsSeleccionados);

      if (error) throw new Error(`Error al eliminar masivamente: ${error.message}`);

      setListaEquipos((prev) => prev.filter((e) => !idsSeleccionados.includes(e.id)));
      setModoBorrado(false);
      setIdsSeleccionados([]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al eliminar equipos.';
      console.error(msg);
      alert(msg);
    } finally {
      setEstaEliminando(false);
    }
  };

  const manejarCambioSeccion = (seccion: TipoSeccionBarraLateral) => {
    setSeccionActiva(seccion);
    if (alCambiarSeccionGlobal) {
      alCambiarSeccionGlobal(seccion);
    }
  };

  return (
    <div className={estilos.contenedorPrincipal}>
      <BarraLateral
        seccionActiva={seccionActiva}
        alCambiarSeccion={manejarCambioSeccion}
      />

      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera
            titulo="Equipos"
          />

          <BarraFiltros
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por nombre, modelo, marca..."
            alHacerClicAgregar={() => setModalAbierto(true)}
            modoBorrado={modoBorrado}
            alHacerClicBorrar={manejarConfirmarBorradoMasivo}
            alHacerClicCancelarBorrar={manejarCancelarBorradoMasivo}
            cantidadSeleccionada={idsSeleccionados.length}
            deshabilitarAccionBorrado={estaEliminando}
          />

          {/* Botón temporal de borrado masivo si no está en modo borrado */}
          {!modoBorrado && (
            <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'flex-end' }}>
               <button 
                  onClick={manejarActivarModoBorrado} 
                  style={{
                    backgroundColor: 'transparent',
                    border: '1px solid var(--color-borde-control)',
                    color: 'var(--color-texto-secundario)',
                    padding: '6px 12px',
                    borderRadius: 'var(--radio-md)',
                    fontSize: '0.8rem',
                    cursor: 'pointer'
                  }}
                >
                 Habilitar Borrado Masivo
               </button>
            </div>
          )}

          <TablaEquipos
            equipos={equiposFiltrados}
            tiposEquipo={tiposEquipo}
            proveedores={proveedores}
            ubicaciones={ubicaciones}
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={cargarDatos}
            alEliminarEquipo={manejarEliminarEquipo}
            alEditarEquipo={manejarAbrirModalEditar}
            modoBorrado={modoBorrado}
            idsSeleccionados={idsSeleccionados}
            alAlternarSeleccion={manejarAlternarSeleccion}
            alAlternarSeleccionarTodos={manejarAlternarSeleccionarTodos}
          />
        </div>
      </main>

      <ModalNuevoEquipo
        estaAbierto={modalAbierto}
        estaGuardando={estaGuardando}
        alCerrar={() => setModalAbierto(false)}
        alGuardarEquipo={manejarCrearEquipo}
        tiposEquipo={tiposEquipo}
        proveedores={proveedores}
        ubicaciones={ubicaciones}
      />

      <ModalEditarEquipo
        estaAbierto={modalEditarAbierto}
        estaGuardando={estaGuardando}
        equipo={equipoAEditar}
        alCerrar={() => {
          setModalEditarAbierto(false);
          setEquipoAEditar(null);
        }}
        alGuardarCambios={manejarGuardarEdicionEquipo}
        tiposEquipo={tiposEquipo}
        proveedores={proveedores}
        ubicaciones={ubicaciones}
      />
    </div>
  );
};

export default VistaEquipos;
