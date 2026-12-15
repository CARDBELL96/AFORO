import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EVENTS } from '../data/events';
import { venueConfig, sectorGeometry, displayTier } from './venue';
test('F3: veinte eventos con plantilla válida y sectores existentes sin crear butacas',()=>{
 const templates=new Set();for(const e of EVENTS){const c=venueConfig(e);templates.add(c.template);e.tiers.forEach((t,i)=>{assert.ok(sectorGeometry(c.template,i).path);assert.ok(t.id);});}assert.equal(templates.size,3);
});
test('F3: arena, auditorio y explanada tienen geometría y configuración diferenciadas',()=>{
 assert.notEqual(sectorGeometry('arena',0).path,sectorGeometry('auditorium',0).path);assert.notEqual(sectorGeometry('open-air',0).path,sectorGeometry('arena',0).path);assert.equal(venueConfig(EVENTS[0]!).runway,true);assert.equal(displayTier('General DEMO'),'General');
});
