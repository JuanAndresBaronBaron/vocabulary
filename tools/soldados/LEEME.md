# Modo Soldado y certificación

## Códigos de unidad
- `python3 tools/soldados/codes.py --unit "Batallón X" --n 1` crea un código nuevo y guarda su hash en
  `data/soldados/codes.json`. El código en claro solo se ve una vez: guárdalo en privado (nunca en el repositorio).
- `--revoke <inicio del hash>` lo quita (al abrir la app, quien lo usaba pierde el modo Soldado; sus exámenes quedan).
- `--list` enseña unidades y hashes.
- Enlace para la unidad: `https://<sitio>/#/soldado?c=XXXXX-XXXXX` (rellena el código; hay que pasar la Puerta).

## Registro del Ejército (Hoja de Google)
1. Una cuenta del Ejército crea una Hoja de Google y abre Extensiones › Apps Script.
2. Pega `apps-script.gs`, Implementar › Nueva implementación › Aplicación web, «Ejecutar como: yo»,
   «Acceso: cualquier usuario».
3. La URL `/exec` va en `data/soldados/config.json` → `"sheetUrl"`. Publicar.
Desde entonces cada examen terminado llega como una fila de «Resultados», y el QR del certificado
(`verificar.html`) lo comprueba allí. Lo que se hizo antes de configurarla se envía solo la próxima vez que se abra la app.

## Ajustes del examen (`data/soldados/config.json`)
`minLessons` (lecciones para el primer examen), `moreLessons` (lecciones más para el siguiente), `days` (días entre
intentos), `perLevel` (preguntas por nivel), `passPerLevel` (aciertos para aprobar un nivel), `minutes`.

`build_bank.py` rehace el banco de vocabulario del examen (`data/soldados/bank-*.json`).

Límite conocido: sin servidor propio, alguien con conocimientos puede saltarse el control en su navegador. Por eso
la Hoja marca «Repetido (no cuenta)» si la misma cédula repite idioma antes de tiempo, y solo vale lo que diga la Hoja.
