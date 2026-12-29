# Property Explorer 3D

Prototipo 0.1.0. Edificio conceptual original con datos ficticios. El propósito es validar el producto y no simular una promoción real.

## Contrato de integración

`src/catalog.mjs`: esquema v1 y datos; `src/state.mjs`: filtros y selección; `src/viewer.mjs`: Three.js y ciclo de vida; `src/geometry.mjs`: escena de demostración; `src/glb.mjs`: importación de derivados; `src/app.mjs`: interfaz. El HTML y CSS se personalizan por instalación. No se necesita un servidor de aplicaciones.

Para un modelo autorizado sustituir el catálogo y configurar `modelUrl` como ruta relativa local de un GLB. Cada planta debe corresponder a un nodo con nombre único `floor.node`; cada vivienda a un nodo descendiente con nombre único `unit.node`. Los nodos de plantas deben ser hermanos directos del mismo padre sin escala/rotación; las unidades no pueden anidarse entre sí. Ejes Y arriba, unidades métricas. Los nombres se conservan al exportar. Los mapeos incompletos rechazan el modelo completo; el listado sigue usable. Solo GLB 2.0 autocontenido, sin compresión ni referencias externas, máximo 24 MiB. No exponer subidas públicas.

La ficha y las superficies provienen del catálogo, nunca de la aproximación de la malla. La demo exporta un GLB propio desde una definición geométrica compartida con el plano 2D; incluye corte de fachadas por vivienda y luz estética; no son planos acotados, vistas reales ni simulación solar. La adaptación a planos auténticos exige verificar el mapeo, documentar procedencia y aprobación.

## QA y límites

Pruebas unitarias de contrato, selección, filtrado y lectura GLB; pruebas Chromium para listado, filtros, selección, comparación, fallback, viewport y activación WebGL. Se requiere validación visual y GPU reales antes de integrar un cliente. El modelo se genera localmente durante el build mediante GLTFExporter. Los nodos opcionales con extras.role igual a shell permiten ocultar fachadas en corte; ceiling oculta techos al abrir plantas. Una unidad sin interiores preparados no proporciona un interior válido. La importación GLB no admite Draco, Meshopt, KTX2, animación ni recursos externos en este perfil inicial.

La demo no almacena datos personales ni realiza transacciones. El estado comercial es ficticio. La comparación y favoritos son locales a la sesión.
