# Project memory

## Product intent & audience

- **Squire**: app de gestión de personajes de D&D 5e (2014) construida con Vite + React; audiencia: jugadores que crean y administran fichas de personaje, incluido contenido homebrew.
- Componentes clave: hoja de personaje editable, selector de personajes, catálogo SRD 2014, sistema Homebrew, gestión de clases/multiclase, razas, trasfondos, combate, magia, inventario, dados y fotos de personaje con almacenamiento propio.
- Flujo de creación: pantalla única de configuración inicial (nombre obligatorio, raza/subraza, clase/nivel 1–20, subclase según umbral de nivel, trasfondo, foto opcional) que escribe directamente en los campos existentes de la hoja; sin asistente de pasos ni cálculos automáticos (stats, HP, proficiencias quedan fuera del alcance).
- Contenido "Custom…": al elegirlo en Raza, Subraza, Clase, Subclase o Trasfondo se abre un **editor dedicado** por categoría (botón "Define custom…" bajo cada campo). Solo el nombre es obligatorio; el resto opcional en grupos plegables. Listas repetibles (idiomas, resistencias, sentidos, hechizos, rasgos, ASI); editor de clase con progresión 1–20, datos de golpe, lanzamiento opcional y multiclase; trasfondo con sugerencias de personalidad no mecánicas. Todo se guarda solo en la ficha del personaje, nunca en el catálogo SRD ni en Homebrew salvo guardado explícito.

## Brand personality & voice

- Identidad visual propia de "Squire" (ver `Visual design`); tono orientado a utilidad clara y simple para jugadores de rol.

## Visual design & UX direction

- Mantener identidad visual existente; formularios de una sola pantalla, organizados y fáciles de navegar; evitar wizards multipaso, menús extra y configuración superflua.
- Opciones "Custom…" claramente identificables dentro de cada categoría, con editores dedicados accesibles y grupos plegables para contenido opcional.

## Decisions, constraints & rationale

- Proyecto usa Bun (`bun.lock`, `bunfig.toml`) pero el entorno solo tiene npm; `npm install` requiere modo de compatibilidad. Arranque: `npm run dev`; build y tests verificados (67 pruebas en verde).
- Restricciones del usuario: no modificar código no relacionado, no rediseñar la hoja existente, no eliminar funcionalidad ni edición manual; explicar errores antes de corregirlos.
- Subclase solo si el nivel alcanza el umbral del catálogo (Warlock/Cleric desde nivel 1; resto 2–3 según SRD); sin subrazas, el campo se omite. El nivel introducido pertenece a la clase elegida.
- Subraza aplica sus cambios después de la raza; se excluye el cambio que sobrescribía el campo "raza" con el nombre de la subraza y se añade como rasgo propio para el sistema de asignaciones. Subraza/subclase conviven con su padre sin duplicar beneficios y pueden quedar sin padre (caso homebrew).
- Correcciones recientes de verificación: propiedades opcionales con `undefined` explícito (speed en raza, skillChoices en clase) y llamada antigua a `pairsToTraits` con dos argumentos en subclase.

## Open questions & assumptions

- Supuesto: los datos de creación inicial persisten tras refrescar (verificado vía tests; falta confirmación en runtime).
- Pendiente: error de hidratación preexistente en la pantalla de inicio, fuera del alcance actual; investigar si el usuario lo reporta.
- Verificar que los personajes existentes quedan intactos y funcionales tras la nueva pantalla de creación.