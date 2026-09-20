import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import estilos from './FondoAnimadoLogin.module.css';

export const FondoAnimadoLogin: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const colorFondo = 0x041012;

    const escena = new THREE.Scene();
    escena.fog = new THREE.Fog(colorFondo, 12, 46);

    const camara = new THREE.PerspectiveCamera(
      55,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    camara.position.set(0, 0, 16);

    const renderizador = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
    });
    renderizador.setSize(window.innerWidth, window.innerHeight);
    renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderizador.setClearColor(colorFondo, 1);

    const CANTIDAD_CUBOS = 90;
    const cubos: THREE.LineSegments[] = [];

    const paleta = [
      { color: 0xffffff, peso: 0.45, opacidad: [0.55, 1] },
      { color: 0x4fa89f, peso: 0.3, opacidad: [0.3, 0.7] },
      { color: 0x256c66, peso: 0.25, opacidad: [0.25, 0.6] },
    ];

    function obtenerElementoPaleta() {
      const aleatorio = Math.random();
      let acumulado = 0;
      for (const item of paleta) {
        acumulado += item.peso;
        if (aleatorio <= acumulado) return item;
      }
      return paleta[0];
    }

    const geometriaBase = new THREE.BoxGeometry(1, 1, 1);
    const geometriaBordes = new THREE.EdgesGeometry(geometriaBase);

    function numeroAleatorio(min: number, max: number) {
      return min + Math.random() * (max - min);
    }

    for (let i = 0; i < CANTIDAD_CUBOS; i++) {
      const itemPaleta = obtenerElementoPaleta();
      const opacidad = numeroAleatorio(
        itemPaleta.opacidad[0],
        itemPaleta.opacidad[1]
      );
      const material = new THREE.LineBasicMaterial({
        color: itemPaleta.color,
        transparent: true,
        opacity: opacidad,
      });
      const malla = new THREE.LineSegments(geometriaBordes, material);

      const escala = numeroAleatorio(0.35, 2.4);
      malla.scale.setScalar(escala);

      malla.position.set(
        numeroAleatorio(-22, 22),
        numeroAleatorio(-22, 26),
        numeroAleatorio(-32, 2)
      );

      malla.rotation.set(
        numeroAleatorio(0, Math.PI * 2),
        numeroAleatorio(0, Math.PI * 2),
        numeroAleatorio(0, Math.PI * 2)
      );

      malla.userData = {
        velocidadCaida:
          numeroAleatorio(0.15, 0.55) * (escala < 1 ? 0.6 : 1),
        velocidadRotacion: new THREE.Vector3(
          numeroAleatorio(-0.08, 0.08),
          numeroAleatorio(-0.08, 0.08),
          numeroAleatorio(-0.08, 0.08)
        ),
      };

      escena.add(malla);
      cubos.push(malla);
    }

    let objetivoX = 0;
    let objetivoY = 0;

    const manejarMovimientoMouse = (evento: MouseEvent) => {
      objetivoX = (evento.clientX / window.innerWidth - 0.5) * 1.4;
      objetivoY = (evento.clientY / window.innerHeight - 0.5) * 1.4;
    };

    window.addEventListener('mousemove', manejarMovimientoMouse);

    const reloj = new THREE.Clock();
    let idAnimacion: number;

    const animar = () => {
      idAnimacion = requestAnimationFrame(animar);

      // Limitar delta a máximo 0.1s para evitar saltos gigantes al cambiar de pestaña
      const delta = Math.min(reloj.getDelta(), 0.1);

      for (const cubo of cubos) {
        cubo.position.y -= cubo.userData.velocidadCaida * delta * 3.2;
        cubo.rotation.x += cubo.userData.velocidadRotacion.x * delta * 3;
        cubo.rotation.y += cubo.userData.velocidadRotacion.y * delta * 3;
        cubo.rotation.z += cubo.userData.velocidadRotacion.z * delta * 3;

        if (cubo.position.y < -24) {
          cubo.position.y = 26;
          cubo.position.x = numeroAleatorio(-22, 22);
          cubo.position.z = numeroAleatorio(-32, 2);
        }
      }

      camara.position.x += (objetivoX - camara.position.x) * 0.03;
      camara.position.y += (-objetivoY - camara.position.y) * 0.03;
      camara.lookAt(0, 0, -5);

      renderizador.render(escena, camara);
    };

    animar();

    // Pausar y reiniciar el reloj al cambiar de pestaña para mantener los cubos cayendo fluidamente
    const manejarVisibilidad = () => {
      if (!document.hidden) {
        reloj.start();
      }
    };

    document.addEventListener('visibilitychange', manejarVisibilidad);

    const manejarRedimension = () => {
      camara.aspect = window.innerWidth / window.innerHeight;
      camara.updateProjectionMatrix();
      renderizador.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('resize', manejarRedimension);

    return () => {
      cancelAnimationFrame(idAnimacion);
      window.removeEventListener('mousemove', manejarMovimientoMouse);
      window.removeEventListener('resize', manejarRedimension);
      document.removeEventListener('visibilitychange', manejarVisibilidad);

      // Limpieza de memoria en Three.js
      geometriaBase.dispose();
      geometriaBordes.dispose();
      cubos.forEach((c) => {
        if (c.material instanceof THREE.Material) {
          c.material.dispose();
        }
      });
      renderizador.dispose();
    };
  }, []);

  return (
    <div className={estilos.contenedorFondo}>
      <canvas ref={canvasRef} className={estilos.canvasFondo} />
      <div className={estilos.capaVineta} />
    </div>
  );
};

export default FondoAnimadoLogin;
