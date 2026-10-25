import React, { useState, useEffect, useMemo } from 'react';
import { X, FileDown } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { BotonAccion } from '../../components/BotonAccion';
import { Equipo } from '../../types/equipo';
import { TipoEquipo } from '../../types/tipoEquipo';
import { Ubicacion } from '../../types/ubicacion';
import { exportarCodigosBarraPDF } from './generadorPDFCodigosBarra';
import estilos from './ModalExportarCodigosBarra.module.css';

interface PropiedadesModalExportarCodigosBarra {
  estaAbierto: boolean;
  alCerrar: () => void;
  equipos: Equipo[];
  tiposEquipo: TipoEquipo[];
  ubicaciones: Ubicacion[];
}

export const ModalExportarCodigosBarra: React.FC<PropiedadesModalExportarCodigosBarra> = ({
  estaAbierto,
  alCerrar,
  equipos,
  tiposEquipo,
  ubicaciones,
}) => {
  const [seleccionados, setSeleccionados] = useState<Set<number>>(new Set());

  // Al abrir el modal, seleccionar todos los equipos por defecto
  useEffect(() => {
    if (estaAbierto) {
      setSeleccionados(new Set(equipos.map((e) => e.id)));
    }
  }, [estaAbierto, equipos]);

  // Agrupamiento por tipo de equipo
  const grupos = useMemo(() => {
    const mapa = new Map<number, { teqId: number; tipoNombre: string; equipos: Equipo[] }>();

    equipos.forEach((eq) => {
      const teqId = eq.teqId || 0;
      const tipoObj = tiposEquipo.find((t) => t.id === teqId);
      const tipoNombre = tipoObj?.nombre || 'Otros Equipos';

      if (!mapa.has(teqId)) {
        mapa.set(teqId, { teqId, tipoNombre, equipos: [] });
      }
      mapa.get(teqId)?.equipos.push(eq);
    });

    return Array.from(mapa.values());
  }, [equipos, tiposEquipo]);

  if (!estaAbierto) return null;

  const alternarEquipo = (id: number) => {
    setSeleccionados((prev) => {
      const nuevo = new Set(prev);
      if (nuevo.has(id)) {
        nuevo.delete(id);
      } else {
        nuevo.add(id);
      }
      return nuevo;
    });
  };

  const alternarGrupo = (equiposGrupo: Equipo[]) => {
    const todosSeleccionados = equiposGrupo.every((e) => seleccionados.has(e.id));
    setSeleccionados((prev) => {
      const nuevo = new Set(prev);
      equiposGrupo.forEach((e) => {
        if (todosSeleccionados) {
          nuevo.delete(e.id);
        } else {
          nuevo.add(e.id);
        }
      });
      return nuevo;
    });
  };

  const seleccionarTodos = () => {
    setSeleccionados(new Set(equipos.map((e) => e.id)));
  };

  const deseleccionarTodos = () => {
    setSeleccionados(new Set());
  };

  const manejarGenerarPDF = () => {
    const equiposFiltrados = equipos.filter((e) => seleccionados.has(e.id));
    if (equiposFiltrados.length === 0) return;

    exportarCodigosBarraPDF({
      equipos: equiposFiltrados,
      tiposEquipo,
      ubicaciones,
    });

    alCerrar();
  };

  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      anchoMaximo="640px"
      cerrarAlClicFuera
      ariaLabelledby="tituloModalExportarCodigos"
      className={estilos.contenedorModal}
    >
      <div className={estilos.cabecera}>
        <div className={estilos.titulo} id="tituloModalExportarCodigos">
          <FileDown size={18} />
          <span>Exportar códigos de barra a PDF</span>
        </div>
        <button
          type="button"
          className={estilos.botonCerrar}
          onClick={alCerrar}
          title="Cerrar modal"
          aria-label="Cerrar modal"
        >
          <X size={16} />
        </button>
      </div>

      <div className={estilos.cuerpo}>
        <div className={estilos.barraHerramientas}>
          <span className={estilos.contadorSeleccion}>
            {seleccionados.size} de {equipos.length} equipos seleccionados
          </span>
          <div className={estilos.botonesRapidos}>
            <button
              type="button"
              className={estilos.botonTexto}
              onClick={seleccionarTodos}
            >
              Seleccionar todos
            </button>
            <button
              type="button"
              className={estilos.botonTexto}
              onClick={deseleccionarTodos}
            >
              Deseleccionar todos
            </button>
          </div>
        </div>

        <div className={estilos.listaGrupos}>
          {grupos.map((grupo) => {
            const todosDelGrupo = grupo.equipos.every((e) => seleccionados.has(e.id));
            const algunoDelGrupo = grupo.equipos.some((e) => seleccionados.has(e.id));

            return (
              <div key={grupo.teqId} className={estilos.seccionGrupo}>
                <div
                  className={estilos.cabeceraGrupo}
                  onClick={() => alternarGrupo(grupo.equipos)}
                >
                  <div className={estilos.cabeceraGrupoIzquierda}>
                    <input
                      type="checkbox"
                      className={estilos.checkboxPersonalizado}
                      checked={todosDelGrupo}
                      ref={(el) => {
                        if (el) el.indeterminate = !todosDelGrupo && algunoDelGrupo;
                      }}
                      onChange={() => alternarGrupo(grupo.equipos)}
                      onClick={(e) => e.stopPropagation()}
                    />
                    <span className={estilos.tituloGrupo}>{grupo.tipoNombre}</span>
                  </div>
                  <span className={estilos.conteoGrupo}>
                    {grupo.equipos.filter((e) => seleccionados.has(e.id)).length} de{' '}
                    {grupo.equipos.length}
                  </span>
                </div>

                <div className={estilos.filasEquipos}>
                  {grupo.equipos.map((equipo) => {
                    const estaSeleccionado = seleccionados.has(equipo.id);
                    return (
                      <div
                        key={equipo.id}
                        className={`${estilos.filaEquipo} ${
                          estaSeleccionado ? estilos.filaEquipoSeleccionada : ''
                        }`}
                        onClick={() => alternarEquipo(equipo.id)}
                      >
                        <input
                          type="checkbox"
                          className={estilos.checkboxPersonalizado}
                          checked={estaSeleccionado}
                          onChange={() => alternarEquipo(equipo.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <div className={estilos.infoEquipo}>
                          <div className={estilos.filaTitulo}>
                            <span className={estilos.idEquipoTexto}>
                              #{String(equipo.id).padStart(3, '0')}
                            </span>
                            <span className={estilos.separadorPipe}>|</span>
                            <span className={estilos.nombreEquipo}>{equipo.nombre}</span>
                          </div>
                          <span className={estilos.metaEquipo}>
                            {equipo.marca || ''} {equipo.modelo ? `· ${equipo.modelo}` : ''}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className={estilos.pie}>
        <BotonAccion
          variante="confirmar"
          texto={`Exportar PDF (${seleccionados.size})`}
          icono={<FileDown size={15} />}
          posicionIcono="derecha"
          disabled={seleccionados.size === 0}
          onClick={manejarGenerarPDF}
          title={
            seleccionados.size === 0
              ? 'Selecciona al menos un equipo'
              : 'Generar documento imprimible con códigos de barra'
          }
        />
      </div>
    </Modal>
  );
};

export default ModalExportarCodigosBarra;
