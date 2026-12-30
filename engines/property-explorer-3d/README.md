# Property Explorer 3D

Prototipo de exploración individual. Edificio conceptual original con datos ficticios. El propósito es validar el producto y no simular una promoción real.

## Contrato de integración

`src/catalog.mjs`: esquema v1 y datos; `src/state.mjs`: filtros y selección; `src/viewer.mjs`: Three.js y ciclo de vida; `src/geometry.mjs`: escena de demostración; `src/glb.mjs`: importación de derivados; `src/app.mjs`: interfaz. El HTML y CSS se personalizan por instalación. No se necesita un servidor de aplicaciones.

Para un modelo autorizado sustituir el catálogo y configurar `modelUrl` como ruta relativa local de un GLB. Cada planta debe corresponder a un nodo con nombre único `floor.node`; cada vivienda a un nodo descendiente con nombre único `unit.node`. Los nodos de plantas deben ser hermanos directos del mismo padre sin escala/rotación; las unidades no pueden anidarse entre sí. Ejes Y arriba, unidades métricas. Los nombres se conservan al exportar. Los mapeos incompletos rechazan el modelo completo; el listado sigue usable. Solo GLB 2.0 autocontenido, sin compresión ni referencias externas, máximo 24 MiB. No exponer subidas públicas.

La ficha y las superficies provienen del catálogo, nunca de la aproximación de la malla. La demo exporta un GLB propio desde una definición geométrica compartida con el plano 2D; incluye corte de fachadas por vivienda y luz estética; no son planos acotados, vistas reales ni simulación solar. La adaptación a planos auténticos exige verificar el mapeo, documentar procedencia y aprobación.

## QA y límites

Pruebas unitarias de contrato, selección, filtrado y lectura GLB; pruebas Chromium para listado, filtros, selección, comparación, fallback, viewport y activación WebGL. Se requiere validación visual y GPU reales antes de integrar un cliente. El modelo se genera localmente durante el build mediante GLTFExporter. Los nodos opcionales con extras.role igual a shell permiten ocultar fachadas en corte; ceiling oculta techos al abrir plantas. Una unidad sin interiores preparados no proporciona un interior válido. La importación GLB no admite Draco, Meshopt, KTX2, animación ni recursos externos en este perfil inicial.

La demo no almacena datos personales ni realiza transacciones. El estado comercial es ficticio. La comparación y favoritos son locales a la sesión.

## Apartamento y estancias

Seleccionar una vivienda en el catálogo o en el edificio abre directamente su distribución. La vista 3D aísla la unidad con cámara ortográfica, encuadre por proyección de sus límites y conserva los colores de los materiales; el plano 2D y la lista de estancias permanecen utilizables sin GPU. El visitante puede alternar entre vistas, seleccionar una habitación, volver a la unidad completa o avanzar a la siguiente vivienda filtrada. La URL conserva vivienda, estancia y modo.

`layout.mjs` define las dos distribuciones sintéticas, puertas, superficies nominales y huellas de mobiliario; `floorplan.mjs` dibuja el plano interactivo; `furniture.mjs` construye los muebles en la exportación GLB. Los grupos de estancia exportan extras `role: "room"` y `roomId`; el motor usa estos IDs para centrar la cámara y seleccionar geometría. No se presupone que una vivienda real disponga de estancias o mobiliario de demo. El plano y las superficies de este proyecto son conceptuales, no mediciones útiles ni documentación técnica contractual.

Aún no hay navegación a altura de ojos, texturas fotográficas, vistas reales ni panorámicas. Los recursos de clientes permanecen fuera del repositorio.

## Índice opcional de viviendas y niveles

`src/residence.mjs` admite un documento v2 por edificio con id, building, source, modelUrl local, floors [{id,node}] y units [{id,levels:[{id,node,floorId,rooms:[{id}]}]}]. Cada nivel tiene un identificador de render único. La identidad comercial se mantiene con unit.id. Los identificadores de estancia son locales a cada nivel. Ver el ejemplo ejecutable en tests/residence.test.mjs.

`residenceIndex(project).locate(unitId,floorId,roomId)` devuelve null para una vivienda o planta ajena y room null para una estancia desconocida. El índice solo valida relaciones. Los datos comerciales y los recursos adicionales requieren validación independiente. El visor v1 sigue usando su catálogo actual.

## Encuadres y carga

Vista cenital en la vivienda, selección anterior/siguiente y visita guiada por encuadres axonométricos. La visita comienza por acción explícita y se detiene al cambiar de vista, vivienda, filtros, historial o al ocultar la página. El GLB admite cancelación durante la carga. Los fallos conservan el catálogo y el plano. El modo cenital se conserva en URL y recarga.
