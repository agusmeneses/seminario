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

// Resultado del detector nativo del navegador (Chrome / Edge / Brave en Android)
interface HallazgoNativo {
  rawValue: string;
}

interface DetectorNativoCodigo {
  detect(origen: CanvasImageSource): Promise<HallazgoNativo[]>;
}

interface ConstructorDetectorNativo {
  new (opciones?: { formats?: string[] }): DetectorNativoCodigo;
}

interface VentanaConDetector extends Window {
  BarcodeDetector?: ConstructorDetectorNativo;
}

function ventanaActual(): VentanaConDetector | null {
  if (typeof window === 'undefined') return null;
  return window as unknown as VentanaConDetector;
}

// Sin HTTPS (ni localhost) el navegador bloquea la cámara
function esContextoSeguro(): boolean {
  if (typeof window === 'undefined') return false;
  return window.isSecureContext === true;
}

// Limpia el texto leído por OCR: solo dígitos y guion
function limpiarLecturaOCR(texto: string): string {
  return (texto || '').replace(/[^0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '').trim();
}

// Formatos habituales en etiquetas de inventario y productos
function crearLector(): BrowserMultiFormatReader {
  const pistas = new Map<DecodeHintType, BarcodeFormat[] | boolean>();
  pistas.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.QR_CODE,
    BarcodeFormat.DATA_MATRIX,
    BarcodeFormat.AZTEC,
    BarcodeFormat.PDF_417,
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODE_39,
    BarcodeFormat.CODE_93,
    BarcodeFormat.CODABAR,
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.ITF,
    BarcodeFormat.RSS_14,
  ]);
  pistas.set(DecodeHintType.TRY_HARDER, true);
  return new BrowserMultiFormatReader(pistas);
}

// Clona un lienzo para probar variantes sin tocar el original
function clonarLienzo(origen: HTMLCanvasElement): HTMLCanvasElement {
  const copia = document.createElement('canvas');
  copia.width = origen.width;
  copia.height = origen.height;
  copia.getContext('2d')?.drawImage(origen, 0, 0);
  return copia;
}

// Recorta el centro (proporciones 0-1): imita el recuadro guía del video
function recortarCentro(
  origen: HTMLCanvasElement,
  proporcionAncho: number,
  proporcionAlto: number,
): HTMLCanvasElement {
  const ancho = Math.max(1, Math.floor(origen.width * proporcionAncho));
  const alto = Math.max(1, Math.floor(origen.height * proporcionAlto));
  const x = Math.max(0, Math.floor((origen.width - ancho) / 2));
  const y = Math.max(0, Math.floor((origen.height - alto) / 2));
  const recorte = document.createElement('canvas');
  recorte.width = ancho;
  recorte.height = alto;
  recorte.getContext('2d')?.drawImage(origen, x, y, ancho, alto, 0, 0, ancho, alto);
  return recorte;
}

// Escala un lienzo por un factor (para agrandar dígitos chicos antes del OCR)
function escalarLienzo(origen: HTMLCanvasElement, factor: number): HTMLCanvasElement {
  const destino = document.createElement('canvas');
  destino.width = Math.max(1, Math.round(origen.width * factor));
  destino.height = Math.max(1, Math.round(origen.height * factor));
  const ctx = destino.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(origen, 0, 0, destino.width, destino.height);
  }
  return destino;
}

// Pasa a grises y estira contraste (ayuda con fotos movidas o con sombra)
function aplicarGrisesContraste(lienzo: HTMLCanvasElement): void {
  const ctx = lienzo.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const datos = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
  const px = datos.data;
  for (let i = 0; i < px.length; i += 4) {
    const gris = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    const ajustado = Math.max(0, Math.min(255, (gris - 128) * 1.6 + 128));
    px[i] = ajustado;
    px[i + 1] = ajustado;
    px[i + 2] = ajustado;
  }
  ctx.putImageData(datos, 0, 0);
}

// Umbral automático de Otsu sobre imagen en grises
function calcularUmbralOtsu(lienzo: HTMLCanvasElement): number {
  const ctx = lienzo.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 128;
  const datos = ctx.getImageData(0, 0, lienzo.width, lienzo.height).data;
  const histograma = new Array<number>(256).fill(0);
  let total = 0;
  for (let i = 0; i < datos.length; i += 4) {
    histograma[Math.round(datos[i])] += 1;
    total += 1;
  }
  let suma = 0;
  for (let t = 0; t < 256; t += 1) suma += t * histograma[t];
  let sumaFondo = 0;
  let pesoFondo = 0;
  let mejorUmbral = 128;
  let mejorVarianza = -1;
  for (let t = 0; t < 256; t += 1) {
    pesoFondo += histograma[t];
    if (pesoFondo === 0) continue;
    const pesoFrente = total - pesoFondo;
    if (pesoFrente === 0) break;
    sumaFondo += t * histograma[t];
    const mediaFondo = sumaFondo / pesoFondo;
    const mediaFrente = (suma - sumaFondo) / pesoFrente;
    const varianza = pesoFondo * pesoFrente * (mediaFondo - mediaFrente) * (mediaFondo - mediaFrente);
    if (varianza > mejorVarianza) {
      mejorVarianza = varianza;
      mejorUmbral = t;
    }
  }
  return mejorUmbral;
}

