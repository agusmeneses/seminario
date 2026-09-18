import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Building } from "lucide-react";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { Tabla, ColumnaTabla } from "../../components/Tabla";
import { BarraFiltros } from "../../components/BarraFiltros";
import { FormularioEmpresaExterna } from "./FormularioEmpresaExterna";

import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { EmpresaExternaTabla, EmpresaExternaInsercion } from "../../types/database";
import { EmpresaExterna, FormularioNuevaEmpresaExterna } from "../../types/empresaExterna";
import { coincideBusqueda } from "../../lib/utilsBusqueda";
import estilos from "./VistaEmpresasExternas.module.css";

const formatearNombreEmpresa = (nombre: string): string => {
  const nombreLimpio = nombre.trim();
  if (nombreLimpio.length > 10) {
    return `${nombreLimpio.slice(0, 10).trimEnd()}...`;
  }
  return nombreLimpio;
};

export const VistaEmpresasExternas: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();
  const [listaEmpresas, setListaEmpresas] = useState<EmpresaExterna[]>([]);
  const [mapaCatalogoEspecialidades, setMapaCatalogoEspecialidades] = useState<
    Record<string, string>
  >({});
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>("");
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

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
          .eq("EMPEX_activo", true)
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
          .select("ESP_ID, ESP_nombre")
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
        (respuestaCatalogo.data as { ESP_ID: number; ESP_nombre: string }[]).forEach(
          (esp) => {
            catalogo[String(esp.ESP_ID)] = esp.ESP_nombre;
          },
        );
      }
      setMapaCatalogoEspecialidades(catalogo);

      // Agrupar especialidades por EMPEX_CUIT
      const especialidadesPorEmpresa: Record<number, string[]> = {};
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
            especialidadesPorEmpresa[cuit].push(nombreEsp);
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

  const empresasFiltradas = useMemo(() => {
    return listaEmpresas.filter((item) =>
      coincideBusqueda(
        [
          item.cuit,
          item.nombre,
          item.correo,
          item.telefono,
          item.especialidades.join(" "),
        ],
        terminoBusqueda,
      ),
    );
  }, [listaEmpresas, terminoBusqueda]);

  const manejarGuardarEmpresa = async (datos: FormularioNuevaEmpresaExterna) => {
    setEstaGuardando(true);
    try {
      const cuitNumerico = Number(datos.cuit.trim());

      // 1. Insertar en la tabla Empresa_Externa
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

      // 2. Insertar en la tabla Especialidades_EmpresaExterna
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

      // 3. Actualizar estado local reactivamente sin necesidad de recargar la página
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
      };

      setListaEmpresas((previas) =>
        [...previas, nuevaEmpresa].sort((a, b) =>
          a.nombre.localeCompare(b.nombre),
        ),
      );

      setModalAbierto(false);
      const nombreEmpresaFormateado = formatearNombreEmpresa(datos.nombre);
      mostrarNotificacion(
        `Se agregó "${nombreEmpresaFormateado}" con éxito`,
        "exito",
      );
    } catch (err: unknown) {
      const desc =
        err instanceof Error ? err.message : "Error al guardar empresa externa.";
      console.error(desc);
      mostrarNotificacion(desc, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  const abrirModalCrear = () => {
    setModalAbierto(true);
  };

  const columnas: ColumnaTabla<EmpresaExterna>[] = [
    { clave: "cuit", titulo: "CUIT", ancho: "120px" },
    { clave: "nombre", titulo: "Nombre" },
    { clave: "correo", titulo: "Correo electrónico" },
    { clave: "telefono", titulo: "Teléfono" },
    {
      clave: "especialidades",
      titulo: "Especialidades",
      renderizar: (fila) =>
        fila.especialidades && fila.especialidades.length > 0
          ? fila.especialidades.join(", ")
          : "Sin especialidad",
    },
  ];

  return (
    <>
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          <SeccionCabecera titulo="Empresas externas" />

          <BarraFiltros
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por CUIT, nombre, correo o especialidad..."
            alHacerClicAgregar={abrirModalCrear}
          />

          <Tabla
            filas={empresasFiltradas}
            obtenerIdFila={(empresa) => String(empresa.cuit)}
            columnas={columnas}
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={cargarEmpresasDesdeSupabase}
            textoVacio="No se encontraron empresas externas"
            subtextoVacio="Agrega una nueva empresa externa para comenzar."
            iconoVacio={<Building size={32} />}
          />
        </div>
      </main>

      <FormularioEmpresaExterna
        estaAbierto={modalAbierto}
        alCerrar={() => setModalAbierto(false)}
        alGuardar={manejarGuardarEmpresa}
        estaGuardando={estaGuardando}
        empresasExistentes={listaEmpresas}
      />
    </>
  );
};

export default VistaEmpresasExternas;
