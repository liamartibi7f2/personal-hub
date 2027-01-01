const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function harness() {
  const source = fs.readFileSync(path.join(__dirname, '../modules/auth-ui.js'), 'utf8');
  const elements = new Map();
  const el = id => {
    if (!elements.has(id)) elements.set(id, {value:'',textContent:'',hidden:false,disabled:false,
      classList:{add(){},remove(){}},focus(){},click(){},querySelector:s=>el(id+s)});
    return elements.get(id);
  };
  const calls = [];
  const googleUser = {uid:'existing-uid',email:'student@example.test',emailVerified:true,
    providerData:[{providerId:'google.com'}],
    async reauthenticateWithPopup(){calls.push(['reauth',this.uid]);},
    async linkWithCredential(c){calls.push(['link',this.uid,c.email]);this.providerData.push({providerId:'password'});}};
  const auth = {currentUser:null,async signInWithEmailAndPassword(e,p){calls.push(['login',e,p]);},
    async createUserWithEmailAndPassword(e,p){calls.push(['create',e,p]);},
    async sendPasswordResetEmail(e){calls.push(['reset',e]);}};
  const firebase = {auth:Object.assign(()=>auth,{
    GoogleAuthProvider:function(){},EmailAuthProvider:{credential:(email,password)=>({email,password})}
  })};
  const context = {firebase,window:{location:{reload(){calls.push(['reload']);}}},
    document:{addEventListener(){},getElementById:el},setTimeout(){},
    localStorage:{removeItem(){}},HubDB:{async loginWithGoogle(){calls.push(['google']);}}};
  vm.createContext(context);
  // Expose private functions to the isolated tests, without modifying production APIs.
  vm.runInContext(source.replace(/\}\)\(\);\s*$/, 
    "_authModalEl = document.getElementById('auth-modal'); window._test = {_openModal,_closeModal,_toggleMode,_handleSubmit,_handleReset,_handleGoogleLogin,_errorMessage,_canLink};})();"),context);
  const api=context.window._test, event={preventDefault(){}};
  const login=()=>{api._openModal();el('auth-email').value='student@example.test';el('auth-password').value='sample-secret';};
  return {api,auth,el,calls,googleUser,event,login};
}
test('reopening after register reliably returns to login, not creating an account',async()=>{
  const h=harness(); h.login(); h.api._toggleMode(); h.api._closeModal(); h.login();
  await h.api._handleSubmit(h.event); assert.equal(h.calls[0][0],'login'); assert.equal(h.calls[1][0],'reload');
});
test('login errors clear busy state, never create or reload',async()=>{
  const h=harness();h.login();h.auth.signInWithEmailAndPassword=async()=>{throw{code:'auth/operation-not-allowed'}};
  await h.api._handleSubmit(h.event);
  assert.match(h.el('auth-error').textContent,/disabled in Firebase/);
  assert.equal(h.el('auth-submit').disabled,false);assert.deepEqual(h.calls,[]);
});
test('invalid login never performs a request',async()=>{
  const h=harness();h.login();h.el('auth-email').value='not-an-email';await h.api._handleSubmit(h.event);assert.deepEqual(h.calls,[]);
});
test('registration is explicit and remains separate from login',async()=>{
  const h=harness();h.login();h.api._toggleMode();h.el('auth-password').value='sample-secret';
  await h.api._handleSubmit(h.event);assert.equal(h.calls[0][0],'create');
});
test('password reset sends only to entered email, without logging in',async()=>{
  const h=harness();h.login();await h.api._handleReset();assert.deepEqual(h.calls,[['reset','student@example.test']]);
});
test('Google login preserves original flow',async()=>{
  const h=harness();h.login();await h.api._handleGoogleLogin();assert.deepEqual(h.calls,[['google'],['reload']]);
});
test('verified Google account links password to existing UID after reauthentication',async()=>{
  const h=harness();h.auth.currentUser=h.googleUser;h.api._openModal('link');
  assert.equal(h.el('auth-email').readOnly,true);assert.equal(h.el('auth-email').value,h.googleUser.email);
  h.el('auth-password').value=h.el('auth-confirm-password').value='new-sample-secret';
  await h.api._handleSubmit(h.event);
  assert.deepEqual(h.calls,[['reauth','existing-uid'],['link','existing-uid','student@example.test']]);
  assert.equal(h.auth.currentUser.uid,'existing-uid');assert.equal(h.el('auth-password').value,'');
});
test('mismatching password does not start OAuth or link',async()=>{
  const h=harness();h.auth.currentUser=h.googleUser;h.api._openModal('link');
  h.el('auth-password').value='new-sample-secret';h.el('auth-confirm-password').value='different';
  await h.api._handleSubmit(h.event);assert.deepEqual(h.calls,[]);
});
test('switching account during reauthentication prevents link',async()=>{
  const h=harness();h.auth.currentUser=h.googleUser;h.api._openModal('link');
  h.el('auth-password').value=h.el('auth-confirm-password').value='new-sample-secret';
  h.googleUser.reauthenticateWithPopup=async()=>{h.auth.currentUser={...h.googleUser,uid:'different-uid'};};
  await h.api._handleSubmit(h.event);
  assert.deepEqual(h.calls,[]);assert.match(h.el('auth-error').textContent,/same Google account/);
});
test('unverified account and already linked account cannot link',()=>{
  const h=harness();assert.equal(h.api._canLink({...h.googleUser,emailVerified:false}),false);
  assert.equal(h.api._canLink({...h.googleUser,providerData:[{providerId:'google.com'},{providerId:'password'}]}),false);
});

