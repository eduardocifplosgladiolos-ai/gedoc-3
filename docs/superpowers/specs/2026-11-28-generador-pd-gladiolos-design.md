# Diseño: Generador de Programaciones Didácticas — CIFP Los Gladiolos (`PC.01-POC.02 F1`)

**Fecha:** 2026-11-28  
**Ubicación del proyecto:** `C:\Users\emart\.gemini\antigravity\scratch\generador-pd-gladiolos`

---

## 1. Intención y Por Qué

El profesorado de FP pierde cada inicio de curso decenas de horas peleándose con tablas de Word/Google Docs, sumas de porcentajes que no cuadran, criterios de evaluación (CE) huérfanos o duplicados, fechas de calendario escolar que cambian cada año y logos de cabecera que se mueven al editar.

Esta aplicación web permite a cualquier docente del **CIFP Los Gladiolos** construir su **Programación Didáctica oficial (`PC.01-POC.02 F1`)** centrándose **exclusivamente en la parte pedagógica-docente**, partiendo de la PD del curso anterior (en PDF o `.docx`) o desde cero con el currículo oficial cargado, y descargando un `.docx` listo para abrir en Word o Google Docs con trazabilidad matemática del 100 %.

---

## 2. Objetivos, No-Objetivos y Anti-Objetivos

### Objetivos (v1)
1. **Dos puertas de entrada reales:**
   * **Continuar desde la PD del curso anterior:** subir un **PDF o `.docx`** con la plantilla `PC.01-POC.02 F1`, mostrar una visión general de esa PD y precargar sus UTs, horas, pesos, CEs, actividades y recursos para trabajar encima.
   * **Empezar desde cero:** elegir el módulo y tener delante todos sus **RAs, CEs y Contenidos básicos** (importados de TodoFP / BOE / currículo de Canarias) para definir las UTs (pudiendo tomar como referencia el índice de un libro de texto).
2. **Separación estricta en 3 capas:**
   * **Capa Centro (fija por curso):** plantilla oficial `PC.01-POC.02 F1` en **Arial** con los 3 logos (`hexágono`, `CIFP Los Gladiolos`, `Gobierno de Canarias`) fijados en línea (`wp:inline`), calendario escolar oficial del curso (`2026-2027` para 1.º y 2.º GM/GS) en un único fichero de configuración anual, apartados genéricos (Ap. 4, 5, 6.1, 6.2, 6.3, 7, 12, 13) y condiciones de acceso FEOE/DUAL ya objetivadas.
   * **Capa Normativa:** Apartados 1, 2 y 3 (Competencias, Objetivos, RAs, CEs y Contenidos básicos) precargados para el piloto de **Prótesis Dentales (`RSA` y `RTE`)** + importador genérico desde PDF/texto de currículo oficial (TodoFP/BOE) para cualquier otro módulo del centro.
   * **Capa Pedagógica-Docente (el asistente):** interfaz mínima donde el profe solo define sus UTs, reparte horas y porcentajes, asigna CEs entre centro y FEOE/DUAL, y añade sus actividades/materiales.
3. **Validación silenciosa en tiempo real:**
   * Pesos de UTs y de actividades internas sumando **100 % exacto**.
   * **100 % de cobertura de CEs** (0 CEs huérfanos, 0 duplicados entre centro y DUAL).
   * Aviso suave si las horas asignadas por bloque superan las horas lectivas reales del calendario escolar del curso.
4. **Cero fricción:** sin registro, sin contraseñas. Autoguardado local en el navegador (`localStorage`) + exportar/importar borrador `.json` para seguir otro día o compartir con un compañero.
5. **Despliegue dual:** funciona tanto en local (`npm run dev`) como publicada en internet (Vercel) con una URL compartible para todo el claustro.
6. **Documento `.docx` oficial listo para entregar:** generado a partir de la plantilla real `PC.01-POC.02 F1`, generando automáticamente Apartado 6, Apartado 8, Calendario Dual, todas las fichas del Apartado 11, Cuadro Resumen de RA/CE/AE y Tabla de pesos `RA/UT/AE`, todo en **Arial** y con los 3 logos en cabecera intactos.

### No-Objetivos (fuera de v1)
* Cuentas de usuario, roles de administración o base de datos en la nube.
* Editor de texto enriquecido completo tipo Word dentro de la web (los retoques finos de maquetación o redacción se hacen sobre el `.docx` / Google Docs generado).
* Formato especial de **Proyecto Intermodular (PIB / ABR Canario)** — se deja para v2 tras validar el piloto.
* Subida directa OAuth a Google Drive desde la web pública (en v1 descarga el `.docx` oficial listo para subir a Google Docs en 1 clic).

### Anti-Objetivos (qué haría fracasar la herramienta)
* Pantallas recargadas con decenas de campos opcionales, menús complejos o configuración burocrática que ahuyente al profesorado.
* Generar un `.docx` que pierda la cabecera oficial, mezcle fuentes distintas de Arial o produzca sumas que no cuadren al 100 %.

---

## 3. Flujo de Usuario (4 Pasos Minimalistas)

