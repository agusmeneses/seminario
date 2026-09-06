import React, { useEffect, useRef, useState, useCallback } from "react";


const STEP = 90;
const SEQUENCE = [
  { axis: "z", dir: 1 },
  { axis: "x", dir: 1 },
  { axis: "z", dir: -1 },
  { axis: "x", dir: -1 },
];
const STEP_DURATION = 700;
const PAUSE_DURATION = 250;

function easeOutBack(t: number) {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

const BASE_YAW = 35; // inclinación isométrica fija

interface PropsCuboAnimado {
  size?: number;
  modo?: "cargando" | "hover";
}

export const CuboAnimado: React.FC<PropsCuboAnimado> = ({
  size = 38,
  modo = "cargando",
}) => {
  const pivotRef = useRef<HTMLDivElement>(null);
  const angles = useRef({ x: 0, z: 0 });
  const stepIndex = useRef(0);
  const frameRef = useRef<number | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  const [isHovered, setIsHovered] = useState(false);
  const isRunning = useRef(false);

  const apply = useCallback(() => {
    const el = pivotRef.current;
    if (!el) return;
    el.style.transform = `rotateY(${BASE_YAW}deg) rotateX(${angles.current.x}deg) rotateZ(${angles.current.z}deg)`;
  }, []);

  const runStep = useCallback(() => {
    if (modo === "hover" && !isRunning.current) {
      return;
    }

    const { axis, dir } = SEQUENCE[stepIndex.current % SEQUENCE.length];
    const start = angles.current[axis as 'x' | 'z'];
    const target = start + dir * STEP;
    const startTime = performance.now();

    const animateTurn = (now: number) => {
      const t = Math.min((now - startTime) / STEP_DURATION, 1);
      angles.current[axis as 'x' | 'z'] = start + (target - start) * easeOutBack(t);
      apply();

      if (t < 1) {
        frameRef.current = requestAnimationFrame(animateTurn);
      } else {
        angles.current[axis as 'x' | 'z'] = target;
        apply();
        stepIndex.current += 1;
        
        timeoutRef.current = setTimeout(() => {
          if (modo === "cargando" || isRunning.current) {
            frameRef.current = requestAnimationFrame(runStep);
          }
        }, PAUSE_DURATION);
      }
    };
    
    frameRef.current = requestAnimationFrame(animateTurn);
  }, [apply, modo]);

  useEffect(() => {
    apply();
    if (modo === "cargando") {
      runStep();
    }
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [apply, runStep, modo]);

  useEffect(() => {
    if (modo === "hover") {
      if (isHovered && !isRunning.current) {
        isRunning.current = true;
        runStep();
      } else if (!isHovered) {
        isRunning.current = false;
      }
    }
  }, [isHovered, modo, runStep]);

  const HALF = size / 2;

  const faceStyle = (transform: string, gradient: string): React.CSSProperties => ({
    position: "absolute",
    width: size,
    height: size,
    background: gradient,
    border: `1px solid rgba(255,255,255,0.15)`,
    transform,
    boxSizing: "border-box",
  });

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div style={{ perspective: size * 8 }}>
        <div
          ref={pivotRef}
          style={{
            width: size,
            height: size,
            position: "relative",
            transformStyle: "preserve-3d",
            transformOrigin: "50% 50%",
          }}
        >
          <div style={faceStyle(`translateZ(${HALF}px)`, "linear-gradient(135deg,#2f7770,#123f3c)")} />
          <div style={faceStyle(`rotateY(180deg) translateZ(${HALF}px)`, "linear-gradient(135deg,#1f4d49,#020808)")} />
          <div style={faceStyle(`rotateY(90deg) translateZ(${HALF}px)`, "linear-gradient(135deg,#1a4440,#04100f)")} />
          <div style={faceStyle(`rotateY(-90deg) translateZ(${HALF}px)`, "linear-gradient(135deg,#34817a,#164541)")} />
          <div style={faceStyle(`rotateX(90deg) translateZ(${HALF}px)`, "linear-gradient(135deg,#e9f3f2,#6fa9a2)")} />
          <div style={faceStyle(`rotateX(-90deg) translateZ(${HALF}px)`, "linear-gradient(135deg,#0f3532,#010505)")} />
        </div>
      </div>
    </div>
  );
};
