import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RotateCcw, Mail, Phone, MapPin, Pencil, Trash2, Truck, MoreVertical, X, Hash } from "lucide-react";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioProveedor } from "./FormularioProveedor";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { Modal } from "../../components/Modal";
import { BotonAccion } from "../../components/BotonAccion";

import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { ProveedorTabla, ProveedorInsercion } from "../../types/database";
import { Proveedor, FormularioNuevoProveedor } from "../../types/proveedor";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import { ListaGenerica, TablaDatos } from "../../components/Listado";
import { BotonIconoFila, AccionCelda } from "../../components/Listado/BotonIconoFila";
import { Avatar } from "../../components/Avatar";
import estilosLocales from "../../components/Listado/Listado.module.css";
import estilos from "./VistaInventario.module.css";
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

const formatearNombreEmpresa = (nombre: string): string => {
  const nombreLimpio = nombre.trim();
  if (nombreLimpio.length > 20) {
    return `${nombreLimpio.slice(0, 20).trimEnd()}...`;
  }
  return nombreLimpio;
};





export const TabProveedores: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
  const [listaProveedores, setListaProveedores] = useState<Proveedor[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [valoresFiltros, setValoresFiltros] = useState<ValoresFiltro>({
    ...filtrosIniciales,
  });
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);

  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  const [proveedorAEliminar, setProveedorAEliminar] =
    useState<Proveedor | null>(null);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

  const [proveedorEditando, setProveedorEditando] = useState<Proveedor | null>(
    null,
  );
  const [proveedorDetalle, setProveedorDetalle] = useState<Proveedor | null>(
    null,
  );

  const cargarProveedoresDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const { data, error } = await supabaseCliente
        .from("Proveedor")
        .select("*")
        .order("PROV_CUIT", { ascending: true });

      if (error) {
        throw new Error(error.message);
      }

      const registrosMapeados: Proveedor[] = (
        (data as ProveedorTabla[]) || []
      ).map((registro) => ({
        cuit: registro.PROV_CUIT,
        nombre: registro.PROV_nombre,
        correo: registro.PROV_correo,
        telefono: registro.PROV_telefono || "",
        direccion: registro.PROV_direccion || "",
        activo: registro.PROV_activo,
      }));

      setListaProveedores(registrosMapeados);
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
    cargarProveedoresDesdeSupabase();
  }, [cargarProveedoresDesdeSupabase]);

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

  const proveedoresFiltrados = useMemo(() => {
    return listaProveedores.filter((item) => {
      const coincideRegistroFiltro = coincideRegistro(item.activo, valoresFiltros);
      const coincideTexto = coincideBusqueda([item.nombre], terminoBusqueda);
      return coincideRegistroFiltro && coincideTexto;
    });
  }, [listaProveedores, terminoBusqueda, valoresFiltros]);

  const manejarGuardarProveedor = async (datos: FormularioNuevoProveedor) => {
    setEstaGuardando(true);
    try {
      const cuitNumerico = Number(datos.cuit.trim());

      if (proveedorEditando) {
        // UPDATE
        const { error } = await supabaseCliente
          .from("Proveedor")
          .update({
            PROV_nombre: datos.nombre.trim(),
            PROV_correo: datos.correo.trim(),
            PROV_telefono: datos.telefono.trim() || null,
            PROV_direccion: datos.direccion.trim() || null,
          })
          .eq("PROV_CUIT", cuitNumerico);

        if (error) throw new Error(error.message);
      } else {
        // INSERT
        const objetoInsert: ProveedorInsercion = {
          PROV_CUIT: cuitNumerico,
          PROV_nombre: datos.nombre.trim(),
          PROV_correo: datos.correo.trim(),
          PROV_telefono: datos.telefono.trim() || null,
          PROV_direccion: datos.direccion.trim() || null,
        };
        const { error } = await supabaseCliente
          .from("Proveedor")
          .insert([objetoInsert]);
        if (error) throw new Error(error.message);
      }

      await cargarProveedoresDesdeSupabase();
      setModalAbierto(false);
      setProveedorEditando(null);
      const nombreEmpresaFormateado = formatearNombreEmpresa(datos.nombre);
      mostrarNotificacion(
        proveedorEditando
          ? `Se editó "${nombreEmpresaFormateado}" con éxito`
          : `Se agregó "${nombreEmpresaFormateado}" con éxito`,
        "exito",
      );
    } catch (err: unknown) {
      const desc =
        err instanceof Error ? err.message : "Error al guardar proveedor.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  const cerrarModalEliminar = () => {
    if (estaEliminando) return;
    setProveedorAEliminar(null);
  };

  const restaurarProveedor = async (proveedorRecuperar: Proveedor) => {
    try {
      const { error } = await supabaseCliente
        .from("Proveedor")
        .update({ PROV_activo: true })
        .eq("PROV_CUIT", proveedorRecuperar.cuit);

      if (error) {
        throw new Error(error.message);
      }

      setListaProveedores((previos) =>
        previos.map((p) =>
          p.cuit === proveedorRecuperar.cuit
            ? { ...p, activo: true }
            : p,
        ),
      );

      mostrarNotificacion(
        `Se recuperó "${formatearNombreEmpresa(proveedorRecuperar.nombre)}" con éxito`,
        "exito",
      );
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : "Error al recuperar el proveedor.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const confirmarEliminarProveedor = async () => {
    if (!proveedorAEliminar) return;

    const proveedorCopia = { ...proveedorAEliminar };
    setEstaEliminando(true);
    try {
      const { count, error: errorVerificacion } = await supabaseCliente
        .from("Equipo")
        .select("EQP_ID", { count: "exact", head: true })
        .eq("PROV_CUIT", proveedorCopia.cuit)
        .eq("EQP_activo", true);

      if (errorVerificacion) throw new Error(errorVerificacion.message);
      if (count && count > 0) {
        throw new Error(
          "existen registros activos asociados.",
        );
      }

      const { error } = await supabaseCliente
        .from("Proveedor")
        .update({ PROV_activo: false })
        .eq("PROV_CUIT", proveedorCopia.cuit);

      if (error) {
        throw new Error(error.message);
      }

      setListaProveedores((previos) =>
        previos.map((p) =>
          p.cuit === proveedorCopia.cuit ? { ...p, activo: false } : p,
        ),
      );
      setProveedorAEliminar(null);

      const nombreEmpresaFormateado = formatearNombreEmpresa(
        proveedorCopia.nombre,
      );
      mostrarNotificacion(
        `Se borró "${nombreEmpresaFormateado}" con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarProveedor(proveedorCopia),
        },
      );
    } catch (errorCapturado: unknown) {
      if (errorCapturado instanceof Error) {
        mostrarNotificacion(`Error al inhabilitar: ${errorCapturado.message}`, "error");
      } else {
        mostrarNotificacion(
          "Ocurrió un error inesperado al inhabilitar el proveedor.",
          "error",
        );
      }
      setProveedorAEliminar(null);
    } finally {
      setEstaEliminando(false);
    }
  };

  const abrirModalCrear = () => {
    setProveedorEditando(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (proveedor: Proveedor) => {
    setProveedorEditando(proveedor);
    setModalAbierto(true);
  };


  const datosFormularioIniciales = useMemo<Partial<FormularioNuevoProveedor> | undefined>(() => {
    return proveedorEditando
      ? {
          cuit: String(proveedorEditando.cuit),
          nombre: proveedorEditando.nombre,
          correo: proveedorEditando.correo,
          telefono: proveedorEditando.telefono,
          direccion: proveedorEditando.direccion,
        }
      : undefined;
  }, [proveedorEditando]);

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>
        <BarraFiltros
          tooltipAgregar="Nuevo proveedor"
          terminoBusqueda={terminoBusqueda}
          alCambiarBusqueda={setTerminoBusqueda}
          placeholderBusqueda="Buscar por CUIT o nombre..."
          alHacerClicAgregar={abrirModalCrear}
          alHacerClicFiltrar={() => setModalFiltrosAbierto((prev) => !prev)}
          tooltipFiltrar="Filtrar proveedores"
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
          alReintentar={cargarProveedoresDesdeSupabase}
          estaVacio={proveedoresFiltrados.length === 0}
          mensajeVacio={terminoBusqueda ? "Ningún proveedor coincide con tu búsqueda" : "No hay proveedores registrados"}
          iconoVacio={<Truck size={32} />}
        >
          <TablaDatos
            claseContenedor={estilos.tablaProveedoresCompactaMovil}
            alHacerClicFila={(p) => {
              if (window.matchMedia("(max-width: 768px)").matches) {
                setProveedorDetalle(p);
              }
            }}
            columnas={[
              {
                id: 'cuit',
                cabecera: 'CUIT',
                direccionInicial: 'desc',
                obtenerValorOrden: (p) => p.cuit,
                renderCelda: (p) => p.cuit
              },
              {
                id: 'proveedor',
                cabecera: 'Razón social',
                direccionInicial: 'asc',
                obtenerValorOrden: (p) => p.nombre,
                renderCelda: (p) => (
                  <div className={estilos.celdaEntidad}>
                    <Avatar initials={p.nombre.substring(0, 2).toUpperCase()} title={p.nombre} size={28} tipo="empresa" />
                    <div className={estilos.infoEntidad}>
                      <span className={estilos.nombreEntidad}>{p.nombre}</span>
                      <span className={estilos.correoSecundarioMovil}>
                        <Mail size={12} className={estilos.iconoSecundarioMovil} aria-hidden="true" />
                        <span className={estilos.textoSecundarioMovil}>{p.correo || p.telefono || "Sin contacto"}</span>
                      </span>
                    </div>
                    <MoreVertical size={16} className={estilos.iconoTresPuntosMovil} aria-hidden="true" />
                  </div>
                )
              },
              {
                id: 'correo',
                cabecera: 'Correo electrónico',
                etiquetaMovil: 'Correo',
                direccionInicial: 'asc',
                obtenerValorOrden: (p) => p.correo,
                renderCelda: (p) => (
                  <div className={estilos.celdaConIcono}>
                    <Mail size={14} className={estilos.iconoCelda} />
                    <span>{p.correo || "No registrado"}</span>
                  </div>
                )
              },
              {
                id: 'telefono',
                cabecera: 'Teléfono',
                direccionInicial: 'asc',
                obtenerValorOrden: (p) => p.telefono,
                renderCelda: (p) => (
                  <div className={estilos.celdaConIcono}>
                    <Phone size={14} className={estilos.iconoCelda} />
                    <span>{p.telefono || "No registrado"}</span>
                  </div>
                )
              },
              {
                id: 'direccion',
                cabecera: 'Dirección',
                direccionInicial: 'asc',
                obtenerValorOrden: (p) => p.direccion,
                renderCelda: (p) => (
                  <div className={estilos.celdaConIcono}>
                    <MapPin size={14} className={estilos.iconoCelda} />
                    <span>{p.direccion || "No registrado"}</span>
                  </div>
                )
              },
              {
                id: 'acciones',
                cabecera: '',
                ordenable: false,
                alineacion: 'right',
                esColumnaAcciones: true,
                renderCelda: (p) => {
                  const estaInhabilitado = p.activo === false;
                  const acciones: AccionCelda[] = [
                    {
                      icono: Pencil,
                      onClick: () => abrirModalEditar(p),
                      titulo: estaInhabilitado
                        ? "No se puede editar un proveedor inhabilitado"
                        : "Editar",
                      deshabilitado: estaInhabilitado,
                    }
                  ];
                  if (estaInhabilitado) {
                    acciones.push({
                      icono: RotateCcw,
                      onClick: () => restaurarProveedor(p),
                      titulo: "Restaurar",
                      variante: 'restaurar',
                    });
                  } else {
                    acciones.push({
                      icono: Trash2,
                      onClick: () => setProveedorAEliminar(p),
                      titulo: "Inhabilitar",
                    });
                  }
                  return (
                    <div className={estilosLocales.accionesCelda}>
                      {acciones.map((acc, idx) => {
                        const Icono = acc.icono;
                        return (
                          <BotonIconoFila key={idx} accion={acc}>
                            <Icono size={14} />
                          </BotonIconoFila>
                        );
                      })}
                    </div>
                  );
                }
              }
            ]}
            datos={proveedoresFiltrados}
            claveFila={(p) => String(p.cuit)}
            inhabilitado={(p) => p.activo === false}
          />
        </ListaGenerica>
      </div>

      <FormularioProveedor
        estaAbierto={modalAbierto}
        alCerrar={() => setModalAbierto(false)}
        alGuardar={manejarGuardarProveedor}
        estaGuardando={estaGuardando}
        datosIniciales={datosFormularioIniciales}
        proveedoresExistentes={listaProveedores}
      />

      <ModalConfirmacion
        estaAbierto={proveedorAEliminar !== null}
        titulo="Inhabilitar proveedor"
        mensaje={`¿Estás seguro de que deseas eliminar al proveedor "${proveedorAEliminar?.nombre || ""}"?`}
        textoConfirmar="Inhabilitar"
        textoCancelar="Cancelar"
        alConfirmar={confirmarEliminarProveedor}
        alCancelar={cerrarModalEliminar}
        estaCargando={estaEliminando}
        variante="peligro"
      />

      <Modal
        estaAbierto={proveedorDetalle !== null}
        alCerrar={() => setProveedorDetalle(null)}
        ariaLabelledby="titulo-detalle-proveedor"
        anchoMaximo="480px"
        cerrarAlClicFuera
      >
        {proveedorDetalle && (
          <div className={estilos.detalleProveedorContenedor}>
            <div
              className={`${estilos.detalleProveedorCabecera} ${
                proveedorDetalle.activo === false
                  ? estilos.detalleProveedorCabeceraInactiva
                  : estilos.detalleProveedorCabeceraActiva
              }`}
            >
              <div className={estilos.detalleProveedorAvatarWrapper}>
                <Avatar
                  initials={proveedorDetalle.nombre.substring(0, 2).toUpperCase()}
                  title={proveedorDetalle.nombre}
                  size={44}
                  tipo="empresa"
                />
              </div>
              <div className={estilos.detalleProveedorTitulos}>
                <div className={estilos.detalleProveedorTipo}>
                  <Truck size={11} aria-hidden="true" />
                  <span>Proveedor</span>
                </div>
                <h3 id="titulo-detalle-proveedor" className={estilos.detalleProveedorNombre}>
                  {proveedorDetalle.nombre}
                </h3>
              </div>
              <div className={estilos.detalleProveedorDerechaCabecera}>
                <button
                  type="button"
                  className={estilos.botonCerrarDetalle}
                  onClick={() => setProveedorDetalle(null)}
                  aria-label="Cerrar detalle de proveedor"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className={estilos.detalleProveedorCuerpo}>
              <div className={estilos.detalleProveedorMetaGrid}>
                <div className={estilos.detalleProveedorItem}>
                  <div className={estilos.detalleProveedorEtiqueta}>
                    <Hash size={11} strokeWidth={2} aria-hidden="true" />
                    <span>CUIT</span>
                  </div>
                  <div className={estilos.detalleProveedorValor}>{proveedorDetalle.cuit}</div>
                </div>
                <div className={estilos.detalleProveedorItem}>
                  <div className={estilos.detalleProveedorEtiqueta}>
                    <Mail size={11} strokeWidth={2} aria-hidden="true" />
                    <span>CORREO ELECTRÓNICO</span>
                  </div>
                  <div className={estilos.detalleProveedorValor}>
                    {proveedorDetalle.correo || "No registrado"}
                  </div>
                </div>
                <div className={estilos.detalleProveedorItem}>
                  <div className={estilos.detalleProveedorEtiqueta}>
                    <Phone size={11} strokeWidth={2} aria-hidden="true" />
                    <span>TELÉFONO</span>
                  </div>
                  <div className={estilos.detalleProveedorValor}>
                    {proveedorDetalle.telefono || "No registrado"}
                  </div>
                </div>
                <div className={estilos.detalleProveedorItem}>
                  <div className={estilos.detalleProveedorEtiqueta}>
                    <MapPin size={11} strokeWidth={2} aria-hidden="true" />
                    <span>DIRECCIÓN</span>
                  </div>
                  <div className={estilos.detalleProveedorValor}>
                    {proveedorDetalle.direccion || "No registrada"}
                  </div>
                </div>
              </div>
            </div>

            <div className={estilos.detalleProveedorPie}>
              {proveedorDetalle.activo === false ? (
                <BotonAccion
                  texto="Restaurar proveedor"
                  variante="confirmar"
                  icono={<RotateCcw size={15} />}
                  onClick={() => {
                    const prov = proveedorDetalle;
                    setProveedorDetalle(null);
                    restaurarProveedor(prov);
                  }}
                />
              ) : (
                <>
                  <BotonAccion
                    texto="Inhabilitar"
                    variante="peligro"
                    icono={<Trash2 size={15} />}
                    onClick={() => {
                      const prov = proveedorDetalle;
                      setProveedorDetalle(null);
                      setProveedorAEliminar(prov);
                    }}
                  />
                  <BotonAccion
                    texto="Editar proveedor"
                    variante="confirmar"
                    icono={<Pencil size={15} />}
                    onClick={() => {
                      const prov = proveedorDetalle;
                      setProveedorDetalle(null);
                      abrirModalEditar(prov);
                    }}
                  />
                </>
              )}
            </div>
          </div>
        )}
      </Modal>

    </>
  );
};

export default TabProveedores;
