# Guion de Demo — Portal de Convocatorias Publicas de Colombia

**Duracion total:** 6:30 minutos (dentro del rango 5-7 min)
**Track:** DEV
**Autor:** Ruben Dario Jaramillo
**Fecha:** 2026-07-04

---

## Estructura

| # | Bloque | Tiempo | Acumulado |
|---|--------|--------|-----------|
| 1 | Contexto y problema | 1:00 | 1:00 |
| 2 | Arquitectura y stack | 0:45 | 1:45 |
| 3 | Demo en vivo | 3:30 | 5:15 |
| 4 | Proceso AI-First | 1:00 | 6:15 |
| 5 | Cierre | 0:15 | 6:30 |

---

## 1. Contexto y problema (1:00)

**Lo que dices:**

> Colombia tiene ~8.7 millones de procesos de contratacion publica en SECOP II. El problema es que la plataforma nativa no permite guardar busquedas, marcar procesos favoritos ni tiene una experiencia de usuario moderna.
>
> El Portal de Convocatorias Publicas resuelve esto: es una capa de descubrimiento y productividad sobre SECOP II que permite a cualquier persona — ciudadanos, empresas, periodistas — buscar, filtrar, guardar y hacer seguimiento de convocatorias publicas.
>
> Veamos como funciona.

---

## 2. Arquitectura y stack (0:45)

**Lo que dices:**

> La arquitectura tiene tres capas. El frontend es una SPA en vanilla JavaScript — sin frameworks, sin build step. El backend es FastAPI con SQLite y autenticacion JWT. Y la fuente de datos es la API Socrata de datos.gov.co, dataset p6dx-8zbt.
>
> El backend actua como proxy: el frontend nunca llama directo a SECOP. Esto permite cachear busquedas, transformar datos y evita problemas de CORS.
>
> En total son 14 endpoints REST, 21 archivos, ~3,100 lineas de codigo generadas completamente con IA.

---

## 3. Demo en vivo (3:30)

| Paso | Que haces | Que dices | Tiempo |
|------|-----------|-----------|--------|
| 3.1 | Abrir `http://localhost:3000` | "Abrimos el portal. Al no estar autenticados, nos redirige al login. La vista tiene dos pestañas: Iniciar Sesion y Registrarse." | 0:15 |
| 3.2 | Ir a pestaña "Registrarse", llenar email, nombre, password. Click en "Crear Cuenta". | "Nos registramos con email, nombre y contraseña. La validacion es client-side y server-side con Pydantic. Al registrarnos exitosamente, nos redirige a la busqueda." | 0:20 |
| 3.3 | Mostrar vista de busqueda con sidebar. Señalar filtros cargados dinamicamente. | "Llegamos a la vista principal. A la izquierda, filtros cargados dinamicamente desde SECOP: 33 departamentos, 8 modalidades, 6 estados. Tambien podemos filtrar por fechas, cuantias y estado de adjudicacion." | 0:20 |
| 3.4 | Escribir "colegio" en el buscador, click en Buscar. | "Buscamos 'colegio'. El backend construye una query SoQL, consulta datos.gov.co, y nos retorna resultados reales paginados." | 0:15 |
| 3.5 | Señalar una tarjeta de resultado: entidad, depto, modalidad, precio en COP, estado. | "Cada resultado muestra entidad, departamento, modalidad, precio formateado en pesos colombianos y estado. Tambien tenemos botones para guardar como bookmark y ver detalle." | 0:15 |
| 3.6 | Click en "Ver Detalle" de un resultado. | "Entramos al detalle. Aqui vemos 20 campos: NIT de la entidad, tipo de contrato, categoria UNSPSC, fechas de publicacion y adjudicacion, proveedor, duracion. Todo extraido de SECOP en tiempo real. El link 'Ver en SECOP II' abre el proceso original en la plataforma oficial." | 0:25 |
| 3.7 | Volver a busqueda (back o hash). Click en estrella "Guardar" de una convocatoria. | "Volvemos a los resultados. Podemos marcar procesos como bookmarks con un clic. El backend valida que no este duplicado y lo guarda en SQLite asociado a nuestro usuario." | 0:15 |
| 3.8 | Ir a "Bookmarks" en la navbar. Mostrar lista. Eliminar uno. | "En la vista de Bookmarks vemos todos nuestros procesos guardados con sus datos actualizados desde SECOP. Podemos eliminarlos con confirmacion." | 0:20 |
| 3.9 | Volver a busqueda. Seleccionar filtros: departamento "Bogota D.C.", modalidad "Licitacion Publica". Click en "Aplicar Filtros". | "Ahora filtramos por departamento y modalidad. Los resultados se actualizan. Esta combinacion de filtros nos interesa para monitoreo recurrente, asi que la guardamos." | 0:15 |
| 3.10 | Click en boton "Guardar busqueda" (esquina superior derecha). Escribir nombre. Aceptar. | "El boton 'Guardar busqueda' captura todos los filtros activos — texto, departamento, modalidad, estado, fechas, cuantias — y nos pide un nombre. El backend lo almacena como busqueda guardada." | 0:20 |
| 3.11 | Ir a "Busquedas Guardadas" en navbar. Mostrar lista. Click en "Ejecutar". | "En Busquedas Guardadas vemos todas nuestras busquedas. Al ejecutar una, nos redirige a la vista de busqueda con los filtros precargados y resultados actualizados en tiempo real." | 0:20 |
| 3.12 | Click en "Cerrar Sesion". | "Cerramos sesion. El token JWT se elimina de localStorage y volvemos al login. Si intentaramos acceder a una ruta protegida sin token, el backend responde 401 y el frontend redirige automaticamente." | 0:10 |

