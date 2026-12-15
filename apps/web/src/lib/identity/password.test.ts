import assert from 'node:assert/strict';
import test from 'node:test';
import { passwordRequirements } from './password';

test('la validación progresiva conserva el mínimo y el límite UTF-8 del backend',()=>{
  assert.deepEqual(passwordRequirements('a'.repeat(11)),{minimum:false,maximum:true});
  assert.deepEqual(passwordRequirements('a'.repeat(12)),{minimum:true,maximum:true});
  assert.equal(passwordRequirements('é'.repeat(256)).maximum,true);
  assert.equal(passwordRequirements('é'.repeat(257)).maximum,false);
});
