# Referencias públicas

Consulta de páginas y demostraciones públicas (29-12-2026). No se reutiliza código, identidad ni activos de terceros.

- [Gizmo3D Property Explorer](https://gizmo3d.com/interactive-explorers/): flujo edificio → planta → vivienda, enlaces específicos, listado alternativo. La [demo Alexandros](https://gizmo3d.com/alexandros-residences/) devolvió su estado de fallback al consultar el HTML; no se verificó la interacción 3D.
- [Picksell Studio Flatfinder](https://picksellstudio.com/3d-flatfinder/): filtros espaciales, ficha, comparación, visualización interior y 360; se consultó su descripción y capturas publicadas, su demo pública tampoco devolvió contenido textual suficiente; no se verificó su renderizador.
- [Rezidenca Vala](https://www.nmsdigitals.com/work/rezidenca-vala): despiece por niveles, filtros y fichas; su demo no devolvió contenido textual suficiente para evaluar interacción.
- [Three.js](https://threejs.org/docs/): renderer, OrbitControls, Raycaster, GLTFLoader. [Licencia MIT](https://github.com/mrdoob/three.js/blob/dev/LICENSE).
- [Khronos glTF](https://www.khronos.org/gltf/): formato de intercambio para derivados de publicación.

Decisión: construir una aplicación estática propia que integre geometría y catálogo, no replicar la composición gráfica de las referencias. La iluminación de la demo es estética, no análisis solar.
