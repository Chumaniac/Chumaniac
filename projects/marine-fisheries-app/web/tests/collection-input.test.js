import test from 'node:test';import assert from 'node:assert/strict';
import {createCollectionInputGuard,inputMetadataKey} from '../src/collection-input.js';
const a={scopeHash:'scope',orderId:'A',revision:1,siteId:'site',deviceId:'device'},b={...a,orderId:'B'};
test('unsaved inputs stay owned by the exact order and revision',()=>{const g=createCollectionInputGuard();g.touch('environment-form',a);assert.equal(g.state(a).changed,false);assert.throws(()=>g.assert(b),/核对/);assert.equal(g.state(b).owner.orderId,'A');assert.equal(g.state({...a,revision:2}).changed,true);g.ack({...a,revision:2});assert.equal(g.state({...a,revision:2}).changed,false);assert.equal(g.state(a).dirty,1);});
test('cross-account acknowledgement never rebinds old input',()=>{const g=createCollectionInputGuard();g.touch('catch-form',a);assert.throws(()=>g.ack({...a,scopeHash:'other'}),/账户/);assert.equal(g.state(a).owner.scopeHash,'scope');});
test('a completed old save does not clear newer edits or another form',()=>{const g=createCollectionInputGuard();g.touch('environment-form',a);const old=g.ticket('environment-form');g.touch('environment-form',a);g.touch('catch-form',a);g.saved('environment-form',old);assert.equal(g.state(a).dirty,2);g.saved('environment-form',g.ticket('environment-form'));assert.equal(g.state(a).dirty,1);assert.deepEqual(g.state(a).forms,['catch-form']);});
test('metadata refresh requires explicit review without storing any form text',()=>{const g=createCollectionInputGuard();g.touch('sources',a);g.requireReview();assert.throws(()=>g.assert(a),/核对/);g.ack(a);g.assert(a);assert(!JSON.stringify(g.state(a)).includes('payload'));g.clear();assert.equal(g.state(b).dirty,0);});

test('another order never silently inherits input; unassigned input requires an explicit bind',()=>{const g=createCollectionInputGuard();g.touch('catch-form',a);assert.throws(()=>g.ack(b,true),/另一份工单/);g.clear();g.touch('catch-form',{...a,orderId:null,revision:null});assert.throws(()=>g.ack(a),/另一份工单/);g.ack(a,true);g.assert(a);});

test('new sites trigger explicit review while unsaved input remains owned and intact',()=>{
 const guard=createCollectionInputGuard(),context={...a,orderId:null,revision:null};guard.touch('environment-form',context);
 const site={siteId:'synthetic-new',name:'Synthetic site',longitude:120,latitude:30,dataSource:'synthetic'};
 const before=inputMetadataKey([],[],[]),after=inputMetadataKey([],[],[site]);assert.notEqual(before,after);
 guard.requireReview();assert.equal(guard.state(context).changed,true);assert.equal(guard.state(context).dirty,1);
 guard.ack(context);assert.equal(guard.state(context).changed,false);assert.equal(guard.state(context).dirty,1);
 assert.notEqual(after,inputMetadataKey([],[],[{...site,dataSource:'field'}]));
 assert.notEqual(after,inputMetadataKey([],[],[{...site,longitude:121}]));
});

test('late receipt from before review cannot clear input kept for a new revision',()=>{
 const g=createCollectionInputGuard();
 g.touch('catch-form',a);
 const sent=g.ticket('catch-form');
 const next={...a,revision:2};
 g.requireReview();g.ack(next);g.saved('catch-form',sent);
 assert.deepEqual(g.state(next).forms,['catch-form']);
 g.saved('catch-form',g.ticket('catch-form'));
 assert.equal(g.state(next).dirty,0);
});

test('a source receipt cannot replace another order or a newer catch selection',()=>{
 const guard=createCollectionInputGuard();
 guard.touch('sources',a);
 const ticket=guard.ticket('sources');
 assert.equal(guard.acceptSources(ticket,a,b),false);
 assert.equal(guard.acceptSources(ticket,a,{...a,scopeHash:'different'}),false);
 assert.equal(guard.ticket('sources'),ticket);
 guard.touch('sources',a);
 assert.equal(guard.acceptSources(ticket,a,a),false);
 guard.touch('catch-form',a);
 assert.equal(guard.acceptSources(guard.ticket('sources'),a,{...a,revision:2}),false);
 assert.equal(guard.ticket('sources'),undefined);
 assert.deepEqual(guard.state(a).forms,['catch-form']);
 guard.clear();guard.touch('sources',a);
 assert.equal(guard.acceptSources(guard.ticket('sources'),a,{...a,revision:2}),true);
 assert.equal(guard.state(a).dirty,0);
});

test('resume only the last edited field in the current scope and order',()=>{
 const guard=createCollectionInputGuard();
 guard.touch('catch-form',a,1);
 const ticket=guard.ticket('catch-form');
 guard.touch('catch-form',a,3);
 guard.saved('catch-form',ticket);
 assert.equal(guard.resumeAt('catch-form',a),3);
 assert.equal(guard.resumeAt('catch-form',b),null);
 guard.requireReview();
 assert.equal(guard.resumeAt('catch-form',a),null);
 guard.ack(a);
 assert.equal(guard.resumeAt('catch-form',a),3);
 assert.equal(guard.resumeAt('catch-form',{...a,scopeHash:'another'}),null);
 guard.saved('catch-form',guard.ticket('catch-form'));
 assert.equal(guard.resumeAt('catch-form',a),null);
 guard.touch('sources',a,0);
 guard.clear();
 assert.equal(guard.resumeAt('sources',a),null);
});
