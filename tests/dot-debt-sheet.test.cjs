const {test}=require('node:test');const assert=require('node:assert/strict');
const {HEADER,sheetId,parseRows}=require('../modules/dot-debt-sheet.js');
const d='2027-01-01T15:00:00+07:00', row=(id,name,type,amount)=>[id,d,name,type,amount,'',''];
test('private URL accepts only canonical Docs sheets host or ID',()=>{
 const id='synthetic_sheet_id_0123456789';
 assert.equal(sheetId('https://docs.google.com/spreadsheets/d/'+id+'/edit'),id);
 assert.equal(sheetId(id),id);assert.equal(sheetId('https://docs.google.com.example.org/spreadsheets/d/'+id+'/edit'),'');
 assert.equal(sheetId('https://user@docs.google.com/spreadsheets/d/'+id+'/edit'),'');
 assert.equal(sheetId('javascript:alert(1)'),'');
});
test('opening/repayment/correction sum and preserve settled history',()=>{
 const result=parseRows([HEADER,row('a','Hưng','VAY',10000),row('b','hưng','TRẢ',-5000),row('c','Lan','VAY',20000),row('d','Lan','TRẢ',-20000),row('e','Hưng','ĐIỀU CHỈNH',2000)]);
 assert.equal(result.total,7000);assert.equal(result.transactions.length,5);assert.deepEqual(result.balances,[{name:'Hưng',balance:7000}]);assert.equal(result.hasNegative,false);
});
test('empty source is valid zero; blank rows ignored',()=>{assert.equal(parseRows([HEADER,[],['']]).total,0);});
test('invalid data fails closed, no duplicate transaction',()=>{
 assert.throws(()=>parseRows([HEADER,row('a','X','VAY',10000),row('a','X','VAY',10000)]),/trùng mã/);
 assert.throws(()=>parseRows([HEADER,row('a','X','VAY','10000')]),/sai số tiền/);
 assert.throws(()=>parseRows([HEADER,row('a','X','TRẢ',10000)]),/sai số tiền/);
 assert.throws(()=>parseRows([['wrong']]),/không đúng mẫu/);
});
test('negative balances visible instead of silently zeroed',()=>{const r=parseRows([HEADER,row('a','X','TRẢ',-100)]);assert.equal(r.total,-100);assert.equal(r.hasNegative,true);});
test('separate names not guessed/merged when accent differs',()=>{const r=parseRows([HEADER,row('a','Hưng','VAY',100),row('b','Hung','VAY',100)]);assert.equal(r.balances.length,2);});


test('browser integration reads only the configured sheet; clears balance/token on logout',async()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 class E {
  constructor(tag){this.tagName=tag;this.children=[];this.events={};this.className='';this.value='';this.textContent='';this.hidden=false;this.isConnected=true;this.classList={add:c=>this.className+=' '+c};}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  setAttribute(k,v){this[k]=v;}
  removeAttribute(k){delete this[k];}
  getClientRects(){return [1];}
  addEventListener(k,fn){this.events[k]=fn;}
  querySelector(sel){const cls=sel.slice(1);for(const c of this.children){if(c.className?.split(' ').includes(cls))return c;const found=c.querySelector?.(sel);if(found)return found;}return null;}
 }
 const document={hidden:false,head:new E('head'),createElement:tag=>new E(tag),getElementById:()=>null,addEventListener(){}};
 const memory=new Map(), requests=[], calls=[];let callback;
 const user={uid:'synthetic-uid',email:'student@example.test',providerData:[{providerId:'google.com'}],
  async reauthenticateWithPopup(provider){calls.push(provider.scope);return {user,credential:{accessToken:'synthetic-access'}};}};
 const auth={currentUser:user,onAuthStateChanged(fn){callback=fn;fn(this.currentUser);return()=>{};}};
 function Provider(){} Provider.prototype.addScope=function(s){this.scope=s;};Provider.prototype.setCustomParameters=function(){};
 const firebase={auth:Object.assign(()=>auth,{GoogleAuthProvider:Provider})};
 const context={window:{document},firebase,URL,Intl,Set,Map,Date,AbortController,
  localStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)},
  fetch:async(url,opts)=>{requests.push({url,opts});return {ok:true,status:200,json:async()=>({values:[HEADER,row('a','Tester','VAY',10000)]})};},
  setInterval:()=>1,clearInterval(){},setTimeout:()=>1,clearTimeout(){}};
 vm.createContext(context);vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../modules/dot-debt-sheet.js'),'utf8'),context);
 const root=new E('section');context.window.HubDotDebt.mount(root);
 root.querySelector('.dot-sheet-input').value='https://docs.google.com/spreadsheets/d/synthetic_sheet_id_0123456789/edit';
 await root.querySelector('.dot-sheet-connect').events.click();
 assert.deepEqual(calls,['https://www.googleapis.com/auth/spreadsheets.readonly']);
 assert.equal(requests.length,1);assert.match(requests[0].url,/^https:\/\/sheets\.googleapis\.com\/v4\/spreadsheets\/synthetic_sheet_id_0123456789\/values\//);
 assert.equal(requests[0].opts.method,'GET');assert.equal(requests[0].opts.headers.Authorization,'Bearer synthetic-access');
 assert.equal([...memory.values()].includes('synthetic-access'),false);
 assert.match(root.querySelector('.dot-sheet-total').textContent,/10\.000/);
 auth.currentUser=null;callback(null);
 assert.equal(root.querySelector('.dot-sheet-total'),null);assert.equal(root.querySelector('.dot-sheet-input').value,'');
});
