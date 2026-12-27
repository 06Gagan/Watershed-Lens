// Local, append-only by convention. Never add, commit or upload a record.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {createHash} = require('node:crypto');
const {execFileSync, spawnSync} = require('node:child_process');
const stages = ['Understand','Plan','Build','Test','Review','Document','Ship','Automate'];
const checks = new Map([
  ['recorder',['--test','tests/evidence.test.cjs']],
  ['reference',['tests/a02-reference.cjs']],
  ['verify',['tests/verify.cjs']],
  ['replay',['tests/replay-browser.cjs']]
]);
function requireValue(ok, message) {
  if (!ok) throw new Error(message);
}
function text(value) {
  requireValue(value?.trim() && value.length <= 500 && !/[\r\n\x00]/.test(value),
    'Supply a short, single-line value. Keep secrets and personal data out.');
  return value.trim();
}
function stage(value) {
  requireValue(stages.includes(value),'Use one of '+stages.join(', '));
  return value;
}
function git(root,...args) {
  return execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']});
}
function fingerprint(root) {
  const hash = createHash('sha256');
  // Include uncommitted source and new tests. Exclude ignored local artifacts.
  const files = git(root,'ls-files','--cached','--others','--exclude-standard','-z');
  for (const name of files.split('\0').filter(Boolean).sort()) {
    const file = path.join(root,name);
    const stat = fs.lstatSync(file,{throwIfNoEntry:false});
    hash.update(name+'\0');
    if (!stat) hash.update('missing');
    else if (stat.isSymbolicLink()) hash.update('link:'+fs.readlinkSync(file));
    else if (stat.isFile()) hash.update(createHash('sha256').update(fs.readFileSync(file)).digest());
    else throw new Error('Unsupported project entry '+name);
  }
  return hash.digest('hex');
}

// Opt-in. Only the active thread, only the current unfinished turn.
function observe(dir, id) {
  requireValue(/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id||''),
    'No active Codex thread. Use settings with visible values or unavailable.');
  const files = fs.globSync('**/rollout-*-'+id+'.jsonl',{cwd:dir});
  requireValue(files.length===1,'No unique local record for this thread.');
  let turn, settings;
  const log = fs.readFileSync(path.join(dir,files[0]),'utf8');
  for (const line of log.split('\n').reverse()) {
    if (!line.trim()) continue;
    const {type,payload:p} = JSON.parse(line);
    if (type==='event_msg' && ['task_complete','turn_aborted'].includes(p.type)) break;
    if (type==='turn_context' && !settings) settings=p;
    if (type==='event_msg' && p.type==='task_started') {turn=p.turn_id;break;}
  }
  requireValue(turn && settings?.turn_id===turn,'No current turn context. Record unavailable settings explicitly.');
  return {type:'settings',model:text(settings.model||'unavailable'),effort:text(settings.effort||'unavailable'),
    source:'session',choice:'observed',reason:'unavailable'};
}

function run(root, [id, action, ...args]) {
  requireValue(/^\d{2}\.\d{1,3}(?:-[a-z0-9-]+)?$/.test(id||''),'Use a task ID such as 08.2');
  const rel='private/development/'+id+'.jsonl';
  const file=path.join(root,rel);
  requireValue(git(root,'check-ignore','--',rel).trim()===rel,'Log must be Git-ignored.');
  const exists=fs.existsSync(file);
  const append=event=>{
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.appendFileSync(file,JSON.stringify({at:new Date().toISOString(),...event})+'\n',
      {flag:event.type==='start'?'wx':'a',mode:0o600});
  };
  function arity(count) {requireValue(args.length===count,'Check arguments for '+action+' in docs/DEVELOPMENT.md');}
  const [a,b,c,d]=args;
  if (action==='start') {
    arity(2);
    requireValue(!exists,'Task already exists. Use show or start a new task ID.');
    append({type:'start',stage:stage(a),goal:text(b),base:git(root,'rev-parse','HEAD').trim()});
    return 0;
  }
  requireValue(exists,'Start this task first.');
  const events=fs.readFileSync(file,'utf8').trim().split('\n').map(line=>JSON.parse(line));
  requireValue(events[0]?.type==='start','Missing start record.');
  if (action==='show') {
    for (const {at,type,...fields} of events)
      console.log(at,type,Object.entries(fields).map(([k,v])=>k+'='+v).join(' | '));
    if (!events.some(e=>e.type==='human')) console.log('No human correction recorded.');
    return 0;
  }
  requireValue(events.at(-1).type!=='finish','Task closed. Use a new ID for follow-up work.');
  switch (action) {
    case 'observe':
      arity(0);
      append(observe(path.join(process.env.CODEX_HOME||path.join(os.homedir(),'.codex'),'sessions'),process.env.CODEX_THREAD_ID));
      break;
    case 'settings':
      arity(2);
      append({type:'settings',model:text(a),effort:text(b),source:'manual',choice:'observed',reason:'unavailable'});
      break;
    case 'choose':
      arity(3);
      append({type:'settings',model:text(a),effort:text(b),source:'manual',choice:'deliberate',reason:text(c)});
      break;
    case 'capability':
      arity(3);
      append({type:action,stage:stage(a),tool:text(b),note:text(c)});
      break;
    case 'human':
    case 'finding':
      arity(4);
      append({type:action,stage:stage(a),issue:text(b),change:text(c),evidence:text(d)});
      break;
    case 'feedback':
    case 'external': // Compatibility with the original command.
      arity(4);
      append({type:'supplied-feedback',stage:stage(a),source:text(b),feedback:text(c),response:text(d)});
      break;
    case 'decision':
      arity(3);
      append({type:'human-decision',stage:stage(a),input:text(b),decision:text(c)});
      break;
    case 'check': {
      arity(1);
      const command=checks.get(a);
      requireValue(command,'Choose '+[...checks.keys()].join(', '));
      const start=new Date().toISOString(), before=fingerprint(root);
      const result=spawnSync(process.execPath,command,{cwd:root,stdio:'inherit'});
      const after=fingerprint(root);
      const passed=result.status===0 && before===after;
      append({type:'check',start,command:'node '+command.join(' '),exit:result.status,
        signal:result.signal||null,passed,unchanged:before===after,source:after,
        ghiTableConfigured:Boolean(process.env.GHI_TABLE)});
      return passed?0:1;
    }
    case 'finish': {
      arity(2);
      requireValue(events.some(e=>e.type==='settings'),'Record settings or mark them unavailable.');
      requireValue(events.some(e=>e.type==='capability'),'Record a capability and its use.');
      const latest=new Map(events.filter(e=>e.type==='check').map(e=>[
        e.command+(e.command==='node tests/verify.cjs'&&e.ghiTableConfigured?' with station data':''),e
      ]));
      const source=fingerprint(root);
      requireValue(latest.size && [...latest.values()].every(e=>e.passed&&e.source===source),
        'Run or repeat each failed or outdated check on the current source.');
      append({type:'finish',outcome:text(a),limits:text(b),head:git(root,'rev-parse','HEAD').trim(),source});
      break;
    }
    default: throw new Error('Use start, observe, settings, choose, capability, human, finding, feedback, decision, check, finish or show.');
  }
  return 0;
}
module.exports={run,observe};
if (require.main===module) {
  try {
    process.exitCode=run(path.resolve(__dirname,'..'),process.argv.slice(2));
    if (process.exitCode) console.error('Check failed or the source changed while running.');
  }
  catch (e) { console.error(e.message);process.exitCode=1; }
}
