import React, { useMemo } from 'react';
import {
  BookOpenText,
  X,
  Layers,
  MapPin,
  Truck,
  CalendarDays,
  ShieldAlert,
} from 'lucide-react';
import { Modal } from '../../components/Modal';
import { BotonAccion } from '../../components/BotonAccion';
import { Equipo } from '../../types/equipo';
import { TipoEquipo } from '../../types/tipoEquipo';
import { Proveedor } from '../../types/proveedor';
import { Ubicacion } from '../../types/ubicacion';
import { MAPA_ICONOS } from './TabTipos';
import estilos from './ModalDetallesEquipo.module.css';

interface PropiedadesModalDetallesEquipo {
  estaAbierto: boolean;
  equipo: Equipo | null;
  tiposEquipo: TipoEquipo[];
  proveedores: Proveedor[];
  ubicaciones: Ubicacion[];
  alCerrar: () => void;
}

export const ModalDetallesEquipo: React.FC<PropiedadesModalDetallesEquipo> = ({
  estaAbierto,
  equipo,
  tiposEquipo,
  proveedores,
  ubicaciones,
  alCerrar,
}) => {
  const tipoEncontrado = useMemo(
    () => tiposEquipo.find((t) => t.id === equipo?.teqId),
    [tiposEquipo, equipo?.teqId]
  );

  const proveedorEncontrado = useMemo(
    () => proveedores.find((p) => p.cuit === equipo?.provCuit),
    [proveedores, equipo?.provCuit]
  );

  const ubicacionEncontrada = useMemo(
    () => ubicaciones.find((u) => u.id === equipo?.ubiId),
    [ubicaciones, equipo?.ubiId]
  );

  const nombreTipo = tipoEncontrado?.nombre || '-';
  const nombreProveedor = proveedorEncontrado?.nombre || '-';
  const nombreUbicacion = ubicacionEncontrada
    ? ubicacionEncontrada.nombreEdificio
      ? `${ubicacionEncontrada.nombreEdificio} (Piso ${ubicacionEncontrada.piso} - Of ${ubicacionEncontrada.oficina})`
      : `Piso ${ubicacionEncontrada.piso} - Of ${ubicacionEncontrada.oficina}`
    : '-';

  const IconoTipo =
    tipoEncontrado?.icono && MAPA_ICONOS[tipoEncontrado.icono]
      ? MAPA_ICONOS[tipoEncontrado.icono]
      : Layers;

  const esVigente = useMemo(() => {
    if (!equipo?.fechaVencGarantia) return false;
    return (
      new Date(`${equipo.fechaVencGarantia}T00:00:00`) >=
      new Date(new Date().setHours(0, 0, 0, 0))
    );
  }, [equipo?.fechaVencGarantia]);

  const fechaGarantiaTexto = equipo?.fechaVencGarantia
    ? !esVigente
      ? `${equipo.fechaVencGarantia} (Vencida)`
      : equipo.fechaVencGarantia
    : '-';

  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      anchoMaximo="640px"
      cerrarAlClicFuera
    >
      <div className={estilos.cabecera}>
        <div className={estilos.titulo}>
          <BookOpenText size={18} />
          <span>
            {equipo ? `Detalles del equipo: ${equipo.nombre}` : 'Detalles del equipo'}
          </span>
        </div>
        <button
          type="button"
          className={estilos.botonCerrar}
          onClick={alCerrar}
          title="Cerrar"
          aria-label="Cerrar ventana emergente"
        >
          <X size={18} />
        </button>
      </div>

      {/* Parte superior del modal: Datos clave en dos hileras (3 y 2 elementos) */}
      <div className={estilos.contenedorSuperior}>
        {/* Hilera 1: Tipo de equipo, Ubicación, Proveedor */}
        <div className={estilos.hileraTres}>
          <div className={estilos.tarjetaDato}>
            <span className={estilos.etiquetaDato}>
              <IconoTipo size={12} />
              Tipo de equipo
            </span>
            <span className={estilos.valorDato} title={nombreTipo}>
              {nombreTipo}
            </span>
          </div>

          <div className={estilos.tarjetaDato}>
            <span className={estilos.etiquetaDato}>
              <MapPin size={12} />
              Ubicación
            </span>
            <span className={estilos.valorDato} title={nombreUbicacion}>
              {nombreUbicacion}
            </span>
          </div>

          <div className={estilos.tarjetaDato}>
            <span className={estilos.etiquetaDato}>
              <Truck size={12} />
              Proveedor
            </span>
            <span className={estilos.valorDato} title={nombreProveedor}>
              {nombreProveedor}
            </span>
          </div>
        </div>

        {/* Hilera 2: Fecha de compra, Fecha de garantía */}
        <div className={estilos.hileraDos}>
          <div className={estilos.tarjetaDato}>
            <span className={estilos.etiquetaDato}>
              <CalendarDays size={12} />
              Fecha de compra
            </span>
            <span className={estilos.valorDatoMono}>
              {equipo?.fechaCompra || '-'}
            </span>
          </div>

          <div className={estilos.tarjetaDato}>
            <span className={estilos.etiquetaDato}>
              <ShieldAlert size={12} />
              Fecha de garantía
            </span>
            <span
              className={`${estilos.valorDatoMono} ${
                !esVigente && equipo?.fechaVencGarantia ? estilos.textoVencido : ''
              }`}
            >
              {fechaGarantiaTexto}
            </span>
          </div>
        </div>
      </div>

      <div className={estilos.cuerpo}>
        {/* Espacio reservado para los futuros detalles del equipo */}
      </div>

      <div className={estilos.pie}>
        <BotonAccion
          variante="cancelar"
          texto="Cerrar"
          onClick={alCerrar}
        />
      </div>
    </Modal>
  );
};

export default ModalDetallesEquipo;
