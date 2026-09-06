import React, { useState, useEffect } from "react";
import { Building2, Mail, Phone, MapPin, Hash } from "lucide-react";
import { FormularioNuevoProveedor } from "../../types/proveedor";
import { ModalFormulario } from "../../components/ModalFormulario";
import estilos from "../../components/ModalFormulario.module.css";
import estilosVista from "./VistaProveedores.module.css";

interface PropiedadesFormularioProveedor {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardar: (datosProveedor: FormularioNuevoProveedor) => Promise<void> | void;
  datosIniciales?: Partial<FormularioNuevoProveedor>;
}

const estadoInicialFormulario: FormularioNuevoProveedor = {
  cuit: "",
  nombre: "",
  correo: "",
  telefono: "",
  direccion: "",
};

export const FormularioProveedor: React.FC<PropiedadesFormularioProveedor> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardar,
  datosIniciales,
}) => {
  const [datosFormulario, setDatosFormulario] =
    useState<FormularioNuevoProveedor>(estadoInicialFormulario);
  const [erroresValidacion, setErroresValidacion] = useState<
    Record<string, string>
  >({});

  const esEdicion = !!datosIniciales && Object.keys(datosIniciales).length > 0;

  useEffect(() => {
    if (estaAbierto) {
      if (datosIniciales) {
        setDatosFormulario({ ...estadoInicialFormulario, ...datosIniciales });
      } else {
        setDatosFormulario(estadoInicialFormulario);
      }
      setErroresValidacion({});
    }
  }, [estaAbierto, datosIniciales]);

  const manejarCambio = (evento: React.ChangeEvent<HTMLInputElement>) => {
    const { name: nombreCampo, value: valorCampo } = evento.target;
    setDatosFormulario((prev) => ({
      ...prev,
      [nombreCampo]: valorCampo,
    }));

    if (erroresValidacion[nombreCampo]) {
      setErroresValidacion((prev) => {
        const nuevos = { ...prev };
        delete nuevos[nombreCampo];
        return nuevos;
      });
    }
  };

  const manejarEnvio = async (
    eventoSubmit: React.FormEvent<HTMLFormElement>,
  ) => {
    eventoSubmit.preventDefault();
    const nuevosErrores: Record<string, string> = {};

    if (!datosFormulario.cuit.trim()) {
      nuevosErrores.cuit = "Obligatorio.";
    } else if (!/^\d+$/.test(datosFormulario.cuit.trim())) {
      nuevosErrores.cuit = "Solo números.";
    }

    if (!datosFormulario.nombre.trim()) {
      nuevosErrores.nombre = "Obligatorio.";
    } else if (datosFormulario.nombre.trim().length > 60) {
      nuevosErrores.nombre = "Máx 60 carac.";
    }

    if (
      datosFormulario.telefono.trim() &&
      !/^[0-9\s+-]+$/.test(datosFormulario.telefono.trim())
    ) {
      nuevosErrores.telefono = "Inválido.";
    } else if (datosFormulario.telefono.trim().length > 20) {
      nuevosErrores.telefono = "Máx 20 carac.";
    }

    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!datosFormulario.correo.trim()) {
      nuevosErrores.correo = "Obligatorio.";
    } else if (datosFormulario.correo.trim().length > 60) {
      nuevosErrores.correo = "Máx 60 carac.";
    } else if (!regexEmail.test(datosFormulario.correo.trim())) {
      nuevosErrores.correo = "Inválido.";
    }

    if (datosFormulario.direccion.trim().length > 100) {
      nuevosErrores.direccion = "Máx 100 carac.";
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardar(datosFormulario);
  };

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={esEdicion ? "Editar proveedor" : "Nuevo proveedor"}
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      textoBotonConfirmar={esEdicion ? "Guardar cambios" : "Crear"}
    >
      {/* Fila 1: CUIT (30%) y Nombre (70%) */}
      <div className={estilos.fieldRow}>
        <div className={estilosVista.campoCorto}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>CUIT </span>
            <span className={estilos.required}>*</span>
            {erroresValidacion.cuit &&
              erroresValidacion.cuit !== "Obligatorio." && (
                <span className={estilos.validationText}>
                  {" "}
                  ({erroresValidacion.cuit})
                </span>
              )}
          </p>
          <div
            className={`${estilos.input} ${erroresValidacion.cuit ? estilos.inputConError : ""}`}
          >
            <Hash size={14} className={estilos.iconoInput} />
            <input
              name="cuit"
              type="text"
              inputMode="numeric"
              maxLength={11}
              className={estilos.inputElemento}
              placeholder="30123456789"
              value={datosFormulario.cuit}
              onChange={manejarCambio}
              disabled={estaGuardando || esEdicion}
            />
          </div>
        </div>

        <div className={estilosVista.campoLargo}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Empresa </span>
            <span className={estilos.required}>*</span>
            {erroresValidacion.nombre &&
              erroresValidacion.nombre !== "Obligatorio." && (
                <span className={estilos.validationText}>
                  {" "}
                  ({erroresValidacion.nombre})
                </span>
              )}
          </p>
          <div
            className={`${estilos.input} ${erroresValidacion.nombre ? estilos.inputConError : ""}`}
          >
            <Building2 size={14} className={estilos.iconoInput} />
            <input
              name="nombre"
              type="text"
              maxLength={60}
              className={estilos.inputElemento}
              placeholder="Nombre o empresa"
              value={datosFormulario.nombre}
              onChange={manejarCambio}
              disabled={estaGuardando}
            />
          </div>
        </div>
      </div>

      {/* Fila 2: Correo electrónico (100%) */}
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Correo electrónico </span>
          <span className={estilos.required}>*</span>
          {erroresValidacion.correo &&
            erroresValidacion.correo !== "Obligatorio." && (
              <span className={estilos.validationText}>
                {" "}
                ({erroresValidacion.correo})
              </span>
            )}
        </p>
        <div
          className={`${estilos.input} ${erroresValidacion.correo ? estilos.inputConError : ""}`}
        >
          <Mail size={14} className={estilos.iconoInput} />
          <input
            name="correo"
            type="email"
            maxLength={60}
            className={estilos.inputElemento}
            placeholder="proveedor@empresa.com"
            value={datosFormulario.correo}
            onChange={manejarCambio}
            disabled={estaGuardando}
          />
        </div>
      </div>

      {/* Fila 3: Teléfono (30%) y Dirección (70%) */}
      <div className={estilos.fieldRow}>
        <div className={estilosVista.campoCorto}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Teléfono </span>
            {erroresValidacion.telefono &&
              erroresValidacion.telefono !== "Obligatorio." && (
                <span className={estilos.validationText}>
                  {" "}
                  ({erroresValidacion.telefono})
                </span>
              )}
          </p>
          <div
            className={`${estilos.input} ${erroresValidacion.telefono ? estilos.inputConError : ""}`}
          >
            <Phone size={14} className={estilos.iconoInput} />
            <input
              name="telefono"
              type="tel"
              inputMode="numeric"
              maxLength={20}
              className={estilos.inputElemento}
              placeholder="3790 00000"
              value={datosFormulario.telefono}
              onChange={manejarCambio}
              disabled={estaGuardando}
            />
          </div>
        </div>

        <div className={estilosVista.campoLargo}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Dirección </span>
            {erroresValidacion.direccion &&
              erroresValidacion.direccion !== "Obligatorio." && (
                <span className={estilos.validationText}>
                  {" "}
                  ({erroresValidacion.direccion})
                </span>
              )}
          </p>
          <div
            className={`${estilos.input} ${erroresValidacion.direccion ? estilos.inputConError : ""}`}
          >
            <MapPin size={14} className={estilos.iconoInput} />
            <input
              name="direccion"
              type="text"
              maxLength={100}
              className={estilos.inputElemento}
              placeholder="Dirección o domicilio comercial"
              value={datosFormulario.direccion}
              onChange={manejarCambio}
              disabled={estaGuardando}
            />
          </div>
        </div>
      </div>
    </ModalFormulario>
  );
};

export default FormularioProveedor;
