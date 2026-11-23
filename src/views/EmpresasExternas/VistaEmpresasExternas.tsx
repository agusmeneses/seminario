import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Building, RotateCcw, Pencil, Trash2, Mail, Phone, BookOpenText, MoreVertical } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { ListaGenerica, TablaDatos } from "../../components/Listado";
import { BotonIconoFila, AccionCelda } from "../../components/Listado/BotonIconoFila";
import { Avatar } from "../../components/Avatar";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioEmpresaExterna } from "./FormularioEmpresaExterna";
import estilosLocales from "../../components/Listado/Listado.module.css";
import { ModalConfirmacion } from "../../components/ModalConfirmacion";
import { ModalFichaLaboral } from "../../components/ModalFichaLaboral";

import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { EmpresaExternaTabla, EmpresaExternaInsercion } from "../../types/database";
import { EmpresaExterna, FormularioNuevaEmpresaExterna } from "../../types/empresaExterna";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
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
import estilos from "./VistaEmpresasExternas.module.css";

const formatearNombreEmpresa = (nombre: string): string => {
  const nombreLimpio = nombre.trim();
  if (nombreLimpio.length > 20) {
    return `${nombreLimpio.slice(0, 20).trimEnd()}...`;
  }
  return nombreLimpio;
};

export interface PropiedadesVistaEmpresasExternas {
  alNavegarAOR?: (orId: string) => void;
}

