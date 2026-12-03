import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { cameraConstraints, classifyScanError, createScanSession, looksLikeAforoToken, parseScanOutcome } from '../src/scan-session.ts';

const require = createRequire(new URL('../../frontend/package.json',import.meta.url));
test('un fallo de red conserva el intento y bloquea otro boleto o puerta',()=>{
  let ids=0;
  const session=createScanSession(()=>String(++ids));
  const attempt=session.begin('north','code');
  session.failure();
  assert.deepEqual(session.begin('north','code'),attempt);
  assert.equal(session.begin('south','code'),undefined);
  session.failure('INTERNAL_ERROR');
  assert.equal(session.begin('north','other'),undefined);
  session.failure('INVALID_TICKET');
  assert.equal(session.begin('south','other').attemptId,'2');
});
test('la decisión requiere booleano explícito, incluido el rechazo de un duplicado',()=>{
  const rejected={ticketId:'ticket-1',admitted:false};
  assert.deepEqual(parseScanOutcome(rejected),rejected);
  assert.deepEqual(parseScanOutcome({...rejected,admitted:true}),{...rejected,admitted:true});
  assert.throws(()=>parseScanOutcome({...rejected,admitted:'false'}));
  assert.throws(()=>parseScanOutcome(null));
  let ids=0;
  const session=createScanSession(()=>String(++ids));
  const before=session.begin('north','code').attemptId;
  session.finish();
  assert.notEqual(session.begin('north','code').attemptId,before);
});
test('prefiere cámara trasera y fija la cámara seleccionada sin audio',()=>{
  assert.deepEqual(cameraConstraints(),{audio:false,video:{facingMode:{ideal:'environment'}}});
  assert.deepEqual(cameraConstraints('usb-camera'),{audio:false,video:{deviceId:{exact:'usb-camera'}}});
});
test('el decodificador de software lee un QR generado para el ensayo',()=>{
  const qr=require('qrcode-generator')(0,'M');
  const decode=require('jsqr');
  qr.addData('aforo.fixture.not-a-ticket');
  qr.make();
  const pixels=4,margin=4,modules=qr.getModuleCount();
  const width=(modules+margin*2)*pixels;
  const image=new Uint8ClampedArray(width*width*4).fill(255);
  for(let y=0;y<width;y++)for(let x=0;x<width;x++){
    const row=Math.floor(y/pixels)-margin,col=Math.floor(x/pixels)-margin;
    if(row>=0 && col>=0 && row<modules && col<modules && qr.isDark(row,col))
      image.fill(0,(y*width+x)*4,(y*width+x)*4+3);
  }
  assert.equal(decode(image,width,width)?.data,'aforo.fixture.not-a-ticket');
});


test('rechaza QR de Yape/Plin, URLs y texto arbitrario y clasifica alertas diferenciadas',()=>{
  assert.equal(looksLikeAforoToken('00020101021139320010pe.yape.qr0114+519999999995204599953036045802PE5904YAPE6004LIMA6304ABCD'),false);
  assert.equal(looksLikeAforoToken('https://example.com/phishing?ticket=123'),false);
  assert.equal(looksLikeAforoToken('hola mundo texto libre'),false);
  assert.equal(looksLikeAforoToken('eyJ0aWQiOiIxMjM0NTY3OCIsImVpZCI6ImV2LTEifQ.ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'),true);

  assert.equal(classifyScanError('INVALID_TICKET',true).title,'QR NO VÁLIDO');
  assert.equal(classifyScanError('OTHER_EVENT',true).title,'EVENTO INCORRECTO');
  assert.equal(classifyScanError('SECTOR_FORBIDDEN',true).title,'SECTOR O PUERTA INCORRECTOS');
  assert.equal(classifyScanError('TICKET_REVOKED',true).title,'ENTRADA CANCELADA');
  assert.equal(classifyScanError(undefined,false).title,'SIN CONEXIÓN');
});
