# Guía de Configuración Inicial del Proyecto (Para Agentes de IA y Desarrolladores)

Este documento es un protocolo operativo estándar diseñado para que un **Agente de IA** (o un desarrollador) configure, instale y ponga en funcionamiento el entorno base del proyecto **PRISMA** paso a paso.

---

## Rol e Instrucciones para el Agente de IA

> **DIRECTIVA PARA EL AGENTE:**
> 1. Ejecutá de forma autónoma los comandos de terminal que no requieran interacción humana.
> 2. Verificá la salida de cada comando antes de pasar al siguiente paso.
> 3. Si un comando requiere autenticación externa, interacción en el navegador o permisos elevados, **detenete y solicitá la acción al usuario de forma clara**.
> 4. Al finalizar esta configuración básica, continuá inmediatamente con la guía de base de datos en `supabase.md`.

---

## 1. Verificación de Requisitos Previos en el Sistema

El agente debe verificar que las herramientas base estén instaladas en la máquina del usuario:

### Comandos de Verificación:
```bash
node -v
npm -v
git --version
```

- **Condición de éxito:** `node` versión `>= 18.0.0` y `npm` versión `>= 9.0.0`.
- **Acción en caso de falla:** Si Node.js no está instalado, solicitar al usuario que lo instale desde [nodejs.org](https://nodejs.org/).

---

## 2. Configuración de Variables de Entorno

El proyecto requiere variables locales para comunicarse con Supabase.

### Pasos del Agente:
1. Verificar si existe el archivo `.env`.
2. Si no existe, pedirle al usuario que lo descargue del grupo de Whatsapp

---

## 3. Instalación de Dependencias del Proyecto

El agente debe ejecutar la instalación de paquetes de Node.js en la raíz del proyecto.

### Comando a Ejecutar por el Agente:
```bash
npm install
```

- **Verificación:** Debe concluir con `exited with code 0` y crear el directorio `node_modules`.
- **Acción en caso de error de caché/lock:** Ejecutar `npm install --legacy-peer-deps` o `npm cache clean --force`.

---

## 4. Validación de Tipos y Compilación de Prueba

El agente debe validar que no existan errores de TypeScript ni inconsistencias en el empaquetado de Vite.

### Comando a Ejecutar por el Agente:
```bash
npm run build
```

- **Condición de éxito:** Código de salida `0` y generación del directorio `dist/`.
- **Acción en caso de error:** Analizar el log de TypeScript (`tsc -b`), corregir los tipos o imports no utilizados en `src/` y reintentar la compilación.

---

## 5. Puesta en Marcha del Servidor de Desarrollo

Para levantar la aplicación web y ponerla a disposición del usuario:

### Comando a Ejecutar por el Agente (en segundo plano / dev process):
```bash
npm run dev
```

- **Resultado esperado:** Servidor Vite escuchando en `http://localhost:5173`.
- **Mensaje al Usuario:** Notificar al usuario que la interfaz web está disponible en `http://localhost:5173`.

---

## 6. Siguiente Fase: Configuración de Base de Datos y Supabase CLI

Una vez que la aplicación web esté instalada y compilando correctamente, el agente debe proceder con la configuración de la base de datos, vinculación remota y sincronización de esquemas siguiendo la guía:

👉 **Continuar con:** [`supabase.md`](seminario/supabase.md)
