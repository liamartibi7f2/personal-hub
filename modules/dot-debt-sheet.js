/* Private Dot debt ledger, read-only Google Sheets view.
 * No Sheet ID, token, debt data or user-specific identifiers in source/backup.
 * The user's existing CashFlow ledger remains untouched.
 */
(function (global) {
  'use strict';
  const HEADER = ['Mã giao dịch','Thời điểm (ICT)','Người nợ','Loại giao dịch','Biến động (VND)','Ghi chú','Mã tham chiếu'];
  const TYPES = new Set(['VAY','TRẢ','ĐIỀU CHỈNH','SỐ DƯ ĐẦU']);
  const SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
  const SHEET_RANGE = "'Giao dịch'!A1:G";
  function sheetId(input) {
    const text = String(input || '').trim();
    if (/^[a-zA-Z0-9_-]{20,120}$/.test(text)) return text;
    try {
      const url = new URL(text);
      if (url.protocol !== 'https:' || url.hostname !== 'docs.google.com' || url.port || url.username || url.password) return '';
      const match = /^\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,120})(?:\/|$)/.exec(url.pathname);
      return match ? match[1] : '';
    } catch (_) { return ''; }
  }
  function parseRows(rows) {
    if (!Array.isArray(rows) || !Array.isArray(rows[0]) || HEADER.some((h,i)=>rows[0][i]!==h)) {
      throw new Error('Sổ không đúng mẫu Dot. Kiểm tra tab Giao dịch và tiêu đề.');
    }
    if (rows.length > 10001) throw new Error('Sổ vượt giới hạn 10.000 giao dịch. Cần xử lý lưu trữ trước khi đồng bộ.');
    const ids = new Set(), people = new Map(), transactions = [];
    for (let i=1;i<rows.length;i++) {
      const row=rows[i];
      if (!Array.isArray(row)) throw new Error('Dữ liệu giao dịch không hợp lệ.');
      if (!row.some(x=>x!=='' && x!==null && x!==undefined)) continue;
      const [id, date, rawName, rawType, amount, note='', ref=''] = row;
      const name = typeof rawName==='string' ? rawName.trim().normalize('NFC') : '';
      const type = typeof rawType==='string' ? rawType.trim().normalize('NFC').toUpperCase() : '';
      if (typeof id!=='string' || !id.trim() || ids.has(id) || typeof date!=='string' || !date.trim() ||
          !name || !TYPES.has(type) || !Number.isSafeInteger(amount) || amount===0 ||
          (type==='VAY' && amount<0) || (type==='TRẢ' && amount>0) || (type==='SỐ DƯ ĐẦU' && amount<0)) {
        throw new Error('Giao dịch dòng '+(i+1)+' thiếu thông tin, trùng mã hoặc sai số tiền.');
      }
      ids.add(id);
      const key=name.toLocaleLowerCase('vi-VN');
      const current=people.get(key)||{name, balance:0};
      current.balance += amount;
      if (!Number.isSafeInteger(current.balance)) throw new Error('Số tiền vượt giới hạn an toàn.');
      people.set(key,current);
      transactions.push({id,date,name,type,amount,note:String(note||''),ref:String(ref||'')});
    }
    const balances=[...people.values()].filter(p=>p.balance!==0).sort((a,b)=>b.balance-a.balance||a.name.localeCompare(b.name,'vi'));
    const total=balances.reduce((s,p)=>s+p.balance,0);
    if (!Number.isSafeInteger(total)) throw new Error('Tổng số tiền vượt giới hạn an toàn.');
    return {balances,total,transactions,hasNegative:balances.some(p=>p.balance<0)};
  }
  if (typeof module==='object' && module.exports) {module.exports={HEADER, sheetId, parseRows};return;}
  if (!global || !global.document) return;
  let root=null, auth=null, uid='', token='', id='', busy=false, epoch=0, controller=null, timer=null, last=null;
  let unsubscribe=null;
  const doc=global.document;
  const fmt=new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND',maximumFractionDigits:0});
  const money=n=>fmt.format(n);
  const el=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
  const get=sel=>root&&root.querySelector(sel);
  const key=account=>'dotDebtSheet.v1.'+account;
  function readId(account){try{return account?sheetId(localStorage.getItem(key(account))):'';}catch(_){return '';}}
  function saveId(account,next){try{if(next)localStorage.setItem(key(account),next);else localStorage.removeItem(key(account));}catch(_){}}
  function current(){return auth&&auth.currentUser;}
  function visible(){return root&&root.isConnected&&!doc.hidden&&root.getClientRects().length>0;}
  function stopTimer(){if(timer!==null){clearInterval(timer);timer=null;}}
  function invalidate(clearSaved){
    epoch++;token='';busy=false;last=null;stopTimer();
    if(controller){controller.abort();controller=null;}
    if(clearSaved&&uid){saveId(uid,'');id='';}
  }
  function status(text){const n=get('.dot-sheet-status');if(n)n.textContent=text;}
  function renderState(){
    if(!root||!root.isConnected)return;
    const input=get('.dot-sheet-input'), connect=get('.dot-sheet-connect'), refresh=get('.dot-sheet-refresh'), disconnect=get('.dot-sheet-disconnect'), link=get('.dot-sheet-link');
    if(input){input.value=id?'https://docs.google.com/spreadsheets/d/'+id+'/edit':'';input.disabled=busy||!!token||!uid;}
    if(connect)connect.disabled=busy||!uid||!!token;
    if(refresh)refresh.disabled=busy||!token;
    if(disconnect)disconnect.disabled=!uid||(!id&&!token);
    if(link){link.hidden=!id;if(id)link.href='https://docs.google.com/spreadsheets/d/'+id+'/edit';else link.removeAttribute('href');}
    if(!last){get('.dot-sheet-data')?.replaceChildren();}
  }
  function changeAccount(user){
    const next=user&&user.uid||'';
    if(next===uid)return;
    invalidate(false);uid=next;id=readId(uid);
    renderState();
    status(uid?'Dán liên kết sổ nợ riêng tư và kết nối để xem.':'Đăng nhập Hub OS bằng Google để kết nối sổ.');
  }
  function checkAccount(expected){
    const u=current();return !!(u&&u.uid===expected&&uid===expected);
  }
  function renderData(){
    const out=get('.dot-sheet-data');if(!out)return;
    out.replaceChildren();
    if(!last)return;
    const top=el('div',undefined,'dot-sheet-top');
    const total=el('strong',money(last.total),'dot-sheet-total');
    top.append(el('span','Còn phải thu từ sổ Dot'),total,
      el('span',last.balances.filter(p=>p.balance>0).length+' người còn nợ'));
    out.append(top);
    if(last.hasNegative)out.append(el('p','Có số dư âm. Hãy kiểm tra khoản trả vượt số nợ; tổng đang là số dư ròng.','dot-sheet-warning'));
    if(!last.balances.length)out.append(el('p','Chưa có khoản nợ còn mở.','dot-sheet-muted'));
    else{
      const balances=el('div',undefined,'dot-sheet-list');
      last.balances.forEach(p=>{const row=el('div',undefined,'dot-sheet-row');row.append(el('span',p.name),el('b',money(p.balance)));balances.append(row);});
      out.append(balances);
    }
    if(last.transactions.length){
      const details=el('details');details.append(el('summary','Giao dịch gần nhất'));
      const list=el('div',undefined,'dot-sheet-list');
      last.transactions.slice(-10).reverse().forEach(t=>{const row=el('div',undefined,'dot-sheet-row');const label=el('span',t.name+' · '+t.type);label.append(el('small',t.date+(t.note?' · '+t.note:'')));row.append(label,el('b',(t.amount>0?'+':'')+money(t.amount)));list.append(row);});
      details.append(list);out.append(details);
    }
  }
  async function refresh(){
    if(busy||!token||!id||!checkAccount(uid)||!visible())return;
    const at=epoch, account=uid, target=id, access=token;
    busy=true;renderState();status('Đang cập nhật…');
    const requestController=new AbortController();
    controller=requestController;
    const timeout=setTimeout(()=>requestController.abort(),15000);
    try{
      const endpoint='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(target)+'/values/'+encodeURIComponent(SHEET_RANGE)+'?valueRenderOption=UNFORMATTED_VALUE';
      const res=await fetch(endpoint,{method:'GET',headers:{Authorization:'Bearer '+access},signal:requestController.signal,cache:'no-store',credentials:'omit',redirect:'error'});
      if(at!==epoch||!checkAccount(account))return;
      if(res.status===401){invalidate(false);renderState();status('Phiên đọc Google đã hết hạn. Bấm Kết nối lại.');return;}
      if(res.status===403)throw new Error('Google từ chối quyền đọc. Kiểm tra quyền Google Sheets hoặc API trong dự án Firebase; sổ vẫn riêng tư.');
      if(res.status===404)throw new Error('Không tìm thấy sổ. Kiểm tra liên kết và đúng tài khoản Google.');
      if(!res.ok)throw new Error('Không thể đọc Google Sheets ('+res.status+'). Hãy thử lại.');
      const body=await res.json();
      const parsed=parseRows(body.values);
      if(at!==epoch||!checkAccount(account))return;
      last=parsed;renderData();
      status('Đồng bộ lúc '+new Date().toLocaleTimeString('vi-VN')+' · tự làm mới khi đang xem.');
    }catch(err){
      if(at!==epoch)return;
      last=null;renderData();status(err&&err.name==='AbortError'?'Kết nối quá lâu. Bấm Làm mới.':(err instanceof Error&&err.message?err.message:'Không thể đọc sổ nợ.'));
    }finally{
      clearTimeout(timeout);
      if(at===epoch){busy=false;controller=null;renderState();}
    }
  }
  async function connect(){
    if(busy||!uid||!checkAccount(uid))return;
    const next=sheetId(get('.dot-sheet-input')?.value);
    if(!next){status('Nhập liên kết Google Sheets hợp lệ.');return;}
    const user=current(), account=uid;
    if(!user.providerData?.some(p=>p.providerId==='google.com')){status('Hãy đăng nhập bằng Continue with Google trước.');return;}
    invalidate(false);id=next;saveId(account,id);const at=epoch;
    busy=true;renderState();status('Xác nhận quyền đọc Google Sheets ở cửa sổ Google…');
    try {
      const provider=new firebase.auth.GoogleAuthProvider();
      provider.addScope(SCOPE);
      if(user.email)provider.setCustomParameters({login_hint:user.email});
      const result=await user.reauthenticateWithPopup(provider);
      if(at!==epoch||!checkAccount(account)||!result.user||result.user.uid!==account)return;
      const access=result.credential&&result.credential.accessToken;
      if(typeof access!=='string'||!access)throw new Error('Không nhận được quyền đọc Google Sheets.');
      token=access;busy=false;renderState();
      timer=setInterval(()=>{if(visible())refresh();},45000);
      await refresh();
    }catch(err){
      if(at!==epoch)return;
      invalidate(false);renderState();
      status(err&&err.code==='auth/popup-closed-by-user'?'Chưa cấp quyền. Có thể kết nối lại khi cần.':'Không thể xác nhận quyền đọc Google. Kiểm tra cấu hình OAuth/Sheets API hoặc mở sổ riêng.');
    }finally{if(at===epoch){busy=false;renderState();}}
  }
  function styles(){
    if(doc.getElementById('dot-debt-sheet-styles'))return;
    const s=el('style');s.id='dot-debt-sheet-styles';
    s.textContent='.dot-sheet-card{padding:16px;display:grid;gap:12px;min-width:0}.dot-sheet-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.dot-sheet-heading h4{margin:0;color:var(--text-primary);font-size:1rem}.dot-sheet-muted,.dot-sheet-status{color:var(--text-muted);font-size:.82rem;margin:0;line-height:1.45}.dot-sheet-control{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.dot-sheet-input{box-sizing:border-box;min-width:140px;flex:1;padding:9px 12px;border:1px solid var(--border-color,rgba(128,128,128,.35));border-radius:8px;background:transparent;color:var(--text-primary);font:inherit}.dot-sheet-control button,.dot-sheet-link{font:inherit;max-width:100%;white-space:normal}.dot-sheet-link{color:var(--primary);text-decoration:underline;overflow-wrap:anywhere}.dot-sheet-top{display:flex;flex-wrap:wrap;align-items:baseline;gap:12px;border-bottom:1px solid var(--border-color,rgba(128,128,128,.25));padding-bottom:10px;color:var(--text-muted);font-size:.82rem}.dot-sheet-total{font-size:1.5rem;color:var(--primary);overflow-wrap:anywhere}.dot-sheet-row{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--border-color,rgba(128,128,128,.15));font-size:.9rem;overflow-wrap:anywhere}.dot-sheet-row b{flex-shrink:0}.dot-sheet-row small{display:block;color:var(--text-muted);font-size:.75rem;overflow-wrap:anywhere}.dot-sheet-warning{color:var(--warning,#d97706);font-size:.82rem}.dot-sheet-list{max-height:280px;overflow:auto}.dot-sheet-data details{margin-top:10px}.dot-sheet-data summary{cursor:pointer}.dot-sheet-card [hidden]{display:none!important}@media(max-width:520px){.dot-sheet-card{padding:12px}.dot-sheet-input{flex:1 1 100%;min-width:0}.dot-sheet-row{gap:8px}.dot-sheet-control .hub-cf-btn{flex:1}}';
    doc.head.append(s);
  }
  function mount(node){
    if(!node||node===root)return;
    root=node;styles();root.classList.add('dot-sheet-card');
    root.replaceChildren();
    const head=el('div',undefined,'dot-sheet-heading');head.append(el('h4','SỔ NỢ DOT · GOOGLE SHEETS'),el('span','Nguồn riêng tư','dot-sheet-muted'));
    const info=el('p','Khoản nợ ghi từ chat Dot được lấy trực tiếp từ Google Sheets. Sổ cũ ở bên dưới giữ nguyên, không cộng chung trước khi đối chiếu. Google yêu cầu quyền đọc Sheets; ứng dụng chỉ đọc liên kết bạn chọn và không ghi hoặc lưu token.','dot-sheet-muted');
    const controls=el('div',undefined,'dot-sheet-control');
    const input=el('input',undefined,'dot-sheet-input');input.type='url';input.placeholder='Dán link sổ nợ Google Sheets';input.setAttribute('aria-label','Liên kết sổ nợ Google Sheets');
    const c=el('button','Kết nối','hub-cf-btn dot-sheet-connect');c.type='button';
    const r=el('button','Làm mới','hub-cf-btn hub-cf-btn--ghost dot-sheet-refresh');r.type='button';
    const d=el('button','Ngắt','hub-cf-btn hub-cf-btn--ghost dot-sheet-disconnect');d.type='button';
    const link=el('a','Mở sổ','dot-sheet-link');link.target='_blank';link.rel='noopener noreferrer';
    controls.append(input,c,r,d,link);
    const st=el('p','','dot-sheet-status');st.setAttribute('role','status');
    root.append(head,info,controls,st,el('div',undefined,'dot-sheet-data'));
    c.addEventListener('click',connect);r.addEventListener('click',refresh);d.addEventListener('click',()=>{invalidate(true);renderState();status('Đã ngắt liên kết trên thiết bị. Dữ liệu Google Sheets không bị xóa.');});
    if(!auth){
      try{auth=firebase.auth();unsubscribe=auth.onAuthStateChanged(changeAccount);}
      catch(_){status('Firebase chưa sẵn sàng. Mở lại CashFlow.');return;}
      doc.addEventListener('visibilitychange',()=>{if(visible())refresh();});
    }
    const u=current();
    if((u&&u.uid||'')!==uid)changeAccount(u);
    else{renderState();renderData();status(token?'Đã kết nối. Bấm Làm mới nếu cần.':uid?'Dán liên kết sổ nợ riêng tư và kết nối để xem.':'Đăng nhập Hub OS bằng Google để kết nối sổ.');}
  }
  global.HubDotDebt={mount};
})(typeof window!=='undefined'?window:null);
