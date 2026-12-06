# MyTrack

Aplicación web estática (PWA) para entrenamiento de fuerza, auditoría de volumen muscular, seguimiento corporal y nutrición ecuatoriana. Todo el estado vive en `localStorage`: las cuentas son locales a este navegador, no hay backend y no se envía nada a internet. Los dos motores expertos funcionan offline y la API externa es opcional.

## Qué incluye

- **Acceso local**: pantalla de **Iniciar sesión**, **Crear cuenta** y **Modo invitado / Demo**. Cada cuenta tiene su propio espacio de datos, con cierre de sesión, exportación e importación JSON independientes.
- **Entrenar**: rutinas editables, biblioteca de **80 ejercicios** con pesos libres, máquinas de placas/palanca, poleas y peso corporal; filtros por equipamiento (`Barra`, `Mancuernas`, `Máquinas de placas/palanca`, `Poleas`, `Peso corporal`), creador de ejercicios personalizados, sesión activa con cronómetro global editable, pausa/reanudación, descansos de 60/90/120/180 s con sonido suave, RIR/RPE, referencia de la sesión anterior, volumen, series efectivas y PRs en vivo. Cada ejercicio abre un modal con **Ver técnica / Video**: diagrama animado de trayectoria y tempo, búsqueda interactiva en YouTube/Google Video y exactamente tres claves biomecánicas (posición inicial, trayectoria/tempo y error común).
- **Cuerpo & Volumen**: mapa vectorial anatómico frontal y posterior con subgrupos detallados (pectoral clavicular/esternocostal, deltoides anterior/lateral/posterior, bíceps/braquial/antebrazo, recto abdominal/oblicuos, vastos y recto femoral, aductores, tibial anterior, trapecios, infraespinoso, dorsales, tríceps, glúteo mayor/medio, isquiosurales, gastrocnemio/sóleo). Series efectivas semanales por grupo (1.0 principal + 0.5 por secundario único) y heatmap a color: `#1E293B` = 0 series, `#22C55E` = 1–9, `#38BDF8` = 10–20 y `#EF4444` = más de 20. La silueta se adapta a sexo, estatura, peso, cintura, pecho y cadera; al pulsar un músculo se muestran las series exactas y los ejercicios que contribuyeron. Incluye tarjeta de **rango de fuerza de cinco niveles** (Bronce, Plata, Oro, Platino y Diamante) calculada con 1RM relativo, edad y peso corporal, además de MEV/MAV/MRV y evaluación Epley.
- **Progreso**: peso, grasa corporal, cuello, cintura, cadera, pecho, brazo y muslo; gráficos de tendencia; ICA (cintura/altura), índice cintura-cadera, recomposición y señal orientativa de grasa visceral.
- **Nutrición EC**: calculadora de energía y macros (Mifflin-St Jeor; proteína 1.6–2.2 g/kg; Morton 2018 e ISSN), biblioteca de platos ecuatorianos con macros, filtros y veredictos culturales.
- **Dos IA especializadas** (sin chat general):
  - **IA #1 · Hipertrofia y priorización**: audita las series efectivas de los últimos 7 días, cruza medidas y propone prioridades (+series), mantenimiento y reducción con MEV/MAV/MRV, además de un mesociclo de 4 semanas y referencias Schoenfeld, Baz-Valle e Israetel.
  - **IA #2 · Nutricionista ecuatoriana**: usa edad, sexo, peso, altura, cintura/cadera, actividad, días de entrenamiento y objetivo para calcular calorías y macros. Genera un plan diario con desayuno, media mañana, almuerzo, pre-entreno, post-entreno y snack, con alimentos locales reales. Permite regenerar alternativas, marcar comidas completas y ajustar porciones en gramos.
- **PWA**: instalable, service worker con caché de la app y de las dependencias CDN. Tras la primera carga funciona sin conexión.
- **Datos**: exportación/importación JSON completa por cuenta, restauración del ejemplo o de la cuenta y ajustes de API.

## Archivos

```
index.html            Shell, CDN, estilos y loader
app.js               Interfaz React (JSX compilado por Babel Standalone)
data.js              Ejercicios, músculos, referencias, alimentos y semilla
ai-engines.js        Motores locales + cliente OpenAI-compatible
manifest.webmanifest Manifiesto PWA
sw.js                Service worker
icon.svg             Icono vectorial
icons/               Iconos PNG 192 y 512
```

## Ejecutar en local

No abras `index.html` con `file://`: Babel necesita cargar `app.js` por HTTP. Desde la carpeta del proyecto:

