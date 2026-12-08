# MyTrack

Aplicación web estática (PWA) para entrenamiento de fuerza, auditoría de volumen muscular, seguimiento corporal y nutrición ecuatoriana. Todo el estado vive en `localStorage`: las cuentas son locales a este navegador, no hay backend y no se envía nada a internet. Los dos motores expertos funcionan offline y la API externa es opcional.

## Qué incluye

- **Acceso local**: pantalla de **Iniciar sesión**, **Crear cuenta** y **Modo invitado / Demo**. Cada cuenta tiene su propio espacio de datos, con cierre de sesión, exportación e importación JSON independientes.
- **Entrenar**: rutinas editables, biblioteca de **80 ejercicios** con pesos libres, máquinas de placas/palanca, poleas y peso corporal; filtros por equipamiento (`Barra`, `Mancuernas`, `Máquinas de placas/palanca`, `Poleas`, `Peso corporal`), creador de ejercicios personalizados, sesión activa con cronómetro global editable, pausa/reanudación, descansos de 60/90/120/180 s con sonido suave, RIR/RPE, referencia de la sesión anterior, volumen, series efectivas y PRs en vivo. Cada ejercicio abre un modal con **Ver técnica / Video**: diagrama animado de trayectoria y tempo, búsqueda interactiva en YouTube/Google Video y exactamente tres claves biomecánicas (posición inicial, trayectoria/tempo y error común).
- **Cuerpo & Volumen**: mapa vectorial anatómico frontal y posterior con subgrupos detallados (pectoral clavicular/esternocostal, deltoides anterior/lateral/posterior, bíceps/braquial/antebrazo, recto abdominal/oblicuos, vastos y recto femoral, aductores, tibial anterior, trapecios, infraespinoso, dorsales, tríceps, glúteo mayor/medio, isquiosurales, gastrocnemio/sóleo). Series efectivas semanales por grupo (1.0 principal + 0.5 por secundario único) y heatmap a color: `#1E293B` = 0 series, `#22C55E` = 1–9, `#38BDF8` = 10–20 y `#EF4444` = más de 20. La silueta se adapta a sexo, estatura, peso, cintura, pecho y cadera; al pulsar un músculo se muestran las series exactas y los ejercicios que contribuyeron. Incluye tarjeta de **rango de fuerza de cinco niveles** (Bronce, Plata, Oro, Platino y Diamante) calculada con 1RM relativo, edad y peso corporal, además de MEV/MAV/MRV y evaluación Epley.
- **Progreso**: peso, grasa corporal, cuello, cintura, cadera, pecho, brazo y muslo; gráficos de tendencia; ICA (cintura/altura), índice cintura-cadera, recomposición y señal orientativa de grasa visceral.
- **Nutrición EC**: calculadora de energía y macros (Mifflin-St Jeor; proteína 1.6–2.2 g/kg; Morton 2018 e ISSN), biblioteca de platos ecuatorianos con macros, filtros y veredictos culturales.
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
