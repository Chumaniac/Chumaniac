import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const code = source.slice(source.indexOf('let reviewItems='), source.indexOf('function renderOutbox'));
function fixture(){
  const nodes = {};
  const $ = id => nodes[id] ??= {
    value:'', dataset:{}, addEventListener(){},hasAttribute(){return false;},
    querySelector(){return $('submit');}, removeAttribute(name){delete this[name];},
    decode:async()=>{}, replaceChildren(){}, focus(){},
  };
  let finish;
  const claim = new Promise(resolve => {finish = resolve;});
  const context = {$,action(){},submit(){},status(){},api:()=>claim};
  vm.runInNewContext(code,context);
  $('review-list').value='fresh';
  $('review-label').value='saithe';
  return {context,$,finish};
}

test('another image needs its own explicit label', async()=>{
  const {context,$,finish}=fixture();
  const started=context.selectReview();
  finish({expiresAt:Date.now()/1000+30});
  await started;
  assert.equal($('review-label').value,'');
  assert.equal($('review-image').hidden,false);
});
test('a late claim cannot reveal an image after leaving the account', async()=>{
  const {context,$,finish}=fixture();
  const started=context.selectReview();
  context.resetReviewQueue();
  finish({expiresAt:Date.now()/1000+30});
  await started;
  assert.equal($('review-image').hidden,true);
  assert.equal($('submit').disabled,true);
  assert.equal($('review-image').src,undefined);
});
