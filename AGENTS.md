# Reglas del espacio de desarrollo HMB

Este repositorio es público. Todo archivo, commit, issue, PR, log, captura y artefacto debe poder publicarse sin revelar datos de clientes. Usar exclusivamente fixtures sintéticos originales o recursos con licencia comprobada; nunca subir archivos de clientes, secretos, planos privados, PII ni documentación privada. No copiar contenidos de bibliotecas privadas.

- Consultar main, PR, incidencias y CI antes de trabajar. Respetar rulesets, permisos y revisiones; no force push ni bypass.
- Mantener módulos independientes, interfaces documentadas y dependencias mínimas, fijadas y revisadas. No convertir una demo en un servicio comercial sin autorización.
- Para 3D: mantener datos separados de geometría, IDs estables, fallo seguro, vista alternativa, carga diferida y liberación de recursos. No inventar fidelidad arquitectónica, disponibilidad, vistas ni soleamiento.
- Probar cambios con datos sintéticos. No afirmar certificaciones, rendimiento, seguridad ni pruebas no demostradas. Revisar diffs y resultados de CI antes de integrar.
- No añadir licencias al código propio, despliegues automáticos, analítica, credenciales ni servicios externos sin aprobación específica.
- Mantener README, ROADMAP y contratos actualizados; diferenciar preparado, ejecutado, validado e integrado.
