// Mapeo verificado de fotografías panorámicas territoriales diferenciadas para las 26 unidades de AFORO.
// Ninguna región reutiliza la fotografía de otro departamento. Procedencia y licencia registradas en /creditos.html.

export interface RegionPanoramaMeta {
  src: string;
  position: string;
  subtitle: string;
  regionLabel: string;
  landmarkNote: string;
}

export const REGION_PANORAMAS: Readonly<Record<string, RegionPanoramaMeta>> = {
  'lima-metro': {
    src: '/media/claude/city-lima.jpg',
    position: '50% 52%',
    subtitle: 'Acantilados frente al Pacífico, salas de sótano y grandes escenarios',
    regionLabel: 'Costa Centro · Lima',
    landmarkNote: 'Costa Verde y litoral de Lima Metropolitana',
  },
  'lima-prov': {
    src: '/media/regions/reg-lima-prov.jpg',
    position: '50% 50%',
    subtitle: 'Valles de Lunahuaná, costa de Huaura y encuentros fuera de la metrópoli',
    regionLabel: 'Costa y Sierra Centro · Lima',
    landmarkNote: 'Valle de Lunahuaná y cañón del río Cañete',
  },
  callao: {
    src: '/media/regions/reg-callao.jpg',
    position: '50% 54%',
    subtitle: 'Brisa portuaria, malecón de La Punta y pulso urbano frente al mar',
    regionLabel: 'Costa Centro · Provincia Constitucional',
    landmarkNote: 'Litoral y península de La Punta, Callao',
  },
  ayacucho: {
    src: '/media/claude/city-ayacucho.jpg',
    position: '50% 48%',
    subtitle: 'Charango, arcos coloniales y memoria viva en Huamanga y Huanta',
    regionLabel: 'Sierra Centro-Sur',
    landmarkNote: 'Plaza Mayor y arcos coloniales de Huamanga',
  },
  cusco: {
    src: '/media/claude/city-cusco.jpg',
    position: '50% 48%',
    subtitle: 'Piedra milenaria, tejados andinos y festivales en el Valle Sagrado',
    regionLabel: 'Sierra Sur',
    landmarkNote: 'Centro histórico del Cusco y montañas andinas',
  },
  arequipa: {
    src: '/media/claude/city-arequipa.jpg',
    position: '50% 45%',
    subtitle: 'Claustros de sillar blanco al pie del Misti e indie volcánico',
    regionLabel: 'Sierra y Costa Sur',
    landmarkNote: 'Arquitectura de sillar y volcán Misti',
  },
  'la-libertad': {
    src: '/media/claude/city-trujillo.jpg',
    position: '50% 55%',
    subtitle: 'Atardeceres en Huanchaco, caballitos de totora y cumbia eléctrica',
    regionLabel: 'Costa Norte',
    landmarkNote: 'Playa de Huanchaco y costa liberteña',
  },
  loreto: {
    src: '/media/claude/city-iquitos.jpg',
    position: '50% 46%',
    subtitle: 'Ríos amazónicos, cumbia psicodélica y noches frente al malecón',
    regionLabel: 'Selva Norte',
    landmarkNote: 'Río Amazonas y paisaje fluvial de Iquitos',
  },
  amazonas: {
    src: '/media/regions/reg-amazonas.jpg',
    position: '50% 44%',
    subtitle: 'Bosques de neblina, cataratas de Gocta y escena viva en Chachapoyas',
    regionLabel: 'Selva y Sierra Norte',
    landmarkNote: 'Catarata de Gocta y bosque nuboso de Amazonas',
  },
  ancash: {
    src: '/media/regions/reg-ancash.jpg',
    position: '50% 46%',
    subtitle: 'Nevados de la Cordillera Blanca, lagunas glaciares y bahía en Chimbote',
    regionLabel: 'Sierra y Costa Norte',
    landmarkNote: 'Cordillera Blanca y laguna glaciar cerca de Huaraz',
  },
  apurimac: {
    src: '/media/regions/reg-apurimac.jpg',
    position: '50% 50%',
    subtitle: 'Cañones profundos, nevado Ampay y música andina contemporánea en Abancay',
    regionLabel: 'Sierra Sur',
    landmarkNote: 'Cañón del Apurímac y nevado Ampay',
  },
  cajamarca: {
    src: '/media/regions/reg-cajamarca.jpg',
    position: '50% 48%',
    subtitle: 'Cantería barroca, campiña verde y carnaval de coplas norteñas',
    regionLabel: 'Sierra Norte',
    landmarkNote: 'Arquitectura de piedra y colinas de Cajamarca',
  },
  huancavelica: {
    src: '/media/regions/reg-huancavelica.jpg',
    position: '50% 48%',
    subtitle: 'Puentes de piedra, danzantes de tijeras y encuentros de altura',
    regionLabel: 'Sierra Centro',
    landmarkNote: 'Valle altoandino y arquitectura de piedra de Huancavelica',
  },
  huanuco: {
    src: '/media/regions/reg-huanuco.jpg',
    position: '50% 50%',
    subtitle: 'Valles primaverales, selva alta de Tingo María y fusión regional',
    regionLabel: 'Sierra y Selva Centro',
    landmarkNote: 'Valle interandino de Huánuco y bosque de Tingo María',
  },
  ica: {
    src: '/media/regions/reg-ica.jpg',
    position: '50% 52%',
    subtitle: 'Dunas del desierto, acantilados de Paracas y cajón afroperuano en Chincha',
    regionLabel: 'Costa Sur',
    landmarkNote: 'Dunas de Ica y acantilados costeros de Paracas',
  },
  junin: {
    src: '/media/regions/reg-junin.jpg',
    position: '50% 50%',
    subtitle: 'Valle del Mantaro, guitarras huancas y festivales entre sierra y selva',
    regionLabel: 'Sierra y Selva Centro',
    landmarkNote: 'Valle del Mantaro al atardecer, Junín',
  },
  lambayeque: {
    src: '/media/regions/reg-lambayeque.jpg',
    position: '50% 54%',
    subtitle: 'Muelle de Pimentel, cumbia norteña y escenarios en Chiclayo',
    regionLabel: 'Costa Norte',
    landmarkNote: 'Muelle de Pimentel y horizonte costero de Lambayeque',
  },
  'madre-de-dios': {
    src: '/media/regions/reg-madre-de-dios.jpg',
    position: '50% 50%',
    subtitle: 'Lagos de Tambopata, selva sur y sesiones acústicas frente al río',
    regionLabel: 'Selva Sur',
    landmarkNote: 'Cocha amazónica y bosque de Tambopata',
  },
  moquegua: {
    src: '/media/regions/reg-moquegua.jpg',
    position: '50% 48%',
    subtitle: 'Valles soleados, techos coloniales blancos y música del sur costero',
    regionLabel: 'Costa y Sierra Sur',
    landmarkNote: 'Valle escalonado y arquitectura tradicional de Moquegua',
  },
  pasco: {
    src: '/media/regions/reg-pasco.jpg',
    position: '50% 46%',
    subtitle: 'Bosques de neblina en Oxapampa, madera y festivales de selva central',
    regionLabel: 'Sierra y Selva Centro',
    landmarkNote: 'Valle nuboso de Oxapampa, Pasco',
  },
  piura: {
    src: '/media/regions/reg-piura.jpg',
    position: '50% 54%',
    subtitle: 'Mar cálido en Máncora, sol norteño y cumbia orquestal en Piura',
    regionLabel: 'Costa Norte',
    landmarkNote: 'Litoral cálido de Máncora, Piura',
  },
  puno: {
    src: '/media/regions/reg-puno.jpg',
    position: '50% 48%',
    subtitle: 'Orillas del Titicaca, sikuris del altiplano y electrónica a 3 800 m',
    regionLabel: 'Sierra Sur · Altiplano',
    landmarkNote: 'Lago Titicaca y totorales de Puno',
  },
  'san-martin': {
    src: '/media/regions/reg-san-martin.jpg',
    position: '50% 46%',
    subtitle: 'Cordillera Escalera, orquídeas de Moyobamba y noches en Tarapoto',
    regionLabel: 'Selva Norte',
    landmarkNote: 'Cordillera Escalera y selva alta de San Martín',
  },
  tacna: {
    src: '/media/regions/reg-tacna.jpg',
    position: '50% 50%',
    subtitle: 'Oasis sureño, palmeras al ocaso y escena independiente fronteriza',
    regionLabel: 'Costa Sur',
    landmarkNote: 'Valle desértico y alameda de palmeras en Tacna',
  },
  tumbes: {
    src: '/media/regions/reg-tumbes.jpg',
    position: '50% 52%',
    subtitle: 'Canales de manglares, brisa ecuatorial y fiestas tropicales del norte',
    regionLabel: 'Costa Norte',
    landmarkNote: 'Estero de manglares al atardecer en Tumbes',
  },
  ucayali: {
    src: '/media/regions/reg-ucayali.jpg',
    position: '50% 50%',
    subtitle: 'Laguna de Yarinacocha, ribera amazónica y ritmo vivo en Pucallpa',
    regionLabel: 'Selva Centro',
    landmarkNote: 'Laguna Yarinacocha al ocaso, Ucayali',
  },
};