// Binariza en blanco y negro (ideal para números manuscritos sobre papel)
function aplicarOtsu(lienzo: HTMLCanvasElement): void {
  aplicarGrisesContraste(lienzo);
  const ctx = lienzo.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const umbral = calcularUmbralOtsu(lienzo);
  const datos = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
  const px = datos.data;
  for (let i = 0; i < px.length; i += 4) {
    const binario = px[i] > umbral ? 255 : 0;
    px[i] = binario;
    px[i + 1] = binario;
    px[i + 2] = binario;
  }
  ctx.putImageData(datos, 0, 0);
}

// Invierte blanco/negro (etiquetas oscuras o fotos en negativo)
function aplicarInvertido(lienzo: HTMLCanvasElement): void {
  const ctx = lienzo.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const datos = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
  const px = datos.data;
  for (let i = 0; i < px.length; i += 4) {
    px[i] = 255 - px[i];
    px[i + 1] = 255 - px[i + 1];
    px[i + 2] = 255 - px[i + 2];
  }
  ctx.putImageData(datos, 0, 0);
}

// Agrega borde blanco: el OCR rinde mejor con margen alrededor de los dígitos
function agregarBordeBlanco(origen: HTMLCanvasElement, borde: number): HTMLCanvasElement {
  const destino = document.createElement('canvas');
  destino.width = origen.width + borde * 2;
  destino.height = origen.height + borde * 2;
  const ctx = destino.getContext('2d');
  if (!ctx) return origen;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, destino.width, destino.height);
  ctx.drawImage(origen, borde, borde);
  return destino;
}

// Rota 90 / 180 / 270 grados (códigos de costado en latas o cajas)
function rotarLienzo(origen: HTMLCanvasElement, grados: number): HTMLCanvasElement {
  const normalizado = ((grados % 360) + 360) % 360;
  if (normalizado === 0) return clonarLienzo(origen);
  const destino = document.createElement('canvas');
  const vertical = normalizado === 90 || normalizado === 270;
  destino.width = vertical ? origen.height : origen.width;
  destino.height = vertical ? origen.width : origen.height;
  const ctx = destino.getContext('2d');
  if (!ctx) return clonarLienzo(origen);
  ctx.translate(destino.width / 2, destino.height / 2);
  ctx.rotate((normalizado * Math.PI) / 180);
  ctx.drawImage(origen, -origen.width / 2, -origen.height / 2);
  return destino;
}

// Detector nativo del navegador (usa ML del sistema, muy superior en Android)
async function leerBarrasNativo(lienzo: HTMLCanvasElement): Promise<string | null> {
  const ventana = ventanaActual();
  if (!ventana?.BarcodeDetector) return null;
  const formatos = [
    'ean_13',
    'ean_8',
    'upc_a',
    'upc_e',
    'code_128',
    'code_39',
    'code_93',
    'codabar',
    'itf',
    'qr_code',
    'data_matrix',
    'aztec',
    'pdf417',
  ];
  const candidatos: HTMLCanvasElement[] = [lienzo, recortarCentro(lienzo, 0.85, 0.7)];
  for (const candidato of candidatos) {
    try {
      const detector = new ventana.BarcodeDetector({ formats: formatos });
      const hallazgos = await detector.detect(candidato);
      const primero = hallazgos?.[0]?.rawValue?.trim();
      if (primero) return primero;
    } catch {
      // Formatos no soportados en este navegador: se sigue con ZXing
      try {
        const detectorSimple = new ventana.BarcodeDetector();
        const hallazgos = await detectorSimple.detect(candidato);
        const primero = hallazgos?.[0]?.rawValue?.trim();
        if (primero) return primero;
      } catch {
        return null;
      }
    }
  }
  return null;
}

