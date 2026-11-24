import { LucideIcon } from 'lucide-react';
import estilos from './Tabs.module.css';

export interface TabConfig<T extends string = string> {
  id: T;
  etiqueta: string;
  Icono?: LucideIcon;
}

interface TabsProps<T extends string = string> {
  tabs: TabConfig<T>[];
  tabActivo: T;
  alCambiarTab: (tabId: T) => void;
}

export function Tabs<T extends string = string>({
  tabs,
  tabActivo,
  alCambiarTab,
}: TabsProps<T>) {
  return (
    <div className={estilos.contenedorTabs} role="tablist">
      {tabs.map(({ id, etiqueta, Icono }) => {
        const estaActivo = tabActivo === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={estaActivo}
            title={etiqueta}
            className={`${estilos.botonTab} ${estaActivo ? estilos.tabActivo : ''} ${
              !Icono ? estilos.botonTabSinIcono : ''
            }`}
            onClick={() => alCambiarTab(id)}
          >
            {Icono && <Icono size={15} className={estilos.iconoTab} />}
            <span className={estilos.textoTab}>{etiqueta}</span>
          </button>
        );
      })}
    </div>
  );
}
