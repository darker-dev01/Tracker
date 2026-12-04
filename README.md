# MyTrack

Aplicación web estática (PWA) para entrenamiento de fuerza, auditoría de volumen muscular, seguimiento corporal y nutrición ecuatoriana. Todo el estado vive en `localStorage`; no hay backend ni cuentas. Los dos motores expertos funcionan offline y la API externa es opcional.

## Qué incluye

- **Entrenar**: rutinas editables, biblioteca de 50 ejercicios, creador de ejercicios personalizados, sesión activa con cronómetro global editable, pausa/reanudación, descansos de 60/90/120/180 s con sonido suave, RIR/RPE, referencia de la sesión anterior, volumen, series efectivas y PRs en vivo.
- **Cuerpo & Volumen**: mapa SVG frontal y posterior interactivo, series efectivas semanales por músculo (1.0 principal + 0.5 por secundario único), bandas `<10`, `10–20`, `>20`, MEV/MAV/MRV y evaluación de fuerza con Epley ajustada por edad y sexo.
- **Progreso**: peso, grasa corporal, cuello, cintura, cadera, pecho, brazo y muslo; gráficos de tendencia; ICA (cintura/altura), índice cintura-cadera, recomposición y señal orientativa de grasa visceral.
- **Nutrición EC**: calculadora de energía y macros (Mifflin-St Jeor; proteína 1.6–2.2 g/kg; Morton 2018 e ISSN), ejemplos de comidas y veredictos culturales para platos ecuatorianos.
- **Coaches IA**:
  - **IA #1 Coach científico**: dominio estricto de gimnasio, fuerza, hipertrofia, nutrición deportiva y composición corporal. Cada respuesta usa “Por qué SÍ / Por qué NO / Veredicto” y referencias PubMed o consensos con autores, año, revista, DOI y PMID.
  - **IA #2 Especialista**: audita las series efectivas de los últimos 7 días, cruza medidas y propone prioridades (+series), mantenimiento y reducción con MEV/MRV, además de un mesociclo de 4 semanas.
- **PWA**: instalable, service worker con caché de la app y de las dependencias CDN. Tras la primera carga funciona sin conexión.
- **Datos**: exportación/importación JSON completa, restauración del ejemplo y ajustes de API.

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

## Datos, privacidad y API

- Clave de almacenamiento: `mytrack.state.v1`.
- La app arranca con un perfil de ejemplo (Mateo, 28 años) y datos de muestra para que los gráficos, el mapa y los informes funcionen de inmediato. Puedes editar el perfil desde el avatar de la cabecera.
- **Ajustes → Datos & app** permite exportar/importar JSON y restaurar el ejemplo. Exporta antes de cambiar de navegador o limpiar el almacenamiento.
- **Ajustes → Coach externo** permite activar un endpoint compatible con OpenAI (`POST /chat/completions`, campo `choices[0].message.content`). La clave se guarda solo en `localStorage` y se envía directamente desde el navegador al endpoint configurado; no pasa por un servidor de MyTrack. La IA local sigue funcionando aunque la API falle o esté desactivada.

## Base científica y límites

El motor local cita, entre otras fuentes:

- Morton et al. (2018), *British Journal of Sports Medicine* — proteína y hipertrofia.
- Schoenfeld et al. (2017), *Journal of Sports Sciences* — volumen semanal y hipertrofia.
- Pelland et al. (2024/2025), revisión sobre dosis-respuesta de volumen.
- Refalo et al. (2023), *Journal of Sports Sciences* — proximidad al fallo.
- Ashwell et al. (2012), *Nutrition Reviews* — cintura/altura.
- ISSN Position Stand (2017) — proteína y ejercicio.

Los estándares de fuerza, MEV/MAV/MRV, los índices corporales y las estimaciones de macros son **orientativos**. No constituyen diagnóstico médico, no sustituyen a un entrenador o profesional de salud y no prometen resultados. Si hay dolor, lesión, embarazo, patología metabólica o síntomas sistémicos, consulta a un profesional.

## Licencia

Uso personal y educativo. Las referencias científicas pertenecen a sus respectivos autores y publicaciones.
