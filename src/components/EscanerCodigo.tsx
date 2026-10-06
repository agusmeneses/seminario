import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Camera, Keyboard, Upload } from 'lucide-react';
import { BrowserMultiFormatReader, BarcodeFormat } from '@zxing/browser';
import { DecodeHintType } from '@zxing/library';
import { createWorker, PSM } from 'tesseract.js';
import { Modal } from './Modal';
import { BotonAccion } from './BotonAccion';
import estilos from './EscanerCodigo.module.css';

interface PropiedadesEscanerCodigo {
  estaAbierto: boolean;
  alCerrar: () => void;
  alDetectar: (codigo: string) => void;
  alCargaManual: () => void;
}

type FaseEscaner = 'iniciando' | 'activo' | 'leyendo' | 'sin-acceso' | 'sin-camara' | 'inseguro';

// Sin HTTPS (ni localhost) el navegador bloquea la cámara
function esContextoSeguro(): boolean {
  if (typeof window === 'undefined') return false;
  return window.isSecureContext === true;
}

// Limpia el texto leído por OCR: solo dígitos y guion
function limpiarLecturaOCR(texto: string): string {
  return (texto || '').replace(/[^0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '').trim();
}

// Formatos de etiqueta habituales (limita la búsqueda y baja lecturas falsas)
function crearLector(): BrowserMultiFormatReader {
  const pistas = new Map<DecodeHintType, BarcodeFormat[] | boolean>();
  pistas.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.QR_CODE,
    BarcodeFormat.DATA_MATRIX,
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODE_39,
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.ITF,
    BarcodeFormat.UPC_A,
  ]);
  pistas.set(DecodeHintType.TRY_HARDER, true);
  return new BrowserMultiFormatReader(pistas);
}

// Normaliza un lienzo para lectura: achica si es gigante y sube contraste en grises
function normalizarLienzo(lienzo: HTMLCanvasElement): void {
  const MAX_LADO = 1280;
  const ctx = lienzo.getContext('2d');
  if (!ctx) return;
  let { width, height } = lienzo;
  if (Math.max(width, height) > MAX_LADO) {
    const escala = MAX_LADO / Math.max(width, height);
    const achicado = document.createElement('canvas');
    achicado.width = Math.round(width * escala);
    achicado.height = Math.round(height * escala);
    achicado.getContext('2d')?.drawImage(lienzo, 0, 0, achicado.width, achicado.height);
    lienzo.width = achicado.width;
    lienzo.height = achicado.height;
    ctx.drawImage(achicado, 0, 0);
  }
  const datos = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
  const px = datos.data;
  for (let i = 0; i < px.length; i += 4) {
    const gris = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    // Estira contraste alrededor del punto medio
    const ajustado = Math.max(0, Math.min(255, (gris - 128) * 1.6 + 128));
    px[i] = ajustado;
    px[i + 1] = ajustado;
    px[i + 2] = ajustado;
  }
  ctx.putImageData(datos, 0, 0);
}

