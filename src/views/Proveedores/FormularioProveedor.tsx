import React, { useState, useEffect } from "react";
import { Building2, Mail, Phone, MapPin, Hash } from "lucide-react";
import { FormularioNuevoProveedor, Proveedor } from "../../types/proveedor";
import { ModalFormulario } from "../../components/ModalFormulario";
import estilos from "../../components/ModalFormulario.module.css";
import estilosVista from "./VistaProveedores.module.css";

interface PropiedadesFormularioProveedor {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardar: (datosProveedor: FormularioNuevoProveedor) => Promise<void> | void;
  datosIniciales?: Partial<FormularioNuevoProveedor>;
  proveedoresExistentes: Proveedor[];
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
  proveedoresExistentes,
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

    // CUIT (Obligatorio, formato de 11 números)
    if (!datosFormulario.cuit.trim()) {
      nuevosErrores.cuit = "Campo obligatorio.";
    } else if (
      !/^\d+$/.test(datosFormulario.cuit.trim()) ||
      datosFormulario.cuit.trim().length !== 11
    ) {
      nuevosErrores.cuit = "Formato incorrecto.";
    }

    const cuitActualEdicion = esEdicion ? datosFormulario.cuit.trim() : null;
    if (
      !nuevosErrores.cuit &&
      datosFormulario.cuit.trim() &&
      proveedoresExistentes.some(
        (proveedor) =>
          String(proveedor.cuit) !== cuitActualEdicion &&
          String(proveedor.cuit) === datosFormulario.cuit.trim(),
      )
    ) {
      nuevosErrores.cuit = "Ya existe ese CUIT.";
    }

    // Empresa / Nombre (Obligatorio)
    if (!datosFormulario.nombre.trim()) {
      nuevosErrores.nombre = "Campo obligatorio.";
    } else if (datosFormulario.nombre.trim().length > 60) {
      nuevosErrores.nombre = "Formato incorrecto.";
    }

    // Correo electrónico (Obligatorio, formato email)
    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!datosFormulario.correo.trim()) {
      nuevosErrores.correo = "Campo obligatorio.";
    } else if (
      datosFormulario.correo.trim().length > 60 ||
      !regexEmail.test(datosFormulario.correo.trim())
    ) {
      nuevosErrores.correo = "Formato incorrecto.";
    }

    // Teléfono (Opcional, pero si se ingresa debe cumplir formato)
    if (datosFormulario.telefono.trim()) {
      const telNumeros = datosFormulario.telefono.trim().replace(/[\s+-]/g, "");
      if (
        !/^[0-9\s+-]+$/.test(datosFormulario.telefono.trim()) ||
        telNumeros.length < 10 ||
        datosFormulario.telefono.trim().length > 20
      ) {
        nuevosErrores.telefono = "Formato incorrecto.";
      }
    }

    // Dirección (Opcional, máx 100 carac.)
    if (datosFormulario.direccion.trim().length > 100) {
      nuevosErrores.direccion = "Formato incorrecto.";
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardar(datosFormulario);
  };

  const renderizarErrorCampo = (campo: keyof FormularioNuevoProveedor) => {
    const error = erroresValidacion[campo];
    if (!error) return null;

    return (
      <label className={estilosVista.etiquetaErrorFormato}>
        {error}
      </label>
    );
  };

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={esEdicion ? "Editar proveedor" : "Nuevo proveedor"}
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      textoBotonConfirmar={esEdicion ? "Guardar cambios" : "Crear"}
      anchoMaximo="418px"
    >
      {/* Fila 1: CUIT (35%) y Nombre (65%) */}
      <div className={estilos.fieldRow}>
        <div className={estilosVista.campoCuit}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>CUIT </span>
            <span className={estilos.required}>*</span>
          </p>
          <div
            className={`${estilos.input} ${erroresValidacion.cuit ? `${estilos.inputConError} ${estilosVista.inputConError}` : ""}`}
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
          {renderizarErrorCampo("cuit")}
        </div>

        <div className={estilosVista.campoLargo}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Empresa </span>
            <span className={estilos.required}>*</span>
          </p>
          <div
            className={`${estilos.input} ${erroresValidacion.nombre ? `${estilos.inputConError} ${estilosVista.inputConError}` : ""}`}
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
          {renderizarErrorCampo("nombre")}
        </div>
      </div>

      {/* Fila 2: Correo electrónico (100%) */}
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Correo electrónico </span>
          <span className={estilos.required}>*</span>
        </p>
        <div
          className={`${estilos.input} ${erroresValidacion.correo ? `${estilos.inputConError} ${estilosVista.inputConError}` : ""}`}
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
        {renderizarErrorCampo("correo")}
      </div>

      {/* Fila 3: Teléfono (35%) y Dirección (65%) */}
      <div className={estilos.fieldRow}>
        <div className={estilosVista.campoCorto}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Teléfono </span>
          </p>
          <div
            className={`${estilos.input} ${erroresValidacion.telefono ? `${estilos.inputConError} ${estilosVista.inputConError}` : ""}`}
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
          {renderizarErrorCampo("telefono")}
        </div>

        <div className={estilosVista.campoLargo}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Dirección </span>
          </p>
          <div
            className={`${estilos.input} ${erroresValidacion.direccion ? `${estilos.inputConError} ${estilosVista.inputConError}` : ""}`}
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
          {renderizarErrorCampo("direccion")}
        </div>
      </div>
    </ModalFormulario>
  );
};

export default FormularioProveedor;