---

## 4. Proceso AI-First (1:00)

**Lo que dices:**

> ¿Como se construyo esto? Completamente bajo el paradigma AI-First: cero lineas de codigo fueron escritas manualmente.
>
> Use DeepSeek V4 como orquestador a traves de Hermes, el runtime de Nous Research. El proceso fue: primero genere una especificacion funcional completa de 1,858 lineas que definio cada endpoint, schema y regla de negocio. Luego el backend en 12 archivos Python — FastAPI, SQLAlchemy, JWT, el proxy SECOP. Despues el frontend: una SPA vanilla con 5 vistas, hash routing, fetch nativo.
>
> El ciclo mas efectivo fue: ejecutar pruebas → encontrar error → prompt especifico → corregir → re-ejecutar. Asi resolvi 8 bugs en ~3 iteraciones sin debugging manual.
>
> Resultado: 32 de 32 pruebas backend pasando, 15 de 15 verificaciones frontend, 0 errores de consola JavaScript. Tiempo total: aproximadamente 6 a 8 horas de interaccion con Hermes en 3 sesiones.

---

## 5. Cierre (0:15)

**Lo que dices:**

> El Portal de Convocatorias Publicas esta funcional, probado y listo para usarse. El codigo esta disponible en GitHub y la documentacion completa — especificacion, SOUL.md y README — esta en el repositorio.
>
> Gracias.

---

## Checklist pre-demo

- [ ] Backend corriendo en `http://localhost:8000` (`cd backend && source venv/bin/activate && python main.py`)
- [ ] Frontend corriendo en `http://localhost:3000` (`cd frontend && python3 -m http.server 3000`)
- [ ] Navegador abierto en `http://localhost:3000`, consola JS abierta (F12) para mostrar 0 errores
- [ ] Credenciales de prueba preparadas (o registrar en vivo)
- [ ] Conexion a internet funcionando (SECOP requiere acceso a datos.gov.co)
- [ ] Swagger UI listo en otra pestaña por si quieren ver los endpoints (`http://localhost:8000/docs`)

---

## Notas para la grabacion

- **Compartir pantalla completa del navegador**, no solo la ventana. Oculta bookmarks bar y extensiones.
- **Zoom al 125-150%** para que el texto sea legible en la grabacion.
- **Abrir consola JS** (F12 → Console) al inicio para mostrar 0 errores. Cerrarla durante la demo para no distraer.
- **Tener el Swagger UI abierto en otra pestaña** (`http://localhost:8000/docs`) por si alguien pregunta por los endpoints.
- **Si SECOP no responde:** el backend tiene fallback de cache. Mencionarlo como feature, no como bug.
- **Hablar pausado.** 6:30 minutos es suficiente si no te aceleras. Mejor 7 minutos claros que 5 atropellados.