1. **Paso 1 — Módulo y punto de partida:**
   * Elegir **Curso (1.º / 2.º)**, **Módulo** (piloto precargado: `RSA`, `RTE`, o *Importar currículo desde PDF TodoFP/BOE*) y **Horas semanales**.
   * Elegir cómo empezar:
     * **Subir PD anterior (PDF o `.docx`)** → muestra tarjeta resumen (*«Detectadas 9 UTs · 140 h centro + 83 h DUAL · 66 CEs»*) y carga todo en el borrador.
     * **Empezar desde cero** → abre el panel de referencia normativa (RAs, CEs y Contenidos básicos) para crear las UTs.
     * **Cargar borrador `.json`** guardado previamente.
2. **Paso 2 — Unidades de Trabajo, Horas y Pesos (%):**
   * Lista limpia de UTs (reordenables, añadir/quitar, con opción de marcar la UT de **FEOE/DUAL**).
   * Por cada UT: Título, Evaluación/Bloque, Horas, Peso `%` y reparto interno (`Prueba objetiva %`, `Actividades %`, `Cuaderno %`; en DUAL, `Diario de seguimiento %`).
   * Barra superior fija con 3 indicadores en vivo: **Horas (vs. calendario real)**, **Peso total (`100 %`)** y **CEs cubiertos (`X / N`)**.
3. **Paso 3 — Trazabilidad de CEs (Centro vs. FEOE/DUAL):**
   * Vista limpia por RA: cada CE se asigna con un clic a su UT de centro (y AE1/AE2) o a la UT de **FEOE/DUAL**.
   * Los CEs sin asignar se resaltan en ámbar; los duplicados se bloquean/avisan. Se ve al instante el peso real resultante de cada RA (`% Centro + % DUAL = % Total`).
4. **Paso 4 — Datos propios y Exportación:**
   * Solo los campos estrictamente personales del módulo: **módulos llave** de acceso a FEOE, **extraescolares/complementarias** (Ap. 9–10), **materiales/recursos** (Ap. 14) y revisión rápida de contenidos/actividades de las UTs.
   * Botón principal **«Generar PD oficial (.docx)»** + **«Guardar borrador (.json)»**.

---

## 4. Decisiones Técnicas (Propuestas por el Agente)

* **Framework:** **Next.js (App Router) + TypeScript + Tailwind CSS**, con diseño limpio y sobrio (alta legibilidad, sin estética genérica de IA, contraste WCAG AA y soporte móvil/desktop).
* **Almacenamiento de configuración:**
  * `data/calendars/2026-2027.json` — calendario oficial de 1.º y 2.º GM/GS (hitos, bloques lectivos, FEOE, pérdida de evaluación continua, evaluaciones).
  * `data/center/gladiolos-defaults.json` — textos genéricos oficiales (Ap. 4, 5, 6.1, 6.2, 6.3, 7, 12, 13).
  * `data/curriculum/` — JSONs normativos precargados para `RSA` (MEC 0857) y `RTE` (MEC 0854), con esquema estándar extensible a cualquier módulo de TodoFP/BOE.
* **Importadores (API Routes en Next.js, funcionando igual en local y en Vercel):**
  * `POST /api/parse-previous-pd` — extrae de un `.docx` o `.pdf` de la plantilla `PC.01-POC.02 F1` las UTs, horas, pesos, actividades, CEs y materiales.
  * `POST /api/parse-curriculum` — extrae RAs, CEs y contenidos básicos de un PDF de currículo oficial (TodoFP / BOE / BOC) o texto pegado.
* **Generador `.docx` oficial (`POST /api/generate-docx`):**
  * Parte de la plantilla oficial base `templates/PC01-POC02-F1-base.docx` (extraída de los documentos ya saneados hoy: cabecera con los 3 logos `wp:inline` centrados, fuente Arial unificada y estilos oficiales del CIFP Los Gladiolos).
  * Inyecta todos los apartados y tablas en OpenXML (`jszip` + generador XML tipado) sin romper encabezados, imágenes ni estilos, y devuelve el `.docx` listo para descargar y abrir en Word o Google Docs.
  * *Nota sobre el Índice de páginas:* el `.docx` incluye el campo nativo de paginación/tabla de contenidos actualizable al abrir en Word/Google Docs (o números estimados), ya que el motor exacto de salto de línea final depende del visor (Word vs. Google Docs).

---

## 5. Criterios de Verificación (Qué significa "Terminado")

1. **Prueba de fuego RSA y RTE:** cargar el JSON/PD de `RSA` o `RTE`, verificar que el validador marca `100 %` y `66/66 CEs` (o `64/64` en RTE), generar el `.docx` y comprobar que:
   * Todas las tablas (Ap. 6, Ap. 8, Ap. 11, Cuadro Resumen y Tabla de pesos `RA/UT/AE`) cuadran al 100 %.
   * La cabecera mantiene los 3 logos en línea centrados y el 100 % del texto generado está en **Arial**.
2. **Prueba de importación de PD anterior:** subir `rsa_pd_backup.docx` o `rsa_live.pdf` y confirmar que precarga las UTs, horas y pesos en el asistente.
3. **Prueba en navegador:** recorrer el flujo completo de 4 pasos en navegador real (desktop y móvil), sin errores de consola, validando el autoguardado y la descarga del `.docx`.
4. **Listo para despliegue dual:** `npm run build` pasa sin errores y listo tanto para `npm run dev` en local como para `vercel` en la nube.
