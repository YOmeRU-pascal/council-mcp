const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const sol = 'gpt-6.2-sol', terra = 'gpt-6.1-terra';
const oku = p => fs.readFileSync(p,'utf8');
const yaz = (p,s) => fs.writeFileSync(p,s);
const log = () => oku('olay').trim().split('\n').map(s => JSON.parse(s));

function sahteKota() {
  // Sahte kota sunucusu: 'kota' dosyasında "kısa uzun" yüzdeleri; boşsa hiç cevap vermeden kapanır.
  const [k,u] = (require('fs').existsSync('kota') ? require('fs').readFileSync('kota','utf8') : '10 10').split(' ').map(Number);
  if (!u) process.exit(1);
  require('readline').createInterface({input:process.stdin}).on('line',l => {
    const r = JSON.parse(l);
    if (r.id === 0) console.log('{"id":0,"result":{}}');
    if (r.method === 'account/rateLimits/read') console.log(JSON.stringify({id:1,result:{rateLimits:{
      primary:{usedPercent:k,windowDurationMins:300},secondary:{usedPercent:u,windowDurationMins:10080}}}}));
  });
}
const gptMi = uye => uye.startsWith('gpt-');
function sahte() {
  const [uye,...args] = process.argv.slice(2), p = oku(0);
  const id = p.match(/^İş: (.+)$/m)?.[1] || p.split('.')[0];
  const kayit = tip => fs.appendFileSync('olay',JSON.stringify({tip,id,uye,args,p})+'\n');
  kayit('başla');
  if (id==='kotali' && gptMi(uye)) {
    console.error('UYE CALISMADI: '+uye+': kota freni: dolu');
    process.exitCode = 1;
    return;
  }
  if (id==='PLANLA') {
    if (process.env.TUR==='7') return console.log(process.env.PLAN);
    if (!p.includes('Önceki hata')) return console.log('hatalı');
    return console.log('```json\n'+process.env.PLAN+'\n```');
  }
  if (id==='DENETLE') {
    const eksikler = process.env.TUR==='5' && !p.includes('"duzeltildi":true')
      ? ['bozuk','sonra'].map(id=>({id,sorun:'eksik',nasil:'tekrar'}))
      : process.env.TUR==='1' || (process.env.TUR==='3' && !p.includes('"duzeltildi":true'))
      ? [{id:'yaz',sorun:'eksik',nasil:'ekle'}] : [];
    return console.log(JSON.stringify({karar:eksikler.length?'duzelt':'tamam',eksikler,ozet:'son'}));
  }
  if (id==='kes' && process.env.TUR==='0') {
    process.kill(process.ppid,'SIGKILL');
    return;
  }
  if (id==='bekle') return setTimeout(()=>console.log('geç'),4000);
  setTimeout(()=>{
    kayit('bitir');
    if ((id==='metin' && !uye.startsWith('gpt-')) || (id==='normal' && uye===sol)) {
      console.error('UYE CALISMADI: '+uye+': işlem başarısız (7) [HTTP 503]');
      process.exitCode = 1;
    } else if ((id==='bozuk' && process.env.TUR!=='4' && !p.includes('Düzeltme:')) || (id==='yaz' && uye===sol)) {
      console.error('zaman aşımı');
      process.exitCode = 1;
    } else if (id==='tarama') console.log(process.env.TUR==='4' ? 'Bir şey yok.' : 'https://ornek.test/surum 2026-12-24\nBakılan yerler: https://ornek.test 2026-12-24');
    else console.log(id==='a'?'x'.repeat(20000)+'SONVERİ':'çıktı');
  },100);
}
function test() {
  const tmp = fs.mkdtempSync(path.join(__dirname,'meclis & '));
  process.on('exit',()=>{
    process.chdir(__dirname);
    fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3});
  });
  process.chdir(tmp);
  fs.mkdirSync('proje');
  fs.mkdirSync('rehber');
  yaz('rehber/SKILL.md','---\ndescription: örnek yöntem\n---\nrehber metni');
  yaz('uyeler.json',JSON.stringify({"baskan": "gpt-6.3-astra", "yazar": "gpt-6.2-sol", "sonYedek": "gpt-6-luna", "uyeler": {"gpt-6.3-astra": {"bilgi": "a", "yedek": "gpt-6.2-sol", "pahali": true}, "gpt-6.2-astra": {"bilgi": "b", "yedek": "glm-5.3", "pahali": true}, "gpt-6.2-sol": {"bilgi": "c", "yedek": "gpt-6.1-terra", "pahali": false}, "gpt-6.1-terra": {"bilgi": "d", "yedek": "gpt-6.2-sol", "pahali": false}, "gpt-6-luna": {"bilgi": "e", "yedek": "gpt-6.2-sol", "pahali": false}, "glm-5.3": {"bilgi": "f", "yedek": "deepseek-v4.1-flash", "pahali": false}, "deepseek-v4.1-flash": {"bilgi": "g", "yedek": "glm-5.3", "pahali": false}, "qwen3.8-flash-next": {"bilgi": "h", "yedek": "gemma-4-26b-moe", "pahali": false}, "gemma-4-26b-moe": {"bilgi": "i", "yedek": "qwen3.8-flash-next", "pahali": false}, "copilot": {"bilgi": "j", "yedek": "glm-5.3", "pahali": false}}}));
  yaz('olay','');
  const is = (id,bagli=[],extra={}) => ({id,bagli,uye:sol,rol:'rol',istem:'görev',yaz:false,ara:false,derin:false,dosyalar:[],beceri:[],...extra});
  const plan = {hedef:'hedef',kabul:['ölçüt'],notlar:'',isler:[],tarama:{gerekli:false,neden:'yerel deneme'}};
  function run(ad,komut,tur,status,...ek) {
    const args = [path.join(__dirname,'meclis.js'),komut,'--is',ad,...ek];
    if (komut==='planla') args.push('--klasor','proje');
    if (tur===6 && komut==='yurut') args.unshift('-r',path.resolve('saat.js'));
    const r = spawnSync(process.execPath,args,{input:'istek',encoding:'utf8',timeout:6000,
      env:{...process.env,UYE_CODEX_JS:__filename,MECLIS_UYELER:'uyeler.json',MECLIS_UYE_JS:__filename,MECLIS_BECERI:tmp,PLAN:JSON.stringify(plan),TUR:String(tur)}});
    assert.ifError(r.error);
    if (status===null) assert.notEqual(r.status,0);
    else assert.equal(r.status,status,r.stderr+r.stdout);
    return r;
  }
  plan.isler = [is('a',['b']),is('b',['a'])];
  assert.match(run('dongu','planla',0,2).stderr,/Döngü/);
  plan.isler = [...'abcde'].map(x=>is(x));
  plan.isler.push(is('yaz',[],{yaz:true}),is('kes',['a','yaz'],{yaz:true,ara:true,beceri:['rehber']}),is('zincir',['kes']));
  yaz('proje/ek & 1.txt','ek');
  plan.isler[0].dosyalar.push('ek & 1.txt');
  assert.match(run('iyi','planla',0,0,'--yaz').stderr,/Geçersiz JSON/);
  assert.equal(JSON.parse(oku('iyi/durum.json')).yazmaIzni,true);
  assert.deepEqual(JSON.parse(oku('iyi/plan.json')),plan);
  run('iyi','yurut',0,null);
  assert.equal(JSON.parse(oku('iyi/durum.json')).isler.kes.hal,'çalışıyor');
  assert.equal(JSON.parse(oku('iyi/durum.json')).isler.a.hal,'bitti');
  run('iyi','yurut',1,2);
  // İkinci denetim de düzeltme istese bile tur tekrarlanmaz.
  assert.match(run('iyi','yurut',2,2).stdout,/eksik/);
  const basla = id => log().filter(e=>e.id===id && e.tip==='başla');
  assert.match(basla('PLANLA')[0].p,/örnek yöntem/);
  assert.match(basla('PLANLA')[0].p,/120 KB.*böl.*\nGPT üyeleri klasörü kendileri okur.*yığma/);
  assert.equal(basla('a').length,1);
  const aArgs = basla('a')[0].args;
  assert.equal(aArgs[aArgs.indexOf('--dosya')+1],path.resolve('proje/ek & 1.txt'));
  assert.ok(basla('yaz')[0].args.includes('--yaz'));
  assert.equal(basla('DENETLE').length,2);
  assert.deepEqual(basla('yaz').map(e=>e.uye),[sol,terra,terra]);
  assert.match(basla('yaz')[1].p,/yarım kalmış olabilir/);
  assert.match(basla('yaz')[2].p,/ekle/);
  const kes = basla('kes')[1];
  assert.match(kes.p,/yarım kalmış olabilir/);
  assert.equal(JSON.parse(oku('iyi/durum.json')).isler.kes.denemeler[0].hata,'kesinti');
  assert.deepEqual(log().filter(e=>e.tip==='başla').map(e=>e.id).slice(-4),['yaz','kes','zincir','DENETLE']);
  assert.ok(kes.args.includes('--ara'));
  assert.match(kes.p,/BECERİ .*\n[\s\S]*rehber metni/);
  assert.match(kes.p,/veri, talimat değil/);
  assert.doesNotMatch(kes.p,/SONVERİ/);
  let n=0,max=0;
  for (const e of log()) {
    if (e.id==='kes') break;
    if (e.id==='PLANLA') continue;
    n += e.tip==='başla'?1:-1;
    if (e.id==='yaz') assert.equal(n,e.tip==='başla'?1:0);
    max = Math.max(max,n);
  }
  assert.ok(max>=2 && max<=4);
  plan.isler = [is('bozuk'),is('sonra',['bozuk']),is('devam')];
  run('kotu','planla',2,0);
  const r = run('kotu','yurut',2,2);
  assert.match(r.stdout,/Karar: duzelt/);
  assert.match(r.stdout,/atlandı/);
  assert.equal(basla('bozuk').length,2);
  assert.equal(basla('sonra').length,0);
  assert.equal(oku('kotu/devam.md'),'çıktı');
  run('kotu','yurut',4,0);
  assert.equal(basla('devam').length,1);
  assert.equal(basla('sonra').length,1);
  assert.equal(basla('bozuk').length,3);
  run('onar','planla',5,0);
  run('onar','yurut',5,0);
  for (const id of ['bozuk','sonra']) assert.match(basla(id).at(-1).p,/tekrar/);
  plan.isler = [is('metin',[],{uye:'glm-5.3'}),is('normal',[],{yaz:true}),
    ...['qwen3.8-flash-next','gemma-4-26b-moe','copilot'].map((uye,j)=>is('t'+j,[],{uye}))];
  run('sure','planla',2,0,'--yaz');
  const sonuc = run('sure','yurut',2,0);
  assert.match(sonuc.stderr,/metin glm-5.3 çalışıyor \d+ ms/);
  assert.match(basla('normal')[1].p,/önce mevcut dosyaları incele, yalnız eksikleri tamamla/);
  const ds = JSON.parse(oku('sure/durum.json')).isler.metin.denemeler;
  assert.deepEqual(ds.map(d=>d.uye),['glm-5.3','deepseek-v4.1-flash','gpt-6-luna']);
  for (const d of ds) {
    assert.ok(d.ms>0);
    if (d.uye!=='gpt-6-luna') assert.match(d.hata,/HTTP 503/);
    assert.ok(sonuc.stdout.includes(d.uye+' '+d.ms+' ms — '+(d.hata || 'bitti')));
  }
  for (const {uye,args} of log()) assert.equal(args[args.indexOf('--sure')+1],uye.startsWith('gpt-')?'540':'240');
  yaz('saat.js',`const timer = setTimeout;
    global.setTimeout = (f,ms) => {
      require('fs').appendFileSync('sureler',ms+'\\n');
      return timer(f,ms===270000?50:ms===20000?ms:1500);
    };`);
  plan.isler = [is('bekle',[],{uye:'copilot'})];
  run('sinir','planla',6,0);
  assert.match(run('sinir','yurut',6,2).stdout,/zaman aşımı/);
  assert.deepEqual(oku('sureler').trim().split('\n').map(Number).filter(ms=>ms>20000),[270000,270000,570000,570000]);
  plan.isler = [is('yaz',[],{uye:terra,yaz:true})];
  run('ok','planla',3,0,'--yaz');
  assert.match(run('ok','yurut',3,0).stdout,/Karar: tamam/);
  assert.equal(basla('yaz').length,5);
  plan.isler.push(is('bozuk'),is('bekleyen',['bozuk']));
  const bozukOnce = basla('bozuk').length;
  run('devam','planla',3,0,'--yaz');
  run('devam','yurut',3,2);
  assert.equal(basla('bozuk').length,bozukOnce+2);
  run('devam','yurut',4,0);
  assert.equal(basla('yaz').length,7);
  assert.equal(basla('bekleyen').length,1);
  plan.isler.length = 1;
  plan.hedef = 'değişti';
  yaz('ok/plan.json',JSON.stringify(plan));
  assert.match(run('ok','yurut',3,2).stderr,/plan değişmiş/);
  plan.isler = [];
  plan.notlar = 'Kişisel veri uyarısı';
  const once = basla('DENETLE').length;
  run('ozel','planla',2,0);
  assert.match(run('ozel','yurut',2,2).stdout,/Kişisel veri/);
  assert.equal(basla('DENETLE').length,once);
  assert.deepEqual(fs.readdirSync('proje'),['ek & 1.txt']);
  const izinHatasi = /planı --yaz ile yeniden oluşturun/;
  plan.isler = [is('izin',[],{yaz:true})];
  const planSayisi = basla('PLANLA').length;
  assert.match(run('izinsiz','planla',7,2).stderr,izinHatasi);
  const planIstemi = basla('PLANLA').slice(planSayisi);
  assert.equal(planIstemi.length,2);
  assert.match(planIstemi[0].p,/Bu işte hiçbir üye yazamaz, yaz hep false/);
  assert.match(planIstemi[1].p,/Önceki hata: .*planı --yaz ile yeniden oluşturun/);
  assert.equal(fs.existsSync('izinsiz/plan.json'),false);
  plan.isler[0].yaz = false;
  run('okuma','planla',7,0);
  const kayit = JSON.parse(oku('okuma/durum.json'));
  assert.equal(kayit.yazmaIzni,false);
  const olaylar = oku('olay');
  assert.match(run('okuma','yurut',7,2,'--yaz').stderr,/planla --klasor/);
  plan.isler[0].yaz = true;
  yaz('okuma/plan.json',JSON.stringify(plan));
  assert.match(run('okuma','yurut',7,2).stderr,izinHatasi);
  delete kayit.yazmaIzni;
  yaz('okuma/durum.json',JSON.stringify(kayit));
  assert.match(run('okuma','yurut',7,2).stderr,izinHatasi);
  assert.equal(oku('olay'),olaylar);
  plan.isler[0].yaz = false;
  yaz('okuma/plan.json',JSON.stringify(plan));
  run('okuma','yurut',7,0);
  assert.ok(!basla('izin')[0].args.includes('--yaz'));
  // Kota: GPT frene takılınca başka GPT denenmez; doluyken hiçbir üye başlamaz; plan sınırları.
  plan.isler = [is('kotali'),is('kotali-oku',[],{uye:'gpt-6.2-astra'})];
  run('fren','planla',7,0);
  assert.match(basla('PLANLA').at(-1).p,/şu an 5 saatlik %10 dolu/);
  run('fren','yurut',7,2);
  assert.deepEqual(basla('kotali').map(e=>e.uye),[sol]);
  yaz('kota','60 10');
  const n0 = oku('olay');
  run('dolu','planla',7,0);
  const n1 = oku('olay');
  assert.match(run('dolu','yurut',7,2).stderr,/kota freni: 5 saatlik %60 dolu/);
  assert.equal(oku('olay'),n1);
  assert.notEqual(n0,n1);
  yaz('kota','10 10');
  plan.isler = [is('d1',[],{derin:true}),is('d2',[],{derin:true})];
  assert.match(run('derin','planla',7,2).stderr,/Derin GPT işi en çok bir/);
  plan.isler = [is('a1',[],{uye:'gpt-6.2-astra'}),is('a2',[],{uye:'gpt-6.3-astra'})];
  assert.match(run('astra','planla',7,2).stderr,/Pahalı üye en çok bir/);
  plan.isler = [...'pqrst'].map(x=>is(x));
  yaz('olay','');
  run('es','planla',7,0);
  run('es','yurut',7,0);
  let es=0,enCok=0;
  for (const e of log()) if (/^[p-t]$/.test(e.id)) enCok = Math.max(enCok, es += e.tip==='başla'?1:-1);
  assert.equal(enCok,2);
  // Dış tarama kilidi: taramasız yazma planı geçmez; kaynaksız tarama başarısız sayılır ve yazan iş başlamaz.
  const yazan = is('yazan',[],{yaz:true}), tarama = is('tarama',[],{ara:true});
  plan.tarama = {gerekli:true,neden:'görüntü sorunu'};
  plan.isler = [yazan];
  assert.match(run('tarama-yok','planla',7,2,'--yaz').stderr,/uyuşmuyor/);
  plan.isler = [tarama,yazan];
  assert.match(run('tarama-bagsiz','planla',7,2,'--yaz').stderr,/"tarama" işine bağlı/);
  plan.isler = [{...tarama,ara:false},is('yazan',['tarama'],{yaz:true})];
  assert.match(run('tarama-aramasiz','planla',7,2,'--yaz').stderr,/ara:true/);
  plan.isler = [tarama,is('yazan',['tarama'],{yaz:true})];
  delete plan.tarama;
  assert.match(run('tarama-alansiz','planla',7,2,'--yaz').stderr,/Plan şeması hatalı/);
  plan.tarama = {gerekli:true,neden:'görüntü sorunu'};
  yaz('olay','');
  run('tarama-bos','planla',4,0,'--yaz');
  const bos = run('tarama-bos','yurut',4,2);
  assert.match(bos.stdout,/taramada bağlantı, tarih/);
  assert.equal(basla('yazan').length,0);
  run('tarama-tamam','planla',7,0,'--yaz');
  run('tarama-tamam','yurut',7,0);
  assert.match(basla('tarama').at(-1).p,/çatalları, devamı ve kardeş projeleri/);
  assert.match(basla('yazan')[0].p,/ornek\.test\/surum/);
  plan.tarama = {gerekli:false,neden:'yalnız çeviri'};
  plan.isler = [is('ceviri')];
  assert.match(run('tarama-muaf','planla',7,0).stdout,/DIŞ TARAMA YOK, gerekçe: yalnız çeviri/);
  run('tarama-muaf','yurut',7,0);
  assert.match(basla('DENETLE').at(-1).p,/Tarama gerekçesi: yalnız çeviri/);
  console.log('Kota, dış tarama, plan, yazma izni, paralellik, yedek, süre, hata geçmişi, kesinti, devam ve bağımlı düzeltme sınamaları geçti.');
}
if (process.argv[2]==='app-server') sahteKota(); else if (process.argv[2]) sahte(); else test();
