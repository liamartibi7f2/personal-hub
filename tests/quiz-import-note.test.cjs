
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const code=fs.readFileSync('modules/quiz.js','utf8');
const context=vm.createContext({window:{addEventListener(){}},console:{warn(){}},localStorage:{getItem(){return null}}});
vm.runInContext(code,context);
const parse=text=>JSON.parse(JSON.stringify(context.parseQuizText(text)));
const base='Question?\nA. No\n*B. Yes';
const legacy={text:'Question?',options:[{letter:'A',text:'No',isCorrect:false},{letter:'B',text:'Yes',isCorrect:true}]};
let n=0;
function check(name,fn){fn();console.log('PASS',name);n++}
function q(raw){const r=parse(raw);assert.equal(r.errors.length,0);return r.sections[0].questions[0]}
check('legacy format unchanged',()=>assert.deepEqual(q(base),legacy));
check('note inline',()=>assert.deepEqual(q(base+'\nNote: because'),{...legacy,explanation:'because'}));
check('optional blank line and CRLF',()=>assert.equal(q((base+'\n\n\nNOTE: reason').replaceAll('\n','\r\n')).explanation,'reason'));
check('multiline and option-looking note content',()=>assert.deepEqual(q(base+'\nNote:\nA. reason\n*B. example'),{...legacy,explanation:'A. reason\n*B. example'}));
check('empty optional Note not saved',()=>assert.deepEqual(q(base+'\nNote:'),legacy));
check('Vietnamese and English aliases',()=>{assert.equal(q(base+'\nGhi ch\u00fa: l\u00fd do').explanation,'l\u00fd do');assert.equal(q(base+'\nExplanation: reason').explanation,'reason')});
check('sections and subsequent questions unaffected',()=>{const r=parse("'First\n"+base+"\nNote: one\n\n"+base+"\n\n'Second\n"+base+"\nNote: three");assert.equal(r.sections.length,2);assert.equal(r.sections[0].questions.length,2);assert.equal(r.sections[0].questions[0].explanation,'one');assert.deepEqual(r.sections[0].questions[1],legacy);assert.equal(r.sections[1].questions[0].explanation,'three');assert.equal(r.errors.length,0)});
check('unmarked answers remain invalid',()=>assert.equal(parse('Question?\nA. No\nB. Yes\nNote: *B. example').errors.length,1));
check('note label in prompt remains normal text',()=>assert.equal(q('Note: consider the facts first\n'+base).text,'Note: consider the facts first<br />Question?'));
check('valid question and note special markup stored as text',()=>assert.equal(q(base+'\nNote: <img src=x onerror=alert(1)>').explanation,'<img src=x onerror=alert(1)>'));
const view=context.quizNotePlacement;
check('practice offers a hint before grading and one note after',()=>{assert.equal(view('Reason',false,false,false),'hint');assert.equal(view('Reason',false,true,false),'feedback')});
check('active tests never offer imported notes',()=>{assert.equal(view('Reason',true,false,false),'');assert.equal(view('Reason',true,true,false),'');assert.equal(view('Reason',true,true,true),'feedback')});
check('old decks without notes offer no hint',()=>{for(const value of [null,undefined,'','   ']) assert.equal(view(value,false,false,false),'')});
console.log(n+' cases passed.');
