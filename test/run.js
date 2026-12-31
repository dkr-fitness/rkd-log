/* RKD Log — logic tests
 *
 *   ./test/run.sh            (use this — it sets a real exit code)
 *   jsc test/run.js          (works, but jsc's quit() ignores its argument and always exits 0,
 *                             so a bare run reports failures on stdout without failing)
 *
 * There is no build step and no test runner, and the app is one self-contained index.html by
 * design. So this harness reads index.html, cuts out the pure-logic regions by source anchor,
 * and runs them against stub globals. It never copies logic — if a region drifts, the anchor
 * fails loudly rather than testing a stale duplicate.
 *
 * Covered: block/week identity, the scoring curves and medal tiers, weekly totals grouping,
 * the durable-draft lifecycle, and the PR grid. Anything DOM-, Bluetooth- or timing-shaped is
 * out of scope — that still needs a real device.
 *
 * Adding a test: find or add a region() below, then a section() with assertions.
 */

/* ---------------------------------------------------------------- source */
var SRC=null, TRIED=["index.html","../index.html"];
for(var i=0;i<TRIED.length&&SRC===null;i++){ try{SRC=readFile(TRIED[i]);}catch(e){} }
if(SRC===null){ print("FATAL: index.html not found. Run from the repo root: jsc test/run.js"); quit(1); }

var FAILED=0, CHECKS=0;
/* RESULT: is the sentinel run.sh gates on, since quit()'s argument is ignored here. */
function fatal(m){ print("\nFATAL: "+m); print("RESULT:FAIL"); quit(1); }

/* Slice [startAnchor, endAnchor) out of index.html. Missing anchors are a hard failure: it means
   the code moved and this test is no longer pointed at the thing it claims to test. */
function region(startAnchor,endAnchor){
  var a=SRC.indexOf(startAnchor);
  if(a<0) fatal("anchor not found in index.html: "+JSON.stringify(startAnchor));
  var b=SRC.indexOf(endAnchor,a+startAnchor.length);
  if(b<0) fatal("end anchor not found in index.html: "+JSON.stringify(endAnchor));
  return SRC.slice(a,b);
}
/* Indirect eval keeps top-level `var`/function declarations global, but `const`/`let` would stay
   trapped in the eval's own scope. Column-0 declarations are top-level by construction here, so
   rewriting just those to `var` exposes them. Indented ones are function-local and left alone. */
function globalize(code){ return code.replace(/^(const|let)\s+/gm,"var "); }
function loadRegions(){
  var code=Array.prototype.slice.call(arguments).join("\n");
  (0,eval)(globalize(code));
}

/* ---------------------------------------------------------------- stubs */
var LS={};
var localStorage={
  get length(){return Object.keys(LS).length;},
  key:function(i){return Object.keys(LS)[i];},
  getItem:function(k){return k in LS?LS[k]:null;},
  setItem:function(k,v){LS[k]=String(v);},
  removeItem:function(k){delete LS[k];}
};
var storageOK=true;
var clearTimeout=function(){};                      /* jsc has setTimeout but not clearTimeout */
var window={addEventListener:function(){}};
var DOM={};                                          /* id -> element stub; elements carry their own id */
function resetDOM(){ DOM={weekSel:{id:"weekSel",value:"8"},daySel:{id:"daySel",value:"meso02Wed"},
                          clock:{id:"clock",textContent:"0:00"},note:{id:"note",value:""}}; }
resetDOM();
var document={
  addEventListener:function(){},
  body:{classList:{add:function(){},remove:function(){},toggle:function(){},contains:function(){return false;}}},
  getElementById:function(id){ return DOM[id]||null; },
  /* captureSessionDraft() is the only caller, always with the w_/r_ session-input selector.
     Matching on the id prefix is enough to model it — "weekSel" is not caught, the underscore
     is part of the pattern. */
  querySelectorAll:function(sel){
    return Object.keys(DOM).filter(function(id){ return /^[wr]_/.test(id); })
                           .map(function(id){ return DOM[id]; });
  }
};
/* Put a session's typed values into the form the way the app would have them sitting there. */
function fillForm(fields,extra){
  Object.keys(fields).forEach(function(id){ DOM[id]={id:id,value:fields[id]}; });
  extra=extra||{};
  DOM.strain={id:"strain",value:extra.strain||""};
  DOM.note={id:"note",value:extra.note||""};
  if(extra.activity!=null) DOM.z2act={id:"z2act",value:extra.activity};
}
/* What the form looks like after render() rebuilds it: the day's inputs are all present, all
   empty. Not the same as having no inputs at all — restoreSessionDraft() only writes into
   elements that exist, so the distinction decides whether a draft can repopulate the form. */
function emptyForm(ids){
  var f={}; ids.forEach(function(id){ f[id]=""; });
  fillForm(f); curRPE=0;
}

/* App globals the extracted regions read. Tests set these directly. */
var pxiSet={maxHr:185,restingHr:46,target:105,model:"auto"};
var live={zoneSecs:[0,0,0,0,0,0],pxi:0,lastBpm:null,secs:0,tick:null};
var sessionDraft=null, freeformNames=[], curRPE=0, sessAcc=0, sessInt=null, sessStart=null;
/* Mirrors the real one-liner in source (not extracted — it lives outside the durable-drafts
   region resumeDraft() is sliced from) so that region's normalizeFreeform() call resolves. */
function normalizeFreeform(f){ return !Array.isArray(f)?[]:Array.isArray(f[0])?[].concat.apply([],f):f; }
/* extraSets/setKey/extraFor are loaded from source below, NOT stubbed — setKey is what scopes an
   extra set to its day, and a stub here would have quietly tested itself instead of it. Nor is
   blockHtml: which function the "− Set" button is wired to is only visible in the markup, so
   asserting on the handlers alone would let a one-tap regression through. */
var extraSets={};
function interval(b){return 90;}                     /* blockHtml only prints this */
function lastFor(key){return null;}                  /* no previous-session placeholders */
var LOGS=[], TODAY="2026-09-20", DAY="meso02Wed", TOASTS=[];
/* saveSession() locals the extracted save-path slice closes over. Its own `const w=..., day=...`
   line sits above the slice, so they're supplied here instead. */
var day="meso02Wed", w=8, s={name:"WEDNESDAY — Upper Push",type:"lift"}, entries=[],
    strain=null, zoneMins=null, pxi=103, model="strength", medal="GOLD", plan=null;
function todayStr(){return TODAY;}
function curDay(){return DAY;}
function loadLogs(){return LOGS;}
function saveLogs(l){LOGS=l;}
function toast(m){TOASTS.push(m);}
function render(){}
/* The live plan chip's DOM update. onSetInput() calls it; the counting it shows is planScore(),
   which is loaded from source and tested on its own. */
function updatePlanChip(){}
function setView(){}
/* Set mode's session lookup (reads the week picker). refreshWeightHints() falls back to it when
   onSetInput() passes no blocks; the hint and plate logic it feeds is tested directly. */
function focusSession(){ return getSession(0,DAY); }
/* Real enough to matter: the source setRPE() ends in onSetInput(), which clears draftHold. That
   side effect is load-bearing — it is how restoreSessionDraft() could undo the post-Finish hold. */
function setRPE(v){ curRPE=v; onSetInput(); }
/* captureSessionDraft() and restoreSessionDraft() are NOT stubbed — they are loaded from source
   below. Stubbing captureSessionDraft() to a no-op is precisely what hid the post-Finish draft
   resurrection from a fully green suite: it is the function that scrapes the live form, so with
   it stubbed no test could ever observe the form being scraped after a save. */
function renderIvt(){}
var view="pxi";
/* The PR grid now groups by what the active block programmes, which it reads off the day
   templates. BLOCK_LIFTS is copied from source (it is data, not logic); getSession is stubbed,
   since what's under test is the grouping, not the 1,500 lines of program templates. */
var BLOCK_LIFTS={legacy:["upper","lower","mixed"],
                 meso01:["fullBodyA","fullBodyB","fullBodyC"],
                 meso02:["meso02Mon","meso02Wed","meso02Fri"],
                 meso03:["meso03Mon","meso03Wed","meso03Fri","meso03Sat"],
                 meso04:["meso04Mon","meso04Wed","meso04Fri","meso04Sat"]};
