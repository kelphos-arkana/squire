# Project memory

## Product intent & audience

- **Squire**: app de gestión de personajes de D&D 5e (2014) construida con Vite + React; audiencia: jugadores que crean y administran fichas de personaje, incluido contenido homebrew.
- Componentes clave: hoja de personaje editable, selector de personajes, catálogo SRD 2014, sistema Homebrew, gestión de clases/multiclase, razas, trasfondos, combate, magia, inventario, dados y fotos de personaje con almacenamiento propio.
- Flujo de creación: pantalla única de configuración inicial (nombre obligatorio, raza/subraza, clase/nivel 1–20, subclase según umbral, trasfondo, foto opcional) que escribe directamente en los campos existentes de la hoja; sin asistente de pasos ni cálculos automáticos (stats, HP, proficiencias fuera de alcance).
- Contenido "Custom…": editores dedicados por categoría (Raza, Subraza, Clase, Subclase, Trasfondo). Solo el nombre es obligatorio; grupos plegables opcionales. Todo se guarda solo en la ficha del personaje, nunca en el catálogo SRD ni en Homebrew salvo guardado explícito.

## Brand personality & voice

- Identidad visual propia de "Squire"; tono orientado a utilidad clara y simple para jugadores de rol.

## Visual design & UX direction

- Formularios de una sola pantalla, organizados y fáciles de navegar; evitar wizards multipaso, menús extra y configuración superflua.
- Opciones "Custom…" claramente identificables, con editores dedicados y grupos plegables para contenido opcional. Sin secciones nuevas ni cambios de diseño al integrar beneficios: usar la estructura existente de la hoja.

## Decisions, constraints & rationale

- Proyecto usa Bun (`bun.lock`, `bunfig.toml`) pero el entorno solo tiene npm; usar modo de compatibilidad. Arranque: `npm run dev`. Tests en verde (68).
- Restricciones del usuario: no modificar código no relacionado, no rediseñar la hoja, no eliminar funcionalidad ni edición manual; explicar errores antes de corregirlos.
- Subclase solo si el nivel alcanza el umbral del catálogo (Warlock/Cleric desde nivel 1; resto 2–3 según SRD); sin subrazas, el campo se omite. Subraza aplica cambios después de la raza; sin duplicar beneficios; subraza/subclase pueden quedar sin padre (homebrew).
- **Sistema de beneficios (integración selección→hoja)**: existe `changesFor` que aplica beneficios con información de origen (oficial/manual + entrada concedente) a las secciones existentes (rasgos, idiomas, herramientas, mochila, hechizos, competencias). Añadido en la última pasada:
  - Características de clase/subclase registran el **nivel de obtención**; en creación inicial solo se conceden las del nivel alcanzado.
  - **Deduplicación** por clave nombre + tipo: beneficios idénticos de múltiples fuentes no crean entradas visibles duplicadas; las relaciones con cada fuente se conservan internamente.
  - Creación inicial aplica también beneficios de clase y subclase (competencias, equipo, lanzamiento de hechizos), no solo raza/subraza/trasfondo.
- Cambio/eliminación de selección: confirmación previa explicando qué beneficios se ven afectados; cancelable; nunca borrar en silencio; beneficios con otra fuente válida y añadidos manuales se preservan. Información manual nunca se atribuye a raza/clase/etc.
- Contenido custom pasa por el mismo sistema que SRD; aplicar solo lo definido, sin imponer campos obligatorios.
- Pendiente de alcance (excluido por el usuario): cualquier cálculo automático numérico (proficiency bonus, HP, AC, DC, etc.); sugerencias de rol (Personalidad/Ideales/Vínculos/Defectos) separadas de beneficios mecánicos.

## Open questions & assumptions

- Supuesto: los datos de creación inicial y las asociaciones de beneficios persisten tras refrescar/cambiar de personaje (tests en verde; falta confirmación en runtime).
- Pendiente: error de hidratación preexistente en la pantalla de inicio, fuera de alcance actual; investigar si el usuario lo reporta.
- Verificar en runtime: cambio de raza/trasfondo preserva manuales, multiclase no mezcla características entre clases, reaplicación de beneficios no genera duplicados.
- El sistema aún no cubre el caso pedido de preguntar al jugador qué hacer con un beneficio **modificado manualmente** cuando se elimina su fuente (solo confirmación genérica de reemplazo).