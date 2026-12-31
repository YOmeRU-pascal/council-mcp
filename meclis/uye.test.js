const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {spawn,spawnSync} = require('node:child_process');
const tmp = fs.mkdtempSync(path.join(__dirname,'üye & test '));
const cwd = fs.realpathSync.native(tmp);
process.on('exit',()=>fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3}));
const cli = path.join(cwd,'sahte üye.js'), model = 'gpt-6.2-sol';
const copilotCli = path.join(cwd,'sahte copilot.js');
fs.writeFileSync(copilotCli, String.raw`
const p = require('node:fs').readFileSync(0,'utf8');
if (p === 'hata') {
  process.stdout.write('kısmi cevap');
  process.exitCode = 7;
} else if (p === 'kota') {
  console.error('You have run out of AI credits');
  process.exitCode = 1;
} else {
  process.stdout.write(JSON.stringify([process.argv.slice(2), p, process.cwd(), 'quota / AI credits']));
}
`);
fs.writeFileSync(cli, String.raw`
if (process.argv[2] === 'app-server') {
  // Sahte kota sunucusu: 'kota' dosyasında "kısa uzun" yüzdeleri; boşsa hiç cevap vermeden kapanır.
  const [k,u] = (require('fs').existsSync(__dirname+'/kota') ? require('fs').readFileSync(__dirname+'/kota','utf8') : '10 10').split(' ').map(Number);
  if (!k) process.exit(1);
  require('readline').createInterface({input:process.stdin}).on('line',l => {
    const r = JSON.parse(l);
    if (r.id === 0) console.log('{"id":0,"result":{}}');
    if (r.method === 'account/rateLimits/read') console.log(JSON.stringify({id:1,result:{rateLimits:{
      primary:{usedPercent:k,windowDurationMins:300},secondary:u ? {usedPercent:u,windowDurationMins:10080} : null}}}));
  });
} else {
const fs = require('fs'), a = process.argv.slice(2), p = fs.readFileSync(0,'utf8');
fs.appendFileSync(require('path').join(__dirname,'çağrılar'),'üye\n');
fs.writeFileSync(a[a.indexOf('-o')+1], p.startsWith('İ') ? JSON.stringify([a,p]) : 'kısmi');
console.log('gürültü');
if (p === 'bekle' && process.platform !== 'win32') setInterval(()=>{},1000);
if (p === 'bekle' && process.platform === 'win32') {
  const sub = require('child_process').spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'});
  fs.writeFileSync('pid',String(sub.pid));
  setInterval(()=>{},1000);
}
if (p === 'kota') { console.error('429 usage limit'); process.exitCode = 1; }
if (p.startsWith('İ')) console.log('dosyada usage limit yazıyor'); // başarılı çağrıda kota sayılmamalı
if (p === 'hata') { console.error('gizli HTTP 503'); process.exitCode = 7; }
}
`);
function call(input, args=[], m=model, preload, ek={}) {
  const r = spawnSync(process.execPath,[...(preload ? ['-r',preload] : []),path.join(__dirname,'uye.js'),m,...args],
    {cwd,input,encoding:'utf8',timeout:8000,env:{...process.env,TEMP:cwd,TMP:cwd,TMPDIR:cwd,UYE_CODEX_JS:cli,UYE_COPILOT_JS:copilotCli,
      COUNCIL_CONFIG:path.join(cwd,'council.config.json'),TEST_KEY:'gizli-deneme-degeri',...ek}});
  assert.ifError(r.error);
  if (input.startsWith('İ')) {
    assert.equal(r.status,0,r.stderr);
    assert.equal(r.stderr,'');
    return JSON.parse(r.stdout);
  }
  assert.equal(r.status,1);
  assert.equal(r.stdout,'');
  assert.ok(r.stderr.startsWith('UYE CALISMADI: '+m+': '));
  assert.doesNotMatch(r.stderr.trim(),/[\r\n]|gizli|kısmi/);
  return r.stderr;
}
// Metin üyesi: sahte OpenAI uyumlu sunucu ayrı süreçte çalışır.
const ayar = path.join(cwd,'council.config.json'), kapi = path.join(cwd,'kapı');
const sunucu = spawn(process.execPath,['-e',`
require('node:http').createServer((q,r) => { let b=''; q.on('data',d=>b+=d).on('end',() => {
  const p = JSON.parse(b).messages.at(-1).content;
  if (p === 'evren sessiz') return;
  if (p === 'evren kota') { r.statusCode = 429; return r.end('x'); }
  const icerik = p === 'sır' ? 'gizli-deneme-degeri' : JSON.stringify(p);
  r.setHeader('content-type','text/event-stream');
  r.end('data: '+JSON.stringify({choices:[{delta:{content:icerik},finish_reason:'stop'}]})+'\\n\\ndata: [DONE]\\n\\n');
}); }).listen(0,'127.0.0.1',function(){ require('node:fs').writeFileSync(process.argv[1],String(this.address().port)); });`,kapi],{stdio:'inherit'});
sunucu.unref();
process.on('exit',()=>sunucu.kill());
for (let i=0; !(fs.existsSync(kapi) && fs.readFileSync(kapi,'utf8')); i++) {
  assert.ok(i<100,'sahte sunucu açılmadı');
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,50);
}
fs.writeFileSync(ayar,JSON.stringify({providers:{p:{baseUrl:'http://127.0.0.1:'+fs.readFileSync(kapi,'utf8')+'/v1',apiKeyEnv:'TEST_KEY'}},
  models:{metin:{provider:'p',id:'m'}}}));