```bash
python -m http.server 8080
```

Abre `http://localhost:8080`. También puedes usar `npx serve .` o cualquier servidor estático.

## Despliegue en GitHub Pages (4 pasos)

1. **Crea el repositorio y sube los archivos.** Crea un repo en GitHub (por ejemplo `mytrack`) y sube el contenido de esta carpeta a la rama `main` (no subas una carpeta padre extra; `index.html` debe quedar en la raíz del repo).
2. **Activa Pages.** En el repositorio entra a **Settings → Pages**, en *Build and deployment* elige **Deploy from a branch**, rama `main`, carpeta `/ (root)` y guarda.
3. **Espera la publicación.** GitHub Pages mostrará la URL `https://TU-USUARIO.github.io/mytrack/`. Abre esa URL una vez con conexión para que el service worker guarde los recursos.
4. **Instala y verifica.** En Chrome/Edge usa el icono de instalar (o menú → *Instalar app*); en iPhone, *Compartir → Añadir a pantalla de inicio*. Comprueba que la app abre offline y que los datos persisten tras recargar.

> Las rutas son relativas, por lo que también funciona en un subdirectorio de GitHub Pages. Si el repositorio se llama `TU-USUARIO.github.io`, la app quedará en la raíz del dominio.

## Cuentas, privacidad y API

- **Cuentas locales**: los usuarios se guardan en `mytrack_users` y la sesión activa en `mytrack_session`. La contraseña se almacena como hash SHA-256 con sal aleatoria. Es una autenticación local de conveniencia: no sustituye la seguridad de una cuenta en la nube y cualquiera con acceso al perfil del navegador podría inspeccionar `localStorage`.
- **Datos por usuario**: cada cuenta usa `mytrack_data_<userId>`. El modo invitado usa `mytrack_data_guest` y conserva el perfil de ejemplo (Mateo, 28 años). La clave antigua `mytrack.state.v1` se migra automáticamente al espacio invitado; si no existe, se carga el ejemplo de Mateo.
- **Múltiples usuarios**: se pueden crear varias cuentas y entrar/salir sin mezclar entrenos, medidas, rutinas, plan nutricional ni informes. El encabezado muestra el nombre y el avatar activo, además de **Exportar JSON**, **Importar JSON** y **Cerrar sesión**.
- **Exportar/Importar**: la copia incluye el perfil, sesiones, medidas, rutinas, ejercicios personalizados, plan nutricional e informes. La importación escribe solo en la cuenta activa. Exporta antes de cambiar de navegador, limpiar el almacenamiento o restablecer datos.
- **Ajustes → IA externa** permite activar un endpoint compatible con OpenAI (`POST /chat/completions`, campo `choices[0].message.content`). La clave se guarda solo en `localStorage` y se envía directamente desde el navegador al endpoint configurado; no pasa por un servidor de MyTrack. Las dos IA locales siguen funcionando aunque la API falle o esté desactivada.

## Actualizar la app publicada

Si modificas `app.js`, `data.js`, estilos o iconos, incrementa `CACHE_VERSION` en `sw.js` antes de volver a publicar. El service worker elimina las cachés antiguas al activarse y sirve la versión nueva en la siguiente apertura; si ya tenías la app abierta, recarga una vez con conexión.

## Base científica y límites

El motor local cita, entre otras fuentes:

- Morton et al. (2018), *British Journal of Sports Medicine* — proteína y hipertrofia.
- Schoenfeld et al. (2017), *Journal of Sports Sciences* — volumen semanal y hipertrofia.
- Baz-Valle et al. (2022), *Journal of Sports Sciences* — dosis-respuesta de volumen y frecuencia.
- Israetel et al. — marco práctico MEV/MAV/MRV para priorización muscular.
- Pelland et al. (2024/2025), revisión sobre dosis-respuesta de volumen.
- Refalo et al. (2023), *Journal of Sports Sciences* — proximidad al fallo.
- Ashwell et al. (2012), *Nutrition Reviews* — cintura/altura.
- ISSN Position Stand (2017) — proteína y ejercicio.

Los estándares de fuerza, MEV/MAV/MRV, los índices corporales y las estimaciones de macros son **orientativos**. No constituyen diagnóstico médico, no sustituyen a un entrenador o profesional de salud y no prometen resultados. Si hay dolor, lesión, embarazo, patología metabólica o síntomas sistémicos, consulta a un profesional.

## Licencia

Uso personal y educativo. Las referencias científicas pertenecen a sus respectivos autores y publicaciones.
