# Taller Calendario

Editor estático en español para un minicalendario físico. La base vertical mide 90 × 120 mm y el taco se compone de doce hojas desprendibles de 70 × 65 mm. El logotipo, el fondo y los datos opcionales se aplican a la base. La paleta de las hojas se puede derivar del logotipo, del fondo o de ambos.

## Vista local

Con Python instalado, ejecuta `python -m http.server 8000` desde la raíz y abre [localhost:8000](http://localhost:8000/).

## Fechas especiales

El interruptor **Incluir fechas especiales** muestra u oculta las conmemoraciones en la vista previa y en PDF. Las notas personalizadas se conservan al cambiarlo. Las fechas de Semana Santa se calculan para el año elegido. En 2027, una casilla adicional controla las fechas chilenas de la referencia.

La selección usa las fechas conmemorativas mexicanas y las fechas chilenas de la referencia de 2027. [Calendario Cívico de México](https://fomentocivico.segob.gob.mx/es/FomentoCivico/Calendario_Civico) · [Calendario escolar de Atacama 2027](https://www.comunidadescolar.cl/wp-content/uploads/2026/11/III_-Atacama_vf.pdf#page=15)

## Impresión y montaje

1. Compara las vistas Montado, Base y Hoja mensual. Las imágenes y cambios se conservan en la pestaña durante la edición.
2. Abre **Imprimir / PDF** y elige las piezas, papel Carta o A4 vertical y el margen. En el cuadro del navegador, selecciona escala del 100 %, activa los gráficos de fondo y desactiva encabezados y pies de página. La regla de 5 cm incluida en el PDF permite comprobar la escala.
3. Imprime la base en cartulina y las hojas mensuales en papel común. Recorta por las marcas. Si quieres facilitar el desprendimiento, microperfora cada hoja por la línea punteada antes de apilarla.
4. Coloca enero arriba, alinea el taco con el recuadro de la base y grapa en la marca central de la franja superior de 5 mm.

Las dimensiones y colores están en `calendar.js` y las fechas en `observances.js`. Las reglas de presentación e impresión están en `styles.css`. GitHub Pages publica los archivos estáticos desde la raíz de `main`.
