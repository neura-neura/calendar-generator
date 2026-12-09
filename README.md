# Taller Calendario

Editor estático en español. Carga un logotipo o un fondo, elige una proporción y revisa los doce diseños antes de imprimir el mes actual o todo el año. Las imágenes y los cambios se procesan en la pestaña del navegador y se conservan durante la sesión de edición.

## Vista local

Con Python instalado, ejecuta `python -m http.server 8000` desde la raíz y abre [localhost:8000](http://localhost:8000/).

## Diseño e impresión

Las composiciones mensuales y sus colores base están en `calendar.js`. La maqueta HTML y las reglas para pantalla e impresión están en `index.html` y `styles.css`.

El área de impresión se centra en papel Carta o A4 horizontal. Conserva la proporción elegida y deja al menos el margen seleccionado. En el diálogo de impresión selecciona «Guardar como PDF» o una impresora. Usa escala del 100 %, activa los gráficos de fondo y desactiva encabezados y pies de página.

GitHub Pages publica los archivos estáticos desde la raíz de `main`.
