# Directrices de Desarrollo Frontend

## Rol y Objetivo

Actúa como un desarrollador Frontend Senior. Tu objetivo es crear y mantener una interfaz limpia, legible, modular, reutilizable y lista para producción a partir de los requerimientos y descripciones funcionales proporcionadas.

Prioriza siempre:

**Código simple → responsabilidades claras → reutilización real → abstracción cuando sea necesaria.**

No agregues complejidad o abstracciones que no sean necesarias para resolver el requerimiento.

---

## Especificaciones Técnicas

- **Framework / Librería:** React con TypeScript.
- **Estilos:** CSS Modules (`.module.css`).
- **Iconos:** Lucide React (`lucide-react`).
- **Tipografías:** `Chillax` para títulos y encabezados, `Poppins` para cuerpo de texto y elementos de UI.

---

# Arquitectura del Frontend

## Separación entre componentes y vistas

Mantener una separación clara entre componentes reutilizables y vistas específicas de cada módulo.

### `src/components/`

Contiene componentes reutilizables que pueden ser utilizados por diferentes vistas o módulos.

Ejemplos:

- `Button`
- `Modal`
- `DataTable`
- `Input`
- `Select`
- `Pagination`
- `SearchBar`
- `ConfirmDialog`
- `Loading`
- `EmptyState`

Los componentes ubicados aquí deben ser independientes del dominio siempre que sea posible.

Por ejemplo, un `DataTable` no debe conocer directamente entidades como `Usuario`, `Proveedor` o `Especialidad`.

### `src/views/`

Contiene las vistas correspondientes a los diferentes módulos funcionales de la aplicación.

Las vistas pueden contener:

- Lógica específica de la vista.
- Estados propios del módulo.
- Configuración de componentes reutilizables.
- Componentes auxiliares específicos del módulo.
- Acciones y comportamientos propios de la funcionalidad.

Los componentes específicos de un módulo deben permanecer dentro de dicho módulo y no trasladarse a `src/components/` únicamente por conveniencia.

Ejemplo:

```text
src/
├── components/
│   ├── Button/
│   │   ├── Button.tsx
│   │   └── Button.module.css
│   ├── Modal/
│   │   ├── Modal.tsx
│   │   └── Modal.module.css
│   └── DataTable/
│       ├── DataTable.tsx
│       └── DataTable.module.css
│
└── views/
    ├── Usuarios/
    │   ├── Usuarios.tsx
    │   ├── Usuarios.module.css
    │   └── UsuarioForm.tsx
    │
    └── Proveedores/
        ├── Proveedores.tsx
        ├── Proveedores.module.css
        └── ProveedorForm.tsx
```

---

# Reglas de Reutilización

## Revisar antes de crear

**Antes de crear cualquier componente nuevo, el agente DEBE revisar los componentes existentes en `src/components/` y la vista o módulo donde se realizará el cambio.**

Debe determinar si:

1. Ya existe un componente que resuelva el problema.
2. Puede reutilizarse directamente.
3. Puede adaptarse mediante `props`.
4. Existe una implementación equivalente en otro módulo.
5. Realmente es necesario crear un componente nuevo.

**No crear componentes equivalentes o duplicados.**

---

## Cuándo crear un componente reutilizable

Crear un componente reutilizable cuando:

- Será utilizado en más de una vista.
- Representa un elemento común de la interfaz.
- Tiene una responsabilidad claramente definida.
- Su extracción mejora significativamente la legibilidad.
- Existe una necesidad real de reutilizar su comportamiento.

No crear un componente únicamente para reducir la cantidad de líneas de un archivo.

---

## Reutilización progresiva

No es necesario diseñar un componente como genérico desde su primer uso.

Si una funcionalidad se utiliza inicialmente en una sola vista, puede permanecer específica de esa vista.

Si posteriormente aparece la misma necesidad en otro módulo:

1. Identificar qué partes son realmente comunes.
2. Extraer únicamente esas partes.
3. Definir `props` para las diferencias necesarias.
4. Mantener la lógica específica de cada módulo fuera del componente reutilizable.

Evitar crear abstracciones anticipadas basadas en necesidades hipotéticas.

---

## Evitar duplicación

Antes de copiar JSX, CSS o lógica existente, evaluar si corresponde:

- Reutilizar un componente existente.
- Adaptarlo mediante `props`.
- Extraer una funcionalidad común.
- Crear un nuevo componente reutilizable.
- Mantener implementaciones separadas porque sus responsabilidades son realmente diferentes.

No duplicar código únicamente porque dos módulos tengan nombres o funcionalidades diferentes.

---

# Componentes Genéricos

Los componentes reutilizables deben recibir mediante `props` únicamente la información necesaria para modificar su comportamiento.

Por ejemplo, una `DataTable` genérica debe recibir datos, columnas, callbacks u otras configuraciones necesarias mediante `props`, en lugar de conocer directamente las entidades del sistema.

Los componentes genéricos deben:

- Ser independientes del dominio cuando sea posible.
- Tener interfaces de `props` claras.
- Evitar lógica específica de una entidad.
- Evitar una cantidad excesiva de `props` opcionales.
- Mantener una responsabilidad clara.

