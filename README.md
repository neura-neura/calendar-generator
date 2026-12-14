# Taller Calendario

Editor estático en español para un minicalendario físico. En tamaño chico, la base vertical mide 112.5 × 150 mm y cada hoja desprendible mide 87.5 × 81.25 mm. Los cuatro tamaños escalan la base y las hojas juntas. El logotipo, el fondo y los datos opcionales se aplican a la base. La paleta de las hojas se puede derivar del logotipo, del fondo o de ambos.

## Vista local

Con Python instalado, ejecuta `python -m http.server 8000` desde la raíz y abre [localhost:8000](http://localhost:8000/).

## Fechas especiales

El interruptor **Incluir fechas especiales** muestra u oculta las celebraciones y conmemoraciones del calendario mexicano en la vista previa y en PDF. Las notas personalizadas se conservan al cambiarlo. Las fechas de Semana Santa se calculan para el año elegido.

Las fechas cívicas corresponden al día conmemorativo. [Calendario Cívico de México](https://fomentocivico.segob.gob.mx/es/FomentoCivico/Calendario_Civico) · [Efemérides del INEHRM](https://www.inehrm.gob.mx/es/inehrm/Efemerides) · [Día de la Niña y el Niño](https://www.gob.mx/conapo/articulos/dia-de-la-nina-y-el-nino-363531?idiom=es)

## Impresión y montaje

1. Compara las vistas Montado, Base y Hoja mensual. En **Acabado de la base** puedes elegir el degradado y los adornos laterales. Cada ajuste se aplica también al PDF. El editor guarda los ajustes y notas en `localStorage`, y las imágenes en `IndexedDB`. El diseño se recupera al volver a abrir el sitio en el mismo navegador y perfil.
2. Abre **Descargar PDF** y elige el tamaño, las piezas, la cantidad de copias, el papel Carta o A4 y el margen. El menú muestra las medidas finales y la cantidad de páginas. El juego completo pone primero las bases con fondo y luego las hojas agrupadas por mes. Para imprimir el archivo, selecciona **Tamaño real (100 %)**. La regla de 5 cm incluida en el PDF permite comprobar la escala.
3. Imprime la base en cartulina y las hojas mensuales en papel común. Recorta por las marcas exteriores y perfora el punto centrado a 1 cm del borde superior de la base. Si quieres facilitar el desprendimiento, microperfora cada hoja por la línea punteada antes de apilarla.
4. Coloca enero arriba, centra el taco sobre el recuadro punteado de la base y grapa en la marca de la franja superior.

La base extra grande cabe en Carta con los tres márgenes y en A4 con 10 o 12 mm. Sus piezas mantienen el tamaño seleccionado en el archivo, incluida la base con el fondo.

El PDF puede girar el papel o las piezas para usar menos páginas. Para imprimir dos bases medianas por página, elige A4 con un margen de 10 mm. El arte y las marcas de corte se integran en una imagen opaca de 300 ppp por página.

Las dimensiones y la distribución del papel están en `print-layout.js`, los colores en `calendar.js` y las fechas en `observances.js`. El navegador genera el PDF en `pdf-export.js` con jsPDF y html-to-image, cuyas licencias están en `vendor/`. GitHub Pages publica los archivos estáticos desde la raíz de `main`.
