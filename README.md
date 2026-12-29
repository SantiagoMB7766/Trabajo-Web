# Trabajo Web · HMB

Laboratorio de ingeniería web de Hermanos Martín Bardera. Aquí desarrollamos motores, componentes y herramientas genéricas, con pruebas y ejemplos sintéticos. Las instalaciones de clientes, sus activos, datos y configuraciones se mantienen en entornos independientes y privados.

## Proyectos

| Proyecto | Estado | Ubicación |
| --- | --- | --- |
| Property Explorer | Primera vertical experimental | [engines/property-explorer-3d](engines/property-explorer-3d/) |

El explorador permite localizar una vivienda en el edificio y abrir un estudio individual: maqueta ortográfica, plano 2D amueblado, selección de habitaciones, filtros y comparación. La demostración es ficticia; no representa una promoción comercial.

## Inicio rápido

Requisitos: Node.js 22 y npm. Desde la raíz:

```sh
npm ci --ignore-scripts
npm test
npm run build
npm run serve
```

Abrir http://127.0.0.1:8000. La salida en `dist/` es estática; Node solo se utiliza en desarrollo y CI. Para pruebas de navegador: `npx playwright install chromium` y `npm run test:browser`.

Las ejecuciones de CI que terminan en verde generan dos artefactos descargables: `property-explorer-demo` (sitio estático sintético) y `property-explorer-previews` (capturas de escritorio, móvil y distribución). No se activa un despliegue público automático.

No publicar `node_modules/`, archivos originales BIM, directorios de trabajo ni credenciales. Los modelos y catálogos de cada cliente se integran en su proyecto, no en este repositorio.

## Ingeniería

- Motor gráfico y catálogo desacoplados; contrato versionado de mallas y datos.
- Carga 3D voluntaria; navegación HTML independiente de WebGL.
- Código, pruebas y documentación por módulo; cambios mediante PR a main.
- No se ejecutan tareas de producción ni se conectan servicios comerciales desde aquí.
- Antes de integrar: revisar CI, licencias, regresión, accesibilidad y seguridad. El control de archivos públicos reduce errores de empaquetado, pero no sustituye la revisión previa a publicar ni la protección contra secretos. No se declaran pruebas no ejecutadas.

[Hoja de ruta](ROADMAP.md) · [Seguridad](SECURITY.md) · [Reglas de contribución](AGENTS.md) · [Referencias](docs/references.md)

## Derechos

Repositorio visible públicamente, sin concesión de licencia de código abierto para el código propio. Las dependencias conservan sus licencias respectivas. No se autoriza el uso de marcas, datos ni materiales de clientes. Consultar a HMB para permisos de reutilización.
