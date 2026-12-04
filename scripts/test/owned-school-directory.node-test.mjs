import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDirectoryRequest, isCurrentDirectorySession } from '../../functions/src/schoolOS/ownedSchool/directoryRequest.ts';

test('directory accepts only an exact view selector, never injected identity or scope',()=>{
  assert.equal(parseDirectoryRequest({mode:'admin'}),'admin');
  assert.equal(parseDirectoryRequest({mode:'head'}),'head');
  for(const value of [null,[],{},'head',{mode:'teacher'},{mode:'admin',uid:'forged'},{mode:'head',organisationId:'other'},{mode:'head',roles:['admin']}]) assert.equal(parseDirectoryRequest(value),null);
});
test('current Firebase session check rejects disabled, revoked or malformed identities',()=>{
  const active={disabled:false,tokensValidAfterTime:'2026-12-04T00:00:00Z'};
  const epoch=Date.parse(active.tokensValidAfterTime)/1000;
  assert.equal(isCurrentDirectorySession(epoch,active),true);
  assert.equal(isCurrentDirectorySession(epoch-1,active),false);
  assert.equal(isCurrentDirectorySession(epoch,{...active,disabled:true}),false);
  assert.equal(isCurrentDirectorySession(epoch,{disabled:false}),false);
  assert.equal(isCurrentDirectorySession(epoch,{...active,tokensValidAfterTime:'invalid'}),false);
  for(const value of [null,undefined,'1',NaN,Infinity,0,1.5]) assert.equal(isCurrentDirectorySession(value,active),false);
});
