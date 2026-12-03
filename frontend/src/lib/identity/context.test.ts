import assert from 'node:assert/strict';
import test from 'node:test';
import { accountPath,safeReturn } from './context';
import { matchRoute } from '../../router';

test('la cuenta conserva el destino contextual del checkout y del catálogo',()=>{
  const checkout='/checkout?sector=general#reserva';
  const url=accountPath('ingresar',checkout,true);
  const parsed=new URL(url,'https://web.example.test');
  assert.equal(parsed.searchParams.get('volver'),checkout);
  assert.equal(parsed.searchParams.get('verificar'),'1');
  assert.deepEqual(matchRoute(url),{name:'account',screen:'ingresar'});
});

test('se rechazan destinos externos, ambiguos y bucles de autenticación',()=>{
  for(const raw of ['//evil.example','https://evil.example','/\\evil.example','/%2Fevil.example','/cuenta/ingresar','/checkout\nhttps://evil.example','?x','#fragment'])
    assert.equal(safeReturn(raw),undefined,raw);
  assert.equal(safeReturn('/eventos/the-1975-aforo-sessions'),'/eventos/the-1975-aforo-sessions');
});