export const EscanerCodigo: React.FC<PropiedadesEscanerCodigo> = ({
  estaAbierto,
  alCerrar,
  alDetectar,
  alCargaManual,
}) => {
  const [fase, setFase] = useState<FaseEscaner>('iniciando');
  const [mensaje, setMensaje] = useState<string>('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const refInputImagen = useRef<HTMLInputElement>(null);
  const lectorRef = useRef<BrowserMultiFormatReader | null>(null);
  const controlesRef = useRef<{ stop: () => void } | null>(null);
  const yaDetectoRef = useRef<boolean>(false);
  const ultimoTextoRef = useRef<string>('');
  const conteoTextoRef = useRef<number>(0);
  const montadoRef = useRef<boolean>(false);

  const detenerCamara = useCallback(() => {
    try {
      controlesRef.current?.stop();
    } catch {
      // Sin cámara activa, no hay nada que detener
    }
    controlesRef.current = null;
    const video = videoRef.current;
    const flujo = video?.srcObject as MediaStream | null;
    flujo?.getTracks().forEach((pista) => pista.stop());
    if (video) video.srcObject = null;
    lectorRef.current = null;
  }, []);

  const iniciarCamara = useCallback(async () => {
    if (!esContextoSeguro()) {
      setFase('inseguro');
      return;
    }
    const video = videoRef.current;
    if (!video) {
      setFase('sin-camara');
      return;
    }
    setFase('iniciando');
    setMensaje('');
    yaDetectoRef.current = false;
    ultimoTextoRef.current = '';
    conteoTextoRef.current = 0;

    const lector = crearLector();
    lectorRef.current = lector;

    // Si el video no arranca en 20 segundos, se ofrece la carga manual
    const temporizador = window.setTimeout(() => {
      if (montadoRef.current && !yaDetectoRef.current) {
        const flujo = videoRef.current?.srcObject as MediaStream | null;
        if (!flujo || flujo.getTracks().length === 0) {
          setFase('sin-camara');
        }
      }
    }, 20000);

    const alFrameListo = () => {
      window.clearTimeout(temporizador);
      if (montadoRef.current && !yaDetectoRef.current) setFase('activo');
    };
    video.addEventListener('playing', alFrameListo, { once: true });

    try {
      const controles = await lector.decodeFromVideoDevice(undefined, video, (resultado) => {
        if (!resultado || yaDetectoRef.current) return;
        const texto = resultado.getText().trim();
        if (!texto) return;
        // Acepta solo si se lee lo mismo dos veces seguidas (evita lecturas falsas)
        if (texto === ultimoTextoRef.current) {
          conteoTextoRef.current += 1;
        } else {
          ultimoTextoRef.current = texto;
          conteoTextoRef.current = 1;
        }
        if (conteoTextoRef.current >= 2) {
          yaDetectoRef.current = true;
          window.clearTimeout(temporizador);
          alDetectar(texto);
        }
      });
      controlesRef.current = controles;
    } catch (error: unknown) {
      window.clearTimeout(temporizador);
      const nombre = error instanceof Error ? error.name : '';
      if (nombre === 'NotAllowedError' || nombre === 'SecurityError') {
        setFase('sin-acceso');
      } else {
        setFase('sin-camara');
      }
    }
  }, [alDetectar]);

  useEffect(() => {
    montadoRef.current = true;
    if (estaAbierto) {
      iniciarCamara();
    }
    return () => {
      montadoRef.current = false;
      detenerCamara();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estaAbierto]);

  // Lee una imagen (captura o archivo): primero barras, después números escritos
  const leerImagen = async (lienzo: HTMLCanvasElement): Promise<string | null> => {
    try {
      const resultado = await crearLector().decodeFromCanvas(lienzo);
      const texto = resultado?.getText()?.trim();
      if (texto) return texto;
    } catch {
      // Sin barras en la imagen: se sigue con OCR de números
    }

    // Normaliza (achica + contraste) para que el OCR rinda mejor
    normalizarLienzo(lienzo);

    let trabajador: Awaited<ReturnType<typeof createWorker>> | null = null;
    try {
      // 'eng' alcanza para dígitos y carga más rápido que otros idiomas
      trabajador = await createWorker('eng');
      await trabajador.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_LINE,
        tessedit_char_whitelist: '0123456789-',
      });
      const { data } = await trabajador.recognize(lienzo);
      const limpio = limpiarLecturaOCR(data.text);
      return limpio || null;
    } finally {
      try {
        await trabajador?.terminate();
      } catch {
        // Trabajador ya liberado
      }
    }
  };

  const MENSAJE_NO_LEIDO = 'No se pudo leer, acomoda el código y captura de nuevo.';

  // Captura como foto del celular: congela el cuadro e intenta leerlo
  const manejarCaptura = async () => {
    const video = videoRef.current;
    const lienzo = canvasRef.current;
    if (!video || !lienzo || fase !== 'activo') return;
    if (video.videoWidth === 0 || video.videoHeight === 0) {
      setMensaje('La cámara aún no está lista, espera un momento.');
      return;
    }
    setFase('leyendo');
    setMensaje('');
    lienzo.width = video.videoWidth;
    lienzo.height = video.videoHeight;
    lienzo.getContext('2d')?.drawImage(video, 0, 0, lienzo.width, lienzo.height);

    const texto = await leerImagen(lienzo);
    if (texto) {
      yaDetectoRef.current = true;
      alDetectar(texto);
      return;
    }
    // No se pudo leer: se vuelve a la cámara normal
    if (montadoRef.current) {
      setFase('activo');
      setMensaje(MENSAJE_NO_LEIDO);
    }
  };

  // Subir foto guardada (en PC es la única forma de usar el escáner)
  const manejarSubirImagen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    const lienzo = canvasRef.current;
    if (!archivo || !lienzo) return;
    if (!archivo.type.startsWith('image/')) {
      setMensaje('El archivo debe ser una imagen.');
      return;
    }
    setFase('leyendo');
    setMensaje('');
    try {
      if ('createImageBitmap' in window) {
        const mapa = await createImageBitmap(archivo);
        lienzo.width = mapa.width;
        lienzo.height = mapa.height;
        lienzo.getContext('2d')?.drawImage(mapa, 0, 0);
        mapa.close();
      } else {
        // Alternativa para navegadores viejos: imagen + URL temporal
        const url = URL.createObjectURL(archivo);
        try {
          const img = await new Promise<HTMLImageElement>((resolver, rechazar) => {
            const el = new Image();
            el.onload = () => resolver(el);
            el.onerror = () => rechazar(new Error('imagen'));
            el.src = url;
          });
          lienzo.width = img.naturalWidth;
          lienzo.height = img.naturalHeight;
          lienzo.getContext('2d')?.drawImage(img, 0, 0);
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      const texto = await leerImagen(lienzo);
      if (texto) {
        yaDetectoRef.current = true;
        alDetectar(texto);
        return;
      }
      if (montadoRef.current) {
        setFase('activo');
        setMensaje(MENSAJE_NO_LEIDO);
      }
    } catch {
      if (montadoRef.current) {
        setFase('activo');
        setMensaje('No se pudo procesar esa imagen.');
      }
    }
  };

  const manejarCargaManual = () => {
    detenerCamara();
    alCargaManual();
  };

  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      ariaLabelledby="tituloEscaner"
      anchoMaximo="520px"
      className={estilos.modalEscaner}
    >
      <div className={estilos.contenedorEscaner}>
        <button
          type="button"
          className={estilos.botonCerrar}
          onClick={alCerrar}
          aria-label="Cerrar escáner"
          title="Cerrar y volver"
        >
          <X size={20} />
        </button>

        <h3 id="tituloEscaner" className={estilos.titulo}>Escanear código</h3>
        <p className={estilos.guia}>Apuntá a un código de barras o a un número escrito</p>

        <div className={estilos.marcoVideo}>
          <video ref={videoRef} className={estilos.video} playsInline muted />
          <canvas ref={canvasRef} hidden />
          {(fase === 'iniciando' || fase === 'leyendo') && (
            <div className={estilos.veloCarga}>
              <span>{fase === 'leyendo' ? 'Leyendo captura...' : 'Abriendo cámara...'}</span>
            </div>
          )}
          {(fase === 'sin-acceso' || fase === 'sin-camara' || fase === 'inseguro') && (
            <div className={estilos.veloAviso}>
              <p>
                {fase === 'sin-acceso' && 'Sin acceso a la cámara. Revisá los permisos del navegador.'}
                {fase === 'sin-camara' && 'No se encontró cámara o no se pudo abrir.'}
                {fase === 'inseguro' && 'La cámara necesita una conexión segura (HTTPS o localhost).'}
              </p>
            </div>
          )}
          {fase === 'activo' && <div className={estilos.marcoGuia} aria-hidden="true" />}
        </div>

        {mensaje && <p className={estilos.mensajeInfo}>{mensaje}</p>}

        <input
          ref={refInputImagen}
          type="file"
          accept="image/*"
          hidden
          onChange={manejarSubirImagen}
        />

        <div className={estilos.filaAcciones}>
          <button
            type="button"
            className={estilos.botonCaptura}
            onClick={manejarCaptura}
            disabled={fase !== 'activo'}
            aria-label="Capturar para leer el código"
            title="Capturar"
          >
            <Camera size={26} />
          </button>
          <BotonAccion
            variante="cancelar"
            icono={<Upload size={14} />}
            texto="Subir imagen"
            onClick={() => refInputImagen.current?.click()}
            title="Leer el código desde una foto guardada"
          />
        </div>

        <BotonAccion
          variante="cancelar"
          icono={<Keyboard size={14} />}
          texto="Carga manual"
          onClick={manejarCargaManual}
        />
      </div>
    </Modal>
  );
};

export default EscanerCodigo;
