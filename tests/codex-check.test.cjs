// These tests run locally without launching Codex or using an account.
const test=require('node:test');
const assert=require('node:assert/strict');
const {prepare,validate,parseRun}=require('../scripts/codex-check.cjs');

test('a completed response must match the deterministic routing control',()=>{
  const expected={strict:'A2',raw:'B2',preserved:true};
  const reply={facts:expected,explanation:'Four exceeds five divided by the square root of two.'};
  validate('routing',reply,expected);
  assert.throws(()=>validate('routing',{explanation:'Could not run checks'},expected));
  assert.throws(()=>validate('routing',{...reply,facts:{...expected,strict:'B2'}},expected));
  assert.throws(()=>validate('routing',{...reply,explanation:''},expected));
  assert.throws(()=>validate('routing',{...reply,explanation:'x'},expected));
  assert.throws(()=>validate('routing',{...reply,explanation:'word '.repeat(141)},expected));
  assert.throws(()=>prepare('unknown'));
});

test('reject interrupted, tool-assisted and failed CLI responses even with a final message',()=>{
  const start={type:'thread.started',thread_id:'test'};
  const message={type:'item.completed',item:{type:'agent_message',text:'{"facts":{}}'}};
  const events=[start,message,{type:'turn.completed'}];
  assert.equal(parseRun(events,0).session,'test');
  assert.throws(()=>parseRun(events,1));
  assert.throws(()=>parseRun([start,message],0));
  assert.throws(()=>parseRun([...events,{type:'turn.failed'}],0));
  for(const type of ['command_execution','tool_call','mcp_tool_call'])
    assert.throws(()=>parseRun([start,{type:'item.started',item:{type}},...events.slice(1)],0));
});

test('incomplete reviews cannot stand in for findings',()=>{
  validate('review',{findings:[],limits:'Static snapshot only'});
  assert.throws(()=>validate('review',{findings:[]}));
  assert.throws(()=>validate('review',{findings:[''],limits:'Static snapshot only'}));
});
