# Modo Soldado y certificación

## Códigos de unidad
- `python3 tools/soldados/codes.py --unit "Batallón X" --n 1` crea un código nuevo y guarda su hash en
  `data/soldados/codes.json`. El código en claro solo se ve una vez: guárdalo en privado (nunca en el repositorio).
- `--revoke <inicio del hash>` lo quita (al abrir la app, quien lo usaba pierde el modo Soldado; sus exámenes quedan).
- `--list` enseña unidades y hashes.
- Enlace para la unidad: `https://<sitio>/#/soldado?c=XXXXX-XXXXX` (rellena el código; hay que pasar la Puerta).

## Registro del Ejército (Hoja de Google): pone y califica el examen
1. Una cuenta del Ejército crea una Hoja de Google y abre Extensiones › Apps Script.
2. Pega `apps-script.gs` y cambia `CLAVE_BANCO` por la clave del banco (la tiene el administrador; no está en el repo).
3. Ejecuta la función `instalar` (crea las pestañas y descifra `data/soldados/bank.enc` en la pestaña «Banco»).
4. Implementar › Nueva implementación › Aplicación web, «Ejecutar como: yo», «Acceso: cualquier usuario».
5. La URL `/exec` va en `data/soldados/config.json` → `"sheetUrl"`. Publicar.

Cada día de examen el supervisor usa el menú «Certificación › Generar claves de hoy»: una clave por soldado, válida solo
ese día y para un examen. La app manda la clave, la Hoja devuelve las preguntas sin las respuestas, la app devuelve lo
marcado y la Hoja calcula la nota, controla un intento por cédula e idioma cada 30 días y da el número del certificado.
Lo que llega más de 10 minutos después del límite queda «Fuera de tiempo (no cuenta)». El QR (`verificar.html`)
consulta la pestaña «Resultados».

El banco: `BANK_KEY='clave' python3 tools/soldados/build_bank.py` lo rehace y cifra. Tras cambiarlo, el Ejército pulsa
«Certificación › Volver a cargar el banco de preguntas». `BANK_KEY='clave' node tests/soldados/apps_script_test.js`
prueba el script con una Hoja de mentira.

## Ajustes del examen (`data/soldados/config.json`)
`minLessons` (lecciones para el primer examen) y `moreLessons` (lecciones más para el siguiente) los mira la app.
Preguntas por nivel, minutos, aciertos para aprobar y días entre intentos los manda la Hoja (`CFG` en el script);
`days`, `perLevel` y `minutes` de config.json solo se usan para los textos y deben coincidir.

Límite conocido: las preguntas salen del contenido público de la app (gramática y listas de palabras), así que lo que
evita buscar respuestas es el supervisor presente y los 30 minutos.