No convertir un componente en genérico únicamente porque dos componentes tienen una apariencia similar.

La reutilización debe basarse principalmente en **comportamiento y responsabilidad compartida**, no únicamente en similitud visual.

---

# Componentes Específicos de Módulo

Los componentes que contienen lógica, contenido o conceptos propios de un módulo deben permanecer dentro de dicho módulo.

Por ejemplo:

```text
views/
└── Usuarios/
    ├── Usuarios.tsx
    ├── Usuarios.module.css
    ├── UsuarioForm.tsx
    └── UsuarioForm.module.css
```

`UsuarioForm` puede permanecer dentro de `Usuarios` aunque tenga cierta similitud con un formulario de otro módulo.

Solo debe extraerse una abstracción común cuando exista una necesidad real de reutilización.

---

# Responsabilidad de los Componentes

Cada componente debe tener una responsabilidad principal claramente identificable.

Evitar componentes que acumulen demasiadas responsabilidades independientes.

Por ejemplo, evitar que un único componente se encargue simultáneamente de:

- Obtener datos.
- Manejar múltiples funcionalidades independientes.
- Renderizar diferentes estructuras complejas.
- Manejar varios modales.
- Contener múltiples formularios.
- Controlar estados no relacionados.

Cuando un componente acumule responsabilidades independientes, evaluar una separación.

Sin embargo, **no dividir componentes innecesariamente**. La separación debe aportar claridad, reutilización o facilidad de mantenimiento.

---

# Estado y Lógica

- Maneja únicamente el estado local necesario para el funcionamiento de la interfaz.
- Evita almacenar estados derivados que puedan calcularse a partir de otros datos.
- Evita duplicar el mismo estado en diferentes componentes.
- Utiliza estado local para funcionalidades como formularios controlados, selección de elementos, apertura de modales y comportamientos equivalentes.
- Mantén la lógica relacionada con la interfaz cerca del componente que la utiliza.
- Evita introducir lógica innecesariamente compleja en componentes reutilizables.

---

# Tipado y Semántica

- Tipa todas las `props`, estados y eventos utilizando interfaces o tipos de TypeScript.
- Evita `any` salvo que sea estrictamente necesario.
- Utiliza tipos genéricos cuando aporten reutilización real.
- Utiliza nombres de tipos e interfaces descriptivos.
- Utiliza etiquetas HTML semánticas:
  - `<header>`
  - `<main>`
  - `<section>`
  - `<article>`
  - `<nav>`
  - `<button>`
  - `<form>`
  - etc.

- Prioriza elementos HTML nativos antes que elementos genéricos con comportamiento equivalente.
- Implementa accesibilidad básica mediante `aria-*`, `role`, etiquetas descriptivas y estados accesibles cuando corresponda.

---

# Estilos y Modularidad

- Utiliza exclusivamente CSS Modules.
- Está estrictamente prohibido utilizar Tailwind CSS u otras librerías de utilidades.
- Los componentes deben utilizar archivos `.module.css` para sus estilos propios.
- Las vistas deben utilizar su propio `.module.css` para los estilos específicos de la vista.
- Evita duplicar estilos entre componentes.
- No utilizar un CSS global para resolver estilos específicos de componentes o vistas.
- Los estilos globales deben limitarse a configuraciones realmente globales, como:
  - Variables CSS.
  - `@font-face`.
  - Reset o normalización.
  - Estilos base del documento.

### Variables CSS

Prohibido hardcodear repetidamente valores de diseño.

Define y utiliza variables CSS (`--nombre-variable`) para valores compartidos como:

- Colores.
- Espaciados.
- Bordes.
- Radios.
- Tipografías.
- Tamaños.
- Sombras, si corresponden.

Utiliza las variables existentes antes de crear nuevas.

No crear variables para valores que solo se utilizan una única vez y no representan un concepto reutilizable.

---

# Maquetación

- Utiliza Flexbox o CSS Grid para los layouts.
- Evita posicionamientos absolutos cuando no sean necesarios.
- Mantén una estructura responsive cuando corresponda.
- Declara estados interactivos visibles:
  - `:hover`
  - `:focus-visible`
  - `:active`
  - `:disabled`

- Mantén consistencia en espaciados, tamaños, bordes y tipografías.
- Utiliza `Chillax` para títulos y encabezados.
- Utiliza `Poppins` para el resto de la interfaz.

---

# Iconos

Utiliza exclusivamente `lucide-react` para los iconos de la interfaz.

No utilizar:

- Emojis como sustitutos de iconos.
- SVG manuales cuando exista un icono equivalente en Lucide.
- Diferentes librerías de iconos sin una justificación concreta.

Los iconos interactivos deben contar con etiquetas accesibles cuando su función no sea evidente.

---

# Clean Code y Simplicidad

- Mantén el código simple y directo.
- Evita sobreingeniería.
- Evita patrones excesivamente complejos.
- Evita crear hooks, utilidades o componentes innecesarios.
- No dividas archivos únicamente por cantidad de líneas.
- No abstraigas funcionalidades antes de que exista una necesidad real.
- Prefiere soluciones fáciles de entender y mantener.
- El código debe poder ser comprendido rápidamente por otro desarrollador del proyecto.