// Barras con ZXing probando variantes (recortes, contraste, binarizado, rotado)
async function leerBarrasZxing(origen: HTMLCanvasElement, rapido: boolean): Promise<string | null> {
  const lector = crearLector();
  const variantes: HTMLCanvasElement[] = [origen];

  const centroAmplio = recortarCentro(origen, 0.85, 0.7);
  variantes.push(centroAmplio);

  if (!rapido) {
    const centroGuia = recortarCentro(origen, 0.76, 0.45);
    variantes.push(centroGuia);

    const gris = clonarLienzo(origen);
    aplicarGrisesContraste(gris);
    variantes.push(gris);

    const grisCentro = clonarLienzo(centroAmplio);
    aplicarGrisesContraste(grisCentro);
    variantes.push(grisCentro);

    // Etiqueta oscura ocupando todo el cuadro (sin este intento solo se invertía el recorte)
    const invertidaCompleta = clonarLienzo(origen);
    aplicarInvertido(invertidaCompleta);
    variantes.push(invertidaCompleta);

    const invertido = clonarLienzo(centroAmplio);
    aplicarGrisesContraste(invertido);
    aplicarInvertido(invertido);
    variantes.push(invertido);

    const binario = clonarLienzo(centroAmplio);
    aplicarOtsu(binario);
    variantes.push(binario);

    if (Math.max(origen.width, origen.height) < 1600) {
      variantes.push(escalarLienzo(centroAmplio, 1.6));
    }
    variantes.push(rotarLienzo(centroAmplio, 90));
    variantes.push(rotarLienzo(centroAmplio, 270));
  }

  for (const variante of variantes) {
    try {
      const resultado = await lector.decodeFromCanvas(variante);
      const texto = resultado?.getText()?.trim();
      if (texto) return texto;
    } catch {
      // Esa variante no contenía barras legibles: se prueba la siguiente
    }
  }
  return null;
}

type TrabajadorOCR = Awaited<ReturnType<typeof createWorker>>;

// Prepara un candidato para OCR: recorte + agrandado + binarizado + borde
function prepararCandidatoOCR(origen: HTMLCanvasElement, proporcionAncho: number, proporcionAlto: number): HTMLCanvasElement {
  const recorte = recortarCentro(origen, proporcionAncho, proporcionAlto);
  const ladoMenor = Math.min(recorte.width, recorte.height);
  const factor = ladoMenor < 320 ? 3 : ladoMenor < 560 ? 2 : 1.4;
  const escalado = escalarLienzo(recorte, factor);
  aplicarOtsu(escalado);
  return agregarBordeBlanco(escalado, 24);
}

// OCR de dígitos con varios recortes y modos de página (manuscritos incluidos)
async function leerOcrDigitos(origen: HTMLCanvasElement): Promise<string | null> {
  let trabajador: TrabajadorOCR | null = null;
  try {
    trabajador = await createWorker('eng');
    await trabajador.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_LINE,
      tessedit_char_whitelist: '0123456789-',
      load_system_dawg: '0',
      load_freq_dawg: '0',
    });

    const candidatos = [
      prepararCandidatoOCR(origen, 0.76, 0.45),
      prepararCandidatoOCR(origen, 0.9, 0.7),
      prepararCandidatoOCR(origen, 1, 1),
    ];

    let mejor = '';
    for (const candidato of candidatos) {
      try {
        const { data } = await trabajador.recognize(candidato);
        const limpio = limpiarLecturaOCR(data.text);
        const digitos = limpio.replace(/-/g, '');
        if (digitos.length >= 2 && limpio.length > mejor.length) {
          mejor = limpio;
        }
      } catch {
        // Ese recorte no se pudo leer: se prueba el siguiente
      }
    }

    // Segundo intento con modo palabra sobre el recorte guía (manuscrita chica)
    if (!mejor) {
      try {
        await trabajador.setParameters({
          tessedit_pageseg_mode: PSM.SINGLE_WORD,
          tessedit_char_whitelist: '0123456789-',
          load_system_dawg: '0',
          load_freq_dawg: '0',
        });
        const { data } = await trabajador.recognize(candidatos[0]);
        const limpio = limpiarLecturaOCR(data.text);
        if (limpio.replace(/-/g, '').length >= 2) mejor = limpio;
      } catch {
        // Sin lectura en el segundo modo
      }
    }

    return mejor || null;
  } catch {
    return null;
  } finally {
    try {
      await trabajador?.terminate();
    } catch {
      // Trabajador ya liberado
    }
  }
}

