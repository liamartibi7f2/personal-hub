
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const ctx = vm.createContext({window:{addEventListener(){}},localStorage:{getItem(){return null}},console});
vm.runInContext(fs.readFileSync('modules/quiz.js','utf8'),ctx);
const identity=a=>a.slice(), reverse=a=>a.slice().reverse();
const fixture=(key,sectionIndex)=>({key,sectionIndex,section:'S'+sectionIndex,q:{studyId:key,text:'Q'+key,explanation:'N'+key,options:[
 {studyId:'o0',letter:'A',text:'correct',isCorrect:true},{studyId:'o1',letter:'B',text:'same',isCorrect:false},
 {studyId:'o2',letter:'C',text:'same',isCorrect:false},{studyId:'o3',letter:'D',text:'other',isCorrect:false}]}});
const rows=[fixture('1',0),fixture('2',0),fixture('3',1),fixture('4',1),fixture('5',2)];
const before=JSON.stringify(rows);
const mixed=ctx.quizReviewShuffleQuestions(rows,identity);
assert.equal(Array.from(mixed,r=>r.key).join(','),'2,1,4,3,5');
assert.equal(JSON.stringify(rows),before);
assert.equal(Array.from(mixed,r=>r.sectionIndex).join(','),'0,0,1,1,2');
const selections={'1':'A','2':'C','3':'B'};
const choices=ctx.quizReviewShuffleOptions(rows,selections,reverse);
assert.equal(choices.selected['1'],'D');
assert.equal(choices.selected['2'],'B'); // duplicate text, preserve option identity
assert.equal(choices.selected['3'],'C');
assert.equal(choices.rows[0].q.options.find(o=>o.isCorrect).letter,'D');
assert.equal(choices.rows[0].q.explanation,'N1');
assert.equal(choices.rows[1].q.options.find(o=>o.letter===choices.selected['2']).studyId,'o2');
assert.equal(JSON.stringify(rows),before);
assert.equal(selections['1'],'A');
assert.equal(Array.from(choices.rows,r=>r.key).join(','),'1,2,3,4,5');
let section='English'; Object.defineProperty(rows[0],'section',{get:()=>section,configurable:true,enumerable:true});
const localized=ctx.quizReviewShuffleOptions(rows,selections,identity); section='Vietnamese';
assert.equal(localized.rows[0].section,'Vietnamese');
assert.equal(localized.rows[0].q.options[0].studyId,'o1');
console.log('PASS Review permutations, grouped ordering, duplicate answers, original isolation, notes and localization.');
