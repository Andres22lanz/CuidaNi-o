# CuidaNiño Virtual — Plataforma EVA profesional (MVP)

## Qué es
MVP funcional tipo plataforma LMS, construido específicamente para la sustentación de CuidaNiño Virtual. Conserva los elementos de la presentación: educación continua para docentes de aula y de apoyo, modalidad virtual predominantemente asincrónica, aprendizaje autónomo/autorregulado + constructivismo, microaprendizaje, casos, semáforo, foro, simulación PIAR y seguimiento.

## Requisitos
- Node.js 18 o superior
- npm

## Instalación
1. Abre una terminal en esta carpeta.
2. Ejecuta: `npm install`
3. Ejecuta: `npm start`
4. Abre: `http://localhost:3000`

## Usuarios demo
- Docente: docente@cuidanino.local / Docente123!
- Administrador: admin@cuidanino.local / Admin123!

## Funcionalidades
- Registro e inicio de sesión con contraseñas cifradas.
- Roles estudiante/docente y administrador.
- Base de datos SQLite.
- Curso y módulos administrados desde backend.
- Seguimiento de módulos completados.
- Foro reflexivo persistente.
- Actividad interactiva de semáforo.
- Simulación PIAR persistente.
- Panel de progreso.
- Panel administrativo con usuarios, foro y envíos PIAR.
- Sesiones de usuario.
- Diseño responsive.

## Evolución recomendada para producción
- PostgreSQL/MySQL administrado.
- HTTPS y cookies seguras.
- Gestión completa de cursos, módulos y contenidos desde el panel.
- Calificaciones y rúbricas.
- Certificados.
- Recuperación de contraseña por correo.
- Roles adicionales (tutor/coordinador).
- Archivos multimedia y recursos descargables.
- Videoclases.
- Notificaciones.
- Auditoría, copias de seguridad y políticas de privacidad.
- Integración con Moodle real o estándares LMS si la institución lo requiere.
