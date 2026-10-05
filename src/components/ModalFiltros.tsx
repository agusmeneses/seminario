import React, { useEffect, useRef, useState } from "react";
import { SlidersHorizontal, X, RotateCcw, Check, ChevronDown } from "lucide-react";
import { BotonAccion } from "./BotonAccion";
import {
  GrupoFiltro,
  ValoresFiltro,
  filtrosIniciales,
  GRUPO_REGISTRO,
} from "../lib/utilsFiltros";
import estilos from "./ModalFiltros.module.css";
import estilosFormulario from "./ModalFormulario.module.css";

interface PropiedadesModalFiltros {
  estaAbierto: boolean;
  titulo?: string;
  grupos: GrupoFiltro[];
  valores: ValoresFiltro;
  valoresIniciales?: ValoresFiltro;
  alCerrar: () => void;
  alAplicar: (valores: ValoresFiltro) => void;
}

/**
 * Evalúa si un grupo de filtros representa un estado binario
 * (por ejemplo Habilitados / Inhabilitados o Activos / Inactivos).
 */
const esFiltroBinario = (grupo: GrupoFiltro): boolean => {
  if (grupo.id === GRUPO_REGISTRO) return true;
  if (grupo.opciones && grupo.opciones.length === 2) {
    const v0 = grupo.opciones[0].valor.toLowerCase();
    const v1 = grupo.opciones[1].valor.toLowerCase();
    const e0 = grupo.opciones[0].etiqueta.toLowerCase();
    const e1 = grupo.opciones[1].etiqueta.toLowerCase();
    if (
      v0.includes("habilitad") ||
      v1.includes("habilitad") ||
      e0.includes("habilitad") ||
      e1.includes("habilitad") ||
      v0.includes("activ") ||
      v1.includes("activ") ||
      e0.includes("activ") ||
      e1.includes("activ")
    ) {
      return true;
    }
  }
  return false;
};

export const ModalFiltros: React.FC<PropiedadesModalFiltros> = ({
  estaAbierto,
  grupos,
  valores,
  valoresIniciales,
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
  }, [estaAbierto, valores]);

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

  if (!estaAbierto) {
    return null;
  }

  const alternarChip = (grupo: GrupoFiltro, valor: string) => {
    setBorrador((prev) => {
      const actual = prev[grupo.id] || [];
      if (esFiltroBinario(grupo)) {
        // En filtros binarios: si ya está seleccionado, al clickear se deselecciona;
        // si no, se selecciona este y automáticamente se deselecciona el otro.
        if (actual.includes(valor)) {
          return { ...prev, [grupo.id]: [] };
        }
        return { ...prev, [grupo.id]: [valor] };
      }

      // Para chips multi-selección generales
      const siguiente = actual.includes(valor)
        ? actual.filter((v) => v !== valor)
        : [...actual, valor];
      return { ...prev, [grupo.id]: siguiente };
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
    setBorrador({ ...(valoresIniciales || filtrosIniciales) });
  };

  return (
    <div
      ref={refCuerpo}
      className={estilos.desplegableFiltros}
      role="region"
      aria-label="Panel de filtros"
    >
      <div className={estilos.envoltorioContenido}>
        <div className={estilos.contenedorGrupos}>
          {grupos.map((grupo) => (
            <div key={grupo.id} className={estilos.grupoFiltro}>
              <div className={estilos.cabeceraGrupo}>
                <span className={estilos.etiquetaGrupo}>{grupo.etiqueta}</span>
              </div>

              {grupo.tipo === "chips" && (
                <div className={estilos.filaChips}>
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
                        onClick={() => alternarChip(grupo, opcion.valor)}
                        aria-pressed={seleccionado}
                      >
                        {seleccionado && <Check size={12} strokeWidth={2.5} />}
                        {opcion.etiqueta}
                      </button>
                    );
                  })}
                </div>
              )}

              {grupo.tipo === "select" && (
                <div className={estilosFormulario.contenedorSelectPersonalizado}>
                  <div
                    role="button"
                    tabIndex={0}
                    className={estilosFormulario.botonSelectPersonalizado}
                    onClick={() =>
                      setMenuAbierto(menuAbierto === grupo.id ? null : grupo.id)
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setMenuAbierto(menuAbierto === grupo.id ? null : grupo.id);
                      }
                    }}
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
                    {borrador[grupo.id]?.[0] && (
                      <button
                        type="button"
                        className={estilosFormulario.btnClearInputRelativo}
                        onClick={(e) => {
                          e.stopPropagation();
                          seleccionarValor(grupo.id, "");
                        }}
                        title="Borrar filtro"
                        aria-label="Borrar filtro"
                      >
                        <X size={13} />
                      </button>
                    )}
                    <ChevronDown
                      size={14}
                      className={`${estilosFormulario.dropdownIconPersonalizado} ${
                        menuAbierto === grupo.id
                          ? estilosFormulario.dropdownIconRotado
                          : ""
                      }`}
                    />
                  </div>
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

        {/* Divisor vertical antes de las acciones */}
        <div className={estilos.divisorAcciones} />

        {/* Botones de acción */}
        <div className={estilos.bloqueAcciones}>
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
          <button
            type="button"
            className={estilos.botonCerrar}
            onClick={alCerrar}
            aria-label="Cerrar panel de filtros"
            title="Cerrar panel"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ModalFiltros;