for (const ad of ['ş & 1','2','ö 1','ö 2','ö.txt']) fs.writeFileSync(path.join(cwd,ad),'ek');
const [a,p] = call('İş $()',['--dosya','ş & 1','--dosya','2','--resim','ö 1','--resim','ö 2','--derin']);
const kum = process.platform === 'win32' ? ['-c','windows.sandbox="elevated"'] : [];
assert.deepEqual(a,['exec','--ignore-user-config','-m',model,'-s','read-only','--skip-git-repo-check','-C',cwd,'-o',a[10],
  '-c','model_reasoning_effort="high"','-c','web_search="disabled"','-i',path.join(cwd,'ö 1'),'-i',path.join(cwd,'ö 2'),...kum,'-']);
assert.deepEqual(call('İş',['--ara'])[0].slice(-3-kum.length),['-c','web_search="live"',...kum,'-']);
for (const m of ['copilot','metin']) assert.match(call('x',['--ara'],m),/--ara desteklemez/);
assert.equal(p,'İş $()\n\nDosyalar:\n'+path.join(cwd,'ş & 1')+'\n'+path.join(cwd,'2'));
const [b,bp] = call('İş',['--yaz','--klasor',__dirname]);
assert.equal(b[5],'workspace-write');
assert.match(bp,/SINIR: /);
assert.ok(b.includes('model_reasoning_effort="medium"'));
assert.equal(b[8],fs.realpathSync.native(__dirname));
assert.match(call('hata'),/7.*HTTP 503/);
assert.match(call('kota'),/kota/);
assert.deepEqual(call('İş',['--derin','--dosya','ö.txt','--klasor',cwd,'--dosya',path.join(cwd,'2')],'copilot'),[
  ['-s','--no-ask-user','--disable-builtin-mcps','--no-auto-update','--deny-tool=write','--deny-tool=shell'],
  'İş\n\nDosyalar:\n'+path.join(cwd,'ö.txt')+'\n'+path.join(cwd,'2'),
  cwd, 'quota / AI credits'
]);
const kok = path.join(cwd,'kok'), dis = path.join(cwd,'kok-gizli'), takma = path.join(cwd,'takma kök');
fs.mkdirSync(kok);
fs.mkdirSync(dis);
fs.writeFileSync(path.join(kok,'Ek & 1'),'ek');
fs.writeFileSync(path.join(dis,'dış.txt'),'gizli');
fs.symlinkSync(dis,path.join(kok,'kaçış'),'junction');
fs.symlinkSync(kok,takma,'junction');
const ek = path.join(kok,'Ek & 1');
const [ekArgs, ekIstem] = call('İş',['--dosya',path.join(takma,'Ek & 1'),'--resim',
  process.platform === 'win32' ? 'eK & 1' : 'Ek & 1','--klasor',takma]);
assert.equal(ekArgs[8],kok);
assert.equal(ekArgs[ekArgs.indexOf('-i')+1],ek);
assert.ok(ekIstem.endsWith('\n'+ek));
const cagrilar = path.join(cwd,'çağrılar'), once = fs.readFileSync(cagrilar,'utf8');
for (const flag of ['--dosya','--resim'])
  for (const yol of ['../kok-gizli/dış.txt',path.join(dis,'dış.txt'),'kaçış/dış.txt','.','yok'])
    assert.match(call('x',[flag,yol,'--klasor',kok]),/ek --klasor içinde değil/);