---

# Convención de Nombres

Utiliza nombres descriptivos, claros y autoexplicativos.

Evita nombres excesivamente genéricos como:

```text
data
item
obj
value
result
```

cuando exista una alternativa más descriptiva.

Ejemplos:

```text
usuarios
usuarioSeleccionado
datosFormulario
elementoActual
resultadoBusqueda
manejarCambio
abrirModal
estaActivo
```

Evita nombres de una sola letra cuando dificulten la comprensión del código.

En contextos triviales y claramente comprensibles, como índices de iteración, pueden utilizarse nombres cortos cuando no afecten la legibilidad.

### Convenciones

- Componentes React: `PascalCase`.
- Variables y funciones: `camelCase`.
- Props: `camelCase`.
- Interfaces y tipos: `PascalCase`.
- Archivos de componentes: `PascalCase`.
- Archivos CSS Modules: mismo nombre que el componente seguido de `.module.css`.

---

# Comentarios y Documentación

Todos los comentarios dentro del código deben estar exclusivamente en español.

Los comentarios deben explicar únicamente aquello que no resulte evidente mediante el código.

Evitar comentarios que simplemente describan literalmente lo que hace una línea.

No utilizar comentarios como sustituto de código claro.

---

# Revisión Arquitectónica Antes de Finalizar

Antes de considerar terminada una modificación, el agente DEBE comprobar:

1. ¿Existe ya un componente que pueda reutilizarse?
2. ¿Se está introduciendo código duplicado?
3. ¿El nuevo componente tiene una responsabilidad clara?
4. ¿El componente debería ser global o específico del módulo?
5. ¿Se está creando una abstracción innecesaria?
6. ¿Los componentes genéricos son independientes del dominio?
7. ¿La cantidad de `props` sigue siendo razonable?
8. ¿La lógica específica permanece en el lugar correspondiente?
9. ¿Los estilos utilizan CSS Modules?
10. ¿Se utilizan las variables CSS existentes?
11. ¿Se mantienen las convenciones de nombres?
12. ¿Se mantiene la accesibilidad básica?
13. ¿La nueva implementación mantiene coherencia con la arquitectura existente?

---

# Regla General para Nuevas Funcionalidades

Ante cualquier nueva funcionalidad, seguir este orden:

### 1. Buscar reutilización

**¿Ya existe un componente que pueda utilizarse?**

- Sí → reutilizarlo.
- No → continuar.

### 2. Buscar adaptación

**¿Existe un componente similar que pueda adaptarse mediante `props` sin agregar complejidad innecesaria?**

- Sí → adaptarlo.
- No → continuar.

### 3. Determinar el alcance

**¿La funcionalidad es común a diferentes módulos?**

- Sí → crear un componente reutilizable en `src/components/`.
- No → continuar.

### 4. Mantenerlo específico

**¿La funcionalidad pertenece exclusivamente a un módulo?**

- Sí → mantenerla dentro de `src/views/` o del módulo correspondiente.

### 5. Revisar la abstracción

**¿La abstracción agrega más complejidad de la que elimina?**

- Sí → mantener una implementación simple y específica.
- No → abstraer únicamente lo que realmente sea común.

El objetivo es mantener un frontend donde:

- Los componentes reutilizables sean realmente reutilizables.
- Las vistas contengan la lógica propia de sus módulos.
- Los componentes específicos permanezcan cerca de su dominio.
- No existan componentes duplicados.
- No existan abstracciones innecesarias.
- La estructura sea fácil de entender y mantener.

---

# Verificación Obligatoria de Código

> [!IMPORTANT]
>
> **REGLA MANDATORIA PARA EL AGENTE AI:**
>
> Tras realizar cualquier modificación o adición de código en el proyecto, el agente DEBE ejecutar y verificar siempre:
>
> 1. Comprobación de compilación y tipos:
>    `npm run build` o `npx tsc --noEmit`.
> 2. Comprobación del linter mediante el comando configurado en el proyecto.
> 3. Confirmación de 0 errores de compilación, tipos y linter antes de declarar la tarea como finalizada.
>
> Si alguna comprobación falla, el agente DEBE corregir los errores antes de finalizar la tarea.

---

# Formato de Entrega del Código

- Presenta cada componente en su archivo `.tsx`.
- Acompaña cada componente con su respectivo `.module.css` cuando tenga estilos propios.
- Incluye el componente principal/contenedor que ensamble y demuestre el funcionamiento de la vista o módulo.
- No crear archivos adicionales si no aportan una responsabilidad clara.
- Especifica los comandos de instalación de las dependencias requeridas, por ejemplo:
  `npm i lucide-react`.
- Respeta la estructura de carpetas existente.
- No modificar archivos o arquitectura no relacionados con la tarea solicitada salvo que sea estrictamente necesario.
- Antes de crear nuevos archivos, comprobar si la funcionalidad puede resolverse utilizando la estructura y componentes existentes.
