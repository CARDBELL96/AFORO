export const legalPages = {
  'aviso-legal': {
    title:'Aviso legal',
    paragraphs:[
      'AFORO es un proyecto académico de Arquitectura de Software. Las publicaciones de demostración, las condiciones comerciales y los pases de prueba tienen fines educativos.',
      'Antes de publicar un servicio comercial, el titular debe completar y revisar su identificación, sus canales oficiales y las condiciones aplicables. Esta edición opera sin cobros ni venta oficial.',
    ],
  },
  'terminos': {
    title:'Términos y condiciones',
    paragraphs:[
      'Puedes explorar el catálogo académico y ensayar la compra. Utiliza datos ficticios en el laboratorio y mantén privadas tus credenciales y códigos de prueba.',
      'Una reserva o confirmación de AFORO en este entorno no acredita la adquisición de una entrada válida para un evento presencial. Las fotografías conservan sus créditos y licencias.',
    ],
  },
  'privacidad': {
    title:'Política de privacidad',
    paragraphs:[
      'En modo conectado, AFORO procesa nombre, correo y credenciales para la cuenta, y datos de reserva, emisión y admisión para el ensayo. El servidor guarda un hash de la contraseña y huellas de sesión y desafíos.',
      'El navegador conserva preferencias, carrito y registros de demostración según el modo. No hay integración activa de rastreo publicitario. Los servicios de correo, mapas e inteligencia artificial dependen de la configuración de cada aplicación.',
      'La versión pública requiere identificar al titular, las finalidades y bases aplicables, los destinatarios y transferencias, los plazos de conservación y el canal para ejercer los derechos de acceso, rectificación, cancelación y oposición.',
    ],
  },
  'almacenamiento': {
    title:'Cookies y almacenamiento',
    paragraphs:[
      'La cookie aforo_session permite autenticar una cuenta en modo conectado. El almacenamiento local de Web conserva el carrito, favoritos y pases de demostración según el modo.',
      'Studio puede guardar borradores y preferencias en el navegador. En su laboratorio local usa IndexedDB para imágenes. Access conectado consulta la autoridad de admisión en API Core.',
      'La edición auditada no habilita cookies de publicidad o analítica. Puedes borrar los datos locales en tu navegador. Al hacerlo perderás el progreso y los pases que existan solo en ese dispositivo.',
    ],
  },
  'condiciones-de-compra': {
    title:'Condiciones de compra',
    paragraphs:[
      'Los importes se muestran en soles como referencia de la demostración. En modo conectado API Core controla el aforo, el precio y el vencimiento de la reserva.',
      'Los métodos de pago son simulados. AFORO no solicita datos de tarjeta ni realiza cobros. El código QR emitido en esta edición sirve para el ensayo de validación.',
    ],
  },
  'cancelaciones': {
    title:'Cancelaciones y devoluciones',
    paragraphs:[
      'Una reserva de prueba sin confirmar caduca y el sistema devuelve el cupo al inventario. Las operaciones simuladas no generan cargos ni devoluciones monetarias.',
      'Las condiciones de cancelación, reprogramación y reembolso de una futura venta deben publicarse y ser revisadas por el titular antes de habilitar cobros.',
    ],
  },
  'soporte': {
    title:'Contacto y soporte',
    paragraphs:[
      'El entorno académico aún no tiene un canal oficial de atención al consumidor. Para consultas del laboratorio, usa el canal acordado con el equipo del curso.',
      'Evita publicar capturas con códigos QR, correos, contraseñas o enlaces de recuperación. El titular debe habilitar un canal de derechos y soporte antes de una apertura pública.',
    ],
  },
} as const;

export type LegalPageId = keyof typeof legalPages;
export function isLegalPage(value:string):value is LegalPageId {
  return Object.hasOwn(legalPages,value);
}
