// Celebrations and civic dates for the small printed calendar.
// Keys use month and day in the Gregorian calendar.
const recurring = {
  '1-1': ['Año Nuevo'],
  '1-6': ['Día de Reyes', 'Reyes'],
  '2-2': ['Día de la Candelaria', 'Candelaria'],
  '2-5': ['Día de la Constitución de México', 'Constitución'],
  '2-11': ['Nuestra Señora de Lourdes', 'Virgen de Lourdes'],
  '2-14': ['Día de San Valentín', 'San Valentín'],
  '2-24': ['Día de la Bandera de México', 'Día de la Bandera'],
  '3-19': ['Día de San José', 'San José'],
  '3-21': ['Natalicio de Benito Juárez', 'Benito Juárez'],
  '3-25': ['Anunciación del Señor', 'Anunciación'],
  '5-1': ['Día del Trabajo'],
  '5-10': ['Día de las Madres en México', 'Día de las Madres'],
  '5-13': ['Nuestra Señora de Fátima', 'Virgen de Fátima'],
  '5-31': ['Visitación de la Virgen', 'Visitación'],
  '6-24': ['San Juan Bautista', 'San Juan'],
  '7-16': ['Virgen del Carmen'],
  '8-6': ['Transfiguración del Señor', 'Transfiguración'],
  '8-15': ['Asunción de la Virgen', 'Asunción'],
  '9-8': ['Natividad de María', 'Natividad de María'],
  '9-16': ['Independencia de México', 'Indep. México'],
  '9-24': ['Nuestra Señora de la Merced', 'Virgen de la Merced'],
  '10-7': ['Nuestra Señora del Rosario', 'Virgen del Rosario'],
  '10-12': ['Nuestra Señora del Pilar', 'Virgen del Pilar'],
  '11-1': ['Todos los Santos'],
  '11-2': ['Día de Muertos'],
  '11-20': ['Aniversario de la Revolución Mexicana', 'Revolución MX'],
  '11-21': ['Presentación de la Virgen', 'Presentación'],
  '12-8': ['Inmaculada Concepción', 'Inmaculada'],
  '12-12': ['Nuestra Señora de Guadalupe', 'Guadalupe'],
  '12-25': ['Navidad'],
  '12-28': ['Santos Inocentes', 'S. Inocentes'],
};

// Additional Chilean dates called out in the 2027 reference, some on observed days.
const chile2027 = {
  '5-21': ['Día de las Glorias Navales (Chile)', 'Glorias Navales'],
  '6-21': ['Día Nacional de los Pueblos Indígenas (Chile)', 'Pueblos indígenas'],
  '6-28': ['San Pedro y San Pablo (Chile)', 'Pedro y Pablo'],
  '9-17': ['Feriado adicional de Fiestas Patrias (Chile)', 'Feriado Chile'],
  '9-18': ['Independencia Nacional (Chile)', 'Indep. Chile'],
  '9-19': ['Día de las Glorias del Ejército (Chile)', 'Glorias del Ejército'],
  '10-11': ['Encuentro de Dos Mundos (Chile)', 'Dos Mundos'],
  '10-31': ['Día Nacional de las Iglesias Evangélicas y Protestantes (Chile)', 'Iglesias evangélicas'],
};

function easterSunday(year) {
  // Gregorian computus (Meeus/Jones/Butcher).
  const goldenNumber = year % 19;
  const century = Math.floor(year / 100);
  const withinCentury = year % 100;
  const solarCorrection = Math.floor((century + 8) / 25);
  const lunarCorrection = Math.floor((century - solarCorrection + 1) / 3);
  const epact = (19 * goldenNumber + century - Math.floor(century / 4) - lunarCorrection + 15) % 30;
  const weekdayCorrection = (32 + 2 * (century % 4) + 2 * Math.floor(withinCentury / 4) - epact - withinCentury % 4) % 7;
  const marchOffset = epact + weekdayCorrection - 7 * Math.floor((goldenNumber + 11 * epact + 22 * weekdayCorrection) / 451) + 114;
  return [Math.floor(marchOffset / 31) - 1, marchOffset % 31 + 1];
}

export function buildObservances(year, includeChile) {
  const dates = { ...recurring, ...(year === 2027 && includeChile ? chile2027 : {}) };
  const [easterMonth, easterDay] = easterSunday(year);
  const holyWeek = ['Jueves Santo', 'Viernes Santo', 'Sábado Santo', 'Pascua'];
  holyWeek.forEach((label, index) => {
    const date = new Date(Date.UTC(year, easterMonth, easterDay + index - 3));
    const key = `${date.getUTCMonth() + 1}-${date.getUTCDate()}`;
    dates[key] = dates[key] ? [`${label} · ${dates[key][0]}`, label] : [label];
  });
  return dates;
}