var SESSIONS={};                                     /* day -> [exercise key, ...] */
function getSession(w,day){
  return {blocks:[{ex:(SESSIONS[day]||[]).map(function(k){return {key:k,n:k};})}]};
}
/* Display-only escape helper the preset list uses; not the logic under test here. */
var escAttr=function(s){return String(s).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");};
/* Put the four config inputs on screen the way the idle timer panel renders them. */
function ivtFields(prep,work,rest,rounds){
  DOM.ivtPrep={id:"ivtPrep",value:String(prep)}; DOM.ivtWork={id:"ivtWork",value:String(work)};
  DOM.ivtRest={id:"ivtRest",value:String(rest)}; DOM.ivtRounds={id:"ivtRounds",value:String(rounds)};
}
function ivtNameField(v){ DOM.ivtPresetName={id:"ivtPresetName",value:v}; }
function elapsedSec(){return 2460;}                  /* 41:00 */
function fmt(s){return Math.floor(s/60)+":"+String(s%60);}
function draftKey(){return "8|"+DAY;}
function resetState(){
  LS={}; LOGS=[]; TOASTS=[]; sessionDraft=null; freeformNames=[]; resetDOM(); SESSIONS={};
  extraSets={};
  if(typeof painEvents!=="undefined") painEvents={};
  if(typeof exNotes!=="undefined") exNotes={};
  live={zoneSecs:[0,0,0,0,0,0],pxi:0,lastBpm:null,secs:0,tick:null};
  sessAcc=0; curRPE=0; TODAY="2026-09-20"; DAY="meso02Wed";
  if(typeof resetCurDraft==="function") resetCurDraft();
  if(typeof draftHold!=="undefined") draftHold=false;
  if(typeof draftTimer!=="undefined") draftTimer=null;
}

/* ---------------------------------------------------------------- assertions */
var CUR="";
function section(name){ CUR=name; print("\n"+name); }
function ok(cond,msg){
  CHECKS++;
  if(cond) print("  pass  "+msg);
  else { FAILED++; print("  FAIL  "+msg); }
}
function eq(actual,expected,msg){
  ok(actual===expected, msg+"   [got "+JSON.stringify(actual)+", want "+JSON.stringify(expected)+"]");
}

/* ---------------------------------------------------------------- load logic under test */
loadRegions(
  region("const MESO01_START=","function hrText(day,w){"),          /* block/week identity   */
  region("function hrText(day,w){","// Shared pre-activation cue"),    /* HR target box text    */
  region("const PTS=","const LIFT_DAYS="),                          /* curves, medals, zones */
  region("const LIFT_DAYS=","/* The only templates that still read"), /* medal-eligible days */
  region("function curModel(){","/* ================= STATE"),      /* curve per day         */
  region("function weeklyTotals(logs){","/* ================= HISTORY: LIST + SESSION SNAPSHOT"),
  region("/* ================= HISTORY: LIST + SESSION SNAPSHOT","function renderHistory(m){"), /* history list + snapshot */
  region("const e1rm=","const escAttr=s=>"),                        /* PR_KEYS + PR_LABEL    */
  region("const setKey=(bi,ei)=>","/* ================= HEP"),           /* extra-set keying */
  region("function blockHtml(s,bi){","/* ---- Extra sets ---- */"),      /* set rows + controls */
  region("/* ---- Extra sets ---- */","/* ---- Freeform (strengthFree)"),/* add/remove sets   */
  region("const IVT_DEFAULTS=","function ivtToggleMute(){"),            /* timer presets */
  region("function captureSessionDraft(){","function restoreSessionDraft(){"),
  region("function restoreSessionDraft(){","/* ================= DURABLE SESSION DRAFTS"),
  region("const DRAFT_PREFIX=","function setView(v){"),             /* durable drafts        */
  region("/* ================= STATIONS RUN","/* ================= ALERTS"), /* Tuesday stations run */
  region("function focusStepsFor(blocks,extraOf){","let focusIdx=null;"), /* set-mode walk order */
  region("const PASTE_WORKOUT_EXERCISES=","/* ================= INIT"),   /* Paste Workout import */
  /* HEP tracker + detail tab, skipping the todayStr/todayLabel lines between them — todayStr is
     stubbed above to pin the date, and the real one would overwrite the stub. */
  region("const HEP_LABELS=","let hepMem={};"),
  "var hepMem={};",
  region("const hepKey=","/* ---- shared stopwatch")
);
/* The real day templates, loaded under another name: getSession itself stays stubbed above for
   the PR grid, which is testing grouping, not programming. RIGHT_LAT_CUE/nSets/q15 come along
   because the legacy templates in the same function reference them. */
loadRegions(region("const RIGHT_LAT_CUE=","// ================= FORM REFERENCE"),
  region("function getSession(w,day){","const interval=").replace("function getSession(w,day){","function realSession(w,day){"));
/* Meso 03's templates read the wall clock (meso03Week), so pin it for the duration of fn. */
function onDate(y,m,d,fn){
  var Real=Date, at=new Real(y,m-1,d,9,0,0).getTime();
  Date=function(){ if(!arguments.length) return new Real(at);
    return new (Function.prototype.bind.apply(Real,[null].concat([].slice.call(arguments))))(); };
  Date.prototype=Real.prototype; Date.now=function(){return at;};
  try{ return fn(); } finally{ Date=Real; }
}
/* The same pin, held across a stretch of statements (the HEP list depends on the weekday). */
var UNPINNED=Date;
function pinDate(y,m,d){ var Real=UNPINNED, at=new Real(y,m-1,d,9,0,0).getTime();
  Date=function(){ if(!arguments.length) return new Real(at);
    return new (Function.prototype.bind.apply(Real,[null].concat([].slice.call(arguments))))(); };
  Date.prototype=Real.prototype; Date.now=function(){return at;}; }
function unpinDate(){ Date=UNPINNED; }
/* Every exercise of a day as {key,n,rx,sets}, flattened. */
function exList(day){ var out=[]; realSession(8,day).blocks.forEach(function(b){ b.ex.forEach(function(e){ out.push(e); }); }); return out; }
function exOf(day,key){ return exList(day).filter(function(e){return e.key===key;})[0]||{}; }

/* The PR grid lives inside renderHistory(); wrap the tile-building slice as a function. */
loadRegions("function prGrid(logs){\n"+region("  const prs={};","  const totals=weeklyTotals(logs);")+"\n  return h;\n}");
/* The weekly-RKD block that follows it: bar scaling and the current-block/earlier split. */
loadRegions("function weeklyBlock(logs){\n  let h=\"\";\n"+region("  const totals=weeklyTotals(logs);","  m.innerHTML=histListHtml(logs)")+"\n  return h;\n}");
/* The entry-collection half of saveSession(), now its own function so the live plan chip counts
   the same entries Finish saves: how many set rows get read, and how an extra set beyond the
   prescription is recorded. */
loadRegions(region("function sessionEntries(s){","function saveSession(){"));
var collectEntries=sessionEntries;
/* Likewise the stamping/dedupe half of saveSession(), which is what the no-duplicates and
   correct-block guarantees actually live in. */
loadRegions("function saveEntry(){\n"+region("  /* A resumed session keeps the timestamp","\n  live.zoneSecs=[0,0,0,0,0,0];")+"\n}");

/* Copy summary — the text block that carries the medal and the plan line out of the app. */
loadRegions(region("function priorBestValue(logs,uptoIdx,key){","function copySummary(idx){"));

var D=function(y,m,d){return new Date(y,m-1,d,12,0,0);};

/* ================================================================ tests */

section("Block / week identity");
eq(blockFor(D(2026,7,5)).id,"pre","before Block 1 -> pre-block");
eq(blockFor(D(2026,7,6)).id,"legacy","Jul 6 -> Block 1 starts");
eq(blockFor(D(2026,7,6)).week,1,"Jul 6 -> week 1");
eq(blockFor(D(2026,8,16)).week,6,"Aug 16 -> Block 1 week 6 (last day)");
eq(blockFor(D(2026,8,17)).id,"meso01","Aug 17 -> Meso 1 starts, no gap after Block 1");
eq(blockFor(D(2026,8,24)).week,2,"Aug 24 -> Meso 1 wk 2 (the date weekSel froze on)");
eq(blockFor(D(2026,9,6)).week,3,"Sep 6 -> Meso 1 wk 3 (last day)");
eq(blockFor(D(2026,9,7)).id,"meso02","Sep 7 -> Meso 2 starts, no gap after Meso 1");
eq(blockFor(D(2026,9,7)).week,1,"Sep 7 -> Meso 2 wk 1");
eq(blockFor(D(2026,10,18)).week,6,"Oct 18 -> Meso 2 wk 6 (last day)");
eq(blockFor(D(2026,10,19)).id,"meso03","Oct 19 -> Meso 3 starts, no gap after Meso 2");
eq(blockFor(D(2026,10,19)).week,1,"Oct 19 -> Meso 3 wk 1");
eq(blockFor(D(2026,12,13)).week,8,"Dec 13 -> Meso 3 wk 8");
eq(blockFor(D(2026,12,14)).id+" "+blockFor(D(2026,12,14)).week,"meso03 9","Dec 14 -> Meso 3 wk 9 (extended 2026-12-13)");
eq(blockFor(D(2026,12,27)).id,"meso03","Dec 27 -> still Meso 3 (last day)");
eq(blockFor(D(2026,12,27)).week,10,"Dec 27 -> Meso 3 wk 10");
eq(blockFor(D(2026,12,28)).id,"meso04","Dec 28 -> Meso 4 starts, no gap after Meso 3");
eq(blockFor(D(2026,12,28)).week,1,"Dec 28 -> Meso 4 wk 1");
eq(blockFor(D(2027,2,22)).week,9,"Feb 22 -> Meso 4 wk 9");
eq(blockFor(D(2027,2,28)).id+" "+blockFor(D(2027,2,28)).week,"meso04 9","Feb 28 -> still Meso 4 wk 9 (last day)");
eq(blockFor(D(2027,3,1)).id,"open","Mar 1 -> off-block");
eq(blockFor(D(2027,3,1)).week,1,"first off-block week is 1");
eq(blockFor(D(2027,3,8)).week,2,"off-block keeps counting (never re-freezes)");
eq(blockTag(blockFor(D(2026,9,5))),"M1·W3·V","blockTag is the compact form, with the phase's initial for a meso block");
eq(blockText(blockFor(D(2026,9,5))),"Meso 1 · Wk 3 · Volume Phase","blockText is the verbose form, with the phase spelled out");

section("phaseForWeek — generic 2/2/2 default, per-block override");
eq(phaseForWeek(1),"Baseline","week 1 -> Baseline");
eq(phaseForWeek(2),"Baseline","week 2 -> Baseline");
eq(phaseForWeek(3),"Volume","week 3 -> Volume");
eq(phaseForWeek(4),"Volume","week 4 -> Volume");
eq(phaseForWeek(5),"Performance","week 5 -> Performance by default");
eq(phaseForWeek(6),"Performance","week 6 -> Performance by default");
eq(phaseForWeek(9),"Performance","a block that overruns clamps to its last phase rather than erroring");
eq(phaseForWeek(0),"Baseline","week 0 clamps to the first phase");
eq(phaseForWeek(5,"meso05"),"Performance","a block with no override uses the default plan");
eq(phaseForWeek(5,"meso02"),"Volume","Meso 2 week 5 is a second Volume phase, not Performance");
eq(phaseForWeek(6,"meso02"),"Volume","...and so is week 6");
eq(phaseForWeek(2,"meso02"),"Baseline","...its weeks 1–2 are still Baseline");
eq(blockText(blockFor(D(2026,10,5))),"Meso 2 · Wk 5 · Volume Phase","the label follows the per-block plan");
eq(blockTag(blockFor(D(2026,10,12))),"M2·W6·V","...in the compact form too");
eq(blockTag(blockFor(D(2026,7,6))),"B1·W1","non-meso blocks (Block 1) carry no phase suffix");
eq(blockText(blockFor(D(2027,3,1))),"Off-block · Wk 1","off-block carries no phase suffix either");

section("Meso 3 — 10-week plan: Deload in week 8, one more Performance week, Deload again");
["Baseline","Baseline","Volume","Volume","Volume","Performance","Performance","Deload","Performance","Deload"].forEach(function(p,i){
  eq(phaseForWeek(i+1,"meso03"),p,"Meso 3 week "+(i+1)+" -> "+p);
});
eq(phaseForWeek(11,"meso03"),"Deload","past week 10 clamps to Deload rather than erroring");
/* Monday of each week, so a week boundary slip shows up as the wrong phase. */
eq(blockText(blockFor(D(2026,11,2))),"Meso 3 · Wk 3 · Volume Phase","Nov 2 -> wk 3, Volume");
eq(blockText(blockFor(D(2026,11,23))),"Meso 3 · Wk 6 · Performance Phase","Nov 23 -> wk 6, Performance");
eq(blockText(blockFor(D(2026,12,7))),"Meso 3 · Wk 8 · Deload Phase","Dec 7 -> wk 8, Deload, spelled out");
eq(blockTag(blockFor(D(2026,12,13))),"M3·W8·D","...and as D in the compact tag");
eq(blockText(blockFor(D(2026,12,14))),"Meso 3 · Wk 9 · Performance Phase","Dec 14 -> wk 9, Performance");
eq(blockTag(blockFor(D(2026,12,21))),"M3·W10·D","Dec 21 -> wk 10, Deload");
/* Week 8 is over and logged: its stamped sessions keep reading as Deload. */
eq(blockText(blockOf({date:"2026-12-09T18:00:00Z",block:"meso03",blockLabel:"Meso 3",blockWeek:8})),"Meso 3 · Wk 8 · Deload Phase","a stamped week-8 log still reads Deload");
eq(blockTag(blockFor(D(2026,10,25))),"M3·W1·B","Oct 25 (Sun) is still week 1");
/* The fall-back clock change lands in week 2 (Sun Nov 1); a 25-hour day must not shift a week. */
eq(blockFor(D(2026,11,1)).week,2,"Nov 1 (DST ends) -> wk 2");
eq(blockFor(D(2026,11,2)).week,3,"Nov 2 -> wk 3, not held back by the extra hour");
eq(blockOf({date:"2026-12-10T18:00:00Z"}).id,"meso03","an unstamped log from the Deload week re-derives to Meso 3");

section("Meso 3 templates — against Meso03_Plan.xlsx");
var M3DAYS=["meso03Mon","meso03Wed","meso03Fri","meso03Sat"];
/* One date per phase: wk 1 Baseline, wk 3 Volume, wk 6 Performance, wk 8 Deload (all Mondays). */
var PHASE_DATES={Baseline:[2026,10,19],Volume:[2026,11,2],Performance:[2026,11,23],Deload:[2026,12,7]};
/* Back squat left this list 2026-11-25: Wednesday's squat is a straight-bar back squat
   (the user's call, with its own elbow/tingling cue — tested below). */
var EXCLUDED=/goblet|overhead press|shoulder press|military|\bOHP\b|push press|rower|row erg|ski ?erg/i;
Object.keys(PHASE_DATES).forEach(function(ph){
  var d=PHASE_DATES[ph];
  onDate(d[0],d[1],d[2],function(){
    M3DAYS.forEach(function(day){
      var s=realSession(8,day), txt=[s.name].concat(exList(day).map(function(e){return e.n+" "+(e.rx||"")+" "+(e.note||"");})).join(" | ");
      /* "no overhead" is the pushdown rule itself, so only pressing/excluded patterns count. */
      ok(!EXCLUDED.test(txt.replace(/no overhead/g,"")),ph+" "+day+": no goblet, overhead pressing or rower/SkiErg");
    });
  });
});
/* The extension (2026-12-13): week 9 runs week 7's templates, week 10 week 8's Deload, day for day. */
var M3ALL=["meso03Mon","meso03Tue","meso03Wed","meso03Thu","meso03Fri","meso03Sat"];
[[[2026,11,30],[2026,12,14],"9","7"],[[2026,12,7],[2026,12,21],"10","8"]].forEach(function(c){
  var snap=function(d){ var out={}; onDate(d[0],d[1],d[2],function(){ thuPick={cardio:"green",routine:null};
    M3ALL.forEach(function(day){ out[day]=JSON.stringify(realSession(8,day))+" | "+hrText(day,8); }); out.deload=meso03Deload(); }); return out; };
  var a=snap(c[0]), b=snap(c[1]);
  M3ALL.forEach(function(day){ eq(b[day],a[day],"week "+c[2]+" "+day+" is week "+c[3]+"'s template"); });
  eq(b.deload,a.deload,"...and week "+c[2]+(a.deload?" is":" isn't")+" a Deload week, as week "+c[3]);
});
onDate(2026,12,21,function(){
  ok(/Retest: repeat Baseline loads/.test(realSession(8,"meso03Mon").retest||""),"week 10 carries the Deload retest banner");
  eq(tueMedalFor([16,0,0,0,0,0],meso03Deload()).t,"GOLD","...and the Deload Tuesday tiers (16 min is Gold)");
  ok(planCapped("meso03Mon"),"...and the capped Deload plan medal");
});
onDate(2026,12,14,function(){
  ok(!planCapped("meso03Mon"),"week 9 is not capped: Silver at 100% without a progression");
  eq(realSession(8,"meso03Mon").retest,null,"...and has no retest banner");
});
onDate(2026,10,19,function(){
  eq(exOf("meso03Mon","Rack Pull").sets,4,"Baseline main lift: 4 sets");
  ok(/^4 × 6 @ RPE 6–7/.test(exOf("meso03Mon","Rack Pull").rx),"...4 × 6 @ RPE 6–7");
  ok(/double overhand/.test(exOf("meso03Mon","Rack Pull").rx),"Rack Pull cue: double overhand");
  ok(/^3 × 8–10\/leg/.test(exOf("meso03Mon","Bulgarian SS").rx),"Baseline accessory: 3 × 8–10/leg");
  ok(/arms straight/.test(exOf("meso03Mon","Bulgarian SS").rx),"BSS cue: arms straight");
  ok(/pause at top/.test(exOf("meso03Mon","Hip Thrust").rx),"Hip Thrust cue: pause at top");
  ok(/neutral grip, static hold/.test(exOf("meso03Mon","Pallof").rx),"Pallof cue: neutral grip, static hold");
  ok(/log load per side/.test(exOf("meso03Mon","Suitcase Carry").rx),"carry cue: log load per side");
  ok(/pushdown only/.test(exOf("meso03Wed","Rope Triceps Pressdown").rx),"safety cue: triceps pushdown only");
  ok(/arms nearly straight/.test(exOf("meso03Wed","Cable Pullover").rx),"safety cue: pullover arms nearly straight");
  ok(/90° stop/.test(exOf("meso03Wed","SA Chest Press").rx),"safety cue: chest press 90° stop");
  ok(/stop at first sign of pain/.test(exOf("meso03Fri","Neutral-Grip Row").rx),"safety cue: row stops at first sign of pain");
  ok(/barbell/i.test(exOf("meso03Fri","Romanian Deadlift (DB)").n+exOf("meso03Fri","Romanian Deadlift (DB)").rx),"RDL is barbell, on the existing key");
  ok(/arms straight/.test(exOf("meso03Fri","Step-Up").rx),"Step-Up cue: arms straight");
  ok(/ribs down, slow/.test(exOf("meso03Fri","Bird Dog").rx),"core cue: ribs down, slow");
  ok(/3 s lowering/.test(exOf("meso03Sat","Leg Press").rx),"Sat Baseline tempo: 3 s lowering");
  ok(!/3 s lowering|pause at the bottom|normal tempo/.test(exOf("meso03Sat","Face Pull").rx),"Face Pull: no tempo cue");
  eq(realSession(8,"meso03Mon").retest,null,"no retest banner outside the Deload weeks");
  ok(!/retest/.test(exOf("meso03Wed","SA Chest Press").rx),"...and no retest tag either");
});
onDate(2026,11,2,function(){
  ok(/^5 × 6–8 @ RPE 7–8/.test(exOf("meso03Wed","Safety Bar Squat").rx),"Volume main lift: 5 × 6–8 @ RPE 7–8");
  ok(/^3 × 10–12/.test(exOf("meso03Wed","Cable Pullover").rx),"Volume accessory: 3 × 10–12");
  ok(/1 s pause at the bottom/.test(exOf("meso03Sat","SL RDL").rx),"Sat Volume tempo: 1 s pause");
});
onDate(2026,11,23,function(){
  ok(/^4 × 4–5 @ RPE 8/.test(exOf("meso03Fri","Romanian Deadlift (DB)").rx),"Performance main lift: 4 × 4–5 @ RPE 8");
  ok(/^3 × 8\/side · heavier/.test(exOf("meso03Fri","Neutral-Grip Row").rx),"Performance accessory: 3 × 8, heavier");
  ok(/slightly heavier/.test(exOf("meso03Sat","Leg Press").rx),"Sat Performance: Leg Press slightly heavier");
  ok(!/heavier/.test(exOf("meso03Sat","SL RDL").rx+exOf("meso03Sat","Backward Walking Lunges").rx),"...and only Leg Press");
});
onDate(2026,12,7,function(){
  ok(/^3 × 5 @ RPE 6/.test(exOf("meso03Mon","Rack Pull").rx),"Deload main lift: 3 × 5 @ RPE 6");
  ok(/^2 × 8/.test(exOf("meso03Mon","Hip Thrust").rx),"Deload accessory: 2 × 8");
  eq(exOf("meso03Mon","Suitcase Carry").sets,1,"Deload carry: 1 round");
  eq(exOf("meso03Sat","Sled Push").sets,2,"Deload Sled Push: 2 rounds");
  ok(/^2 × 50 s work \/ 60 s rest/.test(exOf("meso03Sat","Sled Push").rx),"...of 50 s work / 60 s rest");
  eq(exOf("meso03Sat","Leg Press").rx,"2 × 10 · full depth · log plates only, same machine weekly · tailbone stays on pad","Deload Saturday: 2 sets, no tempo text");
  ["meso03Mon","meso03Wed","meso03Fri"].forEach(function(d){
    ok(/Retest: repeat Baseline loads for carries and single-arm lifts; log both sides\. Pinch hold retests in the HEP\./.test(realSession(8,d).retest||""),"week 8 retest banner on "+d);
  });
  eq(realSession(8,"meso03Sat").retest,undefined,"...not on Saturday");
  ["Suitcase Carry"].forEach(function(k){ ok(/retest/.test(exOf("meso03Fri",k).rx),"retest tag on Fri "+k); });
  ["SA Chest Press","Rope Triceps Pressdown"].forEach(function(k){ ok(/retest/.test(exOf("meso03Wed",k).rx),"retest tag on single-arm "+k); });
  ok(/retest/.test(exOf("meso03Fri","Neutral-Grip Row").rx),"retest tag on single-arm Neutral-Grip Row");
  ok(!/retest/.test(exOf("meso03Fri","Romanian Deadlift (DB)").rx),"...not on the main lift");
});

section("Meso 3 cues — 2026-10-26 revision");
/* Every key unchanged, so history and PRs carry over; only names, rx and cues moved. */
Object.keys(PHASE_DATES).forEach(function(ph){
  var d=PHASE_DATES[ph];
  onDate(d[0],d[1],d[2],function(){
    eq(exList("meso03Sat").map(function(e){return e.key||"";}).sort().join(),",Backward Walking Lunges,Face Pull,Leg Press,SL RDL,Scapular Wall Slide,Sled Push","Sat "+ph+": keys unchanged");
    ok(!exList("meso03Wed").some(function(e){return e.key==="Plate Pinch Hold";}),"Wed "+ph+": no Plate Pinch Hold (it's in the HEP)");
    var sb=realSession(8,"meso03Sat").blocks.filter(function(b){return b.t==="Sled";})[0];
    eq(sb.ivl,110,"Sat "+ph+": sled bell every 1:50 (50 s work / 60 s rest)");
    eq(sb.bells,ph==="Deload"?2:5,"...× "+(ph==="Deload"?2:5));
    ["SA Chest Press","Rope Triceps Pressdown"].forEach(function(k){
      ok(/optional extra set, right arm only/.test(exOf("meso03Wed",k).rx),ph+" "+k+": optional right-arm extra set");
    });
    ok(/optional extra set, right arm only/.test(exOf("meso03Fri","Neutral-Grip Row").rx),ph+" Neutral-Grip Row: optional right-arm extra set");
    eq(exOf("meso03Wed","SA Chest Press").sets,ph==="Deload"?2:3,"...prescribed sets unchanged");
  });
});
onDate(2026,10,19,function(){
  eq(exOf("meso03Sat","Sled Push").n,"Sled Push (or treadmill push)","sled display name");
  ok(/0\.8 mph/.test(exOf("meso03Sat","Sled Push").rx)&&/safety clip on/.test(exOf("meso03Sat","Sled Push").rx)&&/~50 s ≈ 20 yd/.test(exOf("meso03Sat","Sled Push").rx),"treadmill option cue");
  eq(exOf("meso03Sat","Sled Push").rUnit,"yd","...still logs yards");
  eq(exOf("meso03Sat","Face Pull").n,"Face Pull (cable rope)","face pull display name");
  ok(/rope at eye level/.test(exOf("meso03Sat","Face Pull").rx)&&/1 s pause, no long hold/.test(exOf("meso03Sat","Face Pull").rx),"face pull cue");
  ok(/log plates only, same machine weekly · tailbone stays on pad/.test(exOf("meso03Sat","Leg Press").rx),"leg press cue");
  ok(/DB in the hand opposite the working leg/.test(exOf("meso03Sat","SL RDL").rx),"SL RDL cue");
  ok(/two DBs at sides/.test(exOf("meso03Fri","Step-Up").rx)&&/trailing foot toe-taps only/.test(exOf("meso03Fri","Step-Up").rx),"step-up cue");
  ok(/sit tall ~90°, no rocking · quick squeeze, no long hold at the end/.test(exOf("meso03Fri","Neutral-Grip Row").rx),"row cue");
  eq(PASTE_WORKOUT_KEYS["Face Pull (cable rope)"]+","+PASTE_WORKOUT_KEYS["Sled Push (or treadmill push)"],"Face Pull,Sled Push","paste import knows the new display names");
});
/* Wednesday's plan total: 2 activation + 4 squat + 3 × 3 accessories, no pinch. */
onDate(2026,10,19,function(){
  var rows=exList("meso03Wed").filter(function(e){return e.sets>0;}).map(function(e){var r=[];for(var i=0;i<e.sets;i++)r.push({w:"",r:""});return {key:e.key,sets:r};});
  eq(planScore(rows,function(){return null;}).total,15,"Wed plan total = 15 sets, pinch hold no longer counted");
});
onDate(2026,10,22,function(){ ok(thuRuleText().indexOf(MESO03_THU_RECOVERY)===0,"Meso 3 Thursday: WHOOP recovery check leads the rule"); });
onDate(2026,10,8,function(){ ok(thuRuleText().indexOf("WHOOP")<0,"Meso 2 Thursday: no recovery check"); });
onDate(2026,12,31,function(){ ok(thuRuleText().indexOf("WHOOP")<0,"after Meso 3: no recovery check"); });
ok(/heavy weeks \(6, 7 and 9\)\.$/.test(thuRuleText())&&/heavy weeks \(6, 7 and 9\)\.$/.test(MESO03_THU_RULE),"Thursday rules name the heavy weeks as 6, 7 and 9 (extension, 2026-12-13)");
eq(MESO03_THU_RECOVERY,"Check WHOOP recovery first: green → Zone 2, 25–35 min · yellow/red → easy walk or mobility 20–30 min instead.","recovery check wording");

section("Meso 3 shorter sessions — rounds, supersets, time estimate");
/* The real interval() under another name: the global one is stubbed to 90 for blockHtml. */
loadRegions(region("const interval=","/* ================= RKD ENGINE").replace(/\binterval\b/g,"realInterval"));
function blockWith(day,key){ return realSession(8,day).blocks.filter(function(b){ return b.ex.some(function(e){return e.key===key;}); })[0]; }
var SUPERSETS=[["meso03Mon","Hip Thrust","Pallof"],["meso03Wed","SA Chest Press","Cable Pullover"],
               ["meso03Fri","Neutral-Grip Row","Bird Dog"],["meso03Sat","SL RDL","Face Pull"]];
var STANDALONE=[["meso03Mon","Rack Pull"],["meso03Mon","Bulgarian SS"],["meso03Mon","Suitcase Carry"],
  ["meso03Wed","Safety Bar Squat"],["meso03Wed","Rope Triceps Pressdown"],["meso03Fri","Romanian Deadlift (DB)"],
  ["meso03Fri","Step-Up"],["meso03Fri","Suitcase Carry"],["meso03Sat","Leg Press"],["meso03Sat","Backward Walking Lunges"],["meso03Sat","Sled Push"]];
var RL_STANDALONE=[["meso03Mon","Bulgarian SS"],["meso03Mon","Suitcase Carry"],["meso03Wed","Rope Triceps Pressdown"],
  ["meso03Fri","Step-Up"],["meso03Fri","Suitcase Carry"]];
var RL_IN_SUPERSET=[["meso03Mon","Pallof"],["meso03Wed","SA Chest Press"],["meso03Fri","Neutral-Grip Row"],["meso03Sat","SL RDL"]];
/* Plan totals per phase — the restructure moves blocks, never sets. Wed lost the pinch in d232f93. */
var TOTALS={Baseline:{meso03Mon:17,meso03Wed:15,meso03Fri:17,meso03Sat:19},Volume:{meso03Mon:18,meso03Wed:16,meso03Fri:18,meso03Sat:19},
            Performance:{meso03Mon:17,meso03Wed:15,meso03Fri:17,meso03Sat:19},Deload:{meso03Mon:12,meso03Wed:11,meso03Fri:12,meso03Sat:12}};
var EST={Baseline:{meso03Mon:58,meso03Wed:52,meso03Fri:59,meso03Sat:57},Volume:{meso03Mon:58,meso03Wed:52,meso03Fri:59,meso03Sat:57},
         Performance:{meso03Mon:58,meso03Wed:52,meso03Fri:59,meso03Sat:57},Deload:{meso03Mon:49,meso03Wed:46,meso03Fri:50,meso03Sat:44}};
Object.keys(PHASE_DATES).forEach(function(ph){
  var d=PHASE_DATES[ph];
  onDate(d[0],d[1],d[2],function(){
    SUPERSETS.forEach(function(x){
      var b=blockWith(x[0],x[1]);
      eq(b.ex.map(function(e){return e.key;}).join(),x[1]+","+x[2],ph+" "+x[0]+": "+x[1]+" + "+x[2]+" superset, in that order");
      eq(b.bells,b.ex[0].sets,"...one bell per round");
      ok(/superset: .+ → .+ → rest/.test(b.ex[0].rx)&&/superset: .+ → .+ → rest/.test(b.ex[1].rx),"...both carry the A1 → A2 → rest cue");
    });
    STANDALONE.forEach(function(x){ eq(blockWith(x[0],x[1]).ex.length,1,ph+" "+x[1]+" stays standalone"); });
    RL_STANDALONE.forEach(function(x){ ok(/right → left → rest/.test(exOf(x[0],x[1]).rx),ph+" "+x[1]+": right → left → rest"); });
    RL_IN_SUPERSET.forEach(function(x){ ok(/right → left/.test(exOf(x[0],x[1]).rx),ph+" "+x[1]+": right → left inside the superset"); });
    ok(!/right side first/.test(M3DAYS.map(function(day){return exList(day).map(function(e){return e.rx;}).join();}).join()),ph+": right → left replaces \"right side first\"");
    M3DAYS.forEach(function(day){
      var s=realSession(8,day);
      s.blocks.forEach(function(b){
        if(b.t==="Activation"||b.ramp||!b.ex.some(function(e){return e.sets>0;})) return;
        /* Each accessory round: some work, then ~60–90 s rest — never under 60 s more than the work. */
        ok(b.ivl>=110&&b.ivl<=240,ph+" "+day+" "+b.t+": bell interval "+b.ivl+" s set to the round");
        eq(b.mins,Math.round(b.bells*b.ivl/60),"...and the block's minutes follow from it");
      });
      var rows=exList(day).filter(function(e){return e.sets>0;}).map(function(e){var r=[];for(var i=0;i<e.sets;i++)r.push({w:"",r:""});return {key:e.key,sets:r};});
      eq(planScore(rows,function(){return null;}).total,TOTALS[ph][day],ph+" "+day+": plan total unchanged");
      eq(estSessionMins(s),EST[ph][day],ph+" "+day+": estimated ~"+EST[ph][day]+" min");
      ok(!estText(s).over,"...under the 65 min flag");
    });
    var sat=realSession(8,"meso03Sat"), cool=sat.blocks[sat.blocks.length-1];
    eq(cool.t+" · "+cool.mins+" min","Cooldown (optional) · 5 min",ph+" Sat ends on an optional 5-min cooldown");
    ok(!/Cardio Ramp/.test(sat.blocks.map(function(b){return b.t;}).join()),"...not the 8–10 min Cardio Ramp");
  });
});
onDate(2026,10,19,function(){
  var steps=focusStepsFor(realSession(8,"meso03Mon").blocks,function(){return 0;}), s=realSession(8,"meso03Mon");
  var names=steps.map(function(st){return s.blocks[st.bi].ex[st.ei].key+" "+(st.i+1);}).slice(9,15).join(", ");
  eq(names,"Hip Thrust 1, Pallof 1, Hip Thrust 2, Pallof 2, Hip Thrust 3, Pallof 3","set mode walks the superset A1, A2, A1, …");
  eq(realInterval(blockWith("meso03Mon","Rack Pull")),180,"main lift keeps its own bells (Baseline 4 × 3:00)");
  eq(blockWith("meso03Mon","Rack Pull").ramp,180,"...plus 3 min of ramp sets in the estimate");
});
/* The flag: strictly over 65 min, with 15 min of HEP + activation counted in. */
eq(estSessionMins({blocks:[{t:"Activation",bells:2,ivl:600}]}),15,"activation sits inside the 15 min warm-up budget");
eq(estText({blocks:[{t:"X",bells:1,ivl:2940}]}).over,false,"65 min exactly: no flag");
ok(estText({blocks:[{t:"X",bells:1,ivl:3000}]}).over&&/over the 65 min target/.test(estText({blocks:[{t:"X",bells:1,ivl:3000}]}).text),"66 min: flagged amber");
eq(estText(realSession(8,"meso03Wed")).text.indexOf("including 15 min of HEP + activation")>0,true,"estimate says what it includes");
ok(SRC.indexOf('<b>Estimated time:</b> ${est.text}')>=0,"...and is shown on lift days");

/* Form Reference isn't in a loaded region; guard the Face Pull wording at the source. */
ok(SRC.indexOf("Cable with a rope attachment, pulley set at eye level.")>=0&&SRC.indexOf("thumbs pointing back")>=0,"Face Pull Form Reference: cable rope at eye level, neutral grip, thumbs back");
ok(SRC.indexOf("Band anchored at roughly face height")<0,"...not the old band setup");

section("Meso 3 loading guidance — on screen mid-session");
var MAINS=[["meso03Mon","Rack Pull"],["meso03Wed","Safety Bar Squat"],["meso03Fri","Romanian Deadlift (DB)"]];
var STARTS=[["meso03Mon","Rack Pull","Start ~185 lb"],["meso03Wed","Safety Bar Squat","Start ~135–145 lb"],
  ["meso03Fri","Romanian Deadlift (DB)","Start ~135 lb"],["meso03Wed","SA Chest Press","Start ~40–45 lb"],
  ["meso03Fri","Neutral-Grip Row","Start ~40–45 lb"],["meso03Wed","Rope Triceps Pressdown","Start ~12.5–15 lb"],
  ["meso03Wed","Cable Pullover","Start ~12.5–15 lb"],["meso03Mon","Bulgarian SS","Start ~25 lb each hand"],
  ["meso03Mon","Suitcase Carry","Start ~45 lb/side"],["meso03Fri","Suitcase Carry","Start ~45 lb/side"],
  ["meso03Sat","Leg Press","Start ~180–200 lb"],["meso03Fri","Step-Up","Start ~20 lb each hand"],
  ["meso03Sat","SL RDL","Start ~35 lb"],["meso03Sat","Backward Walking Lunges","Start ~15 lb each hand, arms straight"],
  ["meso03Mon","Hip Thrust","Start light — find it"]];
Object.keys(PHASE_DATES).forEach(function(ph){
  var d=PHASE_DATES[ph];
  onDate(d[0],d[1],d[2],function(){
    MAINS.forEach(function(m){
      ok(/1–2 ramp sets, not logged · then all working sets at one weight/.test(exOf(m[0],m[1]).rx),ph+" "+m[1]+": ramp sets + one working weight");
    });
  });
});
/* Ramp sets are cues, not set rows — the plan score's set total is working sets only. */
onDate(2026,10,19,function(){
  MAINS.forEach(function(m){
    var e=exOf(m[0],m[1]), rows=[]; for(var i=0;i<e.sets;i++) rows.push({w:"",r:""});
    eq(planScore([{key:e.key,sets:rows}],function(){return null;}).total,4,
       m[1]+": plan total = 4 working sets, ramps not counted");
  });
});
[[2026,10,19,"wk 1"],[2026,10,26,"wk 2"]].forEach(function(d){
  onDate(d[0],d[1],d[2],function(){
    STARTS.forEach(function(x){ ok(exOf(x[0],x[1]).rx.indexOf(x[2])>=0,"Baseline "+d[3]+": "+x[1]+" shows "+x[2]); });
    ok(/First working set RPE 8\+ → drop 10%\. RPE 5 → add 5–10 lb\./.test(mesoPhase3().rpe),"Baseline "+d[3]+": calibration line in the phase cue");
  });
});
[[2026,11,2,"Volume wk 3"],[2026,12,7,"Deload wk 8"]].forEach(function(d){
  onDate(d[0],d[1],d[2],function(){
    var txt=M3DAYS.map(function(day){ return exList(day).map(function(e){return e.rx||"";}).join(" | "); }).join(" | ");
    ok(txt.indexOf("Start ")<0,d[3]+": no Start hints — Last time takes over");
    ok(!/First working set/.test(mesoPhase3().rpe),d[3]+": no calibration line");
  });
});
onDate(2026,10,19,function(){
  ok(!/Start/.test(exOf("meso03Mon","Pallof").rx+exOf("meso03Sat","Face Pull").rx+exOf("meso03Mon","Band Pull-Aparts").rx),"no Start hint where none was given");
});
[[2026,10,19,"wk 1"],[2026,10,26,"wk 2"]].forEach(function(d){ onDate(d[0],d[1],d[2],function(){
  ok(hrText("meso03Sat",8).indexOf("First working set above 7/10 → drop 10%.")>=0,"Baseline "+d[3]+": Saturday's calibration line, fitted to the cap");
  ok(!/RPE 8\+/.test(hrText("meso03Sat",8)),"...and not the weekday RPE 8+ line");
  ok(hrText("meso03Mon",8).indexOf("First working set RPE 8+ → drop 10%.")>=0,"...while Monday's HR box carries the weekday line");
});});
[[2026,11,2,"Volume wk 3"],[2026,12,7,"Deload wk 8"]].forEach(function(d){ onDate(d[0],d[1],d[2],function(){
  ok(!/First working set/.test(hrText("meso03Sat",8)+hrText("meso03Wed",8)),d[3]+": no calibration line on Saturday or weekdays");
});});
eq(MESO03_LOADING_RULE,"Main lifts: every working set at the top of the rep range → add 5 lb next time (Rack Pull 10 lb); otherwise hold. Accessories: same test → add 5 lb (2.5 lb under 20 lb). Saturday: every set done and session RPE 7 or under → add 5 lb (Leg Press 10 lb). Any symptom on a lift, or the Deload week → hold. Set 1's hint does the math. Single-arm: right side sets the load; left matches.","progression rule text: rep range, not RPE, on the main lifts");
ok(SRC.indexOf("<b>Loading:</b> ${loadingRuleFor(day)}")>=0,"...shown in the Scoring box on plan days, every week");
eq(loadingRuleFor("meso03Mon"),MESO03_LOADING_RULE,"...Meso 3's rule on Meso 3's days");

section("Meso 3 — week-3 tags gone; the recovery line stays");
[[2026,10,19,"wk 1"],[2026,11,2,"wk 3"],[2026,11,9,"wk 4"],[2026,12,7,"wk 8"]].forEach(function(d){ onDate(d[0],d[1],d[2],function(){
  var all=["meso03Mon","meso03Wed","meso03Fri","meso03Sat"].map(exList).reduce(function(a,b){return a.concat(b);},[]);
  ok(all.every(function(e){return !/Week 3/.test(e.rx||"")&&e.w3===undefined;}),d[3]+": no week-3 targets or hint loads");
  eq(all.filter(function(e){return e.note;}).map(function(e){return e.key+": "+e.note;}).join(" | "),
     "Safety Bar Squat: Hold last week's load if recovery is red or sleep <5.5 h. | Leg Press: Hold last week's load if recovery is red or sleep <5.5 h.",
     d[3]+": the recovery line is a standing note on Safety Bar Squat and Leg Press, and nothing else carries one");
});});
ok(SRC.indexOf("MESO03_WK3")<0&&SRC.indexOf("wk3Tag")<0&&SRC.indexOf("meso03LoadingText")<0,"no week-3 rule, tag or Scoring-box swap left in the source");

section("Meso 3 Saturday — scored like a lift day");
/* Rule text on the RKD tab isn't in a loaded region, so guard its wording at the source. */
ok(SRC.indexOf("Sat is reference only")<0&&SRC.indexOf("cardio Sat<")<0,"RKD tab no longer says every Saturday is unscored cardio");
ok(SRC.indexOf("The Sat Conditioning Sub is reference only, no medal.")>=0,"...it names the Conditioning Sub as the unscored one");
ok(LIFT_DAYS.indexOf("meso03Sat")>=0,"meso03Sat is medal-eligible");
ok(LIFT_DAYS.indexOf("sat")<0,"...the shared Sat Conditioning Sub still is not");
DAY="meso03Sat"; eq(curModel(),"strength","meso03Sat scores on the strength curve");
DAY="sat";       eq(curModel(),"cardio","...while the shared Sat keeps the cardio ramp");
DAY="meso02Wed";
["meso03Mon","meso03Wed","meso03Fri"].forEach(function(d){ ok(LIFT_DAYS.indexOf(d)>=0,d+" is medal-eligible"); });

section("blockOf — stamped identity vs re-derivation");
eq(blockOf({block:"meso02",blockLabel:"Meso 2",blockWeek:4,date:"2026-07-08T18:00:00Z"}).week,4,
   "a stamped log trusts its stamp over its date");
eq(blockOf({date:"2026-08-26T18:00:00Z"}).id,"meso01",
   "a pre-fix log with no stamp re-derives from its date");
eq(blockOf({date:"2026-08-26T18:00:00Z"}).week,2,
   "...and lands in the right week, not the frozen week 8");

section("Scoring curves");
eq(PTS.strength.join(),"1,2,4,3,1.5,0.8","strength curve is the inverted-U");
eq(PTS.cardio.join(),"0,1,2,3,4,5","cardio curve is the straight ramp");
ok(PTS.summit[4]>PTS.cardio[4],"summit boosts Z4 above cardio");
ok(PTS.strength[2]===Math.max.apply(null,PTS.strength),"strength peaks at Z2");
ok(PTS.strength[5]<PTS.strength[1],"strength penalises Z5 below Z1");
eq(scoreZones([0,0,30,0,0,0],"strength"),120,"30 min all-Z2 on strength = 120");
eq(scoreZones([0,0,30,0,0,0],"cardio"),60,"...and only 60 on the cardio ramp");

section("Medal tiers");
eq(medalFor(105,105).t,"GOLD","exactly on target -> gold");
eq(medalFor(100,105).t,"GOLD","4.8% under -> still gold");
eq(medalFor(99,105).t,"SILVER","5.7% under -> silver");
eq(medalFor(95,105).t,"SILVER","9.5% under -> silver");
eq(medalFor(93,105).t,"BRONZE","11.4% under -> bronze");
eq(medalFor(80,105).t,"OFF TARGET","far off -> OFF TARGET, not null");
eq(medalFor(105,0),null,"no target -> no medal");

section("Tue/Thu zone-2 medal (%-time-in-Z2 vs a 100 target)");
eq(pctZ2([0,0,30,0,0,0]),100,"all time in Z2 -> 100%");
eq(pctZ2([0,2,28,0,0,0]),93,"28 of 30 min in Z2 -> 93%");
eq(pctZ2([0,0,0,0,0,0]),0,"no time logged -> 0, no divide-by-zero");
eq(zone2MedalFor([0,0,30,0,0,0]).t,"GOLD","fully compliant session -> gold");
eq(zone2MedalFor([0,2,28,0,0,0]).t,"SILVER","93% in Z2 -> silver");
eq(zone2MedalFor([0,10,20,0,0,0]).t,"OFF TARGET","67% in Z2 -> off target");

section("Meso 3 Tuesday — Zone 2 stations");
/* The real lastFor (lastFor itself stays stubbed for everything else), the live medal-limits card,
   and the default-day pick, which is inline init code wrapped as a function of the date. */
loadRegions(region("function lastFor(key,logs){","function rpeNoteSaveHtml(){").replace("function lastFor(","function sourceLastFor("),
  region("function complianceRows(dayType,deload){","function updateCompliance(){"),
  "function defaultDayFor(now){\n"+region("const mesoDefaultDay=","if(mesoDefaultDay)")+"\nreturn mesoDefaultDay; }");
var TUE_DATES={1:[2026,10,20],2:[2026,10,27],3:[2026,11,3],4:[2026,11,10],5:[2026,11,17],6:[2026,11,24],7:[2026,12,1],8:[2026,12,8],9:[2026,12,15],10:[2026,12,22]};
var TUE_CARDS={
  2:["Assault bike (legs drive, hands light)","Rocket lunge","Squat with overhead reach (bodyweight, arms straight)","Side lunge","Step-ups"],
  3:["Stair climber","Reverse lunge","Sumo squat","Lateral shuffle","Dead bug"],
  4:["Upright bike","Curtsy lunge","Glute-bridge march","Carioca","Light suitcase carry (switch sides each round)"],
  5:["Treadmill push 0.8 mph","Walking lunge","Light KB deadlift (arms straight)","High-knee march","Bird dog"],
  6:["Assault bike (legs drive, hands light)","Skater lunge","Squat with overhead reach (bodyweight, arms straight)","Box step-ups","Pallof walkout"],
  7:["Incline walk 10–12%","Split-squat pulses","Bodyweight good morning","Low line hops","Light farmer carry"],
  8:["Upright bike","Reverse lunge","Dead bug"]};
TUE_CARDS[1]=TUE_CARDS[2]; /* week 1 had no card: it falls back to week 2's */
TUE_CARDS[9]=TUE_CARDS[7]; TUE_CARDS[10]=TUE_CARDS[8]; /* the extension repeats weeks 7–8 */
var stationsOf=function(s){ return s.blocks.slice(1).map(function(b){return b.ex[0];}); };
var EXCL_SENTENCE="No rower, SkiErg, battle ropes, wall balls, ball slams, forearm planks or hand-loaded crawls (elbows).";
Object.keys(TUE_DATES).forEach(function(wk){
  var d=TUE_DATES[wk];
  onDate(d[0],d[1],d[2],function(){
    eq(meso03Week(),+wk,"Tue "+d[1]+"/"+d[2]+" is Meso 3 week "+wk);
    var s=realSession(8,"meso03Tue"), st=stationsOf(s);
    eq(st.map(function(e){return e.n;}).join(" | "),TUE_CARDS[wk].join(" | "),"week "+wk+": the right card, in order"+(wk==="1"?" (week 2's)":wk==="8"||wk==="10"?" (Deload, 3 stations)":wk==="9"?" (week 7's)":""));
    eq(s.type,"stations","...typed as stations");
    eq(s.blocks[0].t+" "+s.blocks[0].mins,"Warm-up 5","...after a 5-min warm-up");
    ok(st.every(function(e){return e.key==="Conditioning Station"&&e.sets===1&&e.rUnit==="rds";}),"...one shared key, one row per station, logged as rounds");
    ok(st.every(function(e){return /^8 × 20 s work \/ 10 s rest · 1 min to switch/.test(e.rx);}),"...each 20/10 × 8 with a minute to switch");
    ok(st.every(function(e){return /^Hotel: \S/.test(e.note||"");}),"...each with a hotel swap");
    ok(s.blocks.slice(1).every(function(b){return b.bells===0&&b.mins===5;}),"...no block bells on stations; the one-play stations run times them");
    var txt=[s.name,s.info.replace(EXCL_SENTENCE,"")].concat(exList("meso03Tue").map(function(e){return e.n+" "+(e.rx||"")+" "+(e.note||"");})).join(" | ");
    ok(!EXCLUDED.test(txt),"week "+wk+": no back squat, goblet, overhead pressing or rower/SkiErg");
    ok(!/battle rope|wall ball|slam|forearm plank|crawl/i.test(txt),"...and none of the elbow exclusions");
    eq(meso03Deload(),wk==="8"||wk==="10","...Deload only in weeks 8 and 10");
  });
});
eq(MESO03_TUE_INFO,"Steady effort, not all-out: HR in Z2 (60s %HRR, about 130–143 bpm), peak low Z3 (low 70s %HRR). "+EXCL_SENTENCE+" Carries light.","info line as written, exclusions after the HR line");
ok(SRC.indexOf("MESO03_TUE_FORMAT+\" \"+s.info")>=0,"...and the Rules box shows it");

section("Meso 3 Tuesday — one-play stations run");
var sc5=onDate(2026,10,27,function(){ return stationScript(realSession(8,"meso03Tue").blocks); });
var sc3=onDate(2026,12,8,function(){ return stationScript(realSession(8,"meso03Tue").blocks); });
eq(sc5.stations.length+" "+sc5.total,"5 1690","5 stations: 5:00 warm-up + 5 × 3:50 + 4 × 1:00 = 28:10");
eq(sc3.stations.length+" "+sc3.total,"3 1110","Deload: 3 stations, 18:30");
eq(sc5.stations.map(function(x){return x.bi;}).join(),"1,2,3,4,5","...stations are blocks 1–5, the warm-up block 0");
eq(sc5.segs[0].kind+" "+sc5.segs[0].secs+" "+sc5.warmName,"warm 300 Easy bike","starts with the 5:00 warm-up");
eq(sc5.segs.slice(1,16).map(function(g){return g.kind[0];}).join(""),"wrwrwrwrwrwrwrw","station 1: 8 work, 7 rest — no rest after round 8");
ok(sc5.segs.every(function(g,i){return g.kind!=="switch"||sc5.segs[i-1].kind==="work";}),"every switch follows a work phase directly");
eq(sc5.segs.filter(function(g){return g.kind==="switch";}).length,4,"a switch between each pair of stations, none at the end");
eq(sc5.segs[sc5.segs.length-1].kind+" "+sc5.segs[sc5.segs.length-1].round,"work 8","the run ends on the last station's round 8");
var at=function(el){ var p=stationAt(sc5,el); return p.seg?p.seg.kind+" "+p.seg.si+" "+p.seg.round+" "+Math.round(p.left):"done"; };
eq(at(0),"warm 0 0 300","0:00 → warm-up, 5:00 left");
eq(at(300),"work 0 1 20","5:00 → station 1 round 1");
eq(at(320),"rest 0 1 10","5:20 → rest");
eq(at(529),"work 0 8 1","8:49 → round 8, 1 s left");
eq(at(530),"switch 1 0 60","8:50 → switch to station 2");
eq(at(590),"work 1 1 20","9:50 → station 2 round 1");
eq(at(1689),"work 4 8 1","last second → station 5 round 8");
eq(at(1690),"done","28:10 → done");
/* The line under the dots names the next exercise, never the next round (2026-12-30). */
eq(stNextText(sc5,0),"Next: "+sc5.stations[0].n,"warm-up → names station 1");
eq(stNextText(sc5,1),"Next: "+sc5.stations[1].n,"work → the next station, not the rest");
eq(stNextText(sc5,2),"Next: "+sc5.stations[1].n,"rest → the next station, not the round");
eq(stNextText(sc5,15),"Next: "+sc5.stations[1].n,"round 8 → the next station");
eq(stNextText(sc5,16),"Next: "+sc5.stations[2].n,"switch to station 2 → names station 3 (station 2 is already on the card)");
ok(sc5.segs.every(function(g,i){ return !/round|work|rest|switch/.test(stNextText(sc5,i)); }),"...no phase or round wording left on any phase");
eq(stNextText(sc5,sc5.segs.length-1),"Last station","Tuesday's last station → Last station");
eq(sc5.after,"","...nothing follows Tuesday's stations");
/* Round dots (2026-12-30): filled = finished or working now, open ring = the round coming up. */
var dots=function(el){ var p=stationAt(sc5,el); return stDotClasses(sc5,p.seg,stRoundsDone(sc5,p.seg.si,el,[])).map(function(k){return k==="d"?"●":k==="d n"?"◉":k==="n"?"○":"·";}).join(""); };
eq(dots(300),"◉·······","round 1 working → its dot filled");
eq(dots(320),"●○······","rest after round 1 → round 1 filled, round 2 an open ring");
eq(dots(330),"●◉······","round 2 starts → it fills");
eq(dots(529),"●●●●●●●◉","round 8 working → all filled");
eq(dots(530),"○·······","switch → the next station's round 1 is the open ring");
eq(stDotClasses(sc5,stationAt(sc5,325).seg,0).join(","),",n,,,,,,","a skipped round 1 stays empty; round 2 still the ring");
/* The clock: start, minus paused time, plus skips. */
eq(stElapsed({start:1000,paused:0,pausedAt:null,skip:0},61000),60,"elapsed off the wall clock");
eq(stElapsed({start:1000,paused:10000,pausedAt:null,skip:0},61000),50,"...less time paused");
eq(stElapsed({start:1000,paused:0,pausedAt:51000,skip:0},91000),50,"...frozen while paused");
eq(stElapsed({start:1000,paused:0,pausedAt:null,skip:12},61000),72,"...plus skipped seconds");
/* Rounds: work phases that ran to the end. */
eq(stRoundsDone(sc5,0,529,[]),7,"7 rounds done with round 8 under way");
eq(stRoundsDone(sc5,0,530,[]),8,"8 once it ends");
eq(stStationOver(sc5,0,529)+" "+stStationOver(sc5,0,530),"false true","the station is over when round 8 ends");
var st={start:0,paused:0,pausedAt:null,skip:0,skipped:[]};
stSkipAt(sc5,st,305*1000);
eq(st.skip+" "+at(stElapsed(st,305*1000)),"15 rest 0 1 10","Skip mid-work jumps to the start of the rest");
eq(stRoundsDone(sc5,0,350,st.skipped),1,"...and the skipped round doesn't count");
stSkipAt(sc5,st,305*1000);
eq(st.skipped.length+" "+at(stElapsed(st,305*1000)),"1 work 0 2 20","Skip in a rest jumps to the next round, nothing more marked skipped");
var st2={start:0,paused:0,pausedAt:null,skip:0,skipped:[]};
stSkipAt(sc5,st2,10*1000);
eq(at(stElapsed(st2,10*1000)),"work 0 1 20","Skip in the warm-up starts station 1");
/* Filling rounds: into the empty box, never over a typed one; off the page, into the buffer. */
resetState(); DAY="meso03Tue"; TODAY="2026-10-27";
stRun={filled:[],skipped:[],done:false};
DOM.r_1_0_0={id:"r_1_0_0",value:"6"}; DOM.r_2_0_0={id:"r_2_0_0",value:""};
stFill(sc5,0,1690); stFill(sc5,1,1690);
eq(DOM.r_1_0_0.value+" "+DOM.r_2_0_0.value,"6 8","a typed rounds number stays; an empty box gets the count");
eq(stRun.filled.join(),"0,1","...and each station is filled once");
stFill(sc5,4,600);
ok(DOM.r_5_0_0===undefined&&stRun.filled.indexOf(4)>=0,"a station with no rounds done gets nothing written");
sessionDraft={key:draftKey(),day:"meso03Tue",fields:{},rpe:0,strain:"",note:"",activity:null};
stFill(sc5,2,1690);
eq(sessionDraft.fields.r_3_0_0,"8","off the Session page the count goes into the draft buffer");
/* The draft carries the clock, and adopting it offers Resume run. */
resetState(); DAY="meso03Tue"; TODAY="2026-10-27";
stRun={start:5000,paused:2000,pausedAt:null,skip:15,skipped:[1],filled:[0],done:false};
sessionDraft={key:draftKey(),day:"meso03Tue",fields:{},rpe:0,strain:"",note:"",activity:null};
persistDraft();
var stRec=JSON.parse(LS["dtp-draft_2026-10-27_meso03Tue"]||"null");
ok(!!stRec,"a run under way is saved even with nothing typed");
eq(JSON.stringify(stRec&&stRec.stations),'{"start":5000,"paused":2000,"pausedAt":null,"skip":15,"skipped":[1],"filled":[0]}',"...with its start, paused time, skips and filled stations");
stRun=null; stPending=null;
applyDraft(stRec,"dtp-draft_2026-10-27_meso03Tue",false);
eq(stPending&&stPending.start,5000,"adopting the draft holds the run for Resume run");
applyDraft({day:"meso03Wed",fields:{}},"dtp-draft_2026-10-27_meso03Wed",false);
eq(stPending,null,"...another day's draft has none");
stRun={start:1,paused:0,pausedAt:null,skip:0,skipped:[],filled:[],done:true};
persistDraft();
eq(JSON.parse(LS["dtp-draft_2026-10-27_meso03Tue"]||"{}").stations,undefined,"a finished run isn't saved");
DAY="meso03Wed"; stRun=null; stPending={start:1,paused:0,pausedAt:null,skip:0,skipped:[],filled:[]};
sessionDraft={key:draftKey(),day:"meso03Wed",fields:{"w_1_0_0":"135"},rpe:0,strain:"",note:"",activity:null};
persistDraft();
eq(JSON.parse(LS["dtp-draft_2026-10-27_meso03Wed"]).stations,undefined,"...and only Tuesday's draft carries one");
/* A saved run whose clock is already past its end (the app was closed until after it would have
   finished): Resume never fills it on its own; the page asks. */
resetState(); DAY="meso03Tue"; TODAY="2026-10-27";
var keepFocusSession=focusSession, tueBlocks=onDate(2026,10,27,function(){ return realSession(8,"meso03Tue").blocks; });
focusSession=function(){ return {blocks:tueBlocks}; };
var stBoxes=function(){ return [1,2,3,4,5].map(function(b){ return DOM["r_"+b+"_0_0"].value; }).join(); };
var stEndedSetup=function(){
  [1,2,3,4,5].forEach(function(b){ DOM["r_"+b+"_0_0"]={id:"r_"+b+"_0_0",value:""}; });
  DOM.r_1_0_0.value="6";                                     /* typed by hand */
  /* station 3's round 1 (a work phase) was skipped before the app closed */
  var sk=sc5.segs.findIndex(function(g){ return g.kind==="work"&&g.si===2&&g.round===1; });
  stRun=null; stPending={start:Date.now()-3*3600e3,paused:0,pausedAt:null,skip:0,skipped:[sk],filled:[]};
};
stEndedSetup();
ok(stEnded(stPending),"a run 3 h old is past its end");
var endedCard=stWrapHtml();
ok(endedCard.indexOf("This run ended while the app was closed")>=0,"the page says the run ended while the app was closed");
ok(endedCard.indexOf("Fill unfinished stations (8 rounds)")>=0&&endedCard.indexOf("Leave as is")>=0,"...and offers Fill unfinished stations (8 rounds) / Leave as is");
ok(endedCard.indexOf("Resume run")<0,"...not Resume run");
stResume();
eq(stBoxes(),"6,,,,","Resume on an ended run fills nothing");
ok(stRun===null&&!!stPending,"...starts nothing, and the question stays");
stFillEnded();
eq(stBoxes(),"6,8,7,8,8","Fill: every empty box gets its rounds (a skipped round doesn't count); a typed number stays");
ok(stPending===null&&stRun&&stRun.done,"...and the run is closed out");
ok(stWrapHtml().indexOf("This run ended")<0,"...so the question isn't asked again");
stEndedSetup();
stLeaveEnded();
eq(stBoxes(),"6,,,,","Leave as is: nothing is filled");
ok(stPending===null&&stRun===null,"...and the run is dropped");
stRun=null; stPending={start:Date.now()-60e3,paused:0,pausedAt:null,skip:0,skipped:[],filled:[]};
ok(!stEnded(stPending),"a run still under way is not ended");
ok(stWrapHtml().indexOf("Resume run")>=0&&stWrapHtml().indexOf("This run ended")<0,"...and still offers Resume run");
stFillEnded(); stLeaveEnded();
ok(!!stPending,"...Fill / Leave do nothing to a run that hasn't ended");
stPending={start:Date.now()-3*3600e3,paused:0,pausedAt:Date.now()-3*3600e3+60e3,skip:0,skipped:[],filled:[]};
ok(!stEnded(stPending),"a run paused before its end is not ended, however long ago");
/* The same card when a backgrounded tab (run still live in memory) comes back over 10 min past
   the end; under that, the run finishes on its own as before. */
["syncNav","releaseAwake","keepAwake","flashAlert","say","bell","chime","stPaint","stCue","clearInterval"].forEach(function(f){ if(typeof this[f]!=="function") this[f]=function(){}; },this);
if(typeof focusIdx==="undefined") focusIdx=null;
if(typeof run==="undefined") run=null;
var keepPaint=stPaint; stPaint=function(){};
var stLiveAt=function(secsPastEnd){
  stEndedSetup();
  stRun=Object.assign(stPending,{start:Date.now()-(sc5.total+secsPastEnd)*1000,done:false,lastI:-1,warnedI:-1,armEnd:false,awake:false,int:null});
  stPending=null;
};
stLiveAt(11*60); stTick();
eq(stBoxes(),"6,,,,","back 11 min after the end: nothing filled on its own");
ok(stRun===null&&!!stPending&&stEnded(stPending),"...the run waits on the ended card");
ok(stWrapHtml().indexOf("This run ended while the app was closed")>=0,"...which says so");
stFillEnded();
eq(stBoxes(),"6,8,7,8,8","...and Fill still fills from there");
stLiveAt(11*60); stTick(); stLeaveEnded();
eq(stBoxes(),"6,,,,","...or Leave as is leaves it");
stLiveAt(9*60); stTick();
eq(stBoxes(),"6,8,7,8,8","back 9 min after the end: it finishes on its own, as before");
ok(stRun&&stRun.done&&stRun.natural&&stPending===null,"...as a natural finish, no card");
stLiveAt(10*60-1); stTick();
ok(stRun&&stRun.done&&stPending===null,"just under 10 min: still finishes normally (the card is for more than 10)");
stPaint=keepPaint;
focusSession=keepFocusSession;
stRun=null; stPending=null; resetState();
ok(SRC.indexOf("function onDayChange(){ closeFocus(); flushDraft(); stopBlock(); stHalt(); render(); }")>=0,"a day change saves the run first, then stops it");
ok(SRC.indexOf("resetCurDraft(); draftHold=true; stClear();")>=0,"Finish clears the run");
ok(SRC.indexOf("focusIdx!=null||!!run||ivtRunning||stRunning()")>=0,"the tab bar hides while the run counts down, and comes back on Pause");
ok(/Press Play once/.test(MESO03_TUE_FORMAT)&&!/Load the 20\/10/.test(MESO03_TUE_FORMAT),"the Rules text describes one Play, not loading the interval timer");
/* Medal tiers at each boundary. */
var tm=function(total,z3,hi,dl){ return tueMedalFor([total-z3-hi,0,0,z3,hi,0],dl).t; };
eq(tm(25,5,0),"GOLD","25 min, Z3 5, no Z4/Z5 -> Gold");
eq(tm(24.9,5,0),"SILVER","24.9 min -> Silver");
eq(tm(25,5.1,0),"SILVER","Z3 5.1 -> Silver");
eq(tm(25,5,0.1),"SILVER","any Z4/Z5 -> not Gold");
eq(tm(20,8,1),"SILVER","20 min, Z3 8, Z4+Z5 1 -> Silver");
eq(tm(19.9,8,1),"BRONZE","19.9 min -> Bronze");
eq(tm(25,8.1,0),"BRONZE","Z3 8.1 -> Bronze");
eq(tm(25,0,1.1),"BRONZE","Z4+Z5 1.1 -> Bronze");
eq(tm(15,15,0),"BRONZE","15 min, all Z3 -> still Bronze (no other limit)");
eq(tm(14.9,0,0),"Partial","14.9 min -> Partial, not OFF TARGET");
eq(tueMedalFor([0,0,0,0,0,0]).t,"Partial","nothing logged -> Partial");
eq(tueMedalFor([0,0,0,0,12,13]).t,"BRONZE","Z4+Z5 counts in total time: 25 min all hot -> Bronze");
eq(tueMedalFor([0,0,24.96,0,0,0]).t,"GOLD","minutes round to 0.1 first, as Finish stamps them");
eq(tm(15,5,0,true),"GOLD","Deload: 15 min, Z3 5, no Z4/Z5 -> Gold");
eq(tm(14.9,5,0,true),"SILVER","Deload: 14.9 min -> Silver");
eq(tm(15,5,0.1,true),"SILVER","Deload: any Z4/Z5 -> not Gold");
eq(tm(12,8,1,true),"SILVER","Deload: 12 min, Z3 8, Z4+Z5 1 -> Silver");
eq(tm(11.9,8,1,true),"BRONZE","Deload: 11.9 min -> Bronze");
eq(tm(15,8.1,0,true),"BRONZE","Deload: Z3 8.1 -> Bronze");
eq(tm(9,0,0,true),"BRONZE","Deload: 9 min -> Bronze");
eq(tm(8.9,0,0,true),"Partial","Deload: 8.9 min -> Partial");
eq(tueTierText(false),"Gold ≥25 min, Z3 ≤5, no Z4/Z5 · Silver ≥20 min, Z3 ≤8, Z4+Z5 ≤1 · Bronze ≥15 min · below that, Partial.","the scoring text is built from the tiers");
eq(tueTierText(true),"Gold ≥15 min, Z3 ≤5, no Z4/Z5 · Silver ≥12 min, Z3 ≤8, Z4+Z5 ≤1 · Bronze ≥9 min · below that, Partial.","...Deload too");
/* Finish stamps it; the Deload tiers follow the calendar. */
onDate(2026,11,10,function(){
  eq(finishMedal("meso03Tue","stations",[],60,[1,4,19,4,0,0]).medal,"GOLD","Finish, week 4: 28 min, Z3 4, no Z4/Z5 -> Gold");
  eq(finishMedal("meso03Tue","stations",[],60,[0,2,14,1,0,0]).medal,"BRONZE","Finish, week 4: 17 min -> Bronze");
  eq(finishMedal("meso03Tue","stations",[],null,null).medal,null,"no strap, no manual entry -> no medal");
  eq(finishMedal("meso03Tue","stations",[],60,[1,4,19,4,0,0]).plan,undefined,"...and no plan count");
});
onDate(2026,12,8,function(){
  eq(finishMedal("meso03Tue","stations",[],40,[1,2,13,1,0,0]).medal,"GOLD","Finish, Deload: 17 min -> Gold");
});
ok(SRC.indexOf('target:medal==null||plan||s.type==="stations"?null:')>=0,"stamped with no target, like plan days");
/* The live card shows the same limits. */
live.zoneSecs=[60,240,1140,240,0,0];
eq(complianceRows("stations",false).map(function(r){return r.cls;}).join(),"ok,ok,ok","card: 28 min, Z3 4, no Z4/Z5 -> all green");
live.zoneSecs=[0,0,1200,420,30,0];
eq(complianceRows("stations",false).map(function(r){return r.cls;}).join(),"ok,warn,warn","card: Z3 7, Z4 0.5 -> amber (Silver limits)");
live.zoneSecs=[0,0,600,540,90,0];
eq(complianceRows("stations",false).map(function(r){return r.cls;}).join(),"warn,bad,bad","card: 20.5 min, Z3 9, Z4 1.5 -> under Gold, past Silver");
live.zoneSecs=[0,0,900,0,0,0];
eq(complianceRows("stations",true)[0].cls,"ok","card, Deload: 15 min is Gold time");
eq(complianceRows("stations",true)[0].r,"Gold ≥15 · Silver ≥12 · Bronze ≥9 min","...and says so");
eq(complianceRows("zone2").length,5,"the shared Tue/Thu card is unchanged");
live.zoneSecs=[0,0,0,0,0,0];
/* Conditioning stations are not lifts: no PR, no Last time, no hints. */
ok(!("Conditioning Station" in PR_KEYS),"Conditioning Station is not PR-tracked");
ok(EXTRA_EXERCISES.indexOf("Conditioning Station")<0,"...and not an EXTRA_EXERCISES entry (those get PR keys)");
var stLogs=[{entries:[{key:"Conditioning Station",name:"Upright bike",sets:[{w:"",r:"8"}]},
                      {key:"Conditioning Station",name:"Curtsy lunge",sets:[{w:"10",r:"8"}]},
                      {key:"Rack Pull",name:"Rack Pull",sets:[{w:"225",r:"5"}]}]}];
eq((prGrid(stLogs).match(/class="pr"/g)||[]).length,1,"stations add no PR tiles");
ok(!/Conditioning Station|Upright bike|Curtsy lunge/.test(prGrid(stLogs)),"...and never appear in the grid");
/* Copy summary's PR flag is gated on PR_KEYS by its caller, not inside priorBestValue(). */
ok(SRC.indexOf("let best=e.key in PR_KEYS?priorBestValue(logs,idx,e.key):null;")>=0,"...nor a PR flag in Copy summary");
eq(sourceLastFor("Conditioning Station",stLogs),null,"no Last time for the shared key (it would be another station's)");
eq(sourceLastFor("Rack Pull",stLogs)[0].w,"225","...while a real lift still gets one");
LOGS=[{entries:[{key:"Conditioning Station",sets:[{w:"",r:"8"}],note:"bike was busy"}]}];
eq(lastNoteFor("Conditioning Station"),"","...and no last note");
LOGS=[];
ok(SRC.indexOf("function lastSymptomsFor(key){\n  if(!key||NO_LAST_TIME.includes(key)) return [];")>=0,"...and no last-session symptoms");
eq(PASTE_WORKOUT_KEYS["Conditioning Station"],"Conditioning Station","Paste Workout knows Conditioning Station");
ok(!parsePastedWorkout("RKD-WORKOUT\nDATE: 2026-11-10\nConditioning Station | 1x8 | Upright bike\nEND-WORKOUT").error,"...and accepts it");
eq(histDayDate({date:new Date(2026,10,10,9).toISOString()}).slice(0,3),"Tue","history labels it Tue (from its date)");
ok(/Zone 2 stations/.test(hrText("meso03Tue",8)),"HR target box covers it");
/* Other blocks' Tuesdays, and Thursday, are unchanged. */
[[2026,9,22,"Meso 2"],[2026,12,29,"after Meso 3"],[2026,11,12,"Meso 3 Thursday"]].forEach(function(c){
  onDate(c[0],c[1],c[2],function(){
    var day=c[3].indexOf("Thursday")>=0?"thu":"tue", s=realSession(8,day);
    eq(s.name+" | "+s.type+" | "+s.blocks.length+" | "+s.blocks[0].t,"ZONE 2 — Optional | zone2 | 1 | Zone 2 · straight",c[3]+": "+day+" is still the straight Zone 2");
    eq(finishMedal(day,"zone2",[],50,[0,2,28,0,0,0]).medal,"SILVER","...still medalled on % time in Z2");
  });
});
onDate(2026,9,22,function(){ eq(defaultDayFor(new Date()),undefined,"Meso 2 Tuesday opens on the shared tue"); });
onDate(2026,12,29,function(){ eq(defaultDayFor(new Date()),"meso04Tue","after Meso 3, Tuesday opens on Meso 4's stations"); });
onDate(2027,3,2,function(){ eq(defaultDayFor(new Date()),null,"after Meso 4, Tuesday opens on the shared tue"); });
onDate(2026,12,15,function(){ eq(defaultDayFor(new Date()),"meso03Tue","week 9 Tuesday still opens on the stations"); });
onDate(2026,11,10,function(){ eq(defaultDayFor(new Date()),"meso03Tue","Meso 3 Tuesday opens on the stations"); });
onDate(2026,11,12,function(){
  /* Meso 3's Thursday has its own template since 2026-11-25 (next section); the shared thu kept
     its rule text for history and outside the window. */
  ok(thuRuleText().indexOf(MESO03_THU_RECOVERY)===0,"shared thu in the Meso 3 window: still WHOOP-recovery gated");
});

section("Meso 3 Thursday — Zone 2 + mobility");
var THU_ROUTINES={
  A:["90/90 Hip Switches","Half-Kneeling Hip Flexor Stretch","Lunge with T-Spine Reach","Standing Cat-Cow","Open Books","Child's Pose Side Reach","Supported Deep Squat Hold"],
  B:["Knee-to-Wall Ankle Rocks","Wall Calf Stretch","Supine Hamstring Floss","Half-Kneeling Adductor Rock-Back","Cossack Squat","Supported Deep Squat Pry"],
  C:["Foam Roller T-Spine Extension","Half-Kneeling T-Spine Rotation","Wall Scap Push-Up","Straight-Arm Low Doorway Pec Stretch","Standing Lat Stretch on Rack","Foam Roller Snow Angels"]};
var THU_SETS={A:"2,2,2,1,2,1,2",B:"2,1,2,2,2,2",C:"1,2,2,2,2,1"};
var THU_SEC={A:"Half-Kneeling Hip Flexor Stretch,Child's Pose Side Reach,Supported Deep Squat Hold",B:"Wall Calf Stretch,Supported Deep Squat Pry",C:"Straight-Arm Low Doorway Pec Stretch,Standing Lat Stretch on Rack"};
var THU_DATES={1:[2026,10,22,"A"],2:[2026,10,29,"B"],3:[2026,11,5,"C"],4:[2026,11,12,"A"],5:[2026,11,19,"B"],6:[2026,11,26,"C"],7:[2026,12,3,"A"],8:[2026,12,10,"B"],9:[2026,12,17,"A"],10:[2026,12,24,"B"]};
var mobOf=function(s){ return s.blocks.slice(1).map(function(b){return b.ex[0];}); };
thuPick={cardio:"green",routine:null};
Object.keys(THU_DATES).forEach(function(wk){
  var d=THU_DATES[wk], r=d[3];
  onDate(d[0],d[1],d[2],function(){
    eq(meso03Week(),+wk,"Thu "+d[1]+"/"+d[2]+" is Meso 3 week "+wk);
    var s=realSession(8,"meso03Thu"), mob=mobOf(s);
    eq(s.routine+" | "+s.type+" | "+s.name,r+" | mobility | ZONE 2 + MOBILITY — "+r+": "+MESO03_THU_ROUTINES[r].t,"week "+wk+": routine "+r);
    eq(mob.map(function(e){return e.n;}).join(" | "),THU_ROUTINES[r].join(" | "),"...its movements, in order");
    eq(defaultDayFor(new Date()),"meso03Thu","...and Thursday opens on it");
    var txt=[s.name].concat(exList("meso03Thu").map(function(e){return e.n+" "+(e.rx||"")+" "+(e.note||"");})).join(" | ");
    ok(!EXCLUDED.test(txt.replace("no rower/SkiErg","")),"week "+wk+": no back squat, goblet, overhead pressing or rower/SkiErg");
    ok(!/quadruped|hand down|on hands|push the floor|frog|elbows on/i.test(txt),"...and no hand- or elbow-loaded positions");
  });
});
onDate(2026,11,26,function(){
  ["A","B","C"].forEach(function(r){
    thuPick={cardio:"green",routine:r};
    var s=realSession(8,"meso03Thu"), mob=mobOf(s);
    eq(s.routine,r,"swap to "+r+" on the day");
    eq(mob.map(function(e){return e.sets;}).join(),THU_SETS[r],r+": set counts as written");
    eq(mob.filter(function(e){return e.rUnit==="sec";}).map(function(e){return e.n;}).join(),THU_SEC[r],r+": holds log seconds, the rest reps");
    ok(mob.every(function(e){return e.key===e.n&&!(e.key in PR_KEYS)&&/^\d × /.test(e.rx)&&e.note;}),r+": one key per movement, not PR-tracked, each with its rx and cue");
    ok(s.blocks.slice(1).every(function(b){return b.bells===0&&b.ex.length===1;}),r+": one block per movement, no bells (set mode walks them in order)");
  });
  thuPick={cardio:"green",routine:null};
  var g=realSession(8,"meso03Thu").blocks[0];
  eq(g.ex[0].key+" | "+g.mins+" | "+g.ex[0].sets+" | "+g.ex[0].rUnit,"Thursday Zone 2 | 20 | 1 | min","green: one Zone 2 row, 20:00 countdown, logged in minutes");
  ok(/^18–20 min/.test(g.ex[0].rx),"...18–20 min");
  thuPick={cardio:"walk",routine:null};
  var wk=realSession(8,"meso03Thu").blocks[0];
  eq(wk.ex[0].key+" | "+wk.mins+" | "+wk.ex[0].sets+" | "+wk.ex[0].rUnit,"Thursday Walk | 15 | 1 | min","yellow/red: one walk row, 15:00, logged in minutes");
  ok(/no zone target/.test(wk.ex[0].rx),"...no zone target");
  /* A preview of another week shows that week's rotation, not today's swap. */
  thuPick={cardio:"green",routine:"A"}; viewWeeks=1;
  eq(realSession(8,"meso03Thu").routine,"A","previewing week 7 shows its own A");
  viewWeeks=-1;
  eq(realSession(8,"meso03Thu").routine,"B","...week 5 its own B, whatever was swapped today");
  viewWeeks=0; thuPick={cardio:"green",routine:null};
});
ok(SRC.indexOf("<b>Every routine:</b> ${MESO03_THU_ELBOW}")>=0,"the elbow cue shows on every routine");
eq(MESO03_THU_ELBOW,"Keep weight off the elbows; if pinky/ring finger tingles, shorten the range.","...as written");
ok(/green → Zone 2, 18–20 min · yellow\/red → easy 15-min walk/.test(MESO03_THU_RULE),"Thursday rule: the WHOOP pick");
ok(SRC.indexOf('<button class="restbtn" onclick="logRest()">Log full rest day instead</button>`;\n    m.innerHTML=h; curRPE=0; restoreSessionDraft();\n    /* A draft adopted')>=0,"Log full rest day is still there");
/* Medal: plan completion across both halves. Routine A + cardio = 13 sets. */
var thuEntries=function(cardioMin,mobDone,opts){
  opts=opts||{}; var out=[{key:"Thursday Zone 2",sets:[{w:"",r:cardioMin?String(cardioMin):""}]}];
  [2,2,2,1,2,1,2].forEach(function(n,i){
    var sets=[]; for(var j=0;j<n;j++){ sets.push({w:"",r:mobDone>0?"8":""}); mobDone--; }
    var e={key:THU_ROUTINES.A[i],sets:sets}; if(opts.sym&&i===opts.sym.at) e.symptoms=opts.sym.events; out.push(e);
  });
  return out;
};
onDate(2026,11,12,function(){
  var fm=finishMedal("meso03Thu","mobility",thuEntries(19,12),40,[0,1,18,0,0,0]);
  eq(fm.medal,"GOLD","13/13 -> Gold, no progression needed");
  eq(planText(fm.plan),"Sets 13/13","...stamped as a plan count, no progressions line");
  eq(fm.plan.prog,null,"...prog is null, not 0");
  eq(finishMedal("meso03Thu","mobility",thuEntries(19,11),40,null).medal,"BRONZE","12/13 -> Bronze (no Silver, as on Saturday)");
  eq(finishMedal("meso03Thu","mobility",thuEntries(0,11),null,null).medal,"BRONZE","no cardio logged, 11/13 (85%) -> Bronze");
  eq(finishMedal("meso03Thu","mobility",thuEntries(15,9),null,null).medal,"Partial","10/13 -> Partial, not OFF TARGET");
  eq(finishMedal("meso03Thu","mobility",thuEntries(0,0),60,[0,5,20,0,0,0]).medal,null,"nothing logged -> no medal, whatever the strap says");
  eq(finishMedal("meso03Thu","mobility",thuEntries(15,0),null,null).medal,"Partial","walk only, no strap -> still medalled (Partial)");
  eq(finishMedal("meso03Thu","mobility",thuEntries(19,10,{sym:{at:6,events:[{set:1,kind:"tingling",resolved:false}]}}),null,null).medal,"GOLD","tingling on the last movement, stopped -> that movement counts done -> Gold");
  eq(finishMedal("meso03Thu","mobility",thuEntries(19,10,{sym:{at:6,events:[{set:1,kind:"ache",resolved:true}]}}),null,null).medal,"BRONZE","...but not if it went away and the sets weren't done");
  eq(finishMedal("meso03Thu","mobility",thuEntries(30,12),60,[0,0,0,0,30,0]).medal,"GOLD","the zone card never sets the medal");
});
ok(PLAN_CHIP_DAYS.indexOf("meso03Thu")>=0&&PLAN_DAYS.indexOf("meso03Thu")<0,"live plan chip, but no lift-day weight hints, loading rule or time estimate");
ok(SRC.indexOf('if(s.type==="mobility"){ entry.cardio=s.cardio; entry.routine=s.routine; }')>=0,"Finish stamps the cardio pick and routine");
/* The green-day zone card: 15–20 min Z2, ≤5 Z3, zero Z4/Z5. */
var thuCls=function(){ return complianceRows("thuZ2").map(function(r){return r.cls;}).slice(2).join(); };
live.zoneSecs=[60,120,18*60,4*60,0,0]; eq(thuCls(),"ok,ok,ok","18 min Z2, 4 Z3 -> all green");
live.zoneSecs=[0,0,14*60,0,0,0]; eq(thuCls(),"warn,ok,ok","14 min Z2 -> amber");
live.zoneSecs=[0,0,21*60,6*60,60,0]; eq(thuCls(),"bad,bad,bad","21 min Z2, 6 Z3, 1 Z4 -> red");
eq(complianceRows("thuZ2")[2].r,"goal 15–20 min","...and says 15–20");
live.zoneSecs=[0,0,0,0,0,0];
/* Picks survive a killed tab: the rows are positional, so the routine has to come back with them. */
resetState(); DAY="meso03Thu"; TODAY="2026-11-26";
thuPick={cardio:"walk",routine:"A"};
sessionDraft={key:draftKey(),day:"meso03Thu",fields:{"r_0_0_0":"15","r_1_0_0":"6"},rpe:0,strain:"",note:"",activity:null};
persistDraft();
var thuRec=JSON.parse(LS["dtp-draft_2026-11-26_meso03Thu"]);
eq(JSON.stringify(thuRec.thu),'{"cardio":"walk","routine":"A"}',"the draft carries the picks");
thuPick={cardio:"green",routine:null};
applyDraft(thuRec,"dtp-draft_2026-11-26_meso03Thu",false);
eq(thuPick.cardio+thuPick.routine,"walkA","...and adopting it restores them");
applyDraft({day:"meso03Mon",fields:{}},"dtp-draft_2026-11-26_meso03Mon",false);
eq(thuPick.cardio+thuPick.routine,"walkA","another day's draft leaves them alone");
DAY="meso03Mon"; sessionDraft={key:draftKey(),day:"meso03Mon",fields:{"w_1_0_0":"135"},rpe:0,strain:"",note:"",activity:null};
persistDraft();
eq(JSON.parse(LS["dtp-draft_2026-11-26_meso03Mon"]).thu,undefined,"...and other days' drafts don't carry them");
/* Swap guard: anything in a mobility row (block 1+) blocks the swap; cardio minutes don't. */
loadRegions(region("function thuMobilityLogged(day,from){","/* Thursday's cardio (green/walk)"));
DAY="meso03Thu";
sessionDraft={day:"meso03Thu",fields:{"r_0_0_0":"15"}}; eq(thuMobilityLogged(),false,"cardio minutes alone don't lock the routine");
sessionDraft={day:"meso03Thu",fields:{"r_2_0_1":"5"}}; eq(thuMobilityLogged(),true,"a mobility set does");
sessionDraft={day:"meso03Thu",fields:{}}; exNotes={"meso03Thu|3_0":"tight"}; eq(thuMobilityLogged(),true,"...so does a mobility exercise note");
exNotes={}; extraSets={"meso03Mon|1_0":1}; eq(thuMobilityLogged(),false,"...but not another day's added set");
resetState(); thuPick={cardio:"green",routine:null}; DAY="meso02Wed"; TODAY="2026-09-20";
/* Past Thursdays keep what they were saved with: the shared thu is unchanged (above) and medals
   are stamped, never re-graded; the Zone 2 medal still grades a shared-thu Finish. */
eq(finishMedal("thu","zone2",[],50,[0,0,30,0,0,0]).medal,"GOLD","a shared-thu Finish still medals on % time in Z2");
eq(planText({done:12,total:18,prog:0}),"Sets 12/18 · 0 progressions","lift days' plan text unchanged");
eq(histDayDate({date:new Date(2026,10,26,9).toISOString()}).slice(0,3),"Thu","history labels it Thu (from its date)");
ok(/Zone 2 \+ mobility/.test(hrText("meso03Thu",8)),"HR target box covers it");

section("Meso 3 lift days — medal on plan completion");
/* A Finish-shaped entry: rx prescribed sets, the first `done` of them with reps, then any extras.
   top is the [load,reps] every done set carries. */
function PE(key,rx,done,top,opts){
  opts=opts||{}; var sets=[], n=rx+(opts.extra||0);
  for(var i=0;i<n;i++) sets.push(i<done?{w:String(top[0]),r:String(top[1])}:{w:"",r:""});
  var e={key:key,sets:sets};
  if(opts.extra){ e.extra=opts.extra; e.programmed=rx; }
  if(opts.sym) e.symptoms=opts.sym;
  return e;
}
var NOLAST=function(){return null;};
function lastAt(map){ return function(k){ return map[k]?[{w:String(map[k][0]),r:String(map[k][1])}]:null; }; }
var sym=function(resolved,kind){ return {set:2,kind:kind||"tingling",side:"Right",resolved:resolved,at:"2026-10-19T18:00:00Z"}; };
ok(PLAN_DAYS.join()==="meso03Mon,meso03Wed,meso03Fri,meso03Sat,meso04Mon,meso04Wed,meso04Fri,meso04Sat","plan-scored days are exactly Meso 3's and Meso 4's four lift templates");

/* Tiers at the boundaries — one 100-set exercise, so done is the percentage. */
var pct=function(d,prog){ return planMedalFor({done:d,total:100,prog:prog||0},false).t; };
eq(pct(79),"Partial","79% -> Partial, not OFF TARGET");
eq(pct(80),"BRONZE","80% -> Bronze");
eq(pct(99,3),"BRONZE","99% -> Bronze, even with progressions");
eq(pct(100),"SILVER","100% with no progression -> Silver");
eq(pct(100,1),"GOLD","100% + 1 progression -> Gold");
eq(planMedalFor({done:15,total:19,prog:0},false).t,"Partial","15/19 = 78.9% -> Partial (no rounding up to 80)");
eq(planMedalFor({done:16,total:20,prog:0},false).t,"BRONZE","16/20 -> Bronze");
eq(planMedalFor({done:0,total:0,prog:0},false),null,"nothing prescribed -> no medal");
eq(planText({done:12,total:18,prog:1}),"Sets 12/18 · 1 progression","chip text, singular");
eq(planText({done:18,total:18,prog:2}),"Sets 18/18 · 2 progressions","...and plural");

/* Counting */
var c=planScore([PE("Rack Pull",4,4,[225,6]),PE("Hip Thrust",3,1,[135,10])],NOLAST);
eq(c.done+"/"+c.total,"5/7","done = sets with reps, across every exercise");
c=planScore([{key:"Rack Pull",sets:[{w:"225",r:""},{w:"225",r:"0"},{w:"",r:"6"}]}],NOLAST);
eq(c.done,1,"a load with no reps, or 0 reps, is not a done set");
c=planScore([PE("Rack Pull",4,6,[225,6],{extra:2}),PE("Hip Thrust",3,0,[0,0])],NOLAST);
eq(c.done+"/"+c.total,"4/7","extra sets are capped at the prescription — they can't cover a skipped exercise");
c=planScore([PE("Band Pull-Aparts",2,2,[0,15]),PE("Plate Pinch Hold",2,2,[25,30])],NOLAST);
eq(c.done+"/"+c.total,"4/4","activation (bodyweight) and seconds-box holds count like any set");

/* Pain rule: anything not marked "went away" credits the whole prescription. */
c=planScore([PE("Neutral-Grip Row",3,1,[40,10],{sym:[sym(false)]})],NOLAST);
eq(c.done+"/"+c.total,"3/3","stopped for pain (\"Still there\") -> remaining sets count as done");
c=planScore([PE("Neutral-Grip Row",3,1,[40,10],{sym:[sym(null)]})],NOLAST);
eq(c.done+"/"+c.total,"3/3","unchecked (\"Check later\") -> also full credit, no second tap needed");
c=planScore([PE("Neutral-Grip Row",3,0,[0,0],{sym:[sym(false)]})],NOLAST);
eq(c.done+"/"+c.total,"3/3","...even if it stopped before a set was typed");
c=planScore([PE("Neutral-Grip Row",3,1,[40,10],{sym:[sym(true,"ache")]})],NOLAST);
eq(c.done+"/"+c.total,"1/3","marked \"went away\" -> no credit, the sets still have to be done");
c=planScore([PE("Neutral-Grip Row",3,1,[40,10],{sym:[sym(true),sym(false)]})],NOLAST);
eq(c.done,3,"one unresolved entry among several is enough");

/* Progression */
var L=lastAt({"Rack Pull":[225,6]});
eq(planScore([PE("Rack Pull",4,4,[235,5])],L).prog,1,"heavier top set -> progression, even on fewer reps");
eq(planScore([PE("Rack Pull",4,4,[225,7])],L).prog,1,"same load, more reps -> progression");
eq(planScore([PE("Rack Pull",4,4,[225,6])],L).prog,0,"matching last time -> not a progression");
eq(planScore([PE("Rack Pull",4,4,[215,10])],L).prog,0,"more reps at a lighter load -> not a progression");
eq(planScore([PE("Rack Pull",4,4,[235,5])],NOLAST).prog,0,"no Last time -> nothing to beat");
eq(planScore([{key:"Rack Pull",sets:[{w:"185",r:"8"},{w:"235",r:"4"},{w:"225",r:"6"}]}],L).prog,1,"the top set is the heaviest, not the last");
eq(planScore([{key:"Rack Pull",sets:[{w:"245",r:""},{w:"225",r:"6"}]}],L).prog,0,"a load with no reps can't be the top set");
eq(planScore([PE("Rack Pull",4,4,[235,5],{sym:[sym(true,"ache")]})],L).prog,0,"progression voided by a pain entry — even one that went away");
eq(planScore([PE("Rack Pull",4,4,[235,5],{sym:[sym(false)]})],L).done,4,"...though the sets still count");
eq(planScore([PE("Suitcase Carry",2,2,[105,40])],lastAt({"Suitcase Carry":[105,30]})).prog,1,"carry: same load, more yards -> progression");

/* Saturday and the Deload week: Gold at 100%, no progression asked for. */
var FULL=[PE("Leg Press",3,3,[180,10])];
eq(planCapped("meso03Sat"),true,"Saturday is capped");
onDate(2026,11,2,function(){
  eq(planCapped("meso03Mon"),false,"a Volume-week Monday is not");
  eq(finishMedal("meso03Mon","lift",FULL,null,null,NOLAST).medal,"SILVER","...so 100% with no progression is Silver");
  eq(finishMedal("meso03Sat","lift",FULL,null,null,NOLAST).medal,"GOLD","Saturday: 100% with no progression is Gold");
  eq(finishMedal("meso03Sat","lift",[PE("Leg Press",5,4,[180,10])],null,null,NOLAST).medal,"BRONZE","Saturday at 80% -> Bronze (no Silver there)");
});
onDate(2026,12,7,function(){
  eq(planCapped("meso03Mon"),true,"week 8 Deload is capped");
  eq(finishMedal("meso03Fri","lift",FULL,null,null,NOLAST).medal,"GOLD","Deload: 100% with no progression is Gold");
  eq(finishMedal("meso03Wed","lift",[PE("Cable Pullover",2,1,[30,8])],null,null,NOLAST).medal,"Partial","Deload: 50% -> Partial");
});

/* finishMedal — the stamp Finish writes */
onDate(2026,10,21,function(){
  var fm=finishMedal("meso03Wed","lift",FULL,140,[0,5,20,10,0,0],lastAt({"Leg Press":[170,10]}));
  eq(fm.medal,"GOLD","a plan day medals on the plan, whatever RKD came to (140 vs target 105)");
  eq(fm.plan&&planText(fm.plan),"Sets 3/3 · 1 progression","...and returns the count to stamp");
  eq(finishMedal("meso03Wed","lift",FULL,null,null,NOLAST).medal,"SILVER","no strap -> still a medal");
  eq(finishMedal("meso03Wed","lift",[PE("Leg Press",3,0,[0,0])],103,null,NOLAST).medal,null,"nothing done -> no medal, even with RKD");
});
eq(finishMedal("meso02Mon","lift",FULL,103,null,NOLAST).medal,"GOLD","Meso 2 lift days still medal on RKD vs target");
eq(finishMedal("meso02Mon","lift",FULL,80,null,NOLAST).medal,"OFF TARGET","...including OFF TARGET");
eq(finishMedal("meso02Mon","lift",FULL,103,null,NOLAST).plan,undefined,"...and stamp no plan");
eq(finishMedal("tue","zone2",[],50,[0,0,30,0,0,0]).medal,"GOLD","Zone 2 unchanged: all time in Z2 -> Gold");
eq(finishMedal("thu","zone2",[],50,[0,2,28,0,0,0]).medal,"SILVER","...93% in Z2 -> Silver");
eq(finishMedal("tue","zone2",[],50,[0,10,20,0,0,0]).medal,"OFF TARGET","...67% -> OFF TARGET");
eq(finishMedal("tue","zone2",[],50,[0,0,30,0,0,0]).plan,undefined,"...with no plan count");
eq(finishMedal("sun","recovery",[],null,null).medal,"Done ✓","Sunday is still Done ✓");
eq(finishMedal("sat","class",[],60,null).medal,null,"the shared Sat Conditioning Sub still has no medal");

/* The chip and Finish read the same entries off the form. */
resetState();
var CSESS={blocks:[{ex:[{key:"Rack Pull",n:"Rack Pull",rx:"4 × 6",sets:2},{key:"Suitcase Carry",n:"Suitcase Carry",rx:"2 × 40 yd",sets:2,rUnit:"yd"}]}]};
fillForm({"w_0_0_0":"225","r_0_0_0":"6","w_0_0_1":"225","r_0_0_1":"6","w_0_1_0":"105","r_0_1_0":"40","w_0_1_1":"105","r_0_1_1":""});
eq(planText(planScore(collectEntries(CSESS),NOLAST)),"Sets 3/4 · 0 progressions","counted straight off the session form");
["meso03Mon","meso03Fri"].forEach(function(d){ eq(exOf(d,"Suitcase Carry").rUnit,"yd","Suitcase Carry's second box reads yd on "+d); });

/* Stamped, never re-graded */
resetState(); DAY="meso03Mon"; day="meso03Mon"; medal="SILVER"; plan={done:18,total:18,prog:0};
saveEntry();
eq(LOGS[0].medal,"SILVER","Finish stamps the plan medal");
eq(LOGS[0].plan&&planText(LOGS[0].plan),"Sets 18/18 · 0 progressions","...and the count");
eq(LOGS[0].target,null,"...with no RKD target, since RKD didn't set it");
resetState(); day="meso02Wed"; medal="GOLD"; plan=null;
saveEntry();
eq(LOGS[0].plan,undefined,"a non-plan day stamps no plan");
eq(LOGS[0].target,105,"...and keeps its RKD target");
var OLD={date:"2026-09-28T18:00:00Z",block:"meso02",blockLabel:"Meso 2",blockWeek:4,day:"meso02Mon",name:"MONDAY",
  entries:[],pxi:80,medal:"OFF TARGET",target:105,zoneMins:null,strain:null,note:""};
var NEW={date:"2026-10-19T18:00:00Z",block:"meso03",blockLabel:"Meso 3",blockWeek:1,day:"meso03Mon",name:"MONDAY",
  entries:[],pxi:131,medal:"GOLD",plan:{done:18,total:18,prog:2},target:null,zoneMins:null,strain:null,note:""};
var sOld=buildSummary([OLD],0), sNew=buildSummary([OLD,NEW],1);
ok(sOld.indexOf("RKD: 80 (OFF TARGET)")>=0,"an old log's summary keeps the medal it was stamped with");
ok(sOld.indexOf("Plan:")<0,"...and grows no Plan line");
ok(sNew.indexOf("RKD: 131\n")>=0,"a plan log shows RKD on its own…");
ok(sNew.indexOf("Plan: Sets 18/18 · 2 progressions (GOLD)\n")>=0,"…and the medal on the Plan line");
resetState(); day="meso02Wed"; medal="GOLD"; plan=null;

/* Rule text that states the scoring isn't in a loaded region, so guard the wording at the source. */
ok(SRC.indexOf("scored and medalled like a lift day (target RKD")<0,"meso03Sat's HR text no longer promises an RKD-target medal");
ok(SRC.indexOf("medal on plan completion (Gold = every set done, no progression needed)")>=0,"...it states the plan rule");
ok(SRC.indexOf("vs. Target RKD on lift days (incl. Meso 3's Full Range Sat)")<0,"RKD tab no longer says Meso 3 Sat medals on Target RKD");
ok(SRC.indexOf("Meso 3 lift days (incl. its Full Range Sat) medal on plan completion, not RKD")>=0,"...it states the plan rule");
ok(SRC.indexOf("Target RKD (lift days before Meso 3)")>=0,"the target setting says which days it grades");

section("Karvonen zone boundaries (RHR 46 / max 185)");
eq(zoneOfBpm(129),1,"129 bpm is still Z1");
eq(zoneOfBpm(130),2,"130 bpm enters Z2");
eq(zoneOfBpm(143),2,"143 bpm is the top of Z2");
eq(zoneOfBpm(144),3,"144 bpm enters Z3");

section("weeklyTotals — unrelated blocks never share a bucket");
resetState();
/* Every one of these carried week:8 from the frozen weekSel. */
var logs=[
 {date:"2026-08-19T18:00:00Z",week:7,day:"fullBodyA",pxi:104},
 {date:"2026-08-26T18:00:00Z",week:8,day:"fullBodyB",pxi:101},
 {date:"2026-08-28T18:00:00Z",week:8,day:"fullBodyC",pxi:99},
 {date:"2026-09-09T18:00:00Z",week:8,day:"meso02Wed",pxi:103},
 {date:"2026-09-12T18:00:00Z",week:8,day:"sat",      pxi:120},
 {date:"2026-09-10T18:00:00Z",week:8,day:"thu",      pxi:null}
];
var t=weeklyTotals(logs);
eq(Object.keys(t).length,3,"3 buckets, not 1 — Meso 1 wk1/wk2 and Meso 2 wk1");
eq(t["meso01|2"].sum,200,"two sessions in the same real week do merge (101+99)");
eq(t["meso01|1"].sum,104,"Meso 1 wk 1 kept separate");
eq(t["meso02|1"].sum,103,"Meso 2 stays out of Meso 1's buckets");
var t3=weeklyTotals([{date:"2026-10-19T18:00:00Z",day:"meso03Mon",pxi:100},
                     {date:"2026-10-24T18:00:00Z",day:"meso03Sat",pxi:90},
                     {date:"2026-10-24T18:00:00Z",day:"sat",pxi:500},
                     {date:"2026-10-12T18:00:00Z",day:"meso02Mon",pxi:7}]);
eq(t3["meso03|1"].sum,190,"Meso 3's scored Saturday counts toward its week; the shared Sat does not");
eq(t3["meso03|1"].label,"Meso 3 · Wk 1 · Baseline Phase","...under Meso 3's own label");
eq(t3["meso02|6"].sum,7,"...and Meso 2's last week stays its own bucket");
ok(!t["meso02|1"].label.match(/Meso 1/),"labels name the right block");
ok(t["legacy"]===undefined&&!("meso01|3" in t),"no phantom buckets");
ok(Object.keys(t).every(function(k){return k.indexOf("sat")<0;}),"Sat still excluded");
eq(t["meso01|2"].ord,1,"ord present for cross-block sorting");

section("Weekly RKD — compact bars");
ok(/Sat counts from Meso 3/.test(weeklyBlock([{date:"2026-10-24T18:00:00Z",day:"meso03Sat",pxi:90}])),
   "the label says which Saturdays count, not that Sat is always excluded");
resetState();
/* Two blocks so there is something to fold. blockFor() decides which is "current" from the wall
   clock, so assert on the split's shape rather than on which block lands where. */
var wl=[{date:"2026-08-19T18:00:00Z",day:"fullBodyA",pxi:100},   /* Meso 1 wk 1 */
        {date:"2026-08-26T18:00:00Z",day:"fullBodyB",pxi:200},   /* Meso 1 wk 2 — the peak */
        {date:"2026-09-09T18:00:00Z",day:"meso02Wed",pxi:50}];   /* Meso 2 wk 1 */
var wk=weeklyBlock(wl);
eq((wk.match(/class="wk-row"/g)||[]).length,3,"one row per week, all weeks present");
ok(/width:100%/.test(wk),"the best week fills the bar");
ok(/width:25%/.test(wk),"...and the others scale against it, not against their own group");
ok(/width:50%/.test(wk),"...proportionally");
ok(/wk-rest collapsed/.test(wk),"earlier blocks are folded, closed by default");
ok(/Earlier blocks · \d+ week/.test(wk),"...with the count named");
/* A single-block history has nothing to fold. */
var wk1=weeklyBlock([{date:"2026-09-09T18:00:00Z",day:"meso02Wed",pxi:103}]);
eq((wk1.match(/class="wk-row"/g)||[]).length,1,"one week -> one row");
/* Negative weeks: no bar to draw, and the number goes red. */
var wkNeg=weeklyBlock([{date:"2026-09-09T18:00:00Z",day:"meso02Wed",pxi:-20}]);
ok(/width:0%/.test(wkNeg),"a negative week draws no bar rather than a backwards one");
ok(/var\(--red\)/.test(wkNeg),"...and reads red");
eq(weeklyBlock([]),"","no sessions -> no weekly block at all");
/* Sat is still excluded and pxi:null still ignored — the move must not change what's counted. */
var wkSat=weeklyBlock([{date:"2026-09-12T18:00:00Z",day:"sat",pxi:120},
                       {date:"2026-09-10T18:00:00Z",day:"thu",pxi:null}]);
eq(wkSat,"","Sat and unscored days still contribute nothing");

section("PR grid");
resetState();
var h=prGrid([{entries:[
  {key:"Rack Pull",sets:[{w:"225",r:"5"},{w:"245",r:"5"}]},
  {key:"Wall Push-Up Progression",sets:[{w:"",r:"12"}]}
]}]);
["Back Squat","Weighted Pull-Up","Bench Press","OHP","BB Row","Dead Hang","Hip Thrust"].forEach(function(k){
  ok(h.indexOf(">"+k)<0,"orphan tile hidden: "+k);
});
ok(/Floor Push-Ups/.test(h),"stale key renders under its current label");
ok(!/Wall Push-Up Progression/.test(h),"stale label itself never shown");
ok(!/resets meaning per stage/.test(h),"retired wall-ladder suffix gone");
ok(/245×5/.test(h),"best set shown for a tracked lift");
ok(/12 reps/.test(h),"rep-based PR carries its unit");
eq((h.match(/class="pr"/g)||[]).length,2,"only logged movements get a tile");
ok(/No PRs yet/.test(prGrid([{entries:[]}])),"sessions but no PRs -> explanatory line");
var hh=prGrid([{entries:[{key:"Plate Pinch Hold",sets:[{w:"20",r:"25"},{w:"20",r:"31"},{w:"25",r:"18"}]},
                         {key:"Safety Bar Squat",sets:[{w:"185",r:"6"}]}]}]);
ok(/Plate Pinch Hold<\/div><div class="v">31s</.test(hh),"pinch hold PR is the longest hold, in seconds, from the reps box");
ok(/Back Squat \(Meso 3\) · e1RM/.test(hh),"Meso 3's squat (key Safety Bar Squat) is PR-tracked as an e1RM lift, labelled Back Squat (Meso 3)");
ok(!/Safety Bar/.test(hh),"...and the tile no longer says safety bar");
/* Export/Import moved to the top of the page, so it is the one thing this slice always emits —
   including on a device with nothing logged yet, which is exactly when you reach for Import. */
ok(SRC.indexOf('m.innerHTML=histListHtml(logs)+h+paste+`<div class="hio"><button onclick="exportLogs()">Export all</button><button onclick="exportCycle()">Export cycle</button><button onclick="importLogs()">Import</button></div>`;')>=0,"export/import renders even with no sessions (one compact row at the bottom)");
ok(!/class="pr"/.test(prGrid([])),"...and no sessions still means no tiles");

section("PR grid — current block leads, the rest folds away");
resetState();
/* "tue" is shared by every block, so this pins the grouping without the wall clock deciding
   which mesocycle is current on the day the suite happens to run. */
SESSIONS.tue=["Rack Pull"];
var g=prGrid([{entries:[
  {key:"Rack Pull",     sets:[{w:"225",r:"5"}]},   /* programmed now  */
  {key:"Goblet Squat",  sets:[{w:"70",r:"8"}]}     /* not programmed  */
]}]);
ok(g.indexOf("current block")>=0,"the active block gets its own heading");
ok(g.indexOf("Everything else · 1")>=0,"...and the untrained movement folds into a counted group");
ok(/id="prRestPanel"/.test(g),"the fold has a panel to toggle");
ok(/notecard collapsed pr-rest/.test(g),"...closed by default");
eq((g.match(/class="pr"/g)||[]).length,2,"every movement with a best still has a tile somewhere");
/* Order matters: current block must come before the fold. */
ok(g.indexOf("current block")<g.indexOf("Everything else"),"current block is rendered first");
/* Nothing programmed -> no current-block heading at all, rather than an empty one. */
resetState();
var g2=prGrid([{entries:[{key:"Goblet Squat",sets:[{w:"70",r:"8"}]}]}]);
ok(g2.indexOf("current block")<0,"no heading when the block programmes none of them");
ok(/Everything else · 1/.test(g2),"...everything just folds");

section("Set mode — walk order");
var fb=[{ex:[{n:"Prep",sets:0}]},                                   /* nothing to log -> skipped */
        {ex:[{n:"Row",sets:2},{n:"Squat",sets:2}]},                 /* superset */
        {ex:[{n:"Carry",sets:1}]}];
var fs=focusStepsFor(fb,function(){return 0;});
eq(fs.map(function(s){return s.bi+"."+s.ei+"."+s.i;}).join(" "),"1.0.0 1.1.0 1.0.1 1.1.1 2.0.0",
   "a superset alternates exercises set by set; zero-set exercises are skipped");
eq(fs[0].total,2,"each step knows its exercise's set count");
var fx=focusStepsFor(fb,function(bi,ei){return bi===1&&ei===0?1:0;});
eq(fx.map(function(s){return s.bi+"."+s.ei+"."+s.i;}).join(" "),"1.0.0 1.1.0 1.0.1 1.1.1 1.0.2 2.0.0",
   "an extra set extends only the exercise it was added to");
eq(fx[4].total,3,"...and its total counts the extra");
eq(focusStepsFor([],function(){return 0;}).length,0,"no blocks -> no steps");

section("Set mode — readable on every zone colour");
/* Set mode shows the zone wash once the strap has streamed for 2 min. Its secondary lines (HR,
   rx, plates/reason, Weight/Reps labels, Next) must stay ≥4.5:1 on every stop of every zone
   gradient. Computed from the CSS itself: the dark layer over the wash and the text colour. */
(function(){
  var hex=function(h){ return [parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]; };
  var lum=function(c){ c=c.map(function(v){ v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); }); return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]; };
  var over=function(fg,a,bg){ return bg.map(function(b,i){ return fg[i]*a+b*(1-a); }); };
  var ratio=function(a,b){ var x=lum(a),y=lum(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); };
  var wash=SRC.match(/body\.ivt-amb #focus\{--fwash:linear-gradient\(rgba\(0,0,0,([\d.]+)\),rgba\(0,0,0,\1\)\)\}/);
  ok(!!wash,"set mode lays a dark layer over the zone wash");
  var a=wash?+wash[1]:0;
  var rule=SRC.match(/body\.ivt-amb #focus :is\(([^)]*)\)\{color:rgba\(255,255,255,([\d.]+)\)\}/);
  ok(!!rule,"...and gives its secondary lines a near-white colour on it");
  var sels=rule?rule[1].split(","):[];
  [".f-hr",".f-rx",".f-plates",".f-why",".f-row label",".f-next"].forEach(function(c){ ok(sels.indexOf(c)>=0,"...including "+c); });
  var ta=rule?+rule[2]:0, worst=99, where="";
  [1,2,3,4,5].forEach(function(z){
    ok(SRC.indexOf("body.ivt-amb.z"+z+" #focus{background-image:var(--fwash),var(--zg"+z+")}")>=0,"Z"+z+" wash in set mode carries the dark layer");
    var g=SRC.match(new RegExp("--zg"+z+":linear-gradient\\(160deg,(#[0-9A-Fa-f]{6}),(#[0-9A-Fa-f]{6})\\)"));
    ok(!!g,"Z"+z+" gradient stops found");
    if(!g) return;
    [g[1],g[2]].forEach(function(stop){
      var bg=over([0,0,0],a,hex(stop)), fg=over([255,255,255],ta,bg), r=ratio(fg,bg);
      if(r<worst){ worst=r; where="Z"+z+" "+stop; }
    });
  });
  ok(worst>=4.5,"worst contrast "+worst.toFixed(2)+":1 ("+where+") is at least 4.5:1");
})();

section("Durable drafts — autosave");
resetState();
sessionDraft={key:draftKey(),day:DAY,fields:{"w_1_0_0":"135","r_1_0_0":"5"},rpe:7,strain:"",note:"",activity:null};
live.secs=2460; live.zoneSecs=[0,120,1800,540,0,0]; live.pxi=104;
persistDraft();
var KEY="dtp-draft_2026-09-20_meso02Wed";
ok(!!LS[KEY],"a draft is written on edit, not only on FINISH");
var rec=JSON.parse(LS[KEY]);
eq(rec.pxi,104,"live RKD accrual persisted");
eq(rec.zoneSecs[2],1800,"zone seconds persisted");
eq(rec.duration,2460,"session duration persisted");
var id1=rec.draftId, at1=rec.startedAt;
persistDraft(); persistDraft();
eq(JSON.parse(LS[KEY]).draftId,id1,"draftId stable across repeated writes");
eq(JSON.parse(LS[KEY]).startedAt,at1,"startedAt not bumped on every write");
eq(Object.keys(LS).length,1,"repeated writes reuse one record");

section("Durable drafts — surfacing");
eq(pendingDrafts().length,0,"today's draft does not nag");
TODAY="2026-09-23";
eq(pendingDrafts().length,1,"a previous-day draft surfaces on reopen");
eq(draftExerciseCount(pendingDrafts()[0]),1,"exercise count derived from field ids");
eq(Math.round(pendingDrafts()[0].duration/60),41,"banner can report duration in minutes");
/* Regression: the banner must not be suppressed just because this is the draft in hand. curDraft
   still points at it after the autosaves above, and a tab left open past midnight would
   otherwise hide the very session you forgot to finish. */
eq(curDraft.key,KEY,"curDraft still holds this draft (tab was never reloaded)");
eq(curDraft.resumed,false,"...but it was never resumed");
eq(pendingDrafts().length,1,"held-but-not-resumed draft still surfaces (midnight rollover)");

section("Durable drafts — resume");
resumeDraft(KEY);
eq(curDraft.resumed,true,"resume marks the draft as in hand");
eq(curDraft.startedAt,at1,"resume preserves startedAt — the block/week it was trained in");
eq(pendingDrafts().length,0,"actively resumed draft is hidden while you work on it");
eq(live.pxi,104,"resume restores the live RKD score");
eq(live.zoneSecs[2],1800,"resume restores accrued zone time");
eq(sessAcc,2460*1000,"resume restores the session clock");
eq(DOM.daySel.value,"meso02Wed","resume sets the day before rendering (field ids are positional)");

section("Durable drafts — rest-day conflict");
curDraft.resumed=false;                    /* step back off the resumed draft so it surfaces again */
LOGS.push({type:"rest",day:"meso02Wed",date:"2026-09-20T18:00:00Z"});
ok(restLoggedFor(pendingDrafts()[0]),"conflict detected: rest day logged for the same slot");
/* Reproduce what logRest() actually leaves behind: sessionDraft nulled and the hold set. Without
   the hold, the next flush sees an empty buffer, concludes there is nothing worth keeping, and
   deletes the draft — the silent loss this guard exists to prevent. */
sessionDraft=null; live.secs=0; draftHold=true;
persistDraft();
ok(!!LS[KEY],"draftHold: a rest day never silently deletes the draft");
eq(pendingDrafts().length,1,"both are surfaced, neither wins automatically");
draftHold=false;

section("Durable drafts — discard is explicit");
discardDraft(KEY);
ok(!LS[KEY],"discard removes the record");
eq(pendingDrafts().length,0,"and clears the banner");

section("Finish — stamping and the duplicate guard");
resetState();
var DKEY="dtp-draft_2026-09-09_meso02Wed";
function resumedDraft(){ return {id:"dABC",startedAt:"2026-09-09T18:30:00.000Z",date:"2026-09-09",
  day:"meso02Wed",key:DKEY,resumed:true}; }
/* Trained Wed 9/9 (Meso 2 wk 1); finished later, in wk 2. */
LS[DKEY]="{}"; curDraft=resumedDraft();
saveEntry();
eq(LOGS.length,1,"the session is saved");
eq(LOGS[0].date,"2026-09-09T18:30:00.000Z","a resumed entry keeps the timestamp it was trained at");
eq(LOGS[0].block,"meso02","...so it files under the block it happened in");
eq(LOGS[0].blockWeek,1,"...and the week it happened in, not the week it was finished");
eq(blockFor(D(2026,9,20)).week,2,"(finishing in wk 2 would have misfiled it — the bug avoided)");
eq(LOGS[0].draftId,"dABC","the entry carries its draftId");
ok(!LS[DKEY],"the draft is cleared only after saveLogs() succeeded");
eq(draftHold,true,"a completed Finish leaves the hold set");
/* Drop the hold so this still exercises the draftId path specifically — the hold would refuse
   the second Finish one guard earlier, which is tested on its own further down. */
curDraft=resumedDraft(); draftHold=false;   /* Finish tapped a second time for the same draft */
saveEntry();
eq(LOGS.length,1,"a second Finish for the same draft does not append a duplicate");
ok(/Already saved/.test(TOASTS[TOASTS.length-1]),"...and the refusal is explained");
resetCurDraft(); LOGS=[]; draftHold=false;
saveEntry();
eq(LOGS[0].draftId,null,"a fresh session carries no draftId");
ok(LOGS[0].date!=="2026-09-09T18:30:00.000Z","...and is stamped now, unchanged from before");

/* A fresh session has no draftId, so the guard above cannot catch a double-tap on it. This is
   the case that actually reached the log: the form stayed populated after Finish, so a second
   tap re-saved the same work as a brand-new entry. */
section("Finish — double-tap on a fresh (never-resumed) session");
resetState();
fillForm({"w_1_0_0":"135","r_1_0_0":"5"});
curRPE=7; onSetInput();                      /* a real edit: writes a draft, clears any hold */
eq(draftHold,false,"editing clears the hold");
saveEntry();
eq(LOGS.length,1,"the session is saved");
eq(LOGS[0].draftId,null,"...with no draftId to dedupe on");
saveEntry();                                 /* Finish tapped again, nothing edited in between */
eq(LOGS.length,1,"a second Finish on a fresh session does not append a duplicate either");
ok(/Already saved/.test(TOASTS[TOASTS.length-1]),"...and says so rather than saving silently");
/* The hold is not a permanent lock — a genuinely new session must still be finishable. */
fillForm({"w_1_0_0":"145","r_1_0_0":"5"});
onSetInput();
eq(draftHold,false,"a real edit lifts the hold");
saveEntry();
eq(LOGS.length,2,"...so a genuinely new session still saves");

section("Durable drafts — empty drafts are not left behind");
resetState();
sessionDraft={key:draftKey(),day:DAY,fields:{},rpe:0,strain:"",note:"",activity:null};
persistDraft();
eq(Object.keys(LS).length,0,"nothing logged and no live time -> no husk record written");

/* THE REGRESSION. saveSession() deletes the draft correctly, but it does not clear the form, so
   every typed set is still sitting in the DOM afterwards. setView() runs captureSessionDraft()
   on the way to any other tab — going to History to read the session you just saved is the most
   natural next tap there is — and that scrape used to rebuild the whole draft under today's key.
   It stayed silent that day (pendingDrafts() only surfaces dates before today) and then nagged
   every morning after, one fresh record per finished session, forever. */
section("Finish — the form must not resurrect the draft it just saved");
resetState();
fillForm({"w_1_0_0":"135","r_1_0_0":"5"},{strain:"14.2",note:"felt strong"});
curRPE=8; onSetInput(); flushDraft();
var LKEY="dtp-draft_2026-09-20_meso02Wed";
ok(!!LS[LKEY],"precondition: the in-progress session has a draft");
saveEntry();
ok(!LS[LKEY],"Finish clears the draft");
/* Tab switch. The form is still full — saveSession()'s render() has not run in this harness,
   which is the harsher case and exactly the state setView() captured from. */
captureSessionDraft(); flushDraft();
eq(Object.keys(LS).length,0,"a tab switch after Finish does not write the session back as a draft");
eq(pendingDrafts().length,0,"...so nothing is queued to nag tomorrow");
TODAY="2026-09-21";
eq(pendingDrafts().length,0,"...not the next morning either — this is the banner that kept firing");

/* Second resurrection path, independent of any tab switch: the HR strap keeps streaming after
   Finish (live.tick is not cleared there), so liveSecond() ticks live.secs and schedules a save. */
section("Finish — a still-connected strap does not resurrect it either");
resetState();
fillForm({"w_1_0_0":"135","r_1_0_0":"5"});
onSetInput(); flushDraft();
saveEntry();
live.secs=600;                               /* strap still on, ticking after the save */
flushDraft();
eq(Object.keys(LS).length,0,"post-Finish HR accrual alone does not write a draft");

section("Durable drafts — bare tracked time is not content");
resetState();
sessionDraft={key:draftKey(),day:DAY,fields:{},rpe:0,strain:"",note:"",activity:null};
live.secs=30;                                /* strap connected while browsing days */
persistDraft();
eq(Object.keys(LS).length,0,"a briefly-connected strap with nothing logged writes no draft");
live.secs=DRAFT_MIN_SECS;
persistDraft();
eq(Object.keys(LS).length,1,"a real pure-HR session (Z2, nothing typed) is still autosaved");
eq(JSON.parse(LS["dtp-draft_2026-09-20_meso02Wed"]).secs,DRAFT_MIN_SECS,"...with its tracked time");
/* Regression: adoptTodayDraft() restores live.secs on boot, which used to pin has=true forever
   and made an emptied draft impossible to clear. */
live.secs=30;
persistDraft();
eq(Object.keys(LS).length,0,"an emptied draft can still be cleared once live.secs is restored");

/* restoreSessionDraft()'s fallback adopts today's durable draft for the selected day. It restores
   fields but NOT zoneSecs/pxi/secs/duration/freeform, so adopting right after a save would let
   the next edit persist a zeroed live block over another session's accrued zone time and RKD.
   It also calls setRPE() -> onSetInput(), which would clear the hold the fix depends on. */
section("Finish — the render that follows does not adopt a same-day draft");
resetState();
var OTHER="dtp-draft_2026-09-20_meso02Wed";
LS[OTHER]=JSON.stringify({draftId:"dOTHER",startedAt:"2026-09-20T09:00:00.000Z",date:"2026-09-20",
  day:DAY,fields:{"w_1_0_0":"225"},rpe:9,strain:"",note:"other session",activity:null,
  freeform:[],zoneSecs:[0,0,1200,0,0,0],pxi:88,secs:1200,duration:1200});
/* the state saveSession() leaves behind: form redrawn empty, buffer nulled, hold set */
emptyForm(["w_1_0_0","r_1_0_0"]); sessionDraft=null; draftHold=true;
restoreSessionDraft();
eq(sessionDraft,null,"the post-Finish render does not adopt an unrelated same-day draft");
eq(DOM.w_1_0_0.value,"","...so the form stays empty");
eq(draftHold,true,"...and the hold survives (setRPE would have cleared it)");
eq(JSON.parse(LS[OTHER]).pxi,88,"...leaving that draft's accrued RKD intact");
/* The fallback still does its real job once editing resumes — this is the day-switch bugfix it
   was added for, and the fix must not have cost it. */
draftHold=false;
restoreSessionDraft();
eq(DOM.w_1_0_0.value,"225","the day-switch fallback still restores a draft when not held");
eq(curRPE,9,"...including its session RPE");

section("Extra sets — beyond the prescription");
resetState();
/* An added set is content in its own right: tapping "+ Set" before typing anything must not be
   swept away by the husk cleanup. */
sessionDraft={key:draftKey(),day:DAY,fields:{},rpe:0,strain:"",note:"",activity:null};
extraSets[setKey(1,0)]=1;
persistDraft();
var XKEY="dtp-draft_2026-09-20_meso02Wed";
ok(!!LS[XKEY],"an added set alone is enough to write a draft");
/* Parsed defensively so a regression that writes no draft at all fails this check cleanly
   instead of throwing and taking the rest of the run down with it. */
function parseLS(k){ try{ return JSON.parse(LS[k]||"null")||{}; }catch(e){ return {}; } }
eq((parseLS(XKEY).extra||{})["meso02Wed|1_0"],1,"...and the count is persisted");
/* Scoped per day: the key carries the day, so Monday's extra set can't attach itself to
   Wednesday's exercise 0 — the w_/r_ ids are positional and would otherwise collide. */
DAY="meso02Mon";
eq(extraFor(1,0),0,"an extra set does not leak to the same position on another day");
sessionDraft={key:draftKey(),day:DAY,fields:{},rpe:0,strain:"",note:"",activity:null};
persistDraft();
ok(!LS["dtp-draft_2026-09-20_meso02Mon"],"...and does not make another day's empty slot look occupied");
DAY="meso02Wed";
eq(extraFor(1,0),1,"...but is still there on the day it was added");
/* Round-trip through resume: the count has to come back or the extra rows never render and the
   values captured against them are orphaned. */
extraSets={};
resumeDraft(XKEY);
eq(extraFor(1,0),1,"resume restores the extra-set count");
/* Finish records it structurally rather than leaving it to the notes. */
resetState();
var SESS={blocks:[{ex:[{key:"Rack Pull",n:"Rack Pull",rx:"3 × 5",sets:3}]}]};
fillForm({"w_0_0_0":"225","r_0_0_0":"5","w_0_0_1":"225","r_0_0_1":"5","w_0_0_2":"235","r_0_0_2":"5"});
var e0=collectEntries(SESS)[0];
eq(e0.sets.length,3,"no extras -> the programmed set count is read");
eq(e0.extra,undefined,"...and nothing is stamped about extras");
eq(e0.programmed,undefined,"...at all");
/* Add a fourth. */
extraSets[setKey(0,0)]=1;
DOM.w_0_0_3={id:"w_0_0_3",value:"245"}; DOM.r_0_0_3={id:"r_0_0_3",value:"3"};
var e1=collectEntries(SESS)[0];
eq(e1.sets.length,4,"an extra set is collected alongside the programmed ones");
eq(e1.sets[3].w+"x"+e1.sets[3].r,"245x3","...with its own weight and reps");
eq(e1.extra,1,"the entry records how many were extra");
eq(e1.programmed,3,"...and what was programmed");
eq(e1.rx,"3 × 5","...leaving the prescription string untouched");
/* A row the DOM hasn't rendered yet must read as empty, not throw — this loop used to assume
   every id existed. */
extraSets[setKey(0,0)]=2;
var e2=collectEntries(SESS)[0];
eq(e2.sets.length,5,"a count ahead of the DOM still collects");
eq(e2.sets[4].w,"","...with the missing row empty rather than throwing");

section("Pain check — symptoms are session data");
resetState();
/* A session stopped by pain before anything was typed still has to survive a killed tab. */
sessionDraft={key:draftKey(),day:DAY,fields:{},rpe:0,strain:"",note:"",activity:null};
painEvents[setKey(1,0)]=[{set:2,kind:"tingling",side:"Right",resolved:false,at:"2026-09-20T18:00:00Z"}];
persistDraft();
var PKEY="dtp-draft_2026-09-20_meso02Wed";
ok(!!LS[PKEY],"a logged symptom alone is enough to write a draft");
eq(((parseLS(PKEY).pain||{})["meso02Wed|1_0"]||[]).length,1,"...and the symptom is persisted");
DAY="meso02Mon";
eq(painFor(1,0).length,0,"a symptom does not leak to the same position on another day");
sessionDraft={key:draftKey(),day:DAY,fields:{},rpe:0,strain:"",note:"",activity:null};
persistDraft();
ok(!LS["dtp-draft_2026-09-20_meso02Mon"],"...nor make another day's empty slot look occupied");
DAY="meso02Wed";
painEvents={};
resumeDraft(PKEY);
eq(painFor(1,0).length,1,"resume restores the symptom");
eq(painFor(1,0)[0].resolved,false,"...with its outcome");
ok(painStopped(1,0),"an unresolved-to-persistent symptom marks the exercise stopped");
/* Finish carries it onto the exercise's log entry, where History and copy-summary read it. */
resetState();
var PSESS={blocks:[{ex:[{key:"Rack Pull",n:"Rack Pull",rx:"4 × 5",sets:2}]}]};
fillForm({"w_0_0_0":"225","r_0_0_0":"5","w_0_0_1":"","r_0_0_1":""});
eq(collectEntries(PSESS)[0].symptoms,undefined,"no symptoms -> nothing stamped");
painEvents[setKey(0,0)]=[{set:2,kind:"ache",side:"",resolved:true,at:"2026-09-20T18:00:00Z"}];
var pe=collectEntries(PSESS)[0];
eq((pe.symptoms||[]).length,1,"a logged symptom is saved on its exercise");
eq(pe.symptoms&&pe.symptoms[0].kind,"ache","...with its kind");
painEvents[setKey(0,0)][0].resolved=false;
eq(pe.symptoms[0].resolved,true,"...as a copy, so a later edit can't rewrite a saved entry");
eq(painText({set:3,kind:"tingling",side:"Right",resolved:false}),"Tingling / numb (Right) · set 3 · stayed, stopped","painText reads as one line");
eq(painText({set:1,kind:"ache",side:"",resolved:null}),"Ache / fatigue · set 1 · not checked","...and names an unchecked one");

section("Exercise notes — one per exercise, through draft and Finish");
resetState();
/* Typed in set mode on Wednesday's second block; nothing else entered yet. */
sessionDraft={key:draftKey(),day:DAY,fields:{},rpe:0,strain:"",note:"",activity:null};
setExNote(1,0,"L 75, R elbow fine");
persistDraft();
var NKEY="dtp-draft_2026-09-20_meso02Wed";
ok(!!LS[NKEY],"a note alone is enough to write a draft");
eq((parseLS(NKEY).exNotes||{})["meso02Wed|1_0"],"L 75, R elbow fine","...and the note is persisted under its exercise");
DAY="meso02Mon";
eq(exNoteFor(1,0),"","a note does not leak to the same position on another day");
sessionDraft={key:draftKey(),day:DAY,fields:{},rpe:0,strain:"",note:"",activity:null};
persistDraft();
ok(!LS["dtp-draft_2026-09-20_meso02Mon"],"...nor make another day's empty slot look occupied");
DAY="meso02Wed";
/* The tab is killed: in-memory state is gone, only the durable draft remains. */
exNotes={};
resumeDraft(NKEY);
eq(exNoteFor(1,0),"L 75, R elbow fine","resume restores the note");
setExNote(1,0,"   ");
eq(exNoteFor(1,0),"","clearing the field (whitespace only) removes the note");
setExNote(1,0,"L 75, R elbow fine");
/* Finish stamps it on the exercise's entry, trimmed, and leaves exercises without one alone. */
resetState();
var NSESS={blocks:[{ex:[{key:"Rack Pull",n:"Rack Pull",rx:"4 × 5",sets:1},{key:"Pallof",n:"Pallof Press",rx:"3 × 10",sets:1}]}]};
fillForm({"w_0_0_0":"225","r_0_0_0":"5","w_0_1_0":"20","r_0_1_0":"10"});
eq(collectEntries(NSESS)[0].note,undefined,"no note -> nothing stamped");
setExNote(0,0,"  grip fine, bar slipped set 3 ");
var ne=collectEntries(NSESS);
eq(ne[0].note,"grip fine, bar slipped set 3","a note is saved on its exercise, trimmed");
eq(ne[1].note,undefined,"...and only on that exercise");
/* Through the save path itself, from a resumed draft. */
resetState();
sessionDraft={key:draftKey(),day:DAY,fields:{"w_0_0_0":"225","r_0_0_0":"5"},rpe:0,strain:"",note:"",activity:null};
setExNote(0,0,"felt strong");
persistDraft(); exNotes={};
resumeDraft(NKEY);
entries=collectEntries(NSESS); saveEntry();
eq(LOGS.length,1,"the resumed session finishes");
eq(LOGS[0].entries[0].note,"felt strong","...with the note restored from the draft on its entry");
ok(!LS[NKEY],"...and the draft is cleared");
eq(LOGS[0].note,"","the session-level note is separate and unchanged");
entries=[];
/* Next time: the note shows under "Last time". */
resetState();
LOGS=[{entries:[{key:"Rack Pull",sets:[{w:"225",r:"5"}],note:"old note"}]},
      {entries:[{key:"Rack Pull",sets:[{w:"235",r:"5"}],note:"L 75, R elbow fine"}]}];
eq(lastNoteFor("Rack Pull"),"L 75, R elbow fine","the last session's note comes back");
LOGS.push({entries:[{key:"Rack Pull",sets:[{w:"245",r:"5"}]}]});
eq(lastNoteFor("Rack Pull"),"","...but not past a later session that left none");
eq(lastNoteFor("Pallof"),"","an exercise never noted has none");
eq(lastLineText("70","10","L 75, R elbow fine"),"Last 70 × 10 · note: L 75, R elbow fine","last-time line carries the note");
eq(lastLineText("70","10",""),"Last 70 × 10","...and reads as before without one");
eq(lastLineText("","","bar slipped"),"Last note: bar slipped","a note shows even with no numbers for this set");
eq(lastLineText("","",""),"No previous numbers for this set","...and nothing at all reads as before");

section("Reload — today's draft opens, whichever day it is on");
/* The Sat 10/10 report: a pasted Freeform, sets logged, then Bluefy reloaded the page. It opened
   the weekday's default ("sat"), the Freeform draft looked gone, and the strap wrote the rest of
   the session into a second "sat" draft. */
resetState();
TODAY="2026-10-10"; DAY="sat"; DOM.daySel.value="sat";
DOM.daySel.options=["sat","strengthFree","tue"]; /* values the selector can actually take */
Object.defineProperty(DOM.daySel,"value",{get:function(){return this._v;},set:function(v){ this._v=this.options.indexOf(v)>=0?v:""; },configurable:true});
DOM.daySel.value="sat";
DOM.pasteWorkoutInput={id:"pasteWorkoutInput",value:"RKD-WORKOUT\nDATE: 2026-10-10\nGoblet Squat | 3x10 |\nHip Thrust | 3x10 |\nEND-WORKOUT"};
DOM.pasteWorkoutOut={id:"pasteWorkoutOut",innerHTML:""};
importPastedWorkout(); confirmPastedWorkout();
DAY=DOM.daySel.value;                                   /* curDay() reads the selector in the app */
eq(DAY,"strengthFree","paste for today opens the Freeform session");
eq(freeformNames.length,2,"...with the pasted exercises");
fillForm({"w_0_0_0":"50","r_0_0_0":"10","w_0_1_0":"95","r_0_1_0":"10"});
onSetInput(); live.secs=840; live.zoneSecs=[0,60,600,180,0,0]; live.pxi=40; flushDraft();
var FKEY="dtp-draft_2026-10-10_strengthFree";
eq(Object.keys(parseLS(FKEY).fields||{}).length,4,"sets are autosaved to the Freeform draft");
/* Reload: memory is gone, the selector is back on the weekday default. */
freeformNames=[]; extraSets={}; painEvents={}; exNotes={}; sessionDraft=null; resetCurDraft();
live={zoneSecs:[0,0,0,0,0,0],pxi:0,lastBpm:null,secs:0,tick:null}; sessAcc=0;
DOM.daySel.value="sat"; DAY="sat"; emptyForm([]);
eq(adoptTodayDraft(),FKEY,"reload adopts today's Freeform draft, not the default day");
DAY=DOM.daySel.value;
eq(DAY,"strengthFree","...and opens the session on it");
eq(freeformNames.length,2,"...with its pasted exercises, so its set rows render");
eq(live.secs,840,"...and its tracked time");
eq(live.zoneSecs[2],600,"...and its zone time");
emptyForm(["w_0_0_0","r_0_0_0","w_0_1_0","r_0_1_0"]);  /* what render() builds for 2 exercises */
restoreSessionDraft();
eq(DOM.w_0_0_0.value,"50","...and the typed sets come back into the form");
/* The strap keeps ticking after the reload: the time lands in the same draft, not a new one. */
live.secs=1200; live.zoneSecs[2]=900; flushDraft();
eq(Object.keys(LS).filter(function(k){return k.indexOf("dtp-draft_2026-10-10_")===0;}).join(","),FKEY,"post-reload time stays in ONE draft — no second \"sat\" draft");
eq(parseLS(FKEY).secs,1200,"...which keeps accruing");
eq(Object.keys(parseLS(FKEY).fields||{}).length,4,"...without losing the sets");
eq(pendingDrafts().length,0,"the open draft is not also offered in the banner");

section("Reload — several drafts today: newest opens, the rest are offered");
resetState(); TODAY="2026-10-10";
DOM.daySel.options=["sat","strengthFree","tue"];
Object.defineProperty(DOM.daySel,"value",{get:function(){return this._v;},set:function(v){ this._v=this.options.indexOf(v)>=0?v:""; },configurable:true});
DOM.daySel.value="sat"; DAY="sat";
LS["dtp-draft_2026-10-10_sat"]=JSON.stringify({draftId:"dSat",date:"2026-10-10",day:"sat",savedAt:"2026-10-10T09:10:00.000Z",fields:{},secs:300,zoneSecs:[0,0,300,0,0,0]});
LS["dtp-draft_2026-10-10_strengthFree"]=JSON.stringify({draftId:"dFree",date:"2026-10-10",day:"strengthFree",savedAt:"2026-10-10T09:40:00.000Z",
  fields:{"w_0_0_0":"50"},freeform:[{n:"Goblet Squat",key:"Goblet Squat",sets:3,rx:"3 × 10"}],secs:840,zoneSecs:[0,0,600,0,0,0]});
LS["dtp-draft_2026-10-09_tue"]=JSON.stringify({draftId:"dTue",date:"2026-10-09",day:"tue",savedAt:"2026-10-09T18:00:00.000Z",fields:{"w_0_0_0":"1"}});
eq(adoptTodayDraft(),"dtp-draft_2026-10-10_strengthFree","the most recently edited of today's drafts opens");
DAY=DOM.daySel.value;
var pend=pendingDrafts().map(function(d){return d._key.slice(10);}).sort().join(",");
eq(pend,"2026-10-09_tue,2026-10-10_sat","the banner offers today's other draft alongside yesterday's");
eq(curDraft.resumed,false,"adopted, not resumed");
/* Resume the other one from the banner: the open session is saved first, then swapped. */
live.secs=900; resumeDraft("dtp-draft_2026-10-10_sat"); DAY=DOM.daySel.value;
eq(parseLS("dtp-draft_2026-10-10_strengthFree").secs,900,"resuming another draft saves the open one first");
eq(DAY,"sat","...then opens the resumed one");
eq(live.secs,300,"...with its own tracked time");
eq(pendingDrafts().map(function(d){return d._key.slice(10);}).sort().join(","),"2026-10-09_tue,2026-10-10_strengthFree","...and the Freeform moves to the banner");
/* A draft whose day the selector can't take (a template since removed) is skipped, not forced. */
resetState(); TODAY="2026-10-10";
DOM.daySel.options=["sat"];
Object.defineProperty(DOM.daySel,"value",{get:function(){return this._v;},set:function(v){ this._v=this.options.indexOf(v)>=0?v:""; },configurable:true});
DOM.daySel.value="sat";
LS["dtp-draft_2026-10-10_gone"]=JSON.stringify({draftId:"x",date:"2026-10-10",day:"gone",savedAt:"2026-10-10T09:00:00.000Z",fields:{}});
eq(adoptTodayDraft(),null,"a draft for a day the selector lacks is not adopted");
eq(DOM.daySel.value,"sat","...and the default day is left selected");

section("Day switch — full adoption, never a half one");
/* The known gap: switching to a day with a same-day draft restored the typed fields only. For a
   pasted Freeform that meant no set rows, and the first edit wiped the draft. */
resetState(); TODAY="2026-10-10"; DAY="sat";
LS[FKEY]=JSON.stringify({draftId:"dFree",date:"2026-10-10",day:"strengthFree",savedAt:"2026-10-10T09:40:00.000Z",
  fields:{"w_0_0_0":"50","r_0_0_0":"10"},freeform:[{n:"Goblet Squat",key:"Goblet Squat",sets:3,rx:"3 × 10"},{n:"Hip Thrust",key:"Hip Thrust",sets:3,rx:"3 × 10"}],
  secs:840,zoneSecs:[0,0,600,0,0,0],pxi:40,duration:840,exNotes:{"strengthFree|0_0":"DB"}});
live.secs=300; live.zoneSecs=[0,0,300,0,0,0];
sessionDraft={key:draftKey(),day:"sat",fields:{},rpe:0,strain:"",note:"",activity:null};
DAY="strengthFree"; emptyForm(["w_0_0_0","r_0_0_0","w_0_1_0","r_0_1_0"]);
restoreSessionDraft();
eq(freeformNames.length,2,"switching to the Freeform day restores its exercise list");
eq(live.zoneSecs[2],600,"...its zone time");
eq(exNoteFor(0,0),"DB","...and its exercise notes");
eq(DOM.w_0_0_0.value,"50","...and its sets");
onSetInput(); flushDraft();
eq((parseLS(FKEY).freeform||[]).length,2,"one edit after the switch keeps the exercise list in the draft");
eq(Object.keys(parseLS(FKEY).fields||{}).length,2,"...and its sets");
eq(parseLS(FKEY).secs,840,"...and its tracked time, not the other day's");
/* A plain re-render of the same day must not roll live time back to the last save. */
live.secs=870; sessionDraft=null; restoreSessionDraft();
eq(live.secs,870,"re-rendering the draft already in hand doesn't reset its live time");

section("Extra sets — two-tap removal");
resetState();
emptyForm(["w_0_0_0","r_0_0_0","w_0_0_1","r_0_0_1","w_0_0_2","r_0_0_2"]);
addSet(0,0);
eq(extraFor(0,0),1,"a set is added");
eq(setArmDel,null,"...unarmed");
/* First tap arms, it does not remove — same convention as armDiscard and the preset delete. */
armRemoveSet(0,0);
eq(setArmDel,"meso02Wed|0_0","the first tap arms this exercise");
eq(extraFor(0,0),1,"...and removes nothing yet");
cancelRemoveSet();
eq(setArmDel,null,"Keep disarms");
eq(extraFor(0,0),1,"...still nothing removed");
armRemoveSet(0,0); removeSet(0,0,3);
eq(extraFor(0,0),0,"the confirming tap removes the set");
eq(setArmDel,null,"...and clears the arm");
/* Adding elsewhere while armed disarms — the armed row was pointing at a set number that just
   moved underneath it. */
addSet(0,0); armRemoveSet(0,0); addSet(0,0);
eq(setArmDel,null,"adding a set clears an armed removal");
eq(extraFor(0,0),2,"...and still adds");
/* The removed row's typed values go with it, so re-adding comes back blank rather than
   resurrecting numbers from a set that was deliberately deleted. */
DOM.w_0_0_4={id:"w_0_0_4",value:"999"}; DOM.r_0_0_4={id:"r_0_0_4",value:"9"};
captureSessionDraft();
eq(sessionDraft.fields.w_0_0_4,"999","precondition: the extra row's value is captured");
removeSet(0,0,3);
eq(sessionDraft.fields.w_0_0_4,undefined,"removing a set drops its weight from the draft");
eq(sessionDraft.fields.r_0_0_4,undefined,"...and its reps");
/* Removing with nothing to remove is a no-op, not a negative count. */
resetState();
removeSet(0,0,3);
eq(extraFor(0,0),0,"removing with no extras leaves the count at zero");

section("Session cards — short rx, Cues, folded blocks");
var RS=function(rx){ var o=rxSplit(rx); return o.short+" | "+o.rest.join(" / "); };
eq(RS("4 × 4–5 @ RPE 8 · 1–2 ramp sets, not logged · then all working sets at one weight · barbell"),"4 × 4–5 · RPE 8 | 1–2 ramp sets, not logged / then all working sets at one weight / barbell","main lift: sets × reps · RPE, the rest to Cues");
eq(RS("3 × 10–12/leg · DB in each hand, arms straight · right → left → rest"),"3 × 10–12/leg | DB in each hand, arms straight / right → left → rest","accessory");
eq(RS("2 × 15 · light, first in session"),"2 × 15 | light, first in session","activation");
eq(RS("3–4 × 8/side @ RPE 6–7, pain-free only"),"3–4 × 8/side · RPE 6–7 | pain-free only","older rx: RPE kept, the comma's tail to Cues");
eq(RS("1 × 30 s each — center / left / right"),"1 × 30 s each | center / left / right","a dash tail to Cues");
eq(RS("18–20 min · conversational · log minutes when done")," | ","no count up front: no short form (the rx stays on show)");
eq(RS("")," | ","no rx");
resetState(); DAY="meso03Mon";
var CB={blocks:[{letter:"A",t:"Activation",mins:4,bells:2,ex:[{key:"Prone Y-Raises",n:"Prone Y-Raises",rx:"2 × 15 · light, first in session",sets:2,note:"Standing note"}]}]};
var ch=blockHtml(CB,0);
ok(ch.indexOf('<div class="ex-short">2 × 15</div>')>0,"card: short rx on line 1");
ok(ch.indexOf('<div class="ex-cues"><div>light, first in session</div><div><span class="ex-note">Standing note</span></div></div>')>0,"...cues and the standing note behind Cues");
ok(ch.indexOf("toggleCues(0,0)")>0&&ch.indexOf("openFocus(0,0,'note')")>0&&ch.indexOf("openFocus(0,0,true)")>0,"...one row: + Set, Cues, Note, Pain");
ok(ch.indexOf('<span>A · Activation · <b>Prone Y-Raises</b> 2 × 15 done</span>')>0,"...and the folded line, ready for when every set is logged");
ok(ch.indexOf('<div class="bells">2 × 1:30</div>')>0,"block header: rounds × duration");
extraSets[setKey(0,0)]=0; painEvents={}; DOM.r_0_0_0={id:"r_0_0_0",value:"15"}; DOM.r_0_0_1={id:"r_0_0_1",value:""};
eq(blockComplete(CB.blocks[0],0),false,"block not complete with a set to go");
DOM.r_0_0_1.value="15"; eq(blockComplete(CB.blocks[0],0),true,"...complete once every set has reps");
DOM.r_0_0_1.value=""; painEvents[setKey(0,0)]=[{set:1,kind:"ache",resolved:false}];
eq(blockComplete(CB.blocks[0],0),true,"...or the exercise was stopped for pain");
eq(blockComplete({ex:[{n:"Bike",sets:0}]},0),false,"a block with no set rows never folds");
delete DOM.r_0_0_0; delete DOM.r_0_0_1; resetState();

section("Extra sets — the rendered controls");
resetState();
var BLK={blocks:[{letter:"A",t:"Main",mins:12,bells:4,
  ex:[{key:"Rack Pull",n:"Rack Pull",rx:"3 × 5",sets:3}]}]};
var bh=blockHtml(BLK,0);
eq((bh.match(/class="set /g)||[]).length+(bh.match(/class="set"/g)||[]).length,3,"programmed sets render");
ok(/addSet\(0,0\)/.test(bh),"every exercise offers + Set");
ok(!/armRemoveSet/.test(bh),"...and no removal control until there is an extra");
extraSets[setKey(0,0)]=1;
bh=blockHtml(BLK,0);
eq((bh.match(/class="set extra"/g)||[]).length,1,"the added row is marked as extra");
ok(/\+1 over 3/.test(bh),"...and the count over the prescription is stated");
/* The wiring itself: − Set must arm, never remove outright. */
ok(/armRemoveSet\(0,0\)/.test(bh),"− Set arms rather than removing");
ok(!/removeSet\(0,0/.test(bh),"...so an unarmed exercise has no one-tap remove in its markup");
setArmDel=setKey(0,0);
var armed=blockHtml(BLK,0);
ok(/removeSet\(0,0,3\)/.test(armed)&&/cancelRemoveSet\(\)/.test(armed),"the armed row offers Remove and Keep");
ok(/Remove set 4\?/.test(armed),"...naming which set goes");
ok(!/addSet\(0,0\)/.test(armed),"...and + Set steps aside so the confirming tap can't mis-hit");
setArmDel=null;

section("Meso 3 set pre-fill — grey weight hints follow set 1");
/* Last time: a pyramid, with a heavier set that wasn't done (no reps) — top working weight is 145. */
var PYR=[{w:"135",r:"8"},{w:"145",r:"6"},{w:"155",r:""}];
eq(weightHint("meso03Mon",PYR,0,""),"145","set 1 hints last time's top working weight, not set 1's");
eq(weightHint("meso03Mon",PYR,1,""),"","...and sets 2+ hint no weight before set 1 has one");
eq(weightHint("meso03Mon",PYR,2,"150"),"150","once set 1 has a weight, later sets hint it, not last time's pyramid");
eq(weightHint("meso03Mon",PYR,5," 150 "),"150","...extra sets too");
eq(weightHint("meso03Mon",null,0,""),"","no Last time: no hint");
eq(weightHint("meso03Sat",[{w:"",r:"10"}],0,""),"","bodyweight last time: no weight hint");
eq(weightHint("meso02Wed",PYR,1,"150"),"145","other days keep last time's set-for-set numbers");
eq(weightHint("meso02Wed",PYR,2,""),"155","...even an undone set's");
/* Set 1's reps come from the same top set, so Same as last fills a real pair. */
var PYR2=[{w:"175",r:"6"},{w:"185",r:"6"},{w:"195",r:"5"},{w:"205",r:""}];
eq(weightHint("meso03Mon",PYR2,0,"")+" × "+repsHint("meso03Mon",PYR2,0),"195 × 5","set 1 hints the top set as a pair: 195 × 5, not 195 × 6");
eq(repsHint("meso03Mon",PYR2,1),"6","sets 2+ keep last time's reps for that set");
eq(repsHint("meso03Sat",[{w:"",r:"10"},{w:"",r:"12"}],0),"12","bodyweight: set 1 hints the best set's reps");
eq(repsHint("meso03Mon",[{w:"20",r:""}],0),"","no done set last time: no reps hint");
eq(repsHint("meso02Wed",PYR2,0),"6","other days: set 1's reps are last time's set 1");
/* A loading-rule step (loadStep) is set 1's hint, over last time's top set; later sets still follow set 1. */
eq(weightHint("meso03Wed",PYR,0,"",{w:150,why:""}),"150","a step: set 1 hints its weight, not last time's 145");
eq(weightHint("meso03Wed",PYR,1,"",{w:150,why:""}),"","...sets 2+ still wait for set 1");
eq(weightHint("meso03Wed",PYR,1,"155",{w:150,why:""}),"155","...then hint set 1's typed weight");
eq(weightHint("meso03Wed",PYR,0,"",null),"145","no step: last time's top set, as before");
eq(weightHint("meso02Wed",PYR,0,"",{w:150,why:""}),"135","non-plan days ignore a step");

resetState(); DAY="meso03Mon";
var realLastFor=lastFor; lastFor=function(){ return PYR; };
var PB={blocks:[{letter:"B",t:"Hinge",mins:12,bells:3,ex:[{key:"Rack Pull",n:"Rack Pull",rx:"",sets:3}]}]};
var ph=blockHtml(PB,0), wph=ph.match(/placeholder="[^"]*" id="w_0_0_\d"/g).map(function(x){return x.split('"')[1];});
var rph=ph.match(/placeholder="[^"]*" id="r_0_0_\d"/g).map(function(x){return x.split('"')[1];});
eq(wph.join(),"145,wt,wt","rendered rows: set 1 hints 145, sets 2–3 wait for set 1");
eq(rph.join(),"6,6,reps","...set 1's reps hint comes from that same top set (145 × 6); sets 2+ keep last time's reps");
DAY="meso02Wed"; ph=blockHtml(PB,0);
eq(ph.match(/placeholder="[^"]*" id="w_0_0_\d"/g).map(function(x){return x.split('"')[1];}).join(),"135,145,155","non-Meso 3 day: the pyramid, unchanged");
lastFor=realLastFor;

/* Live: typing set 1 re-points the hints; a typed value is never touched. */
resetState(); DAY="meso03Mon"; extraSets[setKey(0,0)]=1;
DOM.w_0_0_0={id:"w_0_0_0",value:"150",placeholder:"145"};
DOM.w_0_0_1={id:"w_0_0_1",value:"",placeholder:"wt"};
DOM.w_0_0_2={id:"w_0_0_2",value:"140",placeholder:"wt"};
DOM.w_0_0_3={id:"w_0_0_3",value:"",placeholder:"wt"};
refreshWeightHints(PB.blocks);
eq([1,2,3].map(function(i){return DOM["w_0_0_"+i].placeholder;}).join(),"150,150,150","set 1 = 150 → sets 2, 3 and the extra hint 150");
eq(DOM.w_0_0_2.value,"140","...a typed set keeps its own value");
eq(DOM.w_0_0_0.placeholder+"|"+DOM.w_0_0_0.value,"145|150","...and set 1 itself is left alone");
DOM.w_0_0_0.value="";
refreshWeightHints(PB.blocks);
eq(DOM.w_0_0_1.placeholder,"wt","clearing set 1 takes the hint away again");
DAY="meso02Wed"; DOM.w_0_0_0.value="150"; refreshWeightHints(PB.blocks);
eq(DOM.w_0_0_1.placeholder,"wt","other days: no live re-pointing");
resetState();
/* The wiring lives outside loaded regions; guard it at the source. */
ok(SRC.indexOf("function onSetInput(){ draftHold=false; captureSessionDraft(); scheduleDraftSave(); updatePlanChip(); refreshWeightHints(); syncWeekStepper(); }")>=0,"every set edit re-points the hints (and re-syncs the week stepper)");
ok(SRC.indexOf("restoreSessionDraft(); updatePlanChip(); refreshWeightHints();")>=0,"...and so does a render, after the draft is restored");
ok(SRC.indexOf('placeholder="${escAttr(hr)}"')>=0&&SRC.indexOf("hr=repsHint(curDay(),last,st.i)")>=0,"set mode's reps hint uses the same top set on set 1");
ok(SRC.indexOf('placeholder="${escAttr(hw)}"')>=0&&SRC.indexOf("step=st.i===0?loadStep(curDay(),ex):null, hw=weightHint(curDay(),last,st.i,s1?s1.value:\"\",step)")>=0,"set mode's weight hint follows set 1 too (so Same as last and ±5 use it), and takes the loading-rule step on set 1");
ok(SRC.indexOf("${step&&step.why?`<div class=\"f-why\">${escAttr(step.why)}</div>`:\"\"}")>=0,"...with the reason line under set 1's weight box");
ok(SRC.indexOf('const pw=weightHint(curDay(),last,i,"",step)')>=0,"session rows pass the step to set 1's hint");
ok(SRC.indexOf("lastLineText(lw,lr,")>=0,"...while its Last time line still shows last time's real numbers");

section("Meso 3 loading rule — set 1's hint steps up or holds");
/* One logged session: {rpe, entries:[{key, rx, sets}]}. sets are [w, r] pairs. */
function LG(key,rx,sets,o){ o=o||{};
  var e={key:key,rx:rx,sets:sets.map(function(p){ return {w:p[0]===""?"":String(p[0]),r:p[1]==null?"":String(p[1])}; })};
  if(o.programmed) e.programmed=o.programmed; if(o.symptoms) e.symptoms=o.symptoms;
  return {rpe:o.rpe||0,entries:[e].concat(o.more||[])}; }
function x(n,w,r){ var a=[]; for(var i=0;i<n;i++) a.push([w,r]); return a; }
function stp(day,key,logs){ var r=loadStep(day,exOf(day,key),logs); return r?r.w+" | "+r.why:null; }
var VOL="5 × 6–8 @ RPE 7–8 · 1–2 ramp sets, not logged · then all working sets at one weight", ACC="3 × 10–12/side",
    LP="3 × 10 · full depth · log plates only, same machine weekly · tailbone stays on pad";
onDate(2026,11,10,function(){ /* week 4, Volume: main 5 × 6–8, accessories 3 × 10–12 */
  /* Main lifts: every working set at the top of the range → +5, Rack Pull +10. */
  eq(stp("meso03Mon","Rack Pull",[LG("Rack Pull",VOL,x(5,185,8))]),"195 | ↑ all sets hit 8 last time","Rack Pull: all 5 sets at 8 → +10");
  eq(stp("meso03Wed","Safety Bar Squat",[LG("Safety Bar Squat",VOL,x(5,150,8))]),"155 | ↑ all sets hit 8 last time","Safety Bar Squat: → +5");
  eq(stp("meso03Fri","Romanian Deadlift (DB)",[LG("Romanian Deadlift (DB)",VOL,x(5,135,8))]),"140 | ↑ all sets hit 8 last time","RDL: → +5");
  eq(stp("meso03Mon","Rack Pull",[LG("Rack Pull",VOL,x(4,185,8).concat([[185,7]]))]),"185 | hold: aim for 8","one set short of the top → hold");
  eq(stp("meso03Mon","Rack Pull",[LG("Rack Pull",VOL,x(4,185,8).concat([[185,""]]))]),"185 | hold: aim for 8","a set not done → hold");
  eq(stp("meso03Mon","Rack Pull",[LG("Rack Pull",VOL,x(5,185,9))]),"195 | ↑ all sets hit 8 last time","over the top counts");
  eq(stp("meso03Mon","Rack Pull",[LG("Rack Pull",VOL,x(5,185,8).concat([[185,3]]),{programmed:5})]),"195 | ↑ all sets hit 8 last time","an extra set past the prescription doesn't count against it");
  /* The top is last time's rx (what was asked then); the hold names today's. */
  eq(stp("meso03Fri","Romanian Deadlift (DB)",[LG("Romanian Deadlift (DB)","4 × 6 @ RPE 6–7 · …",x(4,135,6))]),"140 | ↑ all sets hit 6 last time","Baseline's 4 × 6 at 6 → up (judged on last time's rx)");
  eq(stp("meso03Fri","Romanian Deadlift (DB)",[LG("Romanian Deadlift (DB)","4 × 6 @ RPE 6–7 · …",x(3,135,6).concat([[135,5]]))]),"135 | hold: aim for 8","...a hold aims for this week's top");
  /* Accessories: +5, or +2.5 under 20 lb. */
  eq(stp("meso03Wed","SA Chest Press",[LG("SA Chest Press",ACC,x(3,45,12))]),"50 | ↑ all sets hit 12 last time","accessory at 45 → +5");
  eq(stp("meso03Wed","Rope Triceps Pressdown",[LG("Rope Triceps Pressdown",ACC,x(3,17.5,12))]),"20 | ↑ all sets hit 12 last time","17.5 (under 20) → +2.5");
  eq(stp("meso03Wed","Cable Pullover",[LG("Cable Pullover","3 × 10–12",x(3,20,12))]),"25 | ↑ all sets hit 12 last time","20 (not under 20) → +5");
  eq(stp("meso03Mon","Pallof",[LG("Pallof",ACC,x(3,7.5,12))]),"10 | ↑ all sets hit 12 last time","7.5 → 10");
  eq(stp("meso03Mon","Hip Thrust",[LG("Hip Thrust","3 × 10–12",[[80,12],[80,12],[80,11]])]),"80 | hold: aim for 12","accessory one rep short → hold: aim for 12");
  eq(stp("meso03Mon","Suitcase Carry",[LG("Suitcase Carry","2 × 40 yd/side · …",x(2,45,40))]),"50 | ↑ all sets hit 40 yd last time","carry: 40 yd both rounds → +5");
  eq(stp("meso03Fri","Suitcase Carry",[LG("Suitcase Carry","2 × 40 yd/side · …",[[45,40],[45,35]])]),"45 | hold: aim for 40 yd","...short of 40 yd → hold");
  /* Saturday: every set done and session RPE ≤ 7 → +5, Leg Press +10. */
  eq(stp("meso03Sat","Leg Press",[LG("Leg Press",LP,x(3,190,10),{rpe:7})]),"200 | ↑ all sets done at RPE 7 last time","Leg Press: all sets, RPE 7 → +10");
  eq(stp("meso03Sat","SL RDL",[LG("SL RDL","3 × 8/leg · …",x(3,35,8),{rpe:6})]),"40 | ↑ all sets done at RPE 6 last time","SL RDL: RPE 6 → +5");
  eq(stp("meso03Sat","Face Pull",[LG("Face Pull","3 × 12 · …",x(3,15,12),{rpe:6})]),"20 | ↑ all sets done at RPE 6 last time","Face Pull at 15: Saturday's step is +5 even under 20");
  eq(stp("meso03Sat","Leg Press",[LG("Leg Press",LP,x(3,190,10),{rpe:8})]),"190 | hold: RPE 8 last time","RPE 8 → hold");
  eq(stp("meso03Sat","Leg Press",[LG("Leg Press",LP,x(3,190,10))]),"190 | hold: no session RPE last time","no RPE logged → hold, as a reminder");
  eq(stp("meso03Sat","Backward Walking Lunges",[LG("Backward Walking Lunges","3 × 8/leg · …",[[15,8],[15,8],[15,7]],{rpe:6})]),"15 | hold: aim for 8","a set short → hold, whatever the RPE");
  /* Pain: any symptom on that exercise last time holds it, even one that went away. */
  var SYM=function(res){ return [{set:2,kind:"ache",side:"Right",resolved:res}]; };
  eq(stp("meso03Mon","Rack Pull",[LG("Rack Pull",VOL,x(5,185,8),{symptoms:SYM(true)})]),"185 | hold: symptom logged last time","a symptom that went away → hold");
  eq(stp("meso03Mon","Rack Pull",[LG("Rack Pull",VOL,x(5,185,8),{symptoms:SYM(false)})]),"185 | hold: symptom logged last time","...one that stayed → hold");
  eq(stp("meso03Sat","Leg Press",[LG("Leg Press",LP,x(3,190,10),{rpe:6,symptoms:SYM(null)})]),"190 | hold: symptom logged last time","...Saturday too, Check later included");
  eq(stp("meso03Mon","Rack Pull",[LG("Rack Pull",VOL,x(5,185,8)),LG("Rack Pull",VOL,[["",""]],{symptoms:SYM(false)})]),"185 | hold: symptom logged last time","a later session stopped by pain before any set holds it, at the last weight lifted");
  eq(stp("meso03Mon","Rack Pull",[LG("Rack Pull",VOL,x(5,185,8),{more:[{key:"Hip Thrust",rx:ACC,sets:[{w:"80",r:"12"}],symptoms:SYM(false)}]})]),"195 | ↑ all sets hit 8 last time","per exercise: a symptom on another lift that day doesn't hold this one");
  eq(stp("meso03Mon","Rack Pull",[LG("Rack Pull",VOL,x(5,185,8),{symptoms:SYM(true)}),LG("Rack Pull",VOL,x(5,185,8))]),"195 | ↑ all sets hit 8 last time","...and a clean session since lifts the hold");
  /* The most recent session decides. */
  eq(stp("meso03Mon","Rack Pull",[LG("Rack Pull",VOL,x(5,175,8)),LG("Rack Pull",VOL,x(5,185,7))]),"185 | hold: aim for 8","the last session decides, not an older good one");
  /* Nothing to judge: the plain hint stands (null). */
  eq(stp("meso03Mon","Rack Pull",[]),null,"no Last time → no step");
  eq(stp("meso03Mon","Rack Pull",[LG("Rack Pull","",x(5,185,8))]),null,"an rx with no rep count → no step");
  eq(stp("meso03Sat","Backward Walking Lunges",[LG("Backward Walking Lunges","3 × 8/leg",x(3,"",8),{rpe:6})]),null,"bodyweight last time → no step");
  eq(stp("meso03Mon","Band Pull-Aparts",[LG("Band Pull-Aparts","2 × 15",x(2,10,15))])+"|"+stp("meso03Sat","Sled Push",[LG("Sled Push","5 × 50 s",x(5,90,20),{rpe:6})])+"|"+stp("meso03Fri","Bird Dog",[LG("Bird Dog",ACC,x(3,5,12))]),
     "null|null|null","activation, the sled and core keep the plain hint");
  eq(loadStep("meso02Mon",{key:"Rack Pull",prog:"main"},[LG("Rack Pull",VOL,x(5,185,8))]),null,"not a plan day → no step");
  /* Which lifts carry the rule. */
  var flags=[];
  ["meso03Mon","meso03Wed","meso03Fri","meso03Sat"].forEach(function(d){ exList(d).forEach(function(e){ if(e.prog) flags.push(d.slice(6)+" "+e.key+":"+e.prog+(e.inc?"+"+e.inc:"")); }); });
  eq(flags.join(", "),"Mon Rack Pull:main+10, Mon Bulgarian SS:acc, Mon Hip Thrust:acc, Mon Pallof:acc, Mon Suitcase Carry:acc, "+
     "Wed Safety Bar Squat:main, Wed SA Chest Press:acc, Wed Cable Pullover:acc, Wed Rope Triceps Pressdown:acc, "+
     "Fri Romanian Deadlift (DB):main, Fri Neutral-Grip Row:acc, Fri Step-Up:acc, Fri Suitcase Carry:acc, "+
     "Sat Leg Press:sat+10, Sat SL RDL:sat, Sat Face Pull:sat, Sat Backward Walking Lunges:sat","the rule's groups and steps, lift by lift");
  /* Rendered: set 1 hints the step, its reason sits under it (above the plates), nothing typed. */
  resetState(); DAY="meso03Mon";
  LOGS=[LG("Rack Pull",VOL,x(5,185,8))];
  var RPB={blocks:[{letter:"B",t:"Hinge",mins:12,bells:5,ex:[exOf("meso03Mon","Rack Pull")]}]}, rh=blockHtml(RPB,0);
  ok(/placeholder="195" id="w_0_0_0"/.test(rh),"rendered: set 1 hints 195");
  ok(/placeholder="wt" id="w_0_0_1"/.test(rh),"...sets 2+ wait for set 1, as before");
  ok(rh.indexOf('id="w_0_0_0"')<rh.indexOf('<div class="why">↑ all sets hit 8 last time</div>')&&rh.indexOf('id="pl_0_0"')<rh.indexOf('id="w_0_0_0"'),"...the reason under set 1; the plate line is up in line 2");
  ok(rh.indexOf('<div class="ex-l2"><span class="up">↑ try 195</span><span class="plates" id="pl_0_0"></span></div>')>0,"line 2: the step in green, then set 1's plates");
  var L2=function(ex,last,step){ return exLine2Html(ex,0,0,last,step).replace(/<[^>]+>/g,"|").replace(/\|+/g,"|"); };
  eq(L2({key:"Rack Pull",rx:"5 × 6–8",plates:true},[{w:"185",r:"8"},{w:"185",r:"7"}],{w:195,why:"↑ all sets hit 8 last time"}),"|Last 185 × 8|↑ try 195|","line 2: Last time's top set, then ↑ try");
  eq(L2({key:"Bulgarian SS",rx:"3 × 10–12/leg · right → left → rest"},[{w:"25",r:"12"}],{w:25,why:"hold: symptom logged last time"}),"|Last 25 × 12|hold|R → L|","...hold, and R → L on single-side work");
  eq(L2({key:"Suitcase Carry",rx:"2 × 40 yd/side",rUnit:"yd"},[{w:"45",r:"40"}],null),"|Last 45 × 40 yd|","...the second box's unit");
  eq(L2({key:"Backward Walking Lunges",rx:"3 × 8/leg"},[{w:"",r:"8"}],null),"|Last 8 reps|","...bodyweight: reps only");
  eq(L2({key:"Pallof",rx:"3 × 8"},null,null),"|","...nothing last time: an empty line");
  ok(!/value="\d/.test(rh),"...and no box is given a value");
  LOGS=[LG("Rack Pull",VOL,x(5,185,8),{symptoms:SYM(true)})]; rh=blockHtml(RPB,0);
  ok(/placeholder="185" id="w_0_0_0"/.test(rh)&&rh.indexOf('<div class="why">hold: symptom logged last time</div>')>0,"pain-flagged: holds at 185, and says why");
  LOGS=[]; rh=blockHtml(RPB,0);
  ok(rh.indexOf('class="why"')<0,"no Last time: no reason line");
  resetState();
});
onDate(2026,12,8,function(){ /* week 8, Deload */
  eq(stp("meso03Mon","Rack Pull",[LG("Rack Pull",VOL,x(5,185,8))]),"185 | hold: Deload week","Deload: always hold, even after a full session");
  eq(stp("meso03Sat","Leg Press",[LG("Leg Press",LP,x(3,190,10),{rpe:6})]),"190 | hold: Deload week","...Saturday too");
  eq(stp("meso03Wed","SA Chest Press",[LG("SA Chest Press",ACC,x(3,45,12))]),"45 | hold: Deload week","...and accessories");
});

section("Plate math — per side, heaviest first, every plate-loaded lift");
eq(plateText(135,45),"135 lb → 45 per side","135");
eq(plateText(165,45),"165 lb → 45 · 10 · 5 per side","165: heaviest first (not 35 · 25)");
eq(plateText(185,45),"185 lb → 45 · 25 per side","185");
eq(plateText(195,45),"195 lb → 45 · 25 · 5 per side","195");
eq(plateText(225,45),"225 lb → 45 · 45 per side","225");
eq(plateText(187,45),"187 lb → can't load, nearest 185 lb: 45 · 25 per side","odd weight: says so, and the nearest loadable total, lighter side");
eq(plateText(188,45),"188 lb → can't load, nearest 190 lb: 45 · 25 · 2.5 per side","...or heavier, when that's nearer");
eq(plateText(187.5,45),"187.5 lb → can't load, nearest 185 lb: 45 · 25 per side","...a tie goes to the lighter");
eq(plateText(140,45),"140 lb → 45 · 2.5 per side","2.5s load");
eq(plateText(125,45),"125 lb → 35 · 5 per side","35s load");
eq(plateText(315,45),"315 lb → 45 · 45 · 45 per side","three 45s");
eq(plateText(45,45),"45 lb → bar only","the bar alone");
eq(plateText(47,45),"47 lb → can't load, nearest 45 lb: bar only","...or nearest to it");
eq(plateText(40,45),"","lighter than the bar: no line");
eq(plateText("",45)+plateText("wt",45)+plateText(0,45),"","nothing entered: no line");
eq(plateText("195",45),"195 lb → 45 · 25 · 5 per side","a box's string value works");
eq(plateText(195,null),"","no bar weight: no line");
eq(plateBreakdown(195,45).plates.reduce(function(a,b){return a+b;},0)*2+45,195,"plates add back up to the total");
/* Leg Press: no bar, plates only. */
eq(plateText(200,0),"200 lb → 45 · 45 · 10 per side","Leg Press 200 on a 0 bar");
eq(plateText(180,0),"180 lb → 45 · 45 per side","Leg Press 180");
eq(plateText(2,0),"","a 0 bar never shows an empty load");
eq(plateText(95,35),"95 lb → 25 · 5 per side","a lighter (35 lb) class bar");
/* Ramp sets: ~50% and ~75%, each rounded to what loads, never below the bar. */
eq(rampText(185,45,[.5,.75]),"Ramp sets · not logged\n50% · 95 lb → 25 per side\n75% · 140 lb → 45 · 2.5 per side","Rack Pull 185: two ramps (92.5 is halfway → 95, one plate beats three)");
eq(rampText(225,45,[.5,.75]),"Ramp sets · not logged\n50% · 115 lb → 35 per side\n75% · 170 lb → 45 · 10 · 5 · 2.5 per side","225: 112.5 halfway → 115 (one 35 beats 25 · 5 · 2.5), 168.75 → 170 (not halfway: nearest)");
eq(rampText(65,45,[.5,.75]),"Ramp sets · not logged\n50% · 45 lb → bar only\n75% · 50 lb → 2.5 per side","light work: a ramp never goes below the bar");
eq(rampText(195,45,[.5]),"Warm-up · not logged\n50% · 95 lb → 25 per side","97.5 halfway, 95 and 100 both one plate a side → the lighter");
eq(rampText(205,45,[.5]),"Warm-up · not logged\n50% · 100 lb → 25 · 2.5 per side","102.5 halfway, 100 and 105 both two plates a side → the lighter");
eq(rampText(275,45,[.5]),"Warm-up · not logged\n50% · 135 lb → 45 per side","137.5 halfway → 135 (one 45) beats 140 (45 · 2.5): fewer plates can be the lighter one too");
eq(plateText(187.5,45),"187.5 lb → can't load, nearest 185 lb: 45 · 25 per side","working sets keep the plain rule: a halfway total still goes lighter");
eq(rampText(200,0,[.5]),"Warm-up · not logged\n50% · 100 lb → 45 · 5 per side","Leg Press: one warm-up at 50%");
eq(rampText("",45,[.5,.75])+rampText(185,null,[.5,.75])+rampText(185,45,null)+rampText(40,45,[.5]),"","no weight, no bar, no ramps, or below the bar: nothing");
/* Bar weight per exercise, from the settings, else its default. */
var savedSsb=pxiSet.ssbBar, savedBars=pxiSet.bars; pxiSet.ssbBar=null; pxiSet.bars={};
eq(barFor({key:"Safety Bar Squat",plates:true}),45,"Back Squat (key Safety Bar Squat) not set → a 45 lb straight bar");
eq(barFor({key:"Rack Pull",plates:true}),45,"Rack Pull defaults to 45");
eq(barFor({key:"Romanian Deadlift (DB)",plates:true}),45,"RDL defaults to 45");
eq(barFor({key:"Hip Thrust",plates:true}),45,"Hip Thrust defaults to 45");
eq(barFor({key:"Leg Press",plates:true}),0,"Leg Press is plates only (0)");
eq(barFor({key:"Some New Lift",plates:true}),45,"a lift newly marked plate-loaded gets 45");
eq(barFor({key:"Rack Pull"}),null,"not marked plate-loaded → no plates");
eq(barFor({}),null,"...nor an exercise with no key");
pxiSet.ssbBar=65;
eq(barFor({key:"Safety Bar Squat",plates:true}),65,"Back Squat's bar edited to 65 → 65 (still stored as pxiSet.ssbBar)");
eq(plateText(155,65),"155 lb → 45 per side","...and the plates use it: 155 on a 65 bar");
pxiSet.bars={"Hip Thrust":35,"Rack Pull":0};
eq(barFor({key:"Hip Thrust",plates:true}),35,"Hip Thrust's bar edited to 35");
eq(barFor({key:"Rack Pull",plates:true}),0,"...an edited 0 is kept, not mistaken for unset");
eq(barFor({key:"Romanian Deadlift (DB)",plates:true}),45,"...and the others keep their defaults");
pxiSet.ssbBar=savedSsb; pxiSet.bars=savedBars;
/* Which lifts get it: the three main lifts (with two ramps), Hip Thrust, Leg Press (one warm-up). */
onDate(2026,11,10,function(){
  var withPl=[];
  ["meso03Mon","meso03Wed","meso03Fri","meso03Sat","meso03Tue","meso03Thu"].forEach(function(d){
    exList(d).forEach(function(e){ if(e.plates) withPl.push(e.key+":"+(e.ramps?e.ramps.join("/"):"-")); });
  });
  eq(withPl.sort().join(),"Hip Thrust:-,Leg Press:0.5,Rack Pull:0.5/0.75,Romanian Deadlift (DB):0.5/0.75,Safety Bar Squat:0.5/0.75","plate-loaded: main lifts with two ramps, Leg Press with one warm-up, Hip Thrust with none");
});
onDate(2026,9,10,function(){ ok(!exList("fullBodyB").some(function(e){return e.plates;}),"earlier blocks' templates (Meso 1's goblet-or-safety-bar squat) have none"); });
/* Rendered: ramps above set 1, a plate line under every set of a plate lift, none elsewhere. */
resetState(); DAY="meso03Mon";
var PBB={blocks:[{letter:"B",t:"Hinge",mins:12,bells:3,ex:[{key:"Rack Pull",n:"Rack Pull",rx:"",sets:3,plates:true,ramps:[.5,.75]},{key:"Pallof",n:"Pallof",rx:"",sets:3}]}]};
var pbh=blockHtml(PBB,0);
eq((pbh.match(/class="plates"/g)||[]).length,3,"a plate line under each of the plate lift's sets");
ok(pbh.indexOf('id="rp_0_0"')<pbh.indexOf('id="w_0_0_0"'),"...the ramps above set 1");
ok(pbh.indexOf('id="pl_0_0"')<pbh.indexOf('id="w_0_0_0"')&&pbh.indexOf('id="w_0_0_1"')<pbh.indexOf('id="pl_0_0_1"'),"...set 1's line up in line 2, each later set's under its own row");
ok(pbh.indexOf('id="pl_0_1')<0&&pbh.indexOf('id="rp_0_1"')<0,"...and none on a lift that isn't plate-loaded");
/* Live: follows set 1's typed weight, else its hint; nothing written to any input. */
DOM.w_0_0_0={id:"w_0_0_0",value:"",placeholder:"185"}; DOM.w_0_0_1={id:"w_0_0_1",value:"",placeholder:"wt"};
DOM.w_0_0_2={id:"w_0_0_2",value:"",placeholder:"wt"}; DOM.pl_0_0={id:"pl_0_0",textContent:""}; DOM.rp_0_0={id:"rp_0_0",textContent:""};
DOM.pl_0_0_1={id:"pl_0_0_1",textContent:""}; DOM.pl_0_0_2={id:"pl_0_0_2",textContent:""};
DOM.w_0_1_0={id:"w_0_1_0",value:"",placeholder:"80"};
refreshWeightHints(PBB.blocks);
eq(DOM.pl_0_0.textContent,"185 lb → 45 · 25 per side","hinted set 1: plates for the hint");
eq(DOM.rp_0_0.textContent,"Ramp sets · not logged\n50% · 95 lb → 25 per side\n75% · 140 lb → 45 · 2.5 per side","...and ramps for it");
eq(DOM.w_0_0_0.value,"","...and the box stays empty — display only");
eq(DOM.pl_0_0_1.textContent+DOM.pl_0_0_2.textContent,"","sets 2+: no line while they match set 1");
DOM.w_0_0_0.value="195"; refreshWeightHints(PBB.blocks);
eq(DOM.pl_0_0.textContent,"195 lb → 45 · 25 · 5 per side","typed set 1: plates for what's typed");
ok(/50% · 95 lb → 25 per side\n75% · 145 lb/.test(DOM.rp_0_0.textContent),"...and the ramps follow it (97.5 → 95, 146.25 → 145)");
DOM.w_0_0_1.value="195"; DOM.w_0_0_2.value="205"; refreshWeightHints(PBB.blocks);
eq(DOM.pl_0_0_1.textContent,"","set 2 typed the same as set 1: no repeat line");
eq(DOM.pl_0_0_2.textContent,"205 lb → 45 · 35 per side","set 3 typed heavier: its own line");
DOM.w_0_0_2.value=""; refreshWeightHints(PBB.blocks);
eq(DOM.pl_0_0_2.textContent,"","...cleared again: gone");
DOM.w_0_0_0.value=""; DOM.w_0_0_0.placeholder="wt"; DOM.w_0_0_1.value=""; refreshWeightHints(PBB.blocks);
eq(DOM.pl_0_0.textContent+DOM.rp_0_0.textContent,"","no weight typed or hinted: no line, no ramps");
/* Back Squat with nothing entered: plates on the 45 lb bar, no prompt. */
savedSsb=pxiSet.ssbBar; pxiSet.ssbBar=null;
var SQB={blocks:[{letter:"B",t:"Squat",mins:12,bells:3,ex:[{key:"Safety Bar Squat",n:"Back Squat",rx:"",sets:3,plates:true,ramps:[.5,.75]}]}]};
DOM.w_0_0_0.placeholder="135"; refreshWeightHints(SQB.blocks);
eq(DOM.pl_0_0.textContent,"135 lb → 45 per side","Back Squat unset: plates on a 45 lb bar");
eq(DOM.rp_0_0.textContent,"Ramp sets · not logged\n50% · 65 lb → 10 per side\n75% · 100 lb → 25 · 2.5 per side","...with its ramps (67.5 halfway → 65, one plate)");
pxiSet.ssbBar=savedSsb;
ok(SRC.indexOf("BAR_MISSING")<0&&SRC.indexOf("safety bar's weight")<0,"no safety-bar prompt left anywhere");
eq(BAR_NAMES["Safety Bar Squat"],"Back Squat","Bar weights card names it Back Squat");
resetState();
ok(SRC.indexOf('placeholder="${escAttr(hw)}" oninput="focusPlates()"')>=0,"set mode: the plate line follows the weight box as it's typed");
ok(SRC.indexOf("${ex.plates?`<div class=\"f-plates\"")>=0,"...on every set's screen of a plate lift");
ok(SRC.indexOf("${ex.plates&&ex.ramps&&st.i===0?`<div class=\"f-ramps\"")>=0,"...with the ramps on set 1's screen");
ok(SRC.indexOf('if(p==="w") focusPlates();')>=0,"...and as ±5 steps it");
loadRegions(region("function focusPlateText(total,bar){","/* The plate line in set mode,"));
eq(focusRampText("155",45,[.5,.75]),"Ramps: 75 · 115","set mode's ramps: one compact line, same loads as the session page");
eq(focusRampText("185",45,[.5,.75]),"Ramps: 95 · 140","...halfway ramp takes fewer plates (95, not 90)");
eq(focusRampText("180",0,[.5]),"Warm-up: 90","...Leg Press's single warm-up");
eq(focusRampText("",45,[.5,.75]),"","...nothing without a working weight");
eq(focusPlateText("160",45),"per side 57.5 = 45 + 10 + 2.5","set mode's plate line reads per side, plates summed");
eq(focusPlateText("187",45),"can't load 187 · nearest 185\nper side 70 = 45 + 25","...an unloadable weight names the nearest, as on the session page");
eq(focusPlateText("45",45),"bar only","...the empty bar");
eq(focusPlateText("40",45),"","...nothing below the bar");
eq(focusPlateText("180",0),"per side 90 = 45 + 45","...Leg Press: plates only");
ok(SRC.indexOf('if(k==="Safety Bar Squat") pxiSet.ssbBar=v>0?v:null;')>=0&&SRC.indexOf('savePxiSet();\n  }));')>=0,"bar weights are settings, saved with the scoring settings (safety bar still in ssbBar)");

section("Meso 3 Wednesday squat — Back Squat on the old key");
var NEWCUE="straight bar · grip wide enough that elbows stay comfortable · back off if there's pain or pinky/ring-finger tingling";
Object.keys(PHASE_DATES).forEach(function(ph){
  var d=PHASE_DATES[ph];
  onDate(d[0],d[1],d[2],function(){
    var sq=exList("meso03Wed").filter(function(e){return e.key==="Safety Bar Squat";});
    eq(sq.length,1,ph+": one squat, still on the Safety Bar Squat key (Last time / past logs link up)");
    eq(sq[0].n,"Back Squat",ph+": named Back Squat");
    ok(sq[0].rx.indexOf(NEWCUE)>=0,ph+": the straight-bar elbow/tingling cue");
    ok(!/handles|reach back|safety bar/i.test(sq[0].rx+" "+sq[0].n),ph+": no safety-bar wording left");
  });
});
eq(entryName({name:"Safety Bar Squat",key:"Safety Bar Squat"}),"Back Squat","History: an entry saved before the rename reads Back Squat");
eq(entryName({name:"Goblet or Safety Bar Squat",key:"Safety Bar Squat"}),"Goblet or Safety Bar Squat","...Meso 1's goblet-or-safety-bar entries keep their name");
eq(entryName({name:"Rack Pull",key:"Rack Pull"}),"Rack Pull","...everything else unchanged");
/* Form Reference: Meso 3's Back Squat shows the straight-bar entry; Meso 1 keeps the safety bar's. */
loadRegions(region("const FORM_GLOSSARY=","function toggleFormRefPanel(){"));
onDate(2026,11,25,function(){
  var fr=formReferenceHtml(realSession(8,"meso03Wed"));
  ok(fr.indexOf("Back Squat (straight bar)")>=0,"Meso 3 Wednesday: Form Reference shows Back Squat (straight bar)");
  ok(fr.indexOf("Bar sits on the upper traps (high-bar).")>=0&&fr.indexOf("widen your grip first. Back off if there's pain.")>=0,"...with the straight-bar wording");
  ok(!/handles in front|reaching back|excluded version|camber/i.test(fr),"...and none of the safety-bar text (Chest Press's own \"handles\" is fine)");
  ok(fr.indexOf("undefined")<0,"...no empty status line");
});
onDate(2026,9,10,function(){
  var fr1=formReferenceHtml(realSession(8,"fullBodyB"));
  ok(/handles in front/.test(fr1)&&fr1.indexOf("Back Squat (straight bar)")<0,"Meso 1's goblet-or-safety-bar squat keeps the safety-bar entry");
});
ok(SRC.indexOf("${escAttr(dropParens(entryName(e)))}")>=0&&SRC.indexOf("- ${entryName(e)}: prescribed")>=0,"the History snapshot (symptoms and notes sit under it) and Copy summary use the display name");

section("History — list and session snapshot");
(function(){
  var L=function(date,day,name,medal,entries,extra){ var o={date:date,day:day,name:name,medal:medal,entries:entries||[]}; for(var k in extra||{}) o[k]=extra[k]; return o; };
  var lift=[{key:"Rack Pull",name:"Rack Pull",rx:"4 × 4–5 @ RPE 8 · ramp",sets:[{w:"185",r:"5"},{w:"185",r:"5"},{w:"185",r:"4"},{w:"",r:""}]},
            {key:"Romanian Deadlift (DB)",name:"Romanian Deadlift (barbell)",rx:"3 × 6–8",sets:[{w:"155",r:"8"},{w:"155",r:"8"},{w:"155",r:"7"}]},
            {key:"Pallof",name:"Pallof Press",rx:"2 × 10/side",sets:[{w:"",r:"10"},{w:"",r:"10"},{w:"",r:"10"}],extra:1,programmed:2}];
  var logs=[
    L("2026-11-23T17:00:00","meso03Mon","MONDAY — Rack Pull","SILVER",lift),
    L("2026-11-10T17:00:00","meso03Tue","ZONE 2 STATIONS — Optional","GOLD",[{key:"Conditioning Station",name:"Upright bike",rx:"8 × 20 s work / 10 s rest",sets:[{w:"",r:"8"}]},{key:"Conditioning Station",name:"Curtsy lunge",rx:"8 × 20 s work / 10 s rest",sets:[{w:"",r:"7"}]}],{duration:1700,zoneMins:[0,2,22,3,0,0]}),
    L("2026-11-30T17:00:00","meso03Mon","MONDAY — Rack Pull","GOLD",lift,{plan:{done:9,total:9,prog:1},duration:3000}),
    L("2026-12-06T10:00:00","sun","SUNDAY — Recovery","Done ✓",[]),
    L("2026-08-20T17:00:00","fullBodyA","FULL BODY A","BRONZE",lift),
    {date:"2026-12-02T08:00:00",day:"meso03Wed",type:"rest",medal:"Rest ✓",entries:[],name:"Rest"}];
  var g=histGroups(logs,"all",null);
  eq(g.map(function(x){return x.items.join(",");}).join(" | "),"3,5,2 | 0 | 1 | 4","weeks newest first, sessions newest first within a week");
  eq(g[0].mon.getDate()+"–"+g[0].sun.getDate(),"30–6","...a week runs Mon Nov 30 – Sun Dec 6");
  eq(JSON.stringify(g[0].tally),'{"GOLD":1,"SILVER":0,"BRONZE":0}',"...with a medal tally (rest/done don't count)");
  eq(histWeekLabel(g[0],"meso03"),"WEEK 7 · NOV 30 – DEC 6","label: WEEK 7 · NOV 30 – DEC 6");
  eq(histWeekLabel(g[3],"meso03"),"MESO 1 · WEEK 1 · AUG 17 – 23","an earlier block's week says which block, same-month range shortened");
  eq(histGroups(logs,"lifts",null).map(function(x){return x.items.join(",");}).join(" | "),"2 | 0 | 4","Lifts only: lift days from every block, rest days left out");
  eq(histGroups(logs,"cycle",new Date(2026,9,19)).map(function(x){return x.items.join(",");}).join(" | "),"3,5,2 | 0 | 1","This cycle: from the cycle's first day");
  eq(JSON.stringify(setsDone(logs[0])),'{"done":8,"total":9}',"sets done/total: empty set not done, extra set capped at the prescription");
  eq(JSON.stringify(setsDone(logs[2])),'{"done":9,"total":9}',"...a plan-medalled day uses its stamped count");
  eq(topLiftText(logs[0]),"Rack Pull 185 × 5 × 3","top lift: heaviest top set × sets at that weight");
  eq(topLiftText({entries:[lift[1]]}),"RDL 155 × 8 × 3","...Romanian Deadlift reads RDL, no parenthetical");
  eq(histLine(logs[0]),"Rack Pull 185 × 5 × 3 · 8/9 sets","row line: top lift + sets");
  eq(histLine(logs[1]),"2 stations · 28 min · Z2 22 min","stations day: stations and minutes");
  eq(histLine(logs[5]),"Rest day","rest day");
  eq(histName("MONDAY — Rack Pull + Squat"),"Rack Pull + Squat","row name drops the weekday (the date line has it)");
  eq([setChip({w:"155",r:"5"},""),setChip({w:"",r:"8"},""),setChip({w:"25",r:"40"},"yd"),setChip({w:"",r:"45"},"sec"),setChip({w:"",r:"20"},"min"),setChip({w:"40",r:"8"},"rds"),setChip({w:"",r:"8"},"rds"),setChip({w:"",r:""},"")].join(" "),
     "155×5 BW×8 25×40yd 45s 20 min 40×8 rds 8 rds ","set chips: 155×5, BW×8, 25×40yd, 45s, 20 min, 40×8 rds, 8 rds; an empty set gets none");
  eq(rxShortAt("4 × 4–5 @ RPE 8 · 1–2 ramp sets"),"4 × 4–5 @ RPE 8","short rx keeps the @");
  /* Blocks and timings from the template of the session's own date. */
  var tplAt=function(y,m,d,day,cb){ return onDate(y,m,d,function(){ return cb(realSession(8,day)); }); };
  var tpl=tplAt(2026,11,30,"meso03Mon",function(s){return s;});
  var real={day:"meso03Mon",entries:tpl.blocks.reduce(function(a,b){ return a.concat(b.ex.filter(function(x){return x.sets>0&&x.n;}).map(function(x){return {key:x.key,name:x.n,rx:x.rx,sets:[{w:"50",r:"5"}]};})); },[])};
  var sb=snapBlocks(real,tpl);
  eq(sb.map(function(b){return b.name;}).join(" | "),tpl.blocks.filter(function(b){return b.ex.some(function(x){return x.sets>0&&x.n;});}).map(function(b){return b.letter+" · "+b.t;}).join(" | "),"snapshot: every template block with logged work, in order");
  ok(sb.every(function(b){return b.name!=="Other";}),"...nothing left over when the names match");
  var mainB=tpl.blocks.filter(function(b){return b.bells>1;})[0];
  eq(sb.filter(function(b){return b.name===mainB.letter+" · "+mainB.t;})[0].timing,mainB.bells+" × "+fmt(interval(mainB)),"...timing as bells × interval");
  var renamed={entries:[{key:"Safety Bar Squat",name:"Safety Bar Squat",rx:"",sets:[]},{key:"Mystery",name:"Mystery lift",rx:"",sets:[]}]};
  var wed=tplAt(2026,12,2,"meso03Wed",function(s){return s;});
  var sb2=snapBlocks(renamed,wed);
  ok(sb2[0].name!=="Other"&&sb2[0].rows[0].e.name==="Safety Bar Squat","an old name still finds its block by key");
  eq(sb2[sb2.length-1].name+" "+sb2[sb2.length-1].rows[0].e.name+" "+sb2[sb2.length-1].timing,"Other Mystery lift ","...and an unmatched entry lands in Other, no timing");
  var none=snapBlocks(renamed,null);
  eq(none.length+" "+none[0].name+" "+none[0].timing,"1  ","no template: one plain list, no block names or timings");
  var stn=tplAt(2026,11,10,"meso03Tue",function(s){return s;});
  var sb3=snapBlocks(logs[1],stn);
  eq(sb3.map(function(b){return b.name+"="+b.rows[0].e.name+"/"+b.rows[0].unit;}).join(" | "),"A · Station 1=Upright bike/rds | B · Station 2=Curtsy lunge/rds","stations match by name, never by the shared key, and log rounds");
  eq(sb3[0].timing,"8 × 20/10 s","...timed as the run times them, not the card's 5 min");
})();

section("HEP — rebuilt, keys unchanged");
resetState();
/* Every key the July plan logged under, so old hepDetail_* history still has a home. */
var JULY_KEYS=["b1_levator","b1_scapwallslides","b1_pillowcase","b1_pronechest","b1_wallball","b1_elbowdist",
  "b1_wristdev","b1_plankscap","b1_isometricIR","b1_subscap","b1_wristflex","b1_toothbrush","b1_pushups","b1_bicep",
  "float_arom","float_finkelstein","float_cupping","float_doorway","float_lat","float_calf","float_kt",
  "float_diagonal","float_nightsplint"];
var ALL_KEYS=[]; HEP_BLOCKS.forEach(function(b){ b.ex.forEach(function(e){ ALL_KEYS.push(e.key); }); });
JULY_KEYS.forEach(function(k){ ok(ALL_KEYS.indexOf(k)>=0,"July key survives: "+k); });
eq(ALL_KEYS.length,JULY_KEYS.length+5,"...plus exactly five new items (Scap pull-ups, Meso 4)");
eq(ALL_KEYS.filter(function(k,i){ return ALL_KEYS.indexOf(k)!==i; }).length,0,"no key appears twice");
var B1=HEP_BLOCKS[0], LIB=HEP_BLOCKS[2];
eq(B1.hepIdx,0,"B1 keeps hepIdx 0");
eq(B1.ex.map(function(e){return e.key;}).join(","),
   "b1_scapwallslides,b1_scappullup,b1_levator,b1_fingerspreads,b1_platepinch,b1_ulnarslider,b1_radialglide","B1 runs in the new order (Pillowcase and wall ball circles out, Scap pull-ups in)");
eq(HEP_BLOCKS[1].ex.map(function(e){return e.key;}).join(","),"float_nightsplint","Float is night elbow position only");
ok(["b1_pillowcase","b1_wallball"].every(function(k){ return LIB.ex.some(function(e){return e.key===k&&e.dormant&&/Meso 04/.test(e.reason);}); }),"Pillowcase and wall ball circles moved to the Library, dormant, with the reason");
eq(JSON.stringify(B1.ex[1].days),"[3]","Scap pull-ups are on Wednesdays only");
ok(/C handles/.test(B1.ex[1].n)&&/C handles · quick reps, no long hang/.test(B1.ex[1].rx)&&/N = neutral posts: too wide/.test(B1.ex[1].note),"...named for the C handles, with the handle map behind Cues");
ok(LIB.library&&LIB.hepIdx==null,"Library is read-only and has no daily target");
eq(LIB.ex.filter(function(e){return e.retire;}).map(function(e){return e.key;}).sort().join(","),
   "b1_elbowdist,b1_wristdev,float_arom","exactly the three July items are marked retire-pending");
eq(hepTargetIdx().join(","),"0","only B1 counts toward the daily score");
/* Auto-complete: Library logs never tick B1, and B1 needs all of today's own items — six, or seven
   on a Wednesday. */
pinDate(2026,12,19); /* a Saturday */
var det={}; LIB.ex.forEach(function(e){ det[e.key]=[1]; });
autoCheckHepBlocks(det); eq(loadHep()[0],false,"logging every Library item does not complete B1");
B1.ex.filter(function(e){return e.key!=="b1_scappullup"&&e.key!=="b1_radialglide";}).forEach(function(e){ det[e.key]=[1]; });
autoCheckHepBlocks(det); eq(loadHep()[0],false,"five of six B1 items does not complete it");
det.b1_radialglide=[8];
autoCheckHepBlocks(det); eq(loadHep()[0],true,"the sixth completes B1 on a Saturday — no Scap pull-ups needed");
resetState(); pinDate(2026,12,23); /* a Wednesday */
det={}; B1.ex.filter(function(e){return e.key!=="b1_scappullup";}).forEach(function(e){ det[e.key]=[1]; });
autoCheckHepBlocks(det); eq(loadHep()[0],false,"on a Wednesday the other six don't complete it");
det.b1_scappullup=[5];
autoCheckHepBlocks(det); eq(loadHep()[0],true,"...Scap pull-ups do");
unpinDate(); resetState();

section("HEP — prescribed set boxes, logged as typed");
/* The real renderHepTab(), with its title line and date label stubbed. */
loadRegions("var todayLabel=function(){return \"Sun, Sep 20\";};\n"+region("/* ---- shared stopwatch","/* ================= LIVE HR"));
var HEP_SETS={b1_scapwallslides:2,b1_scappullup:2,b1_levator:2,b1_fingerspreads:2,b1_platepinch:2,
              b1_ulnarslider:2,b1_radialglide:2,float_nightsplint:1};
var HEP_SIDES=["b1_levator","b1_fingerspreads","b1_platepinch","b1_ulnarslider","b1_radialglide"];
HEP_BLOCKS.slice(0,2).forEach(function(b){ b.ex.forEach(function(e){
  eq(e.sets,HEP_SETS[e.key],e.key+": "+HEP_SETS[e.key]+" prescribed sets");
  eq(!!e.sides,HEP_SIDES.indexOf(e.key)>=0,"...per side: "+(HEP_SIDES.indexOf(e.key)>=0));
}); });
function hepRender(){ DOM.title={id:"title",textContent:""}; var m={innerHTML:""}; renderHepTab(m); return m.innerHTML; }
function hepBoxes(h,key){ return (h.match(new RegExp('id="hepIn_'+key+'_\\d+"','g'))||[]).length; }
resetState(); pinDate(2026,12,23); /* a Wednesday: Scap pull-ups on the list */
var H=hepRender();
Object.keys(HEP_SETS).forEach(function(k){ var n=HEP_SETS[k]*(HEP_SIDES.indexOf(k)>=0?2:1); eq(hepBoxes(H,k),n,k+": renders exactly its prescribed boxes ("+n+")"); });
ok(/<div class="hh-n" id="hepCount">0\/7<\/div>/.test(H),"Wednesday: 7 items");
ok(/id="hxc_b1_scappullup"[^>]*><div>C handles<\/div><div>quick reps, no long hang<\/div><div>shoulder blades down and back, elbows straight<\/div>/.test(H),"...Scap pull-ups' cue behind Cues");
pinDate(2026,12,19); /* a Saturday, for the rest of the section */
H=hepRender();
eq(hepBoxes(H,"b1_scappullup"),0,"Saturday: no Scap pull-ups");
ok(!/hepIn_b1_pillowcase|hepIn_b1_wallball/.test(H),"...and no Pillowcase or wall ball boxes any day");
/* Per-side: each set row holds its R box then its L box, side by side. */
ok(/<span class="n">1<\/span><input inputmode="decimal" placeholder="R sec" id="hepIn_b1_levator_0"[^>]*><input inputmode="decimal" placeholder="L sec" id="hepIn_b1_levator_1"[^>]*><\/div>/.test(H),"per-side set 1: R and L boxes on one row, right first");
ok(/<span class="n">2<\/span><input inputmode="decimal" placeholder="R reps" id="hepIn_b1_ulnarslider_2"/.test(H),"...set 2 starts with R again (box 3)");
eq((H.match(/<span class="n">\d+<\/span>/g)||[]).length,2+2+2+2+2+2+1,"one numbered row per set, not per box");
ok(H.indexOf('<span class="hx-name">Levator scap stretch</span><span class="hx-amt">2 × 30 s per side</span>')>=0,"an item's dose on the right");
ok(!/logHepEntry|>Log</.test(H),"no Log button");
ok((H.match(/id="hepIn_[^"]*"/g)||[]).every(function(x){ return /_\d+"$/.test(x); }),"no free-entry input left — every input is a numbered set box");
ok(/id="hepIn_b1_levator_0" value="" oninput="hepBoxInput\('b1_levator',4\)"/.test(H),"each box saves on input, no second tap");
ok(/placeholder="R sec" id="hepIn_b1_levator_0"/.test(H)&&/placeholder="reps" id="hepIn_b1_scapwallslides_0"/.test(H)&&/placeholder="done" id="hepIn_float_nightsplint_0"/.test(H),"placeholders: R/L sec, reps, done");
ok(!/hepIn_b1_pronechest/.test(H),"Library stays read-only");
/* Typing in a box logs it straight away. */
function hepType(key,i,v){ var id="hepIn_"+key+"_"+i; DOM[id]={id:id,value:v}; }
hepType("b1_levator",0,"30"); hepType("b1_levator",1,""); hepBoxInput("b1_levator",4);
eq(JSON.stringify(loadHepDetail().b1_levator),"[30]","typing box 1 logs it at once");
hepType("b1_levator",1,"25"); hepBoxInput("b1_levator",4);
eq(JSON.stringify(loadHepDetail().b1_levator),"[30,25]","...box 2 too");
hepType("b1_levator",0,"35"); hepBoxInput("b1_levator",4);
eq(JSON.stringify(loadHepDetail().b1_levator),"[35,25]","editing a box replaces its value instead of adding one");
hepType("b1_levator",0,"0"); hepType("b1_levator",1,"abc"); hepBoxInput("b1_levator",4);
ok(!("b1_levator" in loadHepDetail()),"clearing to nothing valid removes the item");
H=hepRender(); hepType("b1_scapwallslides",0,"10"); hepBoxInput("b1_scapwallslides",2);
ok(/id="hepIn_b1_scapwallslides_0" value="10"/.test(hepRender()),"a logged value is shown in its box on re-render");
/* A day logged under the old 3-entry cap keeps all three. */
saveHepDetail({b1_scapwallslides:[10,10,8]});
eq(hepBoxes(hepRender(),"b1_scapwallslides"),3,"an old 3-entry day keeps a box per logged value");
/* Logging the eighth B1 item through its boxes completes B1, as before. */
resetState(); saveHepDetail({});
HEP_BLOCKS[0].ex.forEach(function(e){ hepType(e.key,0,"5"); hepBoxInput(e.key,e.sets*(e.sides?2:1)); });
eq(loadHep()[0],true,"filling one box on every B1 item completes B1");
/* The layout around the boxes. */
resetState(); saveHepDetail({}); hepOpen=new Set(); hepDoneOpen=false; hepCuesOpen=new Set(); hepPanel=null;
var items=hepListItems();
eq(items.length,6,"the list is B1's 6 items (not a Wednesday)");
var st=hepState(items,{});
eq(st.done.length+" "+st.cur,"0 b1_scapwallslides","nothing logged: item 1 is current");
H=hepRender();
ok(/<div class="hh-n" id="hepCount">0\/6<\/div>/.test(H)&&/HEP · B1 Gym/.test(H)&&/· PRE-LIFT<\/div>/.test(H),"header: date · PRE-LIFT, HEP · B1 Gym, 0/6");
ok(H.indexOf('<div class="hep-safe">⚠ Stop the glides for the day if tingling increases or lingers.</div>')>=0,"the safety note, unchanged, on one line");
ok(/id="hx_b1_scapwallslides"/.test(H)&&/class="hx hx-open" id="hx_b1_scapwallslides"/.test(H),"item 1 opens on its own");
ok(/class="hx hx-up" id="hx_b1_levator"/.test(H),"...the rest are one line each");
ok(/<span class="hx-num">2<\/span><span class="hx-n">Levator scap stretch<\/span><span class="hx-dose">2 × 30 s per side<\/span>/.test(H),"...number, name, dose");
eq((H.match(/class="hep-hold/g)||[]).length,2,"a hold-timer button on the two timed items only");
ok(/id="hxDone" onclick="hepToggleDone\(\)" hidden>/.test(H),"no ✓ line until something is done");
ok(/onclick="hepTogglePanel\('float'\)">Float<\/button><button[^>]*onclick="hepTogglePanel\('library'\)">Library<\/button>/.test(H),"Float and Library side by side");
ok(/id="hepPanelFloat" hidden>/.test(H)&&/id="hepPanelLibrary" hidden>/.test(H),"...their panels closed until tapped");
ok(/onclick="setView\('session'\)">Go to session ›<\/button>$/.test(H),"Go to session at the bottom");
/* Finished = every prescribed box filled. One value isn't enough to fold (that still ticks B1 as before). */
saveHepDetail({b1_scapwallslides:[10,10],b1_levator:[30,30,30,30],b1_fingerspreads:[15]});
st=hepState(items,loadHepDetail());
eq(st.done.join()+" | "+st.cur,"b1_scapwallslides,b1_levator | b1_fingerspreads","finger spreads with R only isn't finished; it's current");
H=hepRender();
ok(/class="hx hx-gone" id="hx_b1_scapwallslides"/.test(H)&&/class="hx hx-gone" id="hx_b1_levator"/.test(H),"finished items fold away");
ok(H.indexOf('<span class="ck">✓</span> Scapular wall slides · Levator scap stretch</button>')>=0,"...into one ✓ line naming them");
ok(/id="hepCount">2\/6</.test(H)&&/id="hepBar" style="width:33%"/.test(H),"2/6 and the bar at 33%");
hepDoneOpen=true; ok(/class="hx hx-open" id="hx_b1_scapwallslides"/.test(hepRender()),"tapping the ✓ line reopens them");
hepDoneOpen=false; hepOpen.add("b1_radialglide"); ok(/class="hx hx-open" id="hx_b1_radialglide"/.test(hepRender()),"tapping an upcoming line opens it");
hepOpen=new Set();
eq(hepDose("2 × 8 per arm, both arms · arm out, palm up"),"2 × 8 per arm, both arms","dose: the rx up to the first ·");
eq(hepPrescribed(HEP_BLOCKS[0].ex[2]),4,"levator: 2 sets × R/L = 4 boxes to finish");
saveHepDetail({b1_scapwallslides:[10,10],b1_levator:[30,30,30,30],b1_fingerspreads:[15]});
eq(hepSumLabel()+" "+hepSumCls(),"HEP 2/6 warn","the summary card's HEP button counts as this screen does");
HEP_BLOCKS[0].ex.forEach(function(e){ hepType(e.key,0,"5"); hepBoxInput(e.key,e.sets*(e.sides?2:1)); });
eq(loadHep()[0]+" "+hepSumLabel(),"true HEP 0/6","...while B1's daily tick keeps its own rule: one value per item ticks B1, but no item is finished on one box");
ok(SRC.indexOf('btn("hep",hepSumLabel(),` id="sumHep" data-st="${hepSumCls()}"`)')>=0,"the card's button uses that label");
unpinDate(); resetState(); saveHepDetail({});

section("Export this cycle so far");
/* The real export code; only shareJson (the share sheet / download) is swapped for a recorder. */
loadRegions(region("function collectHep(){","function importLogs(){"));
var SHARED=[]; shareJson=function(payload,filename){ SHARED.push({data:JSON.parse(payload),filename:filename}); };
function exportFixture(){
  resetState(); SHARED=[];
  LOGS=[{date:"2026-10-18T16:00:00.000Z",n:"meso2 last day"},          /* Sun Oct 18 local */
        {date:new Date(2026,9,19,6,30).toISOString(),n:"meso3 day 1, early"},
        {date:new Date(2026,9,26,21,0).toISOString(),n:"evening session — next day in UTC"},
        {date:"2026-10-31",n:"paste-imported, bare date"}];
  LS["hep_2026-10-18"]="[true,false,false,false,false]"; LS["hep_2026-10-19"]="[true,false,false,false,false]";
  LS["hepDetail_2026-10-18"]='{"b1_levator":[30]}';    LS["hepDetail_2026-10-31"]='{"b1_levator":[30,30]}';
  LS["dtp-pxi"]="{}";
}
onDate(2026,10,31,function(){
  exportFixture(); TODAY="2026-10-31";
  var c=currentCycle(); eq(c.id+" "+c.start.getDate()+"/"+(c.start.getMonth()+1),"meso03 19/10","current cycle is Meso 3 from Oct 19");
  exportCycle();
  var d=SHARED[0].data;
  eq(Object.keys(d).sort().join(),"cycleEnd,cycleStart,hep,hepDetail,logs,partial","the full export's shape plus partial/cycleStart/cycleEnd");
  eq(d.partial+" "+d.cycleStart+" "+d.cycleEnd,"true 2026-10-19 2026-10-31","...marked partial, Oct 19 to today");
  eq(d.logs.map(function(l){return l.n;}).join("|"),"meso3 day 1, early|evening session — next day in UTC|paste-imported, bare date","logs: Oct 19 through today, by local day");
  eq(Object.keys(d.hep).join(),"2026-10-19","hep: from Oct 19 only");
  eq(Object.keys(d.hepDetail).join(),"2026-10-31","hepDetail: from Oct 19 only");
  eq(JSON.stringify(d.hepDetail["2026-10-31"]),'{"b1_levator":[30,30]}',"...entries copied as stored");
  eq(SHARED[0].filename,"block-log-meso03-2026-10-19-to-2026-10-31.json","filename names the cycle and range");
  SHARED=[]; exportLogs();
  eq(Object.keys(SHARED[0].data).sort().join(),"hep,hepDetail,logs","full export: no new fields");
  eq(SHARED[0].data.logs.length,4,"full export: still every log");
  eq(Object.keys(SHARED[0].data.hep).length+Object.keys(SHARED[0].data.hepDetail).length,4,"...and every HEP day");
  eq(SHARED[0].filename,"block-log-"+new Date().toISOString().slice(0,10)+".json","...under the same filename as before");
});
onDate(2026,10,18,function(){
  exportFixture(); TODAY="2026-10-18";
  eq(currentCycle().id,"meso02","on Meso 2's last day the cycle is Meso 2");
  exportCycle(); eq(SHARED[0].data.logs.map(function(l){return l.n;}).join("|"),"meso2 last day","...and a later block's entries are left out");
});
onDate(2027,1,3,function(){
  var c=currentCycle(); eq(c.id+" "+(c.start.getMonth()+1)+"/"+c.start.getDate(),"meso04 12/28","after Meso 3: Meso 4, from Dec 28");
});
onDate(2027,3,3,function(){
  var c=currentCycle(); eq(c.id+" "+(c.start.getMonth()+1)+"/"+c.start.getDate(),"open 3/1","after Meso 4: Off-block, from Mar 1");
});
onDate(2026,7,1,function(){
  resetState(); SHARED=[]; TOASTS=[]; eq(currentCycle(),null,"before Block 1: no cycle");
  exportCycle(); eq(SHARED.length,0,"...so nothing is exported");
});

section("Import guard — a cycle file asks before replacing sessions");
/* The real import path from the parsed file on; only the file picker / FileReader is skipped. */
loadRegions(region("let pendingImport=null;","/* ================= PASTE WORKOUT IMPORT"));
var OLD_LOGS=[{date:"2026-09-01T15:00:00.000Z",n:"meso2"},{date:"2026-10-20T15:00:00.000Z",n:"meso3"}];
function importFixture(){
  resetState(); LOGS=OLD_LOGS.slice(); LS["hepDetail_2026-09-01"]='{"b1_levator":[30]}';
  DOM.impConfirm={id:"impConfirm",hidden:true,innerHTML:""};
  DOM.impCancel={id:"impCancel",focus:function(){ FOCUSED="impCancel"; }}; FOCUSED=null;
}
var FOCUSED=null;
var CYCLE_FILE={partial:true,cycleStart:"2026-10-19",cycleEnd:"2026-10-31",
                logs:[{date:"2026-10-20T15:00:00.000Z",n:"meso3"}],hep:{},hepDetail:{"2026-10-20":{b1_levator:[25]}}};
function snapshot(){ return JSON.stringify(LOGS)+"|"+JSON.stringify(LS); }
/* A cycle file opens the confirm and changes nothing yet. */
importFixture(); var before=snapshot();
importData(JSON.parse(JSON.stringify(CYCLE_FILE)));
eq(DOM.impConfirm.hidden,false,"cycle file: the confirm opens");
ok(DOM.impConfirm.innerHTML.replace(/<[^>]+>/g,"").indexOf("This file only covers 2026-10-19 to 2026-10-31. Importing will replace all your other sessions. Continue?")>=0,"...with the exact message and dates");
ok(/<button class="imp-cancel" id="impCancel"[^>]*>Cancel<\/button><button class="imp-go"[^>]*>Continue<\/button>/.test(DOM.impConfirm.innerHTML),"...Cancel first, then Continue");
eq(FOCUSED,"impCancel","...and Cancel has focus, so it's the default");
eq(snapshot(),before,"...nothing is touched while it's open");
/* Cancel leaves everything as it was. */
cancelImport();
eq(snapshot(),before,"cancel: sessions and HEP data unchanged");
eq(LOGS.length,2,"...both sessions still there");
eq(DOM.impConfirm.hidden,true,"...and the dialog closes");
confirmImport(); eq(snapshot(),before,"...a stray Continue after Cancel does nothing");
/* Continue proceeds exactly as the import always has. */
importFixture(); importData(JSON.parse(JSON.stringify(CYCLE_FILE))); confirmImport();
eq(LOGS.map(function(l){return l.n;}).join(),"meso3","continue: logs replaced, as before");
eq(LS["hepDetail_2026-10-20"],'{"b1_levator":[25]}',"...HEP day merged in");
eq(LS["hepDetail_2026-09-01"],'{"b1_levator":[30]}',"...earlier HEP days kept");
eq(DOM.impConfirm.hidden,true,"...and the dialog closes");
/* Full and legacy files: no prompt, straight through. */
importFixture(); importData({logs:[{n:"full"}],hep:{},hepDetail:{}});
eq(DOM.impConfirm.hidden,true,"full export: no prompt");
eq(LOGS.map(function(l){return l.n;}).join(),"full","...imported straight away");
importFixture(); importData([{n:"legacy array"}]);
eq(DOM.impConfirm.hidden+" "+LOGS[0].n,"true legacy array","legacy bare-array file: no prompt, imported");
importFixture(); importData({partial:"true",logs:[{n:"string flag"}]});
eq(DOM.impConfirm.hidden+" "+LOGS[0].n,"true string flag","only partial === true prompts");
/* Round trip: what exportCycle writes is what trips the guard. */
onDate(2026,10,31,function(){
  importFixture(); TODAY="2026-10-31"; SHARED=[]; exportCycle(); importData(SHARED[0].data);
  eq(DOM.impConfirm.hidden,false,"a real cycle export trips the guard");
  cancelImport(); eq(LOGS.length,2,"...and cancelling it keeps every session");
  SHARED=[]; exportLogs(); importData(SHARED[0].data); eq(DOM.impConfirm.hidden,true,"a real full export does not");
});

section("Week preview — stepper, lock and read-only guards");
/* stepWeek() closes set mode and stops a block timer on the way; neither exists in this harness. */
var closeFocus=function(){}, stopBlock=function(){};
/* The real logRest() and saveSession(), for their preview guards. */
loadRegions(region("function logRest(){","function toast(t){"),
            region("function saveSession(){","function logRest(){").replace("function saveSession(){","function realSaveSession(){"));
function pvReset(){ resetState(); viewWeeks=0; TODAY="2026-10-31"; DAY="meso03Sat"; view="session";
  DOM.wkStep={id:"wkStep",hidden:false}; DOM.wkLbl={id:"wkLbl",textContent:"",className:""};
  DOM.wkPrev={id:"wkPrev",disabled:false}; DOM.wkNext={id:"wkNext",disabled:false}; }
var PV_DRAFT=DRAFT_PREFIX+"2026-10-31_meso03Sat";
onDate(2026,10,31,function(){
  /* Programming follows planDate(); the real calendar doesn't. */
  pvReset();
  eq(meso03Week(),2,"Oct 31 is Meso 3 week 2");
  viewWeeks=1;
  eq(meso03Week()+" "+blockFor().week,"3 2","preview +1: programming reads week 3, blockFor() still week 2");
  ok(/^5 × 6–8/.test(exOf("meso03Wed","Safety Bar Squat").rx),"...so week 3's Volume rx shows");
  viewWeeks=2;
  eq(meso03Week(),4,"preview +2: week 4");
  viewWeeks=6;
  eq(phaseForWeek(meso03Week(),"meso03"),"Deload","preview +6: week 8, Deload");
  ok(/Retest/.test(realSession(8,"meso03Mon").retest||"")&&exOf("meso03Sat","Leg Press").sets===2,"...with the retest banner and 2-set Saturday");
  ok(planCapped("meso03Mon"),"...and the Deload medal rule");
  viewWeeks=0;
  eq(meso03Week(),2,"back at 0: week 2 again");
  /* Range comes from BLOCKS: Meso 3 runs weeks 1–10, so from week 2 it's -1 … +8. */
  eq(JSON.stringify(previewRange()),'{"min":-1,"max":8}',"range from BLOCKS: back 1, forward 8");
  pvReset(); stepWeek(-1); stepWeek(-1);
  eq(viewWeeks,-1,"stepping past the block's first week does nothing");
  syncWeekStepper();
  eq(DOM.wkPrev.disabled+" "+DOM.wkNext.disabled,"true false","...the ‹ arrow greys out at the start");
  eq(DOM.wkLbl.textContent+" "+DOM.wkLbl.className,"M3·W1·B pv","...label shows the previewed week, marked as preview");
  for(var i=0;i<10;i++) stepWeek(1);
  eq(viewWeeks,8,"stepping past the block's last week does nothing");
  syncWeekStepper(); eq(DOM.wkPrev.disabled+" "+DOM.wkNext.disabled,"false true","...the › arrow greys out at the end");
  backToThisWeek(); eq(viewWeeks,0,"Back to this week returns to 0");
  syncWeekStepper(); eq(DOM.wkLbl.textContent+" "+DOM.wkLbl.className,"M3·W2·B ","...label is this week, unmarked");
  view="history"; syncWeekStepper(); eq(DOM.wkStep.hidden,true,"stepper hidden off the Session tab");
  /* Locked while this week's session has anything in it. */
  var LOCKS=[["a draft in progress",function(){ writeDraft(PV_DRAFT,{draftId:"d1",day:"meso03Sat",fields:{"w_1_0_0":"190"}}); }],
             ["a typed set",function(){ sessionDraft={key:"x",day:"meso03Sat",fields:{"w_1_0_0":"190"},rpe:0,note:"",strain:""}; }],
             ["session RPE",function(){ sessionDraft={key:"x",day:"meso03Sat",fields:{},rpe:7,note:"",strain:""}; }],
             ["an added set",function(){ extraSets["meso03Sat|1_0"]=1; }],
             ["a symptom",function(){ painEvents["meso03Sat|1_0"]=[{set:1,kind:"ache"}]; }],
             ["an exercise note",function(){ exNotes["meso03Sat|1_0"]="left knee"; }],
             ["WHOOP time accruing",function(){ live.secs=5; }]];
  LOCKS.forEach(function(L){
    pvReset(); L[1](); stepWeek(1); stepWeek(-1);
    eq(viewWeeks,0,"locked with "+L[0]+": stepping does nothing");
    syncWeekStepper(); eq(DOM.wkPrev.disabled+" "+DOM.wkNext.disabled,"true true","...both arrows greyed");
  });
  /* The arrows grey the moment something is typed, not on the next render. */
  /* A non-plan day, so onSetInput()'s weight-hint refresh (set-mode territory) stays out of it. */
  pvReset(); DAY="meso02Wed"; syncWeekStepper(); eq(DOM.wkNext.disabled,false,"fresh session: › is live");
  fillForm({"w_1_0_0":"190"}); onSetInput();
  eq(DOM.wkPrev.disabled+" "+DOM.wkNext.disabled,"true true","typing a set greys both arrows straight away");
  ok(SRC.indexOf("if(live.secs===1) syncWeekStepper();")>=0,"...and so does WHOOP time starting");
  pvReset(); sessionDraft={key:"x",day:"meso03Fri",fields:{"w_1_0_0":"40"},rpe:0,note:"",strain:""};
  stepWeek(1); eq(viewWeeks,1,"another day's typed buffer doesn't lock this day");
  pvReset(); stepWeek(1); eq(viewWeeks,1,"nothing in progress: stepping works");
  /* Second layer: in preview nothing saves, scrapes or restores, even if called directly. */
  pvReset(); writeDraft(PV_DRAFT,{draftId:"d1",day:"meso03Sat",fields:{"w_1_0_0":"190"},rpe:0});
  var keep=LS[PV_DRAFT]; viewWeeks=1;
  sessionDraft={key:"x",day:"meso03Sat",fields:{},rpe:0,note:"",strain:""};
  persistDraft(); eq(LS[PV_DRAFT],keep,"preview: persistDraft() leaves today's draft untouched");
  fillForm({"w_1_0_0":"999"}); var before=sessionDraft;
  captureSessionDraft(); ok(sessionDraft===before,"preview: captureSessionDraft() doesn't scrape the preview form");
  sessionDraft=null; emptyForm(["w_1_0_0"]); restoreSessionDraft();
  eq(DOM["w_1_0_0"].value,"","preview: restoreSessionDraft() doesn't pour today's draft in");
  var nLogs=LOGS.length; logRest(); eq(LOGS.length,nLogs,"preview: logRest() logs nothing");
  try{ realSaveSession(); }catch(e){}
  eq(LOGS.length,nLogs,"preview: saveSession() (Finish) logs nothing");
  eq(LS[PV_DRAFT],keep,"...and today's draft is still intact");
  backToThisWeek(); sessionDraft=null; resetCurDraft(); emptyForm(["w_1_0_0"]); restoreSessionDraft();
  eq(DOM["w_1_0_0"].value,"190","back to this week: the draft restores as usual");
  viewWeeks=0; logRest(); eq(LOGS.length,nLogs+1,"...and logRest() works again at week 0");
});
onDate(2026,10,19,function(){ pvReset(); stepWeek(-1); eq(viewWeeks,0,"Meso 3 week 1: can't step back before Oct 19"); });
onDate(2026,12,27,function(){ pvReset(); stepWeek(1); eq(viewWeeks,0,"Meso 3's last day: can't step past Dec 27"); });
onDate(2027,3,3,function(){ pvReset(); eq(JSON.stringify(previewRange()),'{"min":0,"max":0}',"Off-block: nowhere to step");
  stepWeek(1); stepWeek(-1); eq(viewWeeks,0,"...stepping does nothing"); });
/* Wiring outside the loaded regions, guarded at the source. */
ok(SRC.indexOf('if(viewWeeks){ backToThisWeek(); toast("Back to this week — WHOOP is tracking"); }')>=0,"WHOOP accruing during a preview drops back to this week");
ok(SRC.indexOf("flushDraft(); viewWeeks=0; }")>=0,"leaving the Session tab ends a preview");
ok(SRC.indexOf("if(viewWeeks) return \"\"; /* RPE, strain, notes and Finish")>=0,"preview: no RPE/strain/notes/Finish card");
ok(SRC.indexOf("if(!viewWeeks) h+=staleDraftBannerHtml();")>=0&&SRC.indexOf("if(!viewWeeks) h+=hepPanelHtml();")>=0&&SRC.indexOf("const hep=!viewWeeks")>=0,"preview: no draft banner or HEP panel (lift days: no HEP button in the summary card)");
/* Six: lift days, Tue/Thu Zone 2, Meso 03's Tuesday stations, Sat with and without blocks, Sun. */
eq((SRC.match(/restoreSessionDraft\(\);[^\n]*lockPreviewForm\(m\);/g)||[]).length,6,"every Session render path locks the preview form");
ok(SRC.indexOf("blockTag(blockFor(planDate()))")>=0,"the title shows the previewed week");

section("Rest day — stops a live stations run first");
resetState(); viewWeeks=0; DAY="meso03Tue"; TODAY="2026-10-27"; LOGS=[];
DOM.weekSel={id:"weekSel",value:"8"}; DOM.note={id:"note",value:""};
["syncNav","releaseAwake","clearInterval"].forEach(function(f){ if(typeof this[f]!=="function") this[f]=function(){}; },this);
LS["dtp-draft_2026-10-27_meso03Tue"]=JSON.stringify({day:"meso03Tue",fields:{},stations:{start:1,paused:0,pausedAt:null,skip:0,skipped:[],filled:[]}});
var restDraftBefore=LS["dtp-draft_2026-10-27_meso03Tue"];
stPending=null; stRun={start:Date.now()-60e3,paused:0,pausedAt:null,skip:0,skipped:[],filled:[],done:false,int:null,awake:false};
logRest();
ok(!stLive()&&stRun===null&&stPending===null,"logging a rest day stops the run");
eq(LOGS.length+" "+LOGS[0].medal,"1 Rest ✓","...and the rest day is still logged");
eq(LS["dtp-draft_2026-10-27_meso03Tue"],restDraftBefore,"...and the draft on disk is left as it was, for the banner");
eq(draftHold,true,"...under the usual hold");
stRun={done:true,filled:[],skipped:[]}; logRest();
eq(stRun,null,"a finished run's summary card is cleared too");
draftHold=false; LOGS=[]; resetState();

section("Interval timer — built-in presets");
resetState(); ivtPresetMem=[];
eq(IVT_BUILTINS.length,3,"three built-ins ship");
eq(IVT_BUILTINS.map(function(p){return p.name;}).join("|"),"Tabata|EMOM|30/30 HIIT","named as specified");
eq(IVT_BUILTINS[0].work+"/"+IVT_BUILTINS[0].rest+"x"+IVT_BUILTINS[0].rounds,"20/10x8","Tabata 20/10 x8");
eq(IVT_BUILTINS[1].work+"/"+IVT_BUILTINS[1].rest+"x"+IVT_BUILTINS[1].rounds,"60/0x10","EMOM 60/0 x10");
eq(IVT_BUILTINS[2].work+"/"+IVT_BUILTINS[2].rest+"x"+IVT_BUILTINS[2].rounds,"30/30x10","30/30 HIIT 30/30 x10");
ok(IVT_BUILTINS.every(function(p){return p.prep===IVT_DEFAULTS.prep;}),"all three take the timer's default prep, not a literal");
/* Loading writes the fields and the last-used config, and must not start anything. */
ivt=null; ivtCfg={prep:1,work:1,rest:1,rounds:1,muted:false};
ivtLoadBuiltin(0);
eq(ivtCfg.work+"/"+ivtCfg.rest+"x"+ivtCfg.rounds+"p"+ivtCfg.prep,"20/10x8p15","loading a built-in populates the four fields");
eq(ivt,null,"...and does not start the timer");
eq(JSON.parse(LS["dtp-ivt"]).work,20,"...and persists as the last-used config");
ok(!LS["dtp-ivt-presets"],"loading a built-in writes nothing to the custom-preset key");

section("Interval timer — custom presets");
resetState(); ivtPresetMem=[]; ivtCfg=Object.assign({},IVT_DEFAULTS);
ivtFields(10,45,15,6); ivtNameField("Pool set");
ivtSavePreset();
var P=function(){ return JSON.parse(LS["dtp-ivt-presets"]||"[]"); };
eq(P().length,1,"a custom preset is saved");
eq(P()[0].name,"Pool set","...under its given name");
eq(P()[0].work+"/"+P()[0].rest+"x"+P()[0].rounds+"p"+P()[0].prep,"45/15x6p10","...storing the full config incl. prep");
ok(!!LS["dtp-ivt"],"the last-used config key still exists alongside it");
ok(!("name" in JSON.parse(LS["dtp-ivt"])),"...and is not where presets got written");
/* Overwrite by name, no prompt, case-insensitive, in place rather than appended. */
ivtFields(20,30,30,12); ivtNameField("pool set");
ivtSavePreset();
eq(P().length,1,"re-saving a name that exists overwrites rather than appending");
eq(P()[0].work+"/"+P()[0].rest+"x"+P()[0].rounds,"30/30x12","...with the new numbers");
eq(P()[0].name,"pool set","...taking the name exactly as typed");
ok(/Updated/.test(TOASTS[TOASTS.length-1]),"...and says it updated, not saved");
ivtNameField("  Sprints  ");
ivtSavePreset();
eq(P().length,2,"a genuinely new name appends");
eq(P()[1].name,"Sprints","...trimmed");
ivtNameField("   ");
ivtSavePreset();
eq(P().length,2,"a blank name saves nothing");
ok(/Name the preset/.test(TOASTS[TOASTS.length-1]),"...and asks for one");
/* Load + delete. */
ivtCfg={prep:0,work:0,rest:0,rounds:0,muted:false};
ivtLoadCustom(1);
eq(ivtCfg.work+"/"+ivtCfg.rest+"x"+ivtCfg.rounds+"p"+ivtCfg.prep,"30/30x12p20","a custom preset loads into the fields");
/* Two-tap delete, same convention as the draft banner's armDiscard. */
ivtArmDelete(0);
eq(ivtArmDel,0,"the first tap arms the row rather than deleting");
eq(P().length,2,"...and nothing is removed yet");
ivtCancelDelete();
eq(ivtArmDel,null,"Keep disarms it");
eq(P().length,2,"...still nothing removed");
ivtArmDelete(0); ivtDeleteCustom(0);
eq(P().length,1,"the confirming tap removes one");
eq(P()[0].name,"Sprints","...and only the one named");
eq(ivtArmDel,null,"...and clears the arm");
ivtArmDelete(0);
ivtNameField("   "); ivtSavePreset();
eq(ivtArmDel,0,"a refused save leaves the arm alone — nothing shifted");
ivtNameField("Ladder"); ivtSavePreset();
eq(ivtArmDel,null,"a real save clears any armed row — the list is about to shift under it");
eq(P().length,2,"...and the new preset is there");
ivtDeleteCustom(9);
eq(P().length,2,"deleting a missing index is a no-op");
/* Survives a reload: the list is read back from storage, not held in a variable. */
eq(loadIvtPresets()[0].name,"Sprints","presets are re-read from localStorage");
LS["dtp-ivt-presets"]="{not an array}";
eq(loadIvtPresets().length,0,"a corrupt preset record degrades to empty rather than throwing");

section("Interval timer — preset list rendering");
resetState(); ivtPresetMem=[]; LS={};
ivtFields(15,30,15,8); ivtNameField("Mine"); ivtSavePreset();
var HTML=ivtPresetsHtml();
eq((HTML.match(/ivt-p-del/g)||[]).length,1,"only the custom preset gets a delete control");
eq((HTML.match(/class="tag"/g)||[]).length,3,"all three built-ins are tagged as such");
ok(HTML.indexOf("Tabata")>=0&&HTML.indexOf("Mine")>=0,"built-ins and custom saves share one list");
ok(HTML.indexOf("20s/10s ×8")>=0,"each row summarises its own work/rest/rounds");
ok(HTML.indexOf("ivtArmDelete(0)")>=0,"the ✕ arms rather than calling delete straight off");
ok(HTML.indexOf("ivtDeleteCustom(")<0,"...so an unarmed list has no one-tap delete anywhere in it");
ivtArmDelete(0);
var ARMED=ivtPresetsHtml();
ok(ARMED.indexOf("ivtDeleteCustom(0)")>=0&&ARMED.indexOf("ivtCancelDelete()")>=0,"the armed row offers Delete and Keep");
ok(ARMED.indexOf("Delete “Mine”?")>=0,"...naming what is about to go");
eq((ARMED.match(/ivt-p-load/g)||[]).length,3,"...and drops that row's Load, so the armed tap can't be a mis-hit");
ivtCancelDelete();

section("Meso 4 — calendar, phases, day picker");
loadRegions(region("const EQ={","// Mesocycle 01 (rebuild block)"));
eq(inMeso04Window.toString().indexOf("planDate()")>0,true,"Meso 4's window reads planDate(), so the week preview works");
onDate(2026,12,27,function(){ eq(inMeso04Window(),false,"Dec 27: not yet Meso 4"); eq(defaultDayFor(new Date()),undefined,"...a Sunday, shared sun"); });
onDate(2026,12,21,function(){ eq(defaultDayFor(new Date()),"meso03Mon","Dec 21 (Meso 3 week 10): still Meso 3's Monday"); eq(meso03Week(),10,"...week 10"); });
onDate(2026,12,26,function(){ eq(defaultDayFor(new Date()),"meso03Sat","Dec 26: Meso 3's Saturday"); eq(meso03Deload(),true,"...in its Deload week"); });
onDate(2026,12,28,function(){ eq(inMeso04Window(),true,"Dec 28: Meso 4"); eq(meso04Week(),1,"...week 1"); eq(defaultDayFor(new Date()),"meso04Mon","...opens on Meso 4's Monday"); });
onDate(2026,12,29,function(){ eq(defaultDayFor(new Date()),"meso04Tue","Tue → meso04Tue"); });
onDate(2026,12,31,function(){ eq(defaultDayFor(new Date()),"meso04Thu","Thu → meso04Thu"); });
onDate(2027,1,2,function(){ eq(defaultDayFor(new Date()),"meso04Sat","Sat → meso04Sat"); });
onDate(2027,2,28,function(){ eq(inMeso04Window(),true,"Feb 28: last day"); eq(meso04Week(),9,"...week 9"); });
onDate(2027,3,1,function(){ eq(inMeso04Window(),false,"Mar 1: past Meso 4"); });
eq([1,2,3,4,5,6,7,8,9].map(function(w){return phaseForWeek(w,"meso04")[0];}).join(""),"BBVVVPPPD","Baseline ×2, Volume ×3, Performance ×3, Deload");
eq(blockTag(blockFor(D(2027,2,24))),"M4·W9·D","compact tag in the Deload week");
eq(blockLine(blockFor(D(2027,1,13))),"M4 · Week 3 · Volume","header line");
eq(BLOCK_ORD.meso04>BLOCK_ORD.meso03&&BLOCK_ORD.open>BLOCK_ORD.meso04,true,"weekly totals order Meso 4 after Meso 3, Off-block last");
ok(SRC.indexOf('<optgroup id="ogMeso04" label="Mesocycle 04 · 12/28–2/28">')>=0,"day picker has a Meso 4 group");
eq(JSON.stringify(BLOCK_LIFTS.meso04),'["meso04Mon","meso04Wed","meso04Fri","meso04Sat"]',"test copy of BLOCK_LIFTS includes Meso 4");
ok(SRC.indexOf('meso04:["meso04Mon","meso04Wed","meso04Fri","meso04Sat"]};')>=0&&SRC.indexOf('const BLOCK_TUE={meso03:"meso03Tue",meso04:"meso04Tue"};')>=0&&SRC.indexOf('const BLOCK_THU={meso03:"meso03Thu",meso04:"meso04Thu"};')>=0,"...and so does the source, with Tue/Thu slots");
["meso04Mon","meso04Tue","meso04Wed","meso04Thu","meso04Fri","meso04Sat"].forEach(function(d){ ok(!!EQ[d]&&onDate(2027,1,4,function(){return !!hrText(d,8);}),d+": equipment and HR text"); });

section("Meso 4 — Monday / Wednesday / Friday templates");
function m4(day,y,m,d){ return onDate(y,m,d,function(){ return realSession(8,day); }); }
function m4ex(s,key){ var o=null; s.blocks.forEach(function(b){ b.ex.forEach(function(e){ if(!o&&e.key===key) o=e; }); }); return o||{}; }
function m4blk(s,key){ return s.blocks.filter(function(b){ return b.ex.some(function(e){return e.key===key;}); })[0]||{}; }
var MON1=m4("meso04Mon",2026,12,28), MON3=m4("meso04Mon",2027,1,11), MON6=m4("meso04Mon",2027,2,1), MON9=m4("meso04Mon",2027,2,22);
eq(MON1.blocks.map(function(b){return b.letter+" "+b.t;}).join(" | "),"W Activation | A Rack Pull + DB Bench | B Split Squat + Pallof","Monday: warm-up, then A (rack ⇄ bench), B (split squat ⇄ Pallof)");
eq(m4ex(MON1,"Band Pull-Aparts").rx.indexOf("2 × 15"),0,"...pull-aparts 2 × 15");
eq(m4ex(MON1,"Rack Pull").rx.split(" · ").slice(0,2).join(" · "),"3 × 6–8 @ ~195 lb · 1–2 ramp sets, not logged","Rack Pull: Baseline 3 × 6–8 @ ~195");
ok(/double overhand/.test(m4ex(MON1,"Rack Pull").rx),"...double overhand");
eq(m4ex(MON3,"Rack Pull").rx.indexOf("3 × 5 @ 205 lb"),0,"...Volume 3 × 5 @ 205");
eq(m4ex(MON6,"Rack Pull").rx.indexOf("3 × 5 @ 215 lb"),0,"...Performance 3 × 5 @ 215");
eq(m4ex(MON9,"Rack Pull").sets+" "+m4ex(MON9,"Rack Pull").rx.indexOf("2 × 5 @ ~185 lb (~85% of week 8)"),"2 0","...Deload 2 × 5 at ~85% of week 8");
eq(m4ex(MON1,"DB Bench Press (90°)").sets,1,"DB Bench, week 1: one logged set (the test)");
ok(/ramp up from the 40s/.test(m4ex(MON1,"DB Bench Press (90°)").rx)&&/set of 8 at RPE 7/.test(m4ex(MON1,"DB Bench Press (90°)").rx),"...ramp from the 40s to a set of 8 @ RPE 7");
eq(m4(("meso04Mon"),2027,1,4).blocks[1].ex[1].rx.indexOf("3 × 8 @ X"),0,"...week 2: 3 × 8 @ X");
eq(m4ex(MON3,"DB Bench Press (90°)").sets+" "+m4ex(MON3,"DB Bench Press (90°)").rx.indexOf("4 × 8–10 @ X · +5 lb once every set hits 10"),"4 0","...Volume 4 × 8–10, +5 once every set hits 10");
eq([MON1,MON3,MON6,MON9].map(function(s){return m4ex(s,"DB Bench Press (90°)").sets;}).join(),"1,4,3,2","...4 sets in Volume only: Baseline, Performance and Deload unchanged");
eq(m4ex(m4("meso04Mon",2027,1,25),"DB Bench Press (90°)").sets,4,"...through week 5");
ok([MON1,MON3,MON6,MON9].every(function(s){return m4ex(s,"DB Bench Press (90°)").note===RL_CHECK_CUE;})&&/R vs L reps if they differ \(e\.g\. R8 L9\)/.test(RL_CHECK_CUE),"...cue: note R vs L reps on the last set");
eq(m4ex(MON6,"DB Bench Press (90°)").rx.indexOf("3 × 6–8 @ end-of-Volume weight + 5 lb"),0,"...Performance 3 × 6–8 at end-of-Volume + 5");
ok(/^2 × 4–6 @ week 8's weight · 2 reps short/.test(m4ex(MON9,"DB Bench Press (90°)").rx),"...Deload 2 sets at week 8's weight, 2 reps short");
ok(/stop at 90° elbow flexion/.test(m4ex(MON3,"DB Bench Press (90°)").rx),"...stop at 90°");
eq([MON1,MON3,MON6].map(function(s){return m4ex(s,"Bulgarian SS").rx.split(" · ")[0];}).join(" | "),"2 × 8/leg @ 40 lb | 3 × 8/leg @ 40 lb | 2 × 8/leg @ 45 lb","Bulgarian split squat by phase");
eq([MON1,MON3,MON6].map(function(s){return m4ex(s,"Pallof").rx.split(" · ")[0];}).join(" | "),"2 × 10/side | 3 × 10/side | 3 × 10/side","Pallof by phase");
ok(!m4ex(MON3,"Hip Thrust").key&&!m4ex(MON3,"Suitcase Carry").key,"hip thrust and suitcase carries are off Monday");
eq(m4blk(MON3,"Rack Pull").bells+" "+m4blk(MON6,"Rack Pull").bells,"4 3","Block A rings once per rack/bench pair (Volume's 4th bench set gets its own bell)");
ok(!MON3.top&&!MON6.top,"no checkpoint line on other Mondays");
var MON8=m4("meso04Mon",2027,2,15);
eq(MON8.top&&MON8.top.join(),"<b>Checkpoint:</b> note WHOOP Age, VO₂ max, resting HR, and right/left upper-arm measurements in today's note.","Mon Feb 15: the checkpoint line");
eq(m4ex(MON3,"DB Bench Press (90°)").prog,"acc","bench progresses in Volume");
eq(m4ex(MON6,"DB Bench Press (90°)").prog,undefined,"...not in Performance");
eq(m4ex(MON3,"Rack Pull").prog,undefined,"main lifts hold — no progression step");

var WED1=m4("meso04Wed",2026,12,28+2), WED3=m4("meso04Wed",2027,1,13), WED6=m4("meso04Wed",2027,2,3), WED8=m4("meso04Wed",2027,2,17);
eq(WED1.blocks.map(function(b){return b.letter+" "+b.t;}).join(" | "),"W Activation | A Pull-Up Test | B Squat | C Pressdown + Face Pull","Wednesday week 1: the pull-up test first, fresh, before any squats");
eq(WED3.blocks.map(function(b){return b.letter+" "+b.t;}).join(" | "),"W Activation | A Squat + Pull-Up | B Pressdown + Face Pull","...from week 2: squat ⇄ pull-up, then pressdown ⇄ face pull");
eq(WED8.blocks[1].t,"Pull-Up Retest","week 8: the retest first");
eq(m4ex(WED1,"Scap Pull-Up").note,SCAP_PULLUP_CUE,"Scap Pull-Up's cue names the handles");
eq(SCAP_PULLUP_CUE,"C handles · quick reps, no long hang · shoulder blades down and back, elbows straight","...in the plan's wording");
eq(m4ex(WED1,"Scap Pull-Up").rx.indexOf("2 × 5"),0,"...2 × 5");
eq(m4ex(WED1,"Pull-Up").note,"C handles (center angles) · hands ~14–18″ · forearms vertical at top, elbows to ribs · stop at first ugly rep or any tingling · step down, never drop","Pull-Up cue names the handles");
eq(m4ex(WED1,"Pull-Up").sets+" "+m4ex(WED1,"Pull-Up").rx.indexOf("1 × max clean reps · test"),"1 0","week 1: one set, max clean reps");
eq([WED1,WED3,WED6].map(function(s){return m4ex(s,"Safety Bar Squat").rx.split(" · ")[0];}).join(" | "),"3 × 6–8 @ ~160 lb | 3 × 5 @ 170 lb | 3 × 5 @ 175 lb","Back squat (old key) by phase");
eq(m4ex(WED3,"Safety Bar Squat").n+" "+m4ex(WED3,"Safety Bar Squat").formKey,"Back Squat Back Squat (straight bar)","...shows as Back Squat with its own Form Reference");
eq([WED1,WED3,WED6].map(function(s){return m4ex(s,"Rope Triceps Pressdown").rx.split(" · ")[0];}).join(" | "),"3 × 10/side @ 15 lb | 3 × 10–12/side | 3 × 8–10/side @ 17.5–20 lb","SA pressdown by phase");
eq(m4ex(WED3,"Rope Triceps Pressdown").rx.indexOf("17.5 lb once all hit 12")>0,true,"...17.5 once all hit 12");
eq([WED1,WED3,WED6].map(function(s){return m4ex(s,"Face Pull").rx.split(" · ")[0];}).join(" | "),"3 × 12 @ 20 lb | 3 × 12–15 @ 20 lb | 3 × 12 @ 22.5–25 lb","Face pull by phase");
ok(!m4ex(WED3,"Cable Pullover").key,"cable pullover is dropped");
/* The pull-up progression reads week 1's logged max. */
function puLog(week,reps){ return {date:"2026-12-30T12:00:00.000Z",block:"meso04",blockLabel:"Meso 4",blockWeek:week,day:"meso04Wed",entries:[{key:"Pull-Up",sets:reps.map(function(r){return {w:"",r:String(r)};})}]}; }
function puAt(y,m,d){ var s=m4("meso04Wed",y,m,d); return s.blocks[1].ex.filter(function(e){return /Pull-Up/.test(e.key);}).map(function(e){return e.key.replace("Band-Assisted ","band ")+" "+e.rx.split(" · ")[0];}).join(" + "); }
resetState();
ok(/^4 sets · no week 1 test logged yet · M ≥ 5: 4 × H/.test(m4ex(m4("meso04Wed",2027,1,6),"Pull-Up").rx),"no test logged: week 2 lists all three columns");
LOGS=[puLog(1,[7])];
eq(puAt(2027,1,6)+" | "+puAt(2027,1,13)+" | "+puAt(2027,1,20)+" | "+puAt(2027,1,27)+" | "+puAt(2027,2,3)+" | "+puAt(2027,2,10),
   "Pull-Up 4 × 3 | Pull-Up 4 × 4 | Pull-Up 5 × 4 | Pull-Up 5 × 5 | Pull-Up 3 × 6 | Pull-Up 3 × 7","M = 7 (H = 3): weeks 2–7 from the table");
eq(m4blk(m4("meso04Wed",2027,1,20),"Pull-Up").bells,5,"...the pair rings for the longer of the two (5 pull-up sets)");
LOGS=[puLog(1,[2,3])];
eq(puAt(2027,1,6)+" | "+puAt(2027,2,3),"band Pull-Up 4 × 5 band-assisted + Pull-Up 2 × 1 | Pull-Up 3 × 2","M = 3: band 4 × 5 + 2 singles, then 3 × (M − 1)");
ok(/thinner band once 4 × 6 is clean/.test(m4ex(m4("meso04Wed",2027,1,13),"Band-Assisted Pull-Up").rx),"...thinner band once 4 × 6 is clean, from week 3");
LOGS=[puLog(1,[0])];
eq(puAt(2027,1,6)+" | "+puAt(2027,2,3),"band Pull-Up 4 × 5 band-assisted | band Pull-Up 4 × 6 band-assisted","M = 0: band-assisted 4 × 5, then 4 × 6");
LOGS=[puLog(1,[7]),puLog(8,[9])];
eq(puAt(2027,2,24),"Pull-Up 2 × 4","Deload: 2 × half the week 8 max (9 → 4)");
LOGS=[{date:"2026-12-30T12:00:00.000Z",block:"meso03",blockWeek:1,day:"meso03Wed",entries:[{key:"Pull-Up",sets:[{w:"",r:"9"}]}]}];
eq(pullupMaxIn(1),null,"another block's week 1 isn't the test");
resetState();

var FRI1=m4("meso04Fri",2027,1,1), FRI3=m4("meso04Fri",2027,1,15), FRI6=m4("meso04Fri",2027,2,5), FRI9=m4("meso04Fri",2027,2,26);
eq(FRI1.blocks.map(function(b){return b.letter+" "+b.t;}).join(" | "),"W Activation | A RDL + Decline Press | B Row + Dead Bug","Friday: Y-raises, then RDL ⇄ decline press, row ⇄ dead bug");
eq(FRI3.blocks.map(function(b){return b.letter+" "+b.t;}).join(" | "),"W Activation | A RDL + Decline Press | B Row + Dead Bug | C Pull-Up Practice (optional)","...weeks 3–8 add Block C, pull-up practice");
eq([1,2,3,8,9].map(function(w){ var d=new Date(2026,11,28+7*(w-1)+4); return m4("meso04Fri",d.getFullYear(),d.getMonth()+1,d.getDate()).blocks.length; }).join(),"3,3,4,4,3","...not in weeks 1–2 or the Deload");
(function(){
  function fpu(){ var b=m4("meso04Fri",2027,1,15).blocks[3], e=b.ex[0]; return e.key+" "+e.sets+" "+e.rx.split(" · ")[0]+(e.optional?" opt":""); }
  LOGS=[]; ok(/^Pull-Up 2 2 × half your week 1 max/.test(fpu()),"no week 1 test logged: 2 × half your week 1 max");
  LOGS=[puLog(1,[9])]; eq(fpu(),"Pull-Up 2 2 × 4 opt","max 9 → 2 × 4 (rounded down), Wednesday's key, optional");
  LOGS=[puLog(1,[5])]; eq(fpu(),"Pull-Up 2 2 × 2 opt","max 5 → 2 × 2");
  LOGS=[puLog(1,[4])]; eq(fpu(),"Band-Assisted Pull-Up 2 2 × 5 band-assisted opt","max under 5 → band-assisted 2 × 5");
  LOGS=[puLog(1,[0])]; eq(fpu(),"Band-Assisted Pull-Up 2 2 × 5 band-assisted opt","...max 0 too");
  eq(m4("meso04Fri",2027,1,15).blocks[3].ex[0].note,"C handles · easy, well short of failure · skip if Wednesday's pull-ups bothered the elbow · first block to drop on a late morning","...its cue");
  /* Friday's practice shares the key; it never counts as the week's test. */
  var fri=puLog(8,[12]); fri.day="meso04Fri"; LOGS=[puLog(8,[7]),fri]; eq(pullupMaxIn(8),7,"pullupMaxIn reads Wednesday's test, not Friday's practice");
  /* Wednesday's Last time and progression read Wednesday logs only. */
  var wed=puLog(3,[6]); wed.entries[0].note="wed note"; var fr3=puLog(3,[3]); fr3.day="meso04Fri"; fr3.entries[0].note="fri note"; fr3.entries[0].symptoms=[{kind:"ache",resolved:false}];
  LOGS=[wed,fr3];
  DAY="meso04Wed"; eq(JSON.stringify(sourceLastFor("Pull-Up")),'[{"w":"","r":"6"}]',"Wednesday: Last time skips Friday's practice");
  eq(lastNoteFor("Pull-Up"),"wed note","...and its note");
  ok(/function lastSymptomsFor\(key\)\{[^}]*\}/.test(SRC)&&!/skipForLast/.test(SRC.match(/function lastSymptomsFor\(key\)\{[\s\S]*?\n\}/)[0]),"...but symptoms aren't filtered: a Friday elbow flag still shows on Wednesday");
  eq(planScore([PE("Pull-Up",1,1,["",5])],function(k){return sourceLastFor(k,LOGS);}).prog,0,"...so beating Friday's 3 isn't a Wednesday progression");
  DAY="meso04Fri"; eq(JSON.stringify(sourceLastFor("Pull-Up")),'[{"w":"","r":"3"}]',"other days: Last time unchanged (latest log)");
  DAY="meso03Wed"; eq(JSON.stringify(sourceLastFor("Pull-Up")),'[{"w":"","r":"3"}]',"...the filter is Meso 4 Wednesday only");
  resetState();
})();
/* Optional: skipping Block C never costs the medal; doing it counts only what was done. */
var OPT=function(done){ var e=PE("Pull-Up",2,done,["",4]); e.optional=true; return e; };
var friE=[PE("Romanian Deadlift (DB)",3,3,[160,5]),PE("Decline DB Press",4,4,[40,12])];
eq(JSON.stringify(planScore(friE.concat([OPT(0)]),NOLAST)),'{"done":7,"total":7,"prog":0}',"optional block skipped: 7/7");
eq(JSON.stringify(planScore(friE.concat([OPT(1)]),NOLAST)),'{"done":8,"total":8,"prog":0}',"...half done: still 100%");
eq(JSON.stringify(planScore(friE.concat([OPT(2)]),function(k){return k==="Pull-Up"?[{w:"",r:"1"}]:null;})),'{"done":9,"total":9,"prog":0}',"...done: counted, but no progression read off it");
onDate(2027,1,15,function(){ eq(finishMedal("meso04Fri","lift",friE.concat([OPT(0)]),300,null,function(){return [{w:"35",r:"10"}];}).medal,"GOLD","Gold with the optional block skipped"); });
eq(m4ex(FRI1,"Prone Y-Raises").rx.indexOf("2 × 15 @ 2.5 lb"),0,"...Y-raises 2 × 15 @ 2.5");
eq([FRI1,FRI3,FRI6].map(function(s){return m4ex(s,"Romanian Deadlift (DB)").rx.split(" · ")[0];}).join(" | "),"3 × 6–8 @ ~150 lb | 3 × 5 @ 160 lb | 3 × 5 @ 165 lb","RDL (existing key) by phase");
ok(m4ex(FRI1,"Decline DB Press").sets===1&&/ramp up from ~30s/.test(m4ex(FRI1,"Decline DB Press").rx)&&/set of 10 at RPE 7/.test(m4ex(FRI1,"Decline DB Press").rx),"Decline press, week 1: the ramp test to a set of 10");
ok(/one notch of decline \(~15°\), stop at 90°/.test(m4ex(FRI3,"Decline DB Press").rx),"...one notch of decline, stop at 90°");
eq(m4ex(FRI3,"Decline DB Press").sets+" "+m4ex(FRI3,"Decline DB Press").rx.indexOf("4 × 10–12 @ Y · +5 lb once every set hits 12"),"4 0","...Volume 4 × 10–12, +5 once every set hits 12");
eq([FRI1,FRI3,FRI6,FRI9].map(function(s){return m4ex(s,"Decline DB Press").sets;}).join(),"1,4,3,2","...4 sets in Volume only");
ok([FRI1,FRI3,FRI6,FRI9].every(function(s){return m4ex(s,"Decline DB Press").note===RL_CHECK_CUE&&m4ex(s,"Neutral-Grip Row").note===RL_CHECK_CUE;}),"decline press and SA row: the R vs L cue");
eq(m4ex(FRI6,"Decline DB Press").rx.indexOf("3 × 8–10 @ end-of-Volume weight + 5 lb"),0,"...Performance 3 × 8–10");
eq([FRI1,FRI3,FRI6,FRI9].map(function(s){return m4ex(s,"Neutral-Grip Row").rx.split(" · ")[0];}).join(" | "),"3 × 8–10/side @ 60 lb | 3 × 10–12/side @ 60 lb | 3 × 8/side @ 65 lb | 2 × 6/side @ 65 lb","SA row by phase, Deload 2 reps short");
eq([FRI1,FRI3,FRI6].map(function(s){return m4ex(s,"Bird Dog").n+" "+m4ex(s,"Bird Dog").rx.split(" · ")[0];}).join(" | "),"Dead Bug 3 × 8/side | Dead Bug 3 × 10/side | Dead Bug 3 × 10/side","Dead bug on its existing key, by phase");
ok(!m4ex(FRI3,"Step-Up").key&&!m4ex(FRI3,"Suitcase Carry").key,"step-ups and suitcase carries are off Friday");
/* New keys get their own; carried lifts keep theirs. */
var M4KEYS={}; [MON3,WED3,FRI3].forEach(function(s){ s.blocks.forEach(function(b){ b.ex.forEach(function(e){ if(e.key) M4KEYS[e.key]=1; }); }); });
eq(Object.keys(M4KEYS).sort().join(","),"Band Pull-Aparts,Bird Dog,Bulgarian SS,DB Bench Press (90°),Decline DB Press,Face Pull,Neutral-Grip Row,Pallof,Prone Y-Raises,Pull-Up,Rack Pull,Romanian Deadlift (DB),Rope Triceps Pressdown,Safety Bar Squat,Scap Pull-Up,Scapular Wall Slide","every Meso 4 lift-day key");
eq(PR_KEYS["Decline DB Press"]+" "+PR_KEYS["DB Bench Press (90°)"]+" "+PR_KEYS["Pull-Up"],"lb lb reps","PR-tracked: decline and bench by e1RM, pull-ups by best reps");
eq(m4ex(MON3,"DB Bench Press (90°)").n+" · "+m4ex(MON3,"DB Bench Press (90°)").formKey,"DB Bench Press · Chest Press","the bench starts fresh on its own key, shown as DB Bench Press, with the Chest Press form reference");
ok(!m4ex(MON3,"DB Bench Press").key&&PR_KEYS["DB Bench Press"]==="lb","...the BFT class history's DB Bench Press key is untouched and unused by Meso 4");
ok(!("Scap Pull-Up" in PR_KEYS)&&!("Band-Assisted Pull-Up" in PR_KEYS),"...scap and band-assisted pull-ups aren't");
eq(prGrid([{date:"2027-01-06",entries:[{key:"Pull-Up",sets:[{w:"",r:"6"},{w:"",r:"7"}]}]}]).indexOf("7 reps")>0,true,"the Pull-Up tile shows best reps");
ok(FORM_GLOSSARY["Pull-Up"]&&FORM_GLOSSARY["Scap Pull-Up"]&&FORM_GLOSSARY["Band-Assisted Pull-Up"]===FORM_GLOSSARY["Pull-Up"],"Form Reference: Pull-Up, Scap Pull-Up (band-assisted shares Pull-Up's)");
ok(["Pull-Up","Scap Pull-Up"].every(function(k){ var t=JSON.stringify(FORM_GLOSSARY[k]); return /C<\/b> = center angles|<b>C<\/b> handles \(center angles\)/.test(t)&&/N<\/b> = neutral posts \(too wide\)|N \(neutral posts\) is too wide/.test(t)&&/W<\/b> = wide loops|W \(wide loops\)/.test(t); }),"...both carry the handle map (C, N too wide, W not used)");
/* Time estimates stay near the plan's ~30–40 min after the HEP. */
onDate(2027,1,11,function(){ ["meso04Mon","meso04Wed","meso04Fri"].forEach(function(d){ var m=estSessionMins(realSession(8,d)); ok(m>=35&&m<=EST_FLAG_MIN,d+" Volume estimate "+m+" min (15 of it HEP), under the 65 flag"); }); });
/* Loading rule: bench steps up in Volume, holds in the Deload. */
resetState(); DAY="meso04Mon";
LOGS=[{date:"2027-01-11T12:00:00.000Z",day:"meso04Mon",rpe:7,entries:[{key:"DB Bench Press (90°)",rx:"3 × 8–10 @ X",sets:[{w:"45",r:"10"},{w:"45",r:"10"},{w:"45",r:"10"}]}]}];
onDate(2027,1,18,function(){ var st=loadStep("meso04Mon",m4ex(realSession(8,"meso04Mon"),"DB Bench Press (90°)"),LOGS); eq(st&&st.w,50,"Volume: every set hit 10 → bench +5"); });
onDate(2027,2,22,function(){ var st=loadStep("meso04Mon",{key:"DB Bench Press (90°)",prog:"acc",rx:"2 × 4–6"},LOGS); eq(st&&st.why,"hold: Deload week","Meso 4's Deload holds on its own calendar"); });
onDate(2027,1,18,function(){ eq(planCapped("meso04Mon"),false,"a Meso 4 Volume lift day isn't capped"); });
onDate(2027,2,24,function(){ eq(planCapped("meso04Wed"),true,"Meso 4 Deload: capped (Gold at 100%)"); });
ok(SRC.indexOf("const loadingRuleFor=day=>/^meso04/.test(day||\"\")?MESO04_LOADING_RULE:MESO03_LOADING_RULE;")>=0,"Meso 4's own loading rule in its Scoring box");
resetState();

section("Meso 4 — Saturday hard conditioning on the stations runner");
var SAT1=m4("meso04Sat",2027,1,2), SAT3=m4("meso04Sat",2027,1,16), SAT9=m4("meso04Sat",2027,2,27);
eq(SAT1.type,"lift","Saturday is a lift-type day (summary card, plan medal)");
ok(LIFT_DAYS.indexOf("meso04Sat")>=0&&PLAN_DAYS.indexOf("meso04Sat")>=0,"...in LIFT_DAYS and PLAN_DAYS, so it medals on the plan and counts in weekly totals");
DAY="meso04Sat"; eq(curModel(),"summit","Summit curve"); DAY="meso04Mon"; eq(curModel(),"strength","...lift days keep the strength curve"); resetState();
var sc1=stationScript(SAT1.blocks);
eq(sc1.stations.map(function(x){return x.n;}).join(" | "),"Assault bike (legs drive, hands light) | Sled push, arms straight | Incline treadmill power walk or jog, 10–12% | Light DB step-ups (~15s), alternating legs | Skater bounds (bodyweight)","weeks 1–2: the five cardio stations");
eq(sc1.stations.every(function(x){return x.work===40&&x.rest===20&&x.rounds===5;}),true,"...40 s on / 20 s off, 5 rounds");
eq(sc1.segs[0].kind+" "+sc1.segs[0].secs+" | "+sc1.segs[sc1.segs.length-1].kind+" "+sc1.segs[sc1.segs.length-1].secs,"warm 300 | cool 180","...5 min easy bike first, 3 min cooldown last, all in one play");
eq(sc1.total,300+60+5*(5*40+4*20)+4*60+180,"...36:20 in all (1:00 move after the warm-up)");
eq(sc1.segs[1].kind+" "+sc1.segs[1].secs+" "+sc1.segs[2].kind+" "+sc1.segs[2].round,"move 60 work 1","...warm-up → 1:00 move → station 1 round 1");
eq(stNextText(sc1,sc1.segs.length-2),"Next: cooldown","...Saturday's last station → Next: cooldown");
eq(stWhere(sc1,sc1.segs[1]),"Station 1 of 5 up next","...the move points at station 1");
eq(m4("meso04Sat",2027,1,9).blocks.length,SAT1.blocks.length,"week 2: same stations");
eq(SAT3.blocks[1].t+" · "+SAT3.blocks[1].ex.map(function(e){return e.key+" "+e.rx.split(" · ")[0];}).join(" ⇄ "),"Strength · Back Extension + Leg Press · 45° Back Extension 3 × 12 ⇄ Leg Press 3 × 10 @ 220–230 lb","week 3: strength first — 45° back extension ⇄ leg press");
eq([3,4,5,6,7].map(function(w){ var d=new Date(2026,11,28+7*(w-1)+5); return m4ex(m4("meso04Sat",d.getFullYear(),d.getMonth()+1,d.getDate()),"45° Back Extension").rx.split(" · ").slice(0,2).join(" · "); }).join(" | "),
   "3 × 12 · bodyweight | 3 × 12 · bodyweight | 3 × 10 · hold 10 lb at chest | 3 × 10 · hold 25 lb at chest | 3 × 10 · hold 25 lb at chest","back extension rx: wk 3–4 BW, 5 10 lb, 6–7 25 lb");
ok(/^Glute bias · toes out · hips just over the pad/.test(m4ex(SAT3,"45° Back Extension").note)&&!m4ex(SAT3,"Hip Thrust").key,"...its cue; hip thrust is gone from Saturday");
ok(/cable pull-through 3 × 12/.test(JSON.stringify(FORM_GLOSSARY["45° Back Extension"]))&&/hips just over the pad/.test(JSON.stringify(FORM_GLOSSARY["45° Back Extension"])),"Form Reference: 45° Back Extension with the pull-through alt");
ok(/45° back extension/.test(EQ.meso04Sat)&&!/hip thrust/i.test(EQ.meso04Sat),"Saturday equipment line names the back extension");
ok(/^<b>Week 1:<\/b> log machine settings \(bike cal\/watts, treadmill speed \+ incline, sled load\) for the week 8 retest/.test((SAT1.top||[]).join()),"week 1 Saturday: log machine settings for the retest");
var SAT4=m4("meso04Sat",2027,1,23), SAT8=m4("meso04Sat",2027,2,20);
ok(/^<b>BFT class day:<\/b> go to a class, wear WHOOP/.test((SAT4.top||[]).join())&&SAT4.blocks.some(function(b){return /Strength/.test(b.t);})&&stationScript(SAT4.blocks).stations.length===5,"Jan 23: BFT class day line, normal week 4 session kept as the fallback");
ok(!m4("meso04Sat",2027,1,16).top,"...other weeks: no top line");
eq(SAT8.blocks.some(function(b){return /Strength/.test(b.t);})+" "+stationScript(SAT8.blocks).stations.length+" "+stationScript(SAT8.blocks).stations[0].rounds+" "+SAT8.blocks.filter(function(b){return b.stn;})[0].stn.work+"/"+SAT8.blocks.filter(function(b){return b.stn;})[0].stn.rest,"false 5 5 40/20","Feb 20 retest: no strength block, 5 stations × 5 rounds, 40/20");
ok(/same machine settings as week 1/.test((SAT8.top||[]).join()),"...cue: same machine settings as week 1");
var sc3=stationScript(SAT3.blocks);
eq(sc3.warmBi+" "+sc3.segs[0].kind,"-1 work","...the warm-up runs on its own ▶ before the strength piece, so the run starts at station 1");
eq(stRunTop(SAT3),2,"...and the run's card sits above station 1");
eq(sc3.stations.map(function(x){return x.rounds;}).join(),"3,3,3,3,3","...3 rounds a station");
eq(sc3.total,5*(3*40+2*20)+4*60+180,"...then stations and the cooldown: 20:20");
var SATN={}; [3,4,5,6,7,8].forEach(function(w){ var d=new Date(2026,11,28+7*(w-1)+5); SATN[w]=stationScript(m4("meso04Sat",d.getFullYear(),d.getMonth()+1,d.getDate()).blocks).stations.map(function(x){return x.n.split(" (")[0].split(",")[0];}).join(" · "); });
eq(SATN[4],"Upright bike · Box step-ups · Incline treadmill power walk or jog · Light KB deadlift · Lateral shuffle","week 4's list");
eq(SATN[6],"Upright bike · Box step-ups · Incline treadmill power walk or jog · Sled push · Carioca","week 6's list");
eq(SATN[8],"Assault bike · Sled push · Incline treadmill power walk or jog · Light DB step-ups · Skater bounds","week 8 retests week 1's list");
eq(SAT9.blocks.some(function(b){return /Strength/.test(b.t);})+" "+stationScript(SAT9.blocks).stations.length+" "+stationScript(SAT9.blocks).stations[0].rounds,"false 5 3","Deload: 5 stations × 3 rounds, no strength piece");
ok(/RPE 6/.test(SAT9.info),"...at RPE 6");
eq(stationScript(SAT9.blocks).stations.map(function(x){return x.n;}).join(),stationScript(SAT1.blocks).stations.map(function(x){return x.n;}).join(),"...week 1's five stations");
eq(SAT9.blocks.filter(function(b){return b.stn;})[0].stn.work+"/"+SAT9.blocks.filter(function(b){return b.stn;})[0].stn.rest,"40/20","...at 40/20");
ok(/Z4 \(159–171 bpm\)/.test(SAT1.info)&&/Z5 \(172\+\) is bike only, and brief/.test(SAT1.info),"HR target on show: mostly Z4, Z5 bike only and brief");
ok(SRC.indexOf('if(s.info) h+=`<div class="meta"><b>HR target:</b> ${s.info}</div>`;')>=0,"...shown on the page, not only behind How it runs");
ok(!/rower|SkiErg|ski erg/i.test(JSON.stringify([SAT1,SAT3,SAT9])),"no rower or SkiErg on the hard day");
onDate(2027,1,16,function(){ eq(planCapped("meso04Sat"),true,"Saturday: Gold at 100%, no progression needed"); });
var satE=SAT1.blocks.filter(function(b){return b.stn;}).map(function(b,i){ return {key:"Conditioning Station",sets:[{w:"",r:i<4?"5":""}]}; });
eq(finishMedal("meso04Sat","lift",satE,300,null,function(){return null;}).medal,"BRONZE","4 of 5 stations done: Bronze (80%)");
satE[4].sets[0].r="5"; eq(finishMedal("meso04Sat","lift",satE,300,null,function(){return null;}).medal,"GOLD","all 5: Gold");
onDate(2027,1,16,function(){ var m=estSessionMins(SAT3); ok(m>=45&&m<=55,"week 3 estimate "+m+" min (15 HEP + 5 warm-up + strength + 20:20 run)"); });
ok(ST_DAYS.indexOf("meso04Sat")>=0,"its run rides in the day's draft");

section("Meso 4 — Tuesday and Thursday");
var TUE=function(y,m,d){ return stationScript(m4("meso04Tue",y,m,d).blocks); };
eq(TUE(2026,12,29).stations.map(function(x){return x.n;}).join(" | "),MESO03_TUE_STATIONS[2].map(function(x){return x[0];}).join(" | "),"Tuesday week 1 runs Meso 3's week-2 card");
eq([1,2,3,4,5,6,7,8,9].map(function(w){ return onDate(2026,12,29+7*(w-1),function(){ return meso04TueCard(); }); }).join(),"2,3,4,5,6,7,2,3,8","Meso 3's cards in order (weeks 2–7), round again, Deload takes the 3-station card");
eq(TUE(2026,12,29).total,1750,"Tuesday's run is Meso 3's 28:10 plus a 1:00 move to station 1");
var TS=TUE(2026,12,29); eq(TS.segs.slice(0,3).map(function(g){return g.kind;}).join(),"warm,move,work","...warm-up, move, then station 1");
eq(stationAt(TS,300).seg.kind+" "+stationAt(TS,360).seg.kind+" "+stationAt(TS,360).seg.round,"move work 1","...5:00 → move, 6:00 → round 1");
var st0={start:0,paused:0,pausedAt:null,skip:0,skipped:[]}; stSkipAt(TS,st0,300000);
eq(stationAt(TS,stElapsed(st0,300000)).seg.kind+" "+st0.skipped.length,"work 0","...Skip during the move goes straight to round 1, no round lost");
/* At most one lunge-pattern station per Meso 4 Tuesday card (2026-12-30) — step-ups count. */
var LUNGE=/lunge|split.squat|step.?up/i, M4TUE={};
[1,2,3,4,5,6,7,8,9].forEach(function(w){ M4TUE[w]=TUE(2026,12,29+7*(w-1)).stations.map(function(x){return x.n;}); });
ok([2,3,4,5,6,7,8,9].every(function(w){ return M4TUE[w].filter(function(n){return LUNGE.test(n);}).length<=1; }),"weeks 2–9: at most one lunge, split-squat or step-up per card");
eq(M4TUE[7].join(" | "),"Assault bike (legs drive, hands light) | Rocket lunge | Squat with overhead reach (bodyweight, arms straight) | Lateral shuffle | Light farmer carry","week 7 (card 2): side lunge → lateral shuffle, step-ups → light farmer carry, machine still first");
eq(M4TUE[5].join(" | "),"Assault bike (legs drive, hands light) | Skater lunge | Squat with overhead reach (bodyweight, arms straight) | Carioca | Pallof walkout","week 5 (card 6): box step-ups → carioca");
eq(M4TUE[1][3]+" | "+M4TUE[1][4],"Side lunge | Step-ups","week 1 (already run Dec 29) keeps the card it was trained on");
ok([1,2,3,4,5,6,7,8,9].every(function(w){ return /bike|climber|treadmill|incline walk/i.test(M4TUE[w][0]); }),"...every card opens on its machine station");
eq(MESO03_TUE_STATIONS[2][3][0]+" | "+MESO03_TUE_STATIONS[2][4][0]+" | "+MESO03_TUE_STATIONS[6][3][0],"Side lunge | Step-ups | Box step-ups","Meso 3's own cards 2 and 6 are untouched");
eq(TUE(2027,2,23).stations.length,3,"Deload Tuesday: 3 stations");
eq(m4("meso04Tue",2026,12,29).type+" "+m4("meso04Tue",2026,12,29).info,"stations "+MESO04_TUE_INFO,"stations day with Meso 4's info line");
ok(/132–144 bpm/.test(MESO04_TUE_INFO)&&/Red recovery → walk 25–35 min/.test(MESO04_TUE_INFO),"...WHOOP Z2 numbers and the red-day walk");
onDate(2027,2,23,function(){ eq(finishMedal("meso04Tue","stations",[],null,[0,2,13,0,0,0],function(){return null;}).medal,"GOLD","Deload Tuesday medals on the Deload tiers (15 min = Gold)"); });
onDate(2027,1,12,function(){ eq(finishMedal("meso04Tue","stations",[],null,[0,2,13,0,0,0],function(){return null;}).medal,"BRONZE","...a normal week on the full tiers (15 min = Bronze)"); });
onDate(2026,12,22,function(){ eq(finishMedal("meso03Tue","stations",[],null,[0,2,13,0,0,0],function(){return null;}).medal,"GOLD","Meso 3's week-10 Tuesday keeps its own Deload tiers"); });
ok(ST_DAYS.indexOf("meso04Tue")>=0&&TUE_STN_DAYS.indexOf("meso04Tue")>=0,"Tuesday's run rides in the draft; live medal on the Tuesday tiers");

thuPick={cardio:"green",routine:null};
var THU1=m4("meso04Thu",2026,12,31);
eq(THU1.type+" "+THU1.cardioN+" "+THU1.routine,"mobility 3 A","Thursday week 1: 3 stations, then mobility routine A");
eq(stationScript(THU1.blocks).stations.map(function(x){return x.n;}).join(" | "),MESO03_TUE_STATIONS[2].slice(0,3).map(function(x){return x[0];}).join(" | "),"...the first 3 of that week's Tuesday stations");
eq(stationScript(THU1.blocks).total,810,"...20/10 × 8 each, ~14 min (13:30)");
eq(stationScript(THU1.blocks).warmBi+" "+stationScript(THU1.blocks).coolBi,"-1 -1","...no warm-up or cooldown phase in the run");
var TH=stationScript(THU1.blocks); eq(TH.after+" | "+stNextText(TH,TH.segs.length-1),"mobility | Next: mobility","...the last station points at mobility");
ok(!TH.segs.some(function(g){return g.kind==="move";}),"...no warm-up, so no move phase");
eq(THU1.blocks.slice(3).map(function(b){return b.ex[0].key;}).join(","),MESO03_THU_ROUTINES.A.ex.map(function(x){return x[0];}).join(","),"...then routine A's movements");
eq([1,2,3,4,5,6,7,8,9].map(function(w){ return onDate(2026,12,31+7*(w-1),function(){ return meso04ThuAuto(); }); }).join(""),"ABCABCABC","rotation A 1/4/7 · B 2/5/8 · C 3/6/9");
thuPick={cardio:"walk",routine:null};
var THUW=m4("meso04Thu",2026,12,31);
eq(THUW.cardioN+" "+THUW.blocks[0].ex[0].key+" "+THUW.blocks[0].mins,"1 Thursday Walk 15","red: one 15-min walk row, then mobility");
eq(stationScript(THUW.blocks).stations.length,0,"...no stations to run");
thuPick={cardio:"green",routine:"C"};
eq(m4("meso04Thu",2026,12,31).routine,"C","a swapped routine applies");
thuPick={cardio:"green",routine:null};
sessionDraft={day:"meso04Thu",fields:{"r_0_0_0":"8"}}; extraSets={}; painEvents={}; exNotes={};
eq(thuMobilityLogged("meso04Thu",3),false,"station rounds don't lock the routine swap");
eq(thuMobilityLogged("meso04Thu",0),true,"...but they do lock the stations ⇄ walk swap");
sessionDraft={day:"meso04Thu",fields:{"r_4_0_1":"5"}}; eq(thuMobilityLogged("meso04Thu",3),true,"a mobility set locks the routine swap");
sessionDraft=null;
ok(SRC.indexOf('if(day==="meso04Thu"&&(stRun||stPending||thuMobilityLogged(day,0)))')>=0,"the cardio swap is refused once anything is logged or a run started");
var thuE=THU1.blocks.filter(function(b){return b.ex[0].sets>0;}).map(function(b){ return {key:b.ex[0].key,sets:Array.apply(null,{length:b.ex[0].sets}).map(function(){return {w:"",r:"5"};})}; });
var tp=thuPlan(thuE); eq(tp.done+"/"+tp.total+" "+tp.prog,thuE.reduce(function(a,e){return a+e.sets.length;},0)+"/"+thuE.reduce(function(a,e){return a+e.sets.length;},0)+" null","Thursday plan counts stations + mobility, no progressions");
eq(finishMedal("meso04Thu","mobility",thuE,null,null,function(){return null;}).medal,"GOLD","...Gold at 100% (capped)");
ok(PLAN_CHIP_DAYS.indexOf("meso04Thu")>=0&&THU_DAYS.indexOf("meso04Thu")>=0&&PLAN_DAYS.indexOf("meso04Thu")<0,"live plan chip and draft picks on Thursday, but not a PLAN_DAY (no weight hints)");
thuPick={cardio:"green",routine:null}; resetState();

section("Meso 4 — the stations runner is unchanged for Meso 3's Tuesday");
var M3T=onDate(2026,11,17,function(){ return stationScript(realSession(8,"meso03Tue").blocks); });
eq(M3T.total+" "+M3T.warmBi+" "+M3T.coolBi+" "+M3T.stations.map(function(x){return x.work+"/"+x.rest+"×"+x.rounds;}).join(),"1690 0 -1 20/10×8,20/10×8,20/10×8,20/10×8,20/10×8","Meso 3 Tuesday: 28:10, warm-up first, 20/10 × 8, no cooldown");
eq(blockTiming(SAT3.blocks[2]),"3 × 40/20 s","History shows a Saturday station's own timing");
eq(blockTiming({ex:[{key:"Conditioning Station"}]}),"8 × 20/10 s","...and a Tuesday station's as before");
section("Screen space — set 1's weight carries forward");
resetState();
function wbox(id,v){ DOM[id]={id:id,value:v,dataset:{}}; return DOM[id]; }
var W1=wbox("w_2_0_0",""); wbox("w_2_0_1",""); wbox("w_2_0_2",""); wbox("w_2_0_3","");
W1.dataset.prev=""; W1.value="1"; onW1Input(W1,2,0);
W1.value="18"; onW1Input(W1,2,0); W1.value="185"; onW1Input(W1,2,0);
eq([1,2,3].map(function(i){return DOM["w_2_0_"+i].value;}).join(),"185,185,185","typing set 1 fills every later set, following it keystroke by keystroke");
DOM["w_2_0_2"].value="175";
W1.value="190"; onW1Input(W1,2,0);
eq([1,2,3].map(function(i){return DOM["w_2_0_"+i].value;}).join(),"190,175,190","a later set changed by hand is left alone; the carried ones follow set 1");
/* A restored draft: no prev until the box is focused, which records it (onfocus). */
var W1b=wbox("w_3_0_0","185"); wbox("w_3_0_1","185"); wbox("w_3_0_2","");
W1b.dataset.prev="185"; W1b.value="195"; onW1Input(W1b,3,0);
eq(DOM["w_3_0_1"].value+" "+DOM["w_3_0_2"].value,"195 195","after a reload, editing set 1 still moves the carried sets");
W1b.dataset.prev="195"; W1b.value=""; onW1Input(W1b,3,0);
eq(DOM["w_3_0_1"].value+"|"+DOM["w_3_0_2"].value,"|","clearing set 1 clears what it carried");
eq(carryWeight(9,9,null,"100"),false,"no later sets: nothing to carry");
ok(SRC.indexOf('onfocus="this.dataset.prev=this.value" oninput="onW1Input(this,${bi},${ei})"')>=0,"set 1's weight box is wired to carry; later boxes aren't");
ok(SRC.indexOf('if(st.i===0) carryWeight(st.bi,st.ei,prevW,w.value);')>=0,"set mode's Done on set 1 carries too");
ok(SRC.indexOf('if(s1&&s1.value!==""&&carryWeight(bi,ei,null,s1.value)) onSetInput();')>=0,"...and so does + Set");
/* Finish: a carried weight on a set with no reps wasn't lifted, so it saves empty. */
resetState();
fillForm({"w_0_0_0":"185","r_0_0_0":"5","w_0_0_1":"185","r_0_0_1":"5","w_0_0_2":"185","r_0_0_2":"","w_0_0_3":"175","r_0_0_3":""});
var CE=collectEntries({blocks:[{ex:[{key:"Rack Pull",n:"Rack Pull",sets:4}]}]})[0];
eq(JSON.stringify(CE.sets.map(function(x){return x.w+"x"+x.r;})),'["185x5","185x5","x","175x"]',"a carried, unlifted set saves empty; a hand-typed weight is kept");
fillForm({"w_0_0_0":"30","r_0_0_0":"","w_0_0_1":"30","r_0_0_1":""});
eq(collectEntries({blocks:[{ex:[{key:"Dead Hang",n:"Dead Hang",sets:2}]}]})[0].sets[1].w,"30","...but not Dead Hang, whose seconds live in the weight box");
resetState();

section("Screen space — number pads and the focused row");
ok(/<input inputmode="decimal" placeholder="\$\{pw\|\|'wt'\}" id="w_/.test(SRC),"weight boxes: decimal pad");
ok(SRC.indexOf('<input inputmode="numeric" pattern="[0-9]*" placeholder="${pr||ex.rUnit||\'reps\'}" id="r_')>=0,"reps boxes: numeric pad (pattern too, for older iOS)");
ok(SRC.indexOf('<input id="fW" inputmode="decimal"')>=0&&SRC.indexOf('<input id="fR" inputmode="numeric"')>=0,"...set mode's boxes too");
ok(SRC.indexOf('document.getElementById("main").addEventListener("focusin",e=>{')>=0&&SRC.indexOf("setTimeout(()=>{ if(document.activeElement===t) scrollSetRowToTop(row); },300);")>=0,"a focused set box scrolls its row to the top, after iOS's own keyboard scroll");
ok(SRC.indexOf("body.kb-open main{padding-bottom:60vh}")>=0,"...with room below so the last rows can get there");

section("Screen space — the dock's how-it-works line");
loadRegions(region("const TIPS_KEY=","/* Day-header info boxes."));
if(typeof ivtDockBtnHtml!=="function") ivtDockBtnHtml=function(){ return ""; };
resetState(); dockTipFirst=null; dockTipOpen=false;
var DK1=dockIdleHtml();
ok(DK1.indexOf("Reach your equipment")>=0&&DK1.indexOf('class="dock-idle"')>=0,"first time: the line shows in full");
eq(tipsCfg().dockSeen,true,"...and is remembered as seen");
ok(dockIdleHtml().indexOf("Reach your equipment")>=0,"...it stays up for the rest of that visit");
dockTipFirst=null; /* a later visit */
var DK2=dockIdleHtml();
ok(DK2.indexOf("Reach your equipment")<0&&DK2.indexOf('class="dock-idle tip"')>=0&&DK2.indexOf(">ⓘ</button>")>0,"later visits: only the ⓘ");
DOM.dock={id:"dock",innerHTML:""}; document.querySelector=function(){ return {}; };
toggleDockTip(); ok(DOM.dock.innerHTML.indexOf("Reach your equipment")>=0,"tapping ⓘ shows it");
toggleDockTip(); ok(DOM.dock.innerHTML.indexOf("Reach your equipment")<0,"...and again hides it");
ok(SRC.indexOf('<div class="dock" id="dock"></div>')>=0&&(SRC.match(/Reach your equipment/g)||[]).length===1,"the line lives in one place, not hard-coded in three");
ok(SRC.indexOf(".dock:has(> .dock-idle.tip){left:auto; right:12px;")>=0,"hidden, the dock is no bar — just the ⓘ at the right");
delete document.querySelector; resetState();

/* ---------------------------------------------------------------- result */
print("\n"+(FAILED?"FAILED — "+FAILED+" of "+CHECKS+" checks":"OK — all "+CHECKS+" checks passed"));
print(FAILED?"RESULT:FAIL":"RESULT:OK");
quit(FAILED?1:0);
