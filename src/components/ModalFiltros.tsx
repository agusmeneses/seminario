import React, { useEffect, useRef, useState } from "react";
import { SlidersHorizontal, X, RotateCcw, Check, ChevronDown } from "lucide-react";
import { Modal } from "./Modal";
import { BotonAccion } from "./BotonAccion";
import {
  GrupoFiltro,
  ValoresFiltro,
  filtrosIniciales,
  contarFiltros,
} from "../lib/utilsFiltros";
import estilos from "./ModalFiltros.module.css";
import estilosFormulario from "./ModalFormulario.module.css";

interface PropiedadesModalFiltros {
  estaAbierto: boolean;
  titulo?: string;
  grupos: GrupoFiltro[];
  valores: ValoresFiltro;
  alCerrar: () => void;
  alAplicar: (valores: ValoresFiltro) => void;
}

export const ModalFiltros: React.FC<PropiedadesModalFiltros> = ({
  estaAbierto,
  titulo = "Filtrar",
  grupos,
  valores,
  alCerrar,
  alAplicar,
}) => {
  const [borrador, setBorrador] = useState<ValoresFiltro>({});
  const [menuAbierto, setMenuAbierto] = useState<string | null>(null);
  const refCuerpo = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (estaAbierto) {
      setBorrador({ ...valores });
      setMenuAbierto(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estaAbierto]);

  useEffect(() => {
    const manejarClicFuera = (evento: MouseEvent) => {
      if (
        refCuerpo.current &&
        !refCuerpo.current.contains(evento.target as Node)
      ) {
        setMenuAbierto(null);
      }
    };
    document.addEventListener("mousedown", manejarClicFuera);
    return () => document.removeEventListener("mousedown", manejarClicFuera);
  }, []);

  const cantidadAplicados = contarFiltros(grupos, borrador);

  const alternarChip = (idGrupo: string, valor: string) => {
    setBorrador((prev) => {
      const actual = prev[idGrupo] || [];
      const siguiente = actual.includes(valor)
        ? actual.filter((v) => v !== valor)
        : [...actual, valor];
      return { ...prev, [idGrupo]: siguiente };
    });
  };

  const seleccionarValor = (idGrupo: string, valor: string) => {
    setBorrador((prev) => ({ ...prev, [idGrupo]: valor ? [valor] : [] }));
  };

  const aplicar = () => {
    alAplicar(borrador);
    setMenuAbierto(null);
    alCerrar();
  };

  const limpiar = () => {
    setBorrador({ ...filtrosIniciales });
  };

  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      anchoMaximo="400px"
      ariaLabelledby="tituloModalFiltros"
    >
      <div className={estilos.cabecera}>
        <div className={estilos.tituloConIcono}>
          <div className={estilos.contenedorIcono} aria-hidden="true">
            <SlidersHorizontal size={16} />
          </div>
          <div id="tituloModalFiltros" className={estilos.titulo}>
            {titulo}
          </div>
          {cantidadAplicados > 0 && (
            <span className={estilos.contador}>{cantidadAplicados}</span>
          )}
        </div>
        <button
          type="button"
          className={estilos.botonCerrar}
          onClick={alCerrar}
          aria-label="Cerrar filtros"
          title="Cerrar"
        >
          <X size={15} />
        </button>
      </div>

      <div ref={refCuerpo} className={estilos.cuerpo}>
        {grupos.map((grupo) => (
          <div key={grupo.id} className={estilos.grupo}>
            <p className={estilosFormulario.label}>
              <span className={estilosFormulario.labelText}>
                {grupo.etiqueta}
              </span>
            </p>

            {grupo.tipo === "chips" && (
              <div className={estilos.chips}>
                {(grupo.opciones || []).map((opcion) => {
                  const seleccionado = (borrador[grupo.id] || []).includes(
                    opcion.valor,
                  );
                  return (
                    <button
                      key={opcion.valor}
                      type="button"
                      className={`${estilos.chip} ${
                        seleccionado ? estilos.chipActivo : ""
                      }`}
                      onClick={() => alternarChip(grupo.id, opcion.valor)}
                      aria-pressed={seleccionado}
                    >
                      {seleccionado && <Check size={12} />}
                      {opcion.etiqueta}
                    </button>
                  );
                })}
              </div>
            )}

            {grupo.tipo === "select" && (
              <div className={estilosFormulario.contenedorSelectPersonalizado}>
                <button
                  type="button"
                  className={estilosFormulario.botonSelectPersonalizado}
                  onClick={() =>
                    setMenuAbierto(menuAbierto === grupo.id ? null : grupo.id)
                  }
                >
                  <span
                    className={`${estilosFormulario.textoSelectPersonalizado} ${
                      borrador[grupo.id]?.[0]
                        ? ""
                        : estilosFormulario.textoPlaceholder
                    }`}
                  >
                    {(grupo.opciones || []).find(
                      (opcion) => opcion.valor === borrador[grupo.id]?.[0],
                    )?.etiqueta || "Todos"}
                  </span>
                  <ChevronDown
                    size={14}
                    className={`${estilosFormulario.dropdownIconPersonalizado} ${
                      menuAbierto === grupo.id
                        ? estilosFormulario.dropdownIconRotado
                        : ""
                    }`}
                  />
                </button>
                {menuAbierto === grupo.id && (
                  <div className={estilosFormulario.listaOpcionesPersonalizada}>
                    <button
                      type="button"
                      className={`${estilosFormulario.opcionPersonalizada} ${
                        !borrador[grupo.id]?.[0]
                          ? estilosFormulario.opcionPersonalizadaSeleccionada
                          : ""
                      }`}
                      onClick={() => {
                        seleccionarValor(grupo.id, "");
                        setMenuAbierto(null);
                      }}
                    >
                      Todos
                    </button>
                    {(grupo.opciones || []).map((opcion) => {
                      const estaSeleccionado =
                        borrador[grupo.id]?.[0] === opcion.valor;
                      return (
                        <button
                          key={opcion.valor}
                          type="button"
                          className={`${estilosFormulario.opcionPersonalizada} ${
                            estaSeleccionado
                              ? estilosFormulario.opcionPersonalizadaSeleccionada
                              : ""
                          }`}
                          onClick={() => {
                            seleccionarValor(grupo.id, opcion.valor);
                            setMenuAbierto(null);
                          }}
                        >
                          {opcion.etiqueta}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {grupo.tipo === "texto" && (
              <div className={estilosFormulario.input}>
                <input
                  type="text"
                  className={estilosFormulario.inputElemento}
                  placeholder={grupo.placeholder || "Buscar..."}
                  value={borrador[grupo.id]?.[0] || ""}
                  onChange={(e) => seleccionarValor(grupo.id, e.target.value)}
                  aria-label={grupo.etiqueta}
                />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className={estilos.pie}>
        <BotonAccion
          variante="cancelar"
          type="button"
          texto="Limpiar filtros"
          icono={<RotateCcw size={13} />}
          onClick={limpiar}
        />
        <BotonAccion
          variante="confirmar"
          type="button"
          texto="Aplicar filtros"
          icono={<SlidersHorizontal size={13} />}
          onClick={aplicar}
        />
      </div>
    </Modal>
  );
};

export default ModalFiltros;