import { LucideIcon } from 'lucide-react';
import estilos from './Tabs.module.css';

export interface TabConfig<T extends string = string> {
  id: T;
  etiqueta: string;
  Icono: LucideIcon;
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
    <div className={estilos.contenedorTabs}>
      {tabs.map(({ id, etiqueta, Icono }) => (
        <button
          key={id}
          type="button"
          className={`${estilos.botonTab} ${tabActivo === id ? estilos.tabActivo : ''}`}
          onClick={() => alCambiarTab(id)}
        >
          <Icono size={14} />
          {etiqueta}
        </button>
      ))}
    </div>
  );
}