if (process.platform === 'win32') {
  // Başka bir fiziksel sürücüye ihtiyaç duymadan gerçek yolun sürücü harfini değiştir.
  const surucu = path.join(cwd,'sürücü.js');
  fs.writeFileSync(surucu,`const fs = require('node:fs'), native = fs.realpathSync.native;
fs.realpathSync.native = p => {
  const real = native(p);
  if (!real.endsWith('Ek & 1')) return real;
  return (/^Z:/i.test(real) ? 'Y:' : 'Z:') + real.slice(2);
};`);
  assert.match(call('x',['--dosya',ek,'--klasor',kok],model,surucu),/ek --klasor içinde değil/);
}
assert.equal(fs.readFileSync(cagrilar,'utf8'),once);
for (const flags of [['--yaz'],['--resim','x']])
  assert.match(call('x',flags,'copilot'),/Copilot --yaz veya --resim desteklemez/);
assert.match(call('hata',[],'copilot'),/7/);
assert.match(call('kota',[],'copilot'),/kota/);
for (const flags of [['--yaz'],['--resim','x']]) assert.match(call('x',flags,'metin'),/desteklemez/);
const metin = call('İş',['--dosya','ö.txt'],'metin');
assert.ok(metin.startsWith('İş') && metin.includes('ek'));
assert.match(call('sır',[],'metin'),/engellendi/);
assert.match(call('evren kota',[],'metin'),/kota/);
assert.match(call('evren sessiz',['--sure','1'],'metin'),/zaman aşımı/);
assert.match(spawnSync(process.execPath,[path.join(__dirname,'uye.js'),'yok'],{input:'x',encoding:'utf8',env:{...process.env,COUNCIL_CONFIG:ayar,TEST_KEY:'x'}}).stderr,/geçersiz model/);
// Kota freni: sınırda başlatmaz, okunamazsa başlatmaz, tavan sınırı yükseltemez, çalışırken keser.
const kotaDosya = path.join(cwd,'kota'), sayi = () => fs.readFileSync(cagrilar,'utf8').length;
let ilk = sayi();
for (const [k,ek] of [['60 10'],['10 70'],['40 10',{UYE_KOTA_TAVAN:'40'}],['60 10',{UYE_KOTA_TAVAN:'99'}],[''],['10']]) {
  fs.writeFileSync(kotaDosya,k);
  assert.match(call('x',[],model,undefined,ek),/kota freni: /);
}
assert.equal(sayi(),ilk);
fs.writeFileSync(kotaDosya,'100 100');
call('İş',[],'copilot');
fs.writeFileSync(kotaDosya,'59 69');
call('İş');
const kes = path.join(cwd,'kes.js');
fs.writeFileSync(kes,`const s = setInterval; global.setInterval = (f,ms) => {
  if (ms !== 20000) return s(f,ms);
  require('fs').writeFileSync(${JSON.stringify(kotaDosya)},'75 10');
  return s(f,500);
};`);
assert.match(call('bekle',['--sure','6'],model,kes),/kota freni: 5 saatlik %75 dolu/);
fs.unlinkSync(kotaDosya);
if (process.platform === 'win32') assert.throws(()=>process.kill(Number(fs.readFileSync(path.join(cwd,'pid'))),0),{code:'ESRCH'});
assert.match(call('bekle',['--sure','1']),/zaman aşımı/);
const pid = path.join(cwd,'pid');
if (process.platform === 'win32') assert.throws(()=>process.kill(Number(fs.readFileSync(pid)),0),{code:'ESRCH'});
const cp = require('node:child_process');
let tree, closed = 0;
cp.spawnSync = (_,args)=>{tree=args};
const {kapat} = require('./uye.js');
kapat({pid:123,exitCode:0,stdio:Array(3).fill({destroy(){closed++}}),unref(){}});
cp.spawnSync = spawnSync;
assert.equal(closed,3);
if (process.platform==='win32') assert.deepEqual(tree,['/PID','123','/T','/F']);
console.log('Üye, kota freni, ek sınırı, metin üyesi, süre, süreç ağacı ve stdio sınamaları geçti.');