export const VistaEmpresasExternas: React.FC<PropiedadesVistaEmpresasExternas> = ({
  alNavegarAOR,
}) => {
  const { mostrarNotificacion } = useNotificacion();
  const [listaEmpresas, setListaEmpresas] = useState<EmpresaExterna[]>([]);
  const [mapaCatalogoEspecialidades, setMapaCatalogoEspecialidades] = useState<
    Record<string, string>
  >({});
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");

  const [valoresFiltros, setValoresFiltros] = useState<ValoresFiltro>({
    ...filtrosIniciales,
  });
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);

  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  // Estados para edición
  const [empresaEditando, setEmpresaEditando] = useState<EmpresaExterna | null>(
    null,
  );
  // Estado para modal ficha laboral
  const [empresaFichaLaboral, setEmpresaFichaLaboral] = useState<EmpresaExterna | null>(null);

  // Estados para inhabilitación / baja lógica
  const [empresaAEliminar, setEmpresaAEliminar] = useState<EmpresaExterna | null>(
    null,
  );
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);

  const cargarEmpresasDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [
        respuestaEmpresas,
        respuestaEspecialidades,
        respuestaCatalogo,
      ] = await Promise.all([
        supabaseCliente
          .from("Empresa_Externa")
          .select("*")
          .order("EMPEX_nombre", { ascending: true }),
        supabaseCliente
          .from("Especialidades_EmpresaExterna")
          .select(`
            EMPEX_CUIT,
            ESP_ID,
            Especialidad (
              ESP_ID,
              ESP_nombre
            )
          `)
          .eq("ESPEMPEX_activo", true),
        supabaseCliente
          .from("Especialidad")
          .select("ESP_ID, ESP_nombre, ESP_icono")
          .eq("ESP_activo", true),
      ]);

      if (respuestaEmpresas.error) {
        throw new Error(respuestaEmpresas.error.message);
      }
      if (respuestaEspecialidades.error) {
        throw new Error(respuestaEspecialidades.error.message);
      }

      // Guardar mapa catálogo de especialidades para actualizaciones reactivas
      const catalogo: Record<string, string> = {};
      if (respuestaCatalogo.data) {
        (respuestaCatalogo.data as { ESP_ID: number; ESP_nombre: string; ESP_icono?: string | null }[]).forEach(
          (esp) => {
            catalogo[String(esp.ESP_ID)] = esp.ESP_nombre;
          },
        );
      }
      setMapaCatalogoEspecialidades(catalogo);

      // Agrupar especialidades por EMPEX_CUIT
      const especialidadesPorEmpresa: Record<number, string[]> = {};
      const especialidadesIdsPorEmpresa: Record<number, string[]> = {};

      if (respuestaEspecialidades.data) {
        respuestaEspecialidades.data.forEach((reg: any) => {
          const cuit = reg.EMPEX_CUIT;
          const objetoEspecialidad = Array.isArray(reg.Especialidad)
            ? reg.Especialidad[0]
            : reg.Especialidad;
          const nombreEsp = objetoEspecialidad?.ESP_nombre;
          if (nombreEsp) {
            if (!especialidadesPorEmpresa[cuit]) {
              especialidadesPorEmpresa[cuit] = [];
            }
            if (!especialidadesIdsPorEmpresa[cuit]) {
              especialidadesIdsPorEmpresa[cuit] = [];
            }
            especialidadesPorEmpresa[cuit].push(nombreEsp);
            especialidadesIdsPorEmpresa[cuit].push(String(reg.ESP_ID));
          }
        });
      }

      const registrosMapeados: EmpresaExterna[] = (
        (respuestaEmpresas.data as EmpresaExternaTabla[]) || []
      ).map((registro) => ({
        cuit: registro.EMPEX_CUIT,
        nombre: registro.EMPEX_nombre,
        correo: registro.EMPEX_correo,
        telefono: registro.EMPEX_telefono,
        activo: registro.EMPEX_activo,
        especialidades: especialidadesPorEmpresa[registro.EMPEX_CUIT] || [],
        especialidadesIds: especialidadesIdsPorEmpresa[registro.EMPEX_CUIT] || [],
      }));

      setListaEmpresas(registrosMapeados);
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : "Error inesperado al cargar empresas externas.";
      console.error(desc);
      setMensajeError(desc);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarEmpresasDesdeSupabase();
  }, [cargarEmpresasDesdeSupabase]);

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

  const empresasFiltradas = useMemo(() => {
    return listaEmpresas.filter((item) => {
      const coincideRegistroFiltro = coincideRegistro(item.activo, valoresFiltros);
      const coincideBusquedaTexto = coincideBusqueda(
        [item.nombre, item.cuit],
        terminoBusqueda,
      );
      return coincideRegistroFiltro && coincideBusquedaTexto;
    });
  }, [listaEmpresas, terminoBusqueda, valoresFiltros]);

  const manejarGuardarEmpresa = async (datos: FormularioNuevaEmpresaExterna) => {
    setEstaGuardando(true);
    try {
      const cuitNumerico = Number(datos.cuit.trim());

      if (empresaEditando) {
        // --- EDICIÓN (HU-34) ---
        // 1. Actualizar Empresa_Externa
        const { error: errorEmpresa } = await supabaseCliente
          .from("Empresa_Externa")
          .update({
            EMPEX_nombre: datos.nombre.trim(),
            EMPEX_correo: datos.correo.trim(),
            EMPEX_telefono: datos.telefono.trim(),
          })
          .eq("EMPEX_CUIT", cuitNumerico);

        if (errorEmpresa) throw new Error(errorEmpresa.message);

        // 2. Actualizar especialidades asociadas en Especialidades_EmpresaExterna
        // Inactivar especialidades anteriores
        await supabaseCliente
          .from("Especialidades_EmpresaExterna")
          .update({ ESPEMPEX_activo: false })
          .eq("EMPEX_CUIT", cuitNumerico);

        // Upsert de las especialidades seleccionadas
        if (datos.especialidadesIds && datos.especialidadesIds.length > 0) {
          const upsertEspecialidades = datos.especialidadesIds.map((idEsp) => ({
            EMPEX_CUIT: cuitNumerico,
            ESP_ID: Number(idEsp),
            ESPEMPEX_activo: true,
          }));

          const { error: errorUpsert } = await supabaseCliente
            .from("Especialidades_EmpresaExterna")
            .upsert(upsertEspecialidades, { onConflict: "EMPEX_CUIT,ESP_ID" });

          if (errorUpsert) throw new Error(errorUpsert.message);
        }

        // 3. Actualizar estado local reactivamente sin recargar
        const nombresEspecialidades = (datos.especialidadesIds || []).map(
          (idEsp) => mapaCatalogoEspecialidades[idEsp] || "Especialidad",
        );

        setListaEmpresas((previas) =>
          previas
            .map((emp) =>
              emp.cuit === cuitNumerico
                ? {
                  ...emp,
                  nombre: datos.nombre.trim(),
                  correo: datos.correo.trim(),
                  telefono: datos.telefono.trim(),
                  especialidades: nombresEspecialidades,
                  especialidadesIds: datos.especialidadesIds || [],
                }
                : emp,
            )
            .sort((a, b) => a.nombre.localeCompare(b.nombre)),
        );

        setModalAbierto(false);
        setEmpresaEditando(null);
        mostrarNotificacion(
          `Se editó "${formatearNombreEmpresa(datos.nombre)}" con éxito`,
          "exito",
        );
      } else {
        // --- CREACIÓN (HU-32) ---
        // 1. Insertar en Empresa_Externa
        const objetoInsert: EmpresaExternaInsercion = {
          EMPEX_CUIT: cuitNumerico,
          EMPEX_nombre: datos.nombre.trim(),
          EMPEX_correo: datos.correo.trim(),
          EMPEX_telefono: datos.telefono.trim(),
          EMPEX_activo: true,
        };

        const { error: errorEmpresa } = await supabaseCliente
          .from("Empresa_Externa")
          .insert([objetoInsert]);

        if (errorEmpresa) {
          if (errorEmpresa.code === "23505") {
            throw new Error("Ya existe una empresa registrada con ese CUIT.");
          }
          throw new Error(errorEmpresa.message);
        }

        // 2. Insertar en Especialidades_EmpresaExterna
        if (datos.especialidadesIds && datos.especialidadesIds.length > 0) {
          const insercionesEspecialidades = datos.especialidadesIds.map(
            (idEsp) => ({
              EMPEX_CUIT: cuitNumerico,
              ESP_ID: Number(idEsp),
              ESPEMPEX_activo: true,
            }),
          );

          const { error: errorEspecialidades } = await supabaseCliente
            .from("Especialidades_EmpresaExterna")
            .insert(insercionesEspecialidades);

          if (errorEspecialidades) {
            throw new Error(errorEspecialidades.message);
          }
        }

        // 3. Actualizar estado local reactivamente
        const nombresEspecialidades = (datos.especialidadesIds || []).map(
          (idEsp) => mapaCatalogoEspecialidades[idEsp] || "Especialidad",
        );

        const nuevaEmpresa: EmpresaExterna = {
          cuit: cuitNumerico,
          nombre: datos.nombre.trim(),
          correo: datos.correo.trim(),
          telefono: datos.telefono.trim(),
          activo: true,
          especialidades: nombresEspecialidades,
          especialidadesIds: datos.especialidadesIds || [],
        };

        setListaEmpresas((previas) =>
          [...previas, nuevaEmpresa].sort((a, b) =>
            a.nombre.localeCompare(b.nombre),
          ),
        );

        setModalAbierto(false);
        mostrarNotificacion(
          `Se agregó "${formatearNombreEmpresa(datos.nombre)}" con éxito`,
          "exito",
        );
      }
    } catch (err: unknown) {
      const desc =
        err instanceof Error ? err.message : "Error al guardar empresa externa.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  // --- INHABILITACIÓN / BAJA LÓGICA (HU-33) ---
  const abrirModalEliminar = (empresa: EmpresaExterna) => {
    setEmpresaAEliminar(empresa);
  };

  const cerrarModalEliminar = () => {
    if (estaEliminando) return;
    setEmpresaAEliminar(null);
  };

  const restaurarEmpresa = async (empresaRecuperar: EmpresaExterna) => {
    try {
      const { error } = await supabaseCliente
        .from("Empresa_Externa")
        .update({ EMPEX_activo: true })
        .eq("EMPEX_CUIT", empresaRecuperar.cuit);

      if (error) throw new Error(error.message);

      setListaEmpresas((previas) =>
        previas.map((e) =>
          e.cuit === empresaRecuperar.cuit ? { ...e, activo: true } : e,
        ),
      );

      mostrarNotificacion(
        `Se recuperó "${formatearNombreEmpresa(empresaRecuperar.nombre)}" con éxito`,
        "exito",
      );
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : "Error al recuperar la empresa externa.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    }
  };

  const confirmarEliminarEmpresa = async () => {
    if (!empresaAEliminar) return;

    const empresaCopia = { ...empresaAEliminar };
    setEstaEliminando(true);
    try {
      // Baja lógica estricta: UPDATE EMPEX_activo = false (NO DELETE)
      const { error } = await supabaseCliente
        .from("Empresa_Externa")
        .update({ EMPEX_activo: false })
        .eq("EMPEX_CUIT", empresaCopia.cuit);

      if (error) {
        throw new Error(error.message);
      }

      // Remover inmediatamente de la lista activa en pantalla
      setListaEmpresas((previas) =>
        previas.map((e) =>
          e.cuit === empresaCopia.cuit ? { ...e, activo: false } : e,
        ),
      );
      setEmpresaAEliminar(null);

      const nombreFormateado = formatearNombreEmpresa(empresaCopia.nombre);
      mostrarNotificacion(
        `Se borró "${nombreFormateado}" con éxito`,
        "exito",
        {
          textoBoton: "Deshacer cambios",
          varianteBoton: "cancelar",
          iconoBoton: <RotateCcw size={13} />,
          duracionMs: 10000,
          alHacerClicBoton: () => restaurarEmpresa(empresaCopia),
        },
      );
    } catch (errorCapturado: unknown) {
      const desc =
        errorCapturado instanceof Error
          ? `Error al inhabilitar: ${errorCapturado.message}`
          : "Error inesperado al inhabilitar la empresa externa.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
      setEmpresaAEliminar(null);
    } finally {
      setEstaEliminando(false);
    }
  };

  const abrirModalCrear = () => {
    setEmpresaEditando(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (empresa: EmpresaExterna) => {
    setEmpresaEditando(empresa);
    setModalAbierto(true);
  };

  const datosFormularioIniciales:
    | Partial<FormularioNuevaEmpresaExterna>
    | undefined = useMemo(() => {
      return empresaEditando
        ? {
          cuit: String(empresaEditando.cuit),
          nombre: empresaEditando.nombre,
          correo: empresaEditando.correo,
          telefono: empresaEditando.telefono,
          especialidadesIds: empresaEditando.especialidadesIds || [],
        }
        : undefined;
    }, [empresaEditando]);

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera titulo="Empresas externas" />

          <BarraFiltros
            tooltipAgregar="Nueva empresa externa"
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por nombre o CUIT..."
            alHacerClicAgregar={abrirModalCrear}
            alHacerClicFiltrar={() => setModalFiltrosAbierto((prev) => !prev)}
            tooltipFiltrar="Filtrar empresas externas"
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
            alReintentar={cargarEmpresasDesdeSupabase}
            estaVacio={empresasFiltradas.length === 0}
            mensajeVacio={terminoBusqueda ? "Ninguna empresa coincide con tu búsqueda" : "No hay empresas registradas"}
            iconoVacio={<Building size={32} />}
          >
            <TablaDatos
              claseContenedor={estilos.tablaEmpresasCompactaMovil}
              alHacerClicFila={(e) => {
                if (window.matchMedia('(max-width: 768px)').matches) {
                  setEmpresaFichaLaboral(e);
                }
              }}
              columnas={[
                {
                  id: 'cuit',
                  cabecera: 'CUIT',
                  direccionInicial: 'desc',
                  obtenerValorOrden: (e) => e.cuit,
                  renderCelda: (e) => e.cuit
                },
                {
                  id: 'empresa',
                  cabecera: 'Razón social',
                  direccionInicial: 'asc',
                  obtenerValorOrden: (e) => e.nombre,
                  renderCelda: (e) => (
                    <div className={estilos.celdaEntidad}>
                      <Avatar initials={e.nombre.substring(0, 2).toUpperCase()} title={e.nombre} size={28} tipo="empresa" />
                      <div className={estilos.infoEntidad}>
                        <span className={estilos.nombreEntidad}>{e.nombre}</span>
                        <span className={estilos.cuitSecundarioMovil}>
                          <Mail size={12} className={estilos.iconoSecundarioMovil} aria-hidden="true" />
                          <span className={estilos.textoSecundarioMovil}>{e.correo}</span>
                        </span>
                      </div>
                      <MoreVertical size={16} className={estilos.iconoChevronMovil} aria-hidden="true" />
                    </div>
                  )
                },
                {
                  id: 'correo',
                  cabecera: 'Correo electrónico',
                  etiquetaMovil: 'Correo',
                  direccionInicial: 'asc',
                  obtenerValorOrden: (e) => e.correo,
                  renderCelda: (e) => (
                    <div className={estilos.celdaConIcono}>
                      <Mail size={14} className={estilos.iconoCelda} />
                      <span>{e.correo}</span>
                    </div>
                  )
                },
                {
                  id: 'telefono',
                  cabecera: 'Teléfono',
                  direccionInicial: 'asc',
                  obtenerValorOrden: (e) => e.telefono,
                  renderCelda: (e) => (
                    <div className={estilos.celdaConIcono}>
                      <Phone size={14} className={estilos.iconoCelda} />
                      <span>{e.telefono || '-'}</span>
                    </div>
                  )
                },
                {
                  id: 'acciones',
                  cabecera: '',
                  ordenable: false,
                  alineacion: 'right',
                  esColumnaAcciones: true,
                  renderCelda: (e) => {
                    const estaInhabilitado = e.activo === false;
                    const acciones: AccionCelda[] = [
                      { icono: BookOpenText, onClick: () => setEmpresaFichaLaboral(e), titulo: "Ficha laboral" },
                      {
                        icono: Pencil,
                        onClick: () => abrirModalEditar(e),
                        titulo: estaInhabilitado
                          ? "No se puede editar una empresa externa inhabilitada"
                          : "Editar",
                        deshabilitado: estaInhabilitado,
                      }
                    ];
                    if (estaInhabilitado) {
                      acciones.push({
                        icono: RotateCcw,
                        onClick: () => restaurarEmpresa(e),
                        titulo: "Restaurar",
                        variante: 'restaurar',
                      });
                    } else {
                      acciones.push({
                        icono: Trash2,
                        onClick: () => abrirModalEliminar(e),
                        titulo: "Eliminar",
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
              datos={empresasFiltradas}
              claveFila={(e) => e.cuit}
              inhabilitado={(e) => e.activo === false}
            />
          </ListaGenerica>
        </div>
      </main>

      <FormularioEmpresaExterna
        estaAbierto={modalAbierto}
        alCerrar={() => {
          setModalAbierto(false);
          setEmpresaEditando(null);
        }}
        alGuardar={manejarGuardarEmpresa}
        estaGuardando={estaGuardando}
        datosIniciales={datosFormularioIniciales}
        empresasExistentes={listaEmpresas}
      />

      <ModalConfirmacion
        estaAbierto={empresaAEliminar !== null}
        titulo="Inhabilitar empresa externa"
        mensaje={`¿Estás seguro de que deseas inhabilitar la empresa externa "${empresaAEliminar?.nombre || ""
          }"?`}
        textoConfirmar="Inhabilitar"
        textoCancelar="Cancelar"
        alConfirmar={confirmarEliminarEmpresa}
        alCancelar={cerrarModalEliminar}
        estaCargando={estaEliminando}
        variante="peligro"
      />


      <ModalFichaLaboral
        estaAbierto={empresaFichaLaboral !== null}
        alCerrar={() => setEmpresaFichaLaboral(null)}
        tipo="empresa"
        empresa={empresaFichaLaboral}
        alEditar={(emp) => {
          const e = emp as EmpresaExterna;
          setEmpresaFichaLaboral(null);
          abrirModalEditar(e);
        }}
        alInhabilitar={(emp) => {
          const e = emp as EmpresaExterna;
          setEmpresaFichaLaboral(null);
          abrirModalEliminar(e);
        }}
        alRestaurar={(emp) => {
          const e = emp as EmpresaExterna;
          setEmpresaFichaLaboral(null);
          restaurarEmpresa(e);
        }}
        alNavegarAOR={alNavegarAOR}
      />
    </>
  );
};

export default VistaEmpresasExternas;
