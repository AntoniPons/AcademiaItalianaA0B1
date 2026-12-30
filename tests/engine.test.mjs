import fs from 'fs';
import * as E from '../js/engine.js';
const R=new URL('../data/', import.meta.url).pathname; const J=p=>JSON.parse(fs.readFileSync(R+p,'utf8'));
let fails=0; const ok=(c,m)=>{ if(!c){fails++;console.log('FAIL',m)} };
// fechas
ok(E.isoWeek('2026-12-30')==='2026-W53','isoweek 2026-12-30 → '+E.isoWeek('2026-12-30'));
ok(E.isoWeek('2027-01-04')==='2027-W01','isoweek 2027-01-04 → '+E.isoWeek('2027-01-04'));
ok(E.isoWeek('2027-01-03')==='2026-W53','isoweek 2027-01-03');
ok(E.weekStart('2026-12-30')==='2026-12-28','weekStart');
ok(E.addDays('2026-12-30',3)==='2027-01-02','addDays');
ok(E.diffDays('2026-12-30','2027-01-02')===3,'diffDays');
// corrección
const fill={type:'fill',answer:["l'"]}; ok(E.check(fill,"l’").ok,'apostrophe curly'); ok(E.check(fill,'l').near,'near apostrophe');
const tr={type:'translate',answer:["C'è un bar qui?"]}; ok(E.check(tr,"c'e un bar qui").near && !E.check(tr,"c'e un bar qui").ok,'accent near');
ok(E.check(tr,"  C'è  un bar QUI ").ok,'spaces/case'); ok(E.check(tr,"c' è un bar qui?").ok,'space apostrophe');
ok(E.check({type:'fill',answer:['città']},'citta').near,'città near');
ok(E.check({type:'mc',answer:2},2).ok && !E.check({type:'mc',answer:2},'1').ok,'mc');
// srs
let c=E.srsNext({},2,'2026-12-30'); ok(c.interval===1&&c.due==='2026-12-31','srs first good');
c=E.srsNext(c,2,'2026-12-31'); ok(c.interval===3,'srs second good');
c=E.srsNext(c,2,'2027-01-03'); ok(c.interval===Math.round(3*2.5),'srs third '+c.interval);
c=E.srsNext(c,0,'2027-01-10'); ok(c.interval===0&&c.reps===0&&c.lapses===1,'srs again');
// contenido
const cur=J('curriculum.json'); const C={modules:cur.modules,tags:cur.tags,lessons:{},scenarios:J('scenarios.json').scenarios};
for(const m of cur.modules) for(const id of m.lessons) C.lessons[id]=J('lessons/'+id+'.json');
let st=E.moduleStatuses(C,{}); ok(st['a0-pron']==='available'&&st['a0-saluti']==='locked'&&st['a1-are']==='locked','status init');
ok(E.currentModule(C,{}).id==='a0-pron','current init');
const P={'a0-pron':{lessons:{'l-a0-pron':{phase:7}},doneAt:'2026-12-30',review:{step:0,due:'2027-01-02'}}};
st=E.moduleStatuses(C,P); ok(st['a0-saluti']==='available'&&st['a1-artdet']==='available','unlock after done');
ok(E.currentModule(C,P).id==='a0-saluti','current after done');
ok(E.dueReviews(C,P,'2027-01-02').length===1&&E.dueReviews(C,P,'2027-01-01').length===0,'due reviews');
P['a0-pron'].needsReview=true; st=E.moduleStatuses(C,P); ok(st['a0-pron']==='review'&&st['a0-saluti']==='locked','review relocks');
delete P['a0-pron'].needsReview;
// plan
const S={profile:{weeklyMin:120,days:[1,3,5,0],startDate:'2026-12-01'},progress:P,vocab:{},weeks:{},errors:{}};
let pl=E.planWeek(S,C,'2026-12-30',true);
ok(pl.sessions.length===4&&pl.sessions.reduce((a,s)=>a+s.minutes,0)===120,'plan 120 min');
ok(pl.sessions[0].date==='2026-12-28'&&pl.sessions[0].status==='late','s1 monday late');
ok(pl.sessions[3].date==='2027-01-03'&&pl.sessions[3].status==='next','s4 sunday');
ok(pl.sessions[0].acts[0].kind==='lesson'&&pl.sessions[0].acts[0].ref==='a0-saluti','s1 lesson');
ok(pl.sessions[2].acts.some(a=>a.kind==='conversation'),'s3 conversation');
const mv=E.reschedule(pl,'2026-12-30'); ok(Object.values(mv).every(d=>d>='2026-12-30'&&d<='2027-01-03'),'reschedule within week '+JSON.stringify(mv));
// dinámico
S.weeks['2026-W52']={start:'2026-12-21',min:{grammar:60},ex:{grammar:[5,10],listening:[2,6]},sc:{}};
pl=E.planWeek(S,C,'2026-12-30',true); const m=Object.fromEntries(pl.sessions.map(s=>[s.key,s.minutes]));
ok(m.s1>30&&m.s3>30&&m.s1+m.s2+m.s3+m.s4===120,'dynamic minutes '+JSON.stringify(m)+' '+pl.why.join(' | '));
for (const w of [60,90,180,240]) { const mm=E.sessionMinutes(w,{grammar:0.5,listening:0.5},50).m; const t=Object.values(mm).reduce((a,b)=>a+b,0); ok(t===w,'sum '+w+' → '+t+' '+JSON.stringify(mm)); }
// previsión
const fc=E.forecast(C,S,'2026-12-30'); console.log('forecast', JSON.stringify(fc.levels), fc.basis);
ok(fc.levels.B1.date>fc.levels.A1.date,'forecast order');
// diagnóstico
const D=J('diagnostic.json');
const all={}; for(const b of D.blocks) for(const it of b.items) all[it.id]= it.type==='mc'?it.answer:it.answer[0];
let res=E.scoreDiagnostic(D,all); ok(res.start==='B1'&&res.blocks.A1===1,'diag perfect → '+res.start);
let w=E.waivedModules(C,res); ok(w.includes('a0-pron')&&w.includes('a1-essere')&&w.includes('b1-relativi'),'waived all ('+w.length+')');
const none={}; res=E.scoreDiagnostic(D,none); ok(res.start==='A0'&&E.waivedModules(C,res).length===0,'diag empty');
const a1={}; for(const it of D.blocks[0].items) a1[it.id]= it.type==='mc'?it.answer:it.answer[0];
delete a1.d8; res=E.scoreDiagnostic(D,a1); w=E.waivedModules(C,res);
ok(res.start==='A1'&&!w.includes('a1-artdet')&&w.includes('a1-essere')&&!w.includes('a2-pp'),'diag A1 partial '+res.start+' '+w.join(','));
// weak tags
const Er={'art-det-lo':{n:3,last:'2026-12-29'},'genero':{n:1,last:'2026-12-29'},'otro':{n:9,last:'2026-12-29'}};
ok(JSON.stringify(E.weakTags(Er,'2026-12-30'))==='["art-det-lo"]','weak tags');
{ const S2={...S,profile:{...S.profile,startDate:'2026-12-30'}}; const ds=E.planWeek(S2,C,'2026-12-30',true).sessions.map(s=>s.date); ok(ds.every(d=>d>='2026-12-30')&&new Set(ds).size===4,'first week shift '+ds); }
console.log(fails? fails+' FAILURES':'ALL ENGINE TESTS PASSED');
