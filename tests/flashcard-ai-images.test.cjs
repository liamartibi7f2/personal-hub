const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync('modules/flashcard.js','utf8').replace('// --- Public API (module contract) ---','globalThis.fc={_handleGenerate,_closeAddForm,isGenerating:()=>_isGenerating,_fcFindImages,_fcGenerateImage,_generateCardData,_fcImageSrc,_fcSourceHTML,_normalizeCard,_fcLoadImages,_fcStoreImage,_fcCompressImage,_fcLicenseName,_frontImage,_showAddForm,_fcEditorMedia, setDeck:()=>{_decks=[{id:"deck",language:"zh",cards:[]}];_activeDeckId="deck";}};\n  // --- Public API (module contract) ---');
const make=(responses=[],confirmed=true)=>{
 const calls=[], confirms=[];
 const ctx={console,URL,URLSearchParams,AbortSignal,Blob,Date,Map,crypto:require('node:crypto').webcrypto,window:{addEventListener(){}},
 localStorage:{getItem:k=>k==='hub_gemini_api_key'?'synthetic-only':null},
 HubDB:{getAuthStatus:()=>({uid:'mock-user'})}, confirm:m=>{confirms.push(m);return confirmed;},
 fetch:async(url,options)=>{calls.push({url,options});assert.ok(responses.length,'unexpected request');return responses.shift();},
 document:{getElementById:()=>null,createElement(tag){if(tag==='div')return {set textContent(t){this.innerHTML=String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}};throw new Error('unexpected DOM call');}}};
 vm.runInNewContext(src,ctx);ctx.fc.setDeck();return {fc:ctx.fc,calls,confirms};
};
const ok=body=>({ok:true,status:200,json:async()=>body});
const text=()=>ok({candidates:[{content:{parts:[{thought:true,text:'not card JSON'},{text:'{"vietnamese":"meaning","describe":["one"],"imageUrl":"https://invented.invalid/a","word_family":{"x":"y"}}'}]}}]});
test('Off/default requests Helium text only and ignores hallucinated image URLs',async()=>{
 const a=make([text()]);const card=await a.fc._generateCardData('contract');
 assert.equal(card.imageUrl,'');assert.equal(a.calls.length,1);assert.match(a.calls[0].url,/gemini-helium:generateContent$/);
 const body=JSON.parse(a.calls[0].options.body);assert.equal(body.generationConfig.thinkingConfig.thinkingLevel,'LOW');assert.match(body.contents[0].parts[0].text,/Mandarin Chinese/);
 assert.ok(!a.calls[0].url.includes('synthetic-only'));assert.equal(a.calls[0].options.headers['x-goog-api-key'],'synthetic-only');
});
test('fallback is limited to unavailable/rate cases with explicit consent',async()=>{
 const a=make([{ok:false,status:429},text()]);await a.fc._generateCardData('law','MEDIUM');
 assert.equal(a.confirms.length,1);assert.match(a.calls[1].url,/gemini-3\.5-flash-lite/);assert.equal(JSON.parse(a.calls[1].options.body).generationConfig.thinkingConfig.thinkingLevel,'MEDIUM');
 const b=make([{ok:false,status:404}],false);await assert.rejects(b.fc._generateCardData('test'),/FALLBACK_DECLINED/);assert.equal(b.calls.length,1);
 const c=make([{ok:false,status:500}]);await assert.rejects(c.fc._generateCardData('test'),/API_ERROR:500/);assert.equal(c.calls.length,1);
});
test('Commons chooses actual licensed raster and preserves attribution; never sends key',async()=>{
 const entry={title:'File:Graph.png',imageinfo:[{thumburl:'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Graph.png',descriptionurl:'https://commons.wikimedia.org/wiki/File:Graph.png',mime:'image/png',extmetadata:{LicenseShortName:{value:'CC BY-SA 4.0'},Attribution:{value:'<b>Named author</b>'},Artist:{value:'Other'},LicenseUrl:{value:'https://creativecommons.org/licenses/by-sa/4.0/'}}}]};
 const bad=JSON.parse(JSON.stringify(entry));bad.imageinfo[0].extmetadata.LicenseShortName.value='Unknown';
 const badUrl=JSON.parse(JSON.stringify(entry));badUrl.imageinfo[0].thumburl='https://fake.example/image.png';
 const a=make([ok({query:{pages:[bad,badUrl,entry]}})]);const out=await a.fc._fcFindImages('contract law');
 assert.equal(out.length,1);assert.equal(out[0].imageSource.author,'Named author');assert.equal(out[0].imageSource.license,'CC BY-SA 4.0');assert.equal(a.calls[0].options.credentials,'omit');assert.ok(!a.calls[0].url.includes('synthetic-only'));assert.match(a.calls[0].url,/origin=\*/);
 assert.match(a.fc._fcSourceHTML(out[0].imageSource),/creativecommons/);assert.ok(!a.fc._fcSourceHTML({...out[0].imageSource,author:'<script>alert(1)</script>'}).includes('<script>'));
});
test('Nano Banana request uses one real 1K image request with no silent retry',async()=>{
 const a=make([{ok:false,status:403}]);await assert.rejects(a.fc._fcGenerateImage('test','meaning','fake-key'),/No image retry/);assert.equal(a.calls.length,1);assert.match(a.calls[0].url,/gemini-nano-banana-3/);assert.ok(!a.calls[0].url.includes('fake-key'));const cfg=JSON.parse(a.calls[0].options.body).generationConfig;assert.equal(cfg.imageConfig.imageSize,'1K');assert.equal(cfg.responseModalities[0],'IMAGE');
});
test('image input safety, stable review state and local-only reference survive normalization',()=>{
 const a=make();assert.equal(a.fc._fcImageSrc('javascript:alert(1)'),'');assert.equal(a.fc._fcImageSrc('data:image/svg+xml;base64,AAAA'),'');assert.equal(a.fc._fcImageSrc('https://evil.example/" onerror="x'),'');assert.equal(a.fc._fcImageSrc('https://example.test/pic.png'),'https://example.test/pic.png');const card=a.fc._normalizeCard({id:'x',term:'law',describe:['x'],repetition:3,interval:5,imageUrl:'fc-local:123',imageSource:{kind:'generated'},extra:'saved'});assert.equal(card.id,'x');assert.equal(card.repetition,3);assert.equal(card.imageUrl,'fc-local:123');assert.equal(card.imageSource.kind,'generated');assert.equal(card.extra,'saved');assert.match(a.fc._frontImage(card),/not available/);
});


test('closing and reopening generation ignores older request without unlocking newer',async()=>{
 let resolveOld,resolveNew;
 const old=new Promise(r=>resolveOld=r), newer=new Promise(r=>resolveNew=r), a=make([old,newer]);
 const modal=()=>({isConnected:true,querySelector:s=>({'#input-word':{value:'test'},'#fc-thinking-level':{value:'LOW'},'[name="fc-image-mode"]:checked':{value:'off'}}[s]||null)});
 const first=modal(),second=modal();
 const job1=a.fc._handleGenerate(first);assert.equal(a.fc.isGenerating(),true);
 first.isConnected=false;a.fc._closeAddForm();assert.equal(a.fc.isGenerating(),false);
 const job2=a.fc._handleGenerate(second);assert.equal(a.fc.isGenerating(),true);
 resolveOld(text());await job1;assert.equal(a.fc.isGenerating(),true);
 second.isConnected=false;resolveNew(text());await job2;assert.equal(a.fc.isGenerating(),false);
});
