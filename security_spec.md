# Especificación de Seguridad Firestore — NANTO (Etapa 2)

## 1. Invariantes de datos
1. **Aislamiento de PII:** El documento `/users/{userId}` (que contiene `email` y configuración privada) solo puede ser leído y escrito por el propio usuario autenticado (`request.auth.uid == userId`).
2. **Perfil público sin PII:** `/profiles/{userId}` nunca incluye `email`, teléfono ni dirección. Solo el titular puede crearlo, actualizarlo o eliminarlo; su lectura (`get`) permite ver perfiles activos o en estado `archived_old_book`.
3. **Propiedad exclusiva de manuscritos:** Todas las obras (`/users/{userId}/projects/{projectId}`), capítulos, personajes, nodos de universo y storycards pertenecen exclusivamente a `userId` (`ownerId == request.auth.uid`).
4. **Master Gate en subcolecciones:** Todo capítulo en `/users/{userId}/projects/{projectId}/chapters/{chapterId}` verifica mediante `get()` que la obra padre existe y pertenece a `request.auth.uid`, y que `projectId` coincide con la ruta.
5. **Inmutabilidad y timestamps de servidor:** `uid`, `ownerId`, `projectId` y `createdAt` son inmutables tras la creación. `createdAt` (en create) y `updatedAt` (en create/update) deben ser iguales a `request.time`.
6. **Correo verificado:** Toda operación de escritura exige `request.auth.token.email_verified == true`.
7. **Límites de tamaño:** Todos los `string` y `list` tienen cotas máximas explícitas sincronizadas con `firebase-blueprint.json` y todos los IDs de ruta cumplen `^[a-zA-Z0-9_\-]+$` (<= 128).

## 2. "Dirty Dozen" — 12 payloads maliciosos bloqueados (`PERMISSION_DENIED`)
1. Lectura de `/users/otroUid` por un usuario autenticado distinto (fuga de PII).
2. Escritura con campo fantasma (`isAdmin: true` o `isVerified: true`) en `/profiles/{uid}` (Shadow Update).
3. Escritura en `/users/{uid}/projects/p1` con `ownerId: "otroUid"` (Identity Spoofing).
4. Creación de capítulo con `projectId` distinto al segmento `{projectId}` de la ruta o con proyecto padre inexistente (Orphaned Write).
5. Creación de documento con ID de ruta malicioso (`../admin` o cadena > 128 caracteres) (ID Poisoning).
6. Actualización de `/users/{uid}/projects/p1` intentando modificar `createdAt` o `ownerId` (Immortal Field Violation).
7. Envío de `updatedAt` falsificado por el cliente distinto de `request.time` (Temporal Integrity).
8. Escritura con token donde `email_verified == false` (Unverified Email Spoofing).
9. Listado global sin filtro sobre `/profiles` o `/users` (Query Scraping).
10. Envío de `accountStatus: "deleted"` fuera del enum `['active', 'archived_old_book']` (Invalid State).
11. Inyección de cadena > 120 chars en `project.t` o > 60 chars en `profile.name` (Denial of Wallet / Value Poisoning).
12. Lista `days` con > 400 elementos o `timelineColumns` con > 20 elementos (Unbounded Array).