// Lee una imagen (captura o archivo): barras nativas, barras ZXing y OCR de números
async function leerImagenCompleta(lienzo: HTMLCanvasElement): Promise<string | null> {
  const barrasNativas = await leerBarrasNativo(lienzo);
  if (barrasNativas) return barrasNativas;

  const barrasZxing = await leerBarrasZxing(lienzo, false);
  if (barrasZxing) return barrasZxing;

  return leerOcrDigitos(lienzo);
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
  const lienzoVivoRef = useRef<HTMLCanvasElement | null>(null);
  const intervaloRef = useRef<number | null>(null);
  const refInputImagen = useRef<HTMLInputElement>(null);
  const yaDetectoRef = useRef<boolean>(false);
  const ultimoTextoRef = useRef<string>('');
  const conteoTextoRef = useRef<number>(0);
  const montadoRef = useRef<boolean>(false);
  const alDetectarRef = useRef(alDetectar);
  alDetectarRef.current = alDetectar;
  const faseRef = useRef<FaseEscaner>('iniciando');
  faseRef.current = fase;

  const detenerCamara = useCallback(() => {
    if (intervaloRef.current !== null) {
      window.clearInterval(intervaloRef.current);
      intervaloRef.current = null;
    }
    const video = videoRef.current;
    const flujo = video?.srcObject as MediaStream | null;
    flujo?.getTracks().forEach((pista) => pista.stop());
    if (video) video.srcObject = null;
    lienzoVivoRef.current = null;
  }, []);

  // Confirmada dos veces seguidas para evitar lecturas falsas
  const confirmarTexto = useCallback((texto: string): void => {
    if (yaDetectoRef.current) return;
    const normalizado = texto.trim();
    if (!normalizado) return;
    if (normalizado === ultimoTextoRef.current) {
      conteoTextoRef.current += 1;
    } else {
      ultimoTextoRef.current = normalizado;
      conteoTextoRef.current = 1;
    }
    if (conteoTextoRef.current >= 2) {
      yaDetectoRef.current = true;
      if (intervaloRef.current !== null) {
        window.clearInterval(intervaloRef.current);
        intervaloRef.current = null;
      }
      alDetectarRef.current(normalizado);
    }
  }, []);

  // Bucle automático: cada 450ms prueba el cuadro actual (nativo + ZXing rápido)
  const iniciarBucleAutomatico = useCallback(() => {
    if (intervaloRef.current !== null) {
      window.clearInterval(intervaloRef.current);
      intervaloRef.current = null;
    }
    let enProceso = false;
    intervaloRef.current = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || yaDetectoRef.current || enProceso) return;
      if (!montadoRef.current || faseRef.current !== 'activo') return;
      if (video.videoWidth === 0 || video.videoHeight === 0 || video.readyState < 2) return;
      enProceso = true;
      void (async () => {
        try {
          let cuadro = lienzoVivoRef.current;
          if (!cuadro) {
            cuadro = document.createElement('canvas');
            lienzoVivoRef.current = cuadro;
          }
          const escala = Math.min(1, 960 / video.videoWidth);
          cuadro.width = Math.max(1, Math.round(video.videoWidth * escala));
          cuadro.height = Math.max(1, Math.round(video.videoHeight * escala));
          cuadro.getContext('2d')?.drawImage(video, 0, 0, cuadro.width, cuadro.height);

          const nativo = await leerBarrasNativo(cuadro);
          if (nativo) {
            confirmarTexto(nativo);
            return;
          }
          const zxing = await leerBarrasZxing(cuadro, true);
          if (zxing) confirmarTexto(zxing);
        } finally {
          enProceso = false;
        }
      })();
    }, 450);
  }, [confirmarTexto]);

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
      if (montadoRef.current && !yaDetectoRef.current) {
        setFase('activo');
        iniciarBucleAutomatico();
      }
    };
    video.addEventListener('playing', alFrameListo, { once: true });

    // Cámara trasera en alta definición (ideal para etiquetas curvas)
    const pedirFlujo = async (trasera: boolean): Promise<MediaStream> => {
      if (trasera) {
        return navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
      }
      return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    };

    try {
      let flujo: MediaStream;
      try {
        flujo = await pedirFlujo(true);
      } catch {
        flujo = await pedirFlujo(false);
      }
      video.srcObject = flujo;
      video.setAttribute('playsinline', 'true');
      try {
        await video.play();
      } catch {
        // Algunos navegadores reproducen solos con muted + playsInline
      }
    } catch (error: unknown) {
      window.clearTimeout(temporizador);
      const nombre = error instanceof Error ? error.name : '';
      if (nombre === 'NotAllowedError' || nombre === 'SecurityError') {
        setFase('sin-acceso');
      } else {
        setFase('sin-camara');
      }
    }
  }, [iniciarBucleAutomatico]);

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

  const MENSAJE_NO_LEIDO = 'No se pudo leer, acomoda el código y captura de nuevo.';

  // Captura como foto del celular: congela el cuadro e intenta leerlo a fondo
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

    const texto = await leerImagenCompleta(lienzo);
    if (texto) {
      yaDetectoRef.current = true;
      alDetectar(texto.trim());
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
      const texto = await leerImagenCompleta(lienzo);
      if (texto) {
        yaDetectoRef.current = true;
        alDetectar(texto.trim());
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
            type="button"
            variante="cancelar"
            icono={<Upload size={14} />}
            texto="Subir imagen"
            onClick={() => refInputImagen.current?.click()}
            title="Leer el código desde una foto guardada"
          />
        </div>

        <BotonAccion
          type="button"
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
