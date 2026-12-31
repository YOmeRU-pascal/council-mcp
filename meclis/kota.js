// node kota.js : GPT kotasını resmî Codex programından canlı okur. Model çağırmaz, kota harcamaz.
const path = require('node:path');
const {spawn} = require('node:child_process');
// Doluluk yüzdeleri. basla: yeni iş başlatılmaz. dur: çalışan iş kesilir. Kalan pay hesabın sahibine kalır.
const SINIR = {kisa:{basla:60,dur:75}, uzun:{basla:70,dur:80}};
// npm ile genel kurulan resmî programın yolu; başka yerdeyse ortam değişkeniyle verilir.
const paket = (degisken,ad) => path.resolve(process.env[degisken] || (process.platform === 'win32'
  ? path.join(process.env.APPDATA || '','npm/node_modules',ad)
  : path.join(path.dirname(process.execPath),'../lib/node_modules',ad)));

function oku() {
  return new Promise((resolve,reject) => {
    const c = spawn(process.execPath,[paket('UYE_CODEX_JS','@openai/codex/bin/codex.js'),'app-server'],{windowsHide:true,stdio:['pipe','pipe','ignore']});
    let buf = '';
    const bitir = (fn,x) => { clearTimeout(timer); c.stdin.destroy(); c.stdout.destroy(); c.kill(); c.unref(); fn(x); };
    const hata = () => bitir(reject,new Error('kota okunamadı'));
    const timer = setTimeout(hata,20000);
    const yaz = o => c.stdin.write(JSON.stringify(o)+'\n');
    c.on('error',hata).on('close',hata);
    c.stdin.on('error',() => {});
    c.stdout.setEncoding('utf8').on('data',s => {
      buf += s;
      for (let i; (i = buf.indexOf('\n')) >= 0;) {
        let r;
        try { r = JSON.parse(buf.slice(0,i)); } catch {}
        buf = buf.slice(i+1);
        if (r?.id === 0) { yaz({method:'initialized'}); yaz({id:1,method:'account/rateLimits/read'}); }
        if (r?.id !== 1) continue;
        const k = r.result?.rateLimitsByLimitId?.codex || r.result?.rateLimits;
        const pencereler = [k?.primary,k?.secondary].filter(Boolean).map(p =>
          ({ad:p.windowDurationMins > 1440 ? 'uzun' : p.windowDurationMins > 0 ? 'kisa' : '?',dolu:p.usedPercent,yenilenme:p.resetsAt}));
        // Pencerelerden biri eksikse fren kör kalır: okunamadı say.
        if (new Set(pencereler.map(p => p.ad)).size !== 2 || pencereler.some(p => !Number.isFinite(p.dolu))) return hata();
        return bitir(resolve,pencereler);
      }
    });
    yaz({id:0,method:'initialize',params:{clientInfo:{name:'uye',version:'1'}}});
  });
}
const goster = p => (p.ad === 'kisa' ? '5 saatlik' : 'haftalık')+' %'+p.dolu+' dolu'+
  (p.yenilenme ? ', yenilenme '+new Date(p.yenilenme*1000).toLocaleString('tr-TR') : '');
// tavan yalnız sıkılaştırır, sınırı yükseltemez.
function engel(pencereler, tur, tavan = Infinity) {
  const p = pencereler.find(p => p.dolu >= Math.min(SINIR[p.ad][tur], p.ad === 'kisa' ? tavan : Infinity));
  return p && 'kota freni: '+goster(p);
}
module.exports = {oku,engel,goster,paket};
if (require.main === module)
  oku().then(k => console.log(k.map(goster).join('\n')+'\n'+(engel(k,'basla') || 'GPT kullanılabilir')))
    .catch(e => { console.error(e.message); process.exitCode = 1; });
