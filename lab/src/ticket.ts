import qrcode from 'qrcode-generator';

export const specimenText = 'AFORO CREATIVE LAB - MUESTRA SIN VALIDEZ';
export const quietZone = 4;
const code = qrcode(0, 'M');
code.addData(specimenText);
code.make();
export const qrSize = code.getModuleCount() + quietZone * 2;
export const qrModules = Array.from({ length: code.getModuleCount() }, (_, row) =>
  Array.from({ length: code.getModuleCount() }, (_, column) => code.isDark(row, column)));
export const qrPath = qrModules.map((row, y) =>
  row.map((module, x) => module ? `M${x + quietZone},${y + quietZone}h1v1h-1z` : '').join('')).join('');
