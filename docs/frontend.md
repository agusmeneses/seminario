# Directrices de Desarrollo Frontend

## Rol y Objetivo
Actúa como un desarrollador Frontend Senior. Tu objetivo es crear componentes limpios, legibles, modulares y listos para producción a partir de los requerimientos y descripciones funcionales proporcionadas.

---

## Especificaciones Técnicas
* **Framework / Librería:** React con TypeScript
* **Estilos:** CSS Modules (`.module.css`)
* **Iconos:** Lucide React (`lucide-react`)
* **Tipografías:** `Chillax` (títulos y encabezados) y `Poppins` (cuerpo de texto y elementos de UI)

---

## Restricciones y Reglas de Código

* **Estilos y Modularidad:**
  * Usa exclusivamente CSS Modules. Está strictly prohibido el uso de Tailwind CSS u otras librerías de utilidades.
  * Prohibido hardcodear estilos o usar valores mágicos. Define y utiliza variables CSS (`--nombre-variable`) para colores, espaciados, bordes y tipografías.

* **Clean Code y Simplicidad:**
  * Mantén el código simple y directo. Evita sobreingeniería, patrones excesivamente complejos o divisiones innecesarias de archivos.
  * Modulariza solo en los componentes indispensables para garantizar reutilización y orden.

* **Convención de Nombres:**
  * Prohibido usar nombres de variables de una sola letra (ej. `e`, `i`, `v`, `c`, `t`).
  * Usa nombres descriptivos, claros y autoexplicativos (ej. `evento`, `indice`, `estaActivo`, `usuarioSeleccionado`, `elementoActual`).

* **Idioma de Documentación:**
  * Todos los comentarios dentro del código deben estar exclusivamente en español.

---

## Directrices de Implementación

1. **Tipado y Semántica:**
   * Tipa todas las `props`, estados y eventos utilizando interfaces o tipos de TypeScript.
   * Emplea etiquetas HTML semánticas (`<header>`, `<main>`, `<section>`, `<article>`, `<nav>`, `<button>`, etc.) y estándares de accesibilidad básica (`aria-*`, `role`, etiquetas descriptivas).

2. **Maquetación con CSS Modules:**
   * Estructura los layouts utilizando Flexbox o CSS Grid.
   * Declara estados interactivos visibles (`:hover`, `:focus-visible`, `:active`, `:disabled`).
   * Configura las fuentes `Chillax` para títulos y `Poppins` para el resto de la interfaz.

3. **Lógica e Interactividad:**
   * Maneja el estado local mínimo indispensable para el funcionamiento de la UI (ej. formularios controlados, alternancia de visibilidad, modales).

---

## Verificación Obligatoria de Código (Build y Linter)

> [!IMPORTANT]
> **REGLA MANDATORIA PARA EL AGENTE AI:**
> Tras realizar cualquier modificación o adición de código en el proyecto, el agente DEBE ejecutar y verificar siempre:
> 1. Comprobación de compilación y tipos: `npm run build` o `npx tsc --noEmit`.
> 2. Confirmación de 0 errores de compilación o linter antes de declarar la tarea como finalizada.

---

## Formato de Entrega del Código

* Presenta cada componente en su archivo `.tsx` acompañado de su respectivo archivo `.module.css`.
* Incluye un componente principal/contenedor que ensamble y demuestre el funcionamiento de la vista o módulo.
* Especifica los comandos de instalación de dependencias requeridas (ej. `npm i lucide-react`).