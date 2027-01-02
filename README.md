# council-mcp

Bir yapay zekâya iş verirken diğerlerini de masaya oturtan iki küçük araç. Bağımlılık yok, yalnız Node.js.

*[English below](#english)*

| Araç | Ne yapar | Kimin için |
|---|---|---|
| **`server.js`** | Yapay zekâ asistanına "şu modele de sor" yeteneği verir ([MCP](https://modelcontextprotocol.io) sunucusu) | Birden çok modele soru sormak isteyen |
| **`meclis/`** | Büyük işi parçalara böler, üyelere dağıtır, sonucu denetletir, eksik işi geri gönderir. **GPT kotasını bitirmeden durur** | İşi birlikte yaptırmak isteyen |

## Meclis nasıl çalışır?

1. **Sen** ne istediğini bir metin dosyasına yazarsın.
2. **Başkan model** işi parçalara böler ve her parçayı uygun üyeye verir. Plan ekrana gelir, daha kimse çalışmaz.
3. Sorun dışarıda çözülmüş olabilecek türdense planın ilk işi **dış taramadır**. Tarama kaynak göstermeden dosyaya yazan hiçbir iş başlamaz.
4. Planı onaylarsan **üyeler** çalışır. Birbirini beklemeyen işler aynı anda yürür. Dosyaya yazan tek başına çalışır.
5. **Başkan** sonucu kabul ölçütlerine göre denetler. Eksik varsa nasıl düzeleceğini yazıp aynı üyeye **bir kez** geri gönderir.
6. Son rapor `rapor.md` dosyasına yazılır. İş tamam değilse "tamam" demez, çıkış kodu 2 olur.

Üyeler üç türlü bağlanır:

| Üye | Bağlantı | Dosya yazar mı? | İnternette arar mı? |
|---|---|---|---|
| `gpt-*` | Resmî Codex programı | Evet, yalnız izin verirsen | Evet |
| `council.config.json` içindeki modeller | OpenAI uyumlu adres (yerel veya bulut) | Hayır, metin döner | Hayır |
| `copilot` | Resmî GitHub Copilot programı | Hayır | Hayır |

## Önce dışarıya bak

Bu kural da bir hatadan doğdu. Meclis, aynı projede iki kez hazır bir çözümü kaçırdı ve çözümü kullanıcı buldu. Kayıtlar incelendiğinde şu tablo ortaya çıktı:

| Çözüm | Yayın | Kullanıcı sordu | Ne oldu? |
|---|---|---|---|
| Eksik donanım özelliğinin yazılımla karşılanması | 8 Aralık | 11 Aralık | O günlerde kayıtlı üç arama başka konulardaydı |
| Görüntü sorununu gideren ayar | 24 Aralık | 25 Aralık | İlk arama 30 Aralık'ta yapıldı ve kardeş projelerin sürüm notlarına bakılmadı |

Yazılı araştırma kuralı tek başına yeterli olmadı. Bu nedenle denetimi artık araç yapar:

- Başkan her planda dış taramanın gerekip gerekmediğini gerekçesiyle yazar. Gerekmiyorsa bu, planın altında açıkça görünür.
- Tarama işi sırayla şunları arar: sorunun kullanıcının kendi sözleriyle anlatımı, programın çatalları ve kardeş projeleri, onların sürüm notları.
- Sonuçta bağlantı, tarih ve "Bakılan yerler" bölümü yoksa tarama başarısız sayılır.
- Tarama gerekliyse dosyaya yazan her iş ona bağlı olmak zorundadır. Aksi hâlde plan reddedilir.

Araç, kaynağın gerçekten konuyla ilgili olup olmadığını kendisi anlayamaz. Bunu başkan modelin denetimi ve kullanıcının plan onayı tamamlar.

## Kota freni

Bu fren bir hatadan doğdu. İlk sürüm kotaya hiç bakmıyordu ve bir günde 5 saatlik GPT kotasını %8'den %100'e çıkardı. Kayıtlara bakınca nedenler ortaya çıktı:

| Neden | Şimdi |
|---|---|
| Kimse kotaya bakmıyordu | Her GPT işinden önce ve iş sürerken 20 saniyede bir canlı bakılır |
| En pahalı düşünme düzeyi aynı planda birkaç işe veriliyordu | Bir planda en çok bir derin GPT işi, o da bir kademe düşük |
| Kota bitince aynı kotayı kullanan başka GPT deneniyordu | GPT'ler atlanır, varsa metin üyesine geçilir |
| Ufak pürüz için bütün iş baştan yapılıyordu | Başkandan yalnız kabul ölçütünü bozan eksiği geri göndermesi istenir |

Sınırlar [`meclis/kota.js`](meclis/kota.js) dosyasının başındadır:

| Kota | Yeni iş başlamaz | Çalışan iş kesilir |
|---|---|---|
| 5 saatlik | %60 | %75 |
| Haftalık | %70 | %80 |

Ayrıca bir `yurut` komutu, 5 saatlik kotadan 20 puan harcandıktan sonra yeni GPT işi başlatmaz. Kota okunamazsa GPT hiç çalışmaz. Kotaya bakmak model çağırmaz.

Fren yalnız bu araçtan geçen işleri durdurur. Codex'i ayrıca elle kullanırsan orada durdurmaz, ama harcadığını görür.

## Kurulum

**1. Gerekenler.** [Node.js](https://nodejs.org) 20 veya üstü. Meclis için ayrıca resmî Codex programı ve **kendi** ChatGPT hesabın:

```sh
npm install -g @openai/codex
codex login
```

**2. Bu depoyu indir.**

```sh
git clone https://github.com/YOmeRU-pascal/council-mcp
cd council-mcp
npm test
```

**3. Metin modellerini tanıt.** `council.config.example.json` dosyasını `council.config.json` adıyla kopyala. İçine modelinin adresini ve adını yaz. Anahtarı dosyaya yazma: `apiKeyEnv` yalnız ortam değişkeninin adıdır.

**4. Üyeleri tanıt.** `meclis/uyeler.example.json` dosyasını `meclis/uyeler.json` adıyla kopyala. Her üye için ne işe yaradığını (`bilgi`) ve düşerse yerine kimin geçeceğini (`yedek`) yaz. Adlar 3. adımdakilerle aynı olmalı. Codex'te hangi `gpt-*` modelleri açıksa onları kullan.

**5. Kotanı gör.**

```sh
node meclis/kota.js
```

## Kullanım

İstediğini `istek.txt` dosyasına yaz. İyi bir istek amacı, sınırları ve işin nasıl sınanacağını söyler:

```text
notlar klasöründeki toplantı notlarından tek sayfalık özet çıkar, ozet.md dosyasına yaz.
Notlarda olmayan bilgi ekleme. Her kararın yanında hangi dosyadan geldiği yazsın.
```

Planı çıkar. Son iki klasör ayrı olmalı: biri işin yapılacağı yer, diğeri kayıtların tutulacağı boş yer.

```sh
node meclis/meclis.js planla --yaz --klasor ./projem --is ./kayit-1 < istek.txt
```

`--yaz` yoksa hiçbir üye dosyaya yazamaz. PowerShell `<` işaretini tanımaz, orada komutu `cmd /c "..."` içine al.

Plan doğruysa çalıştır:

```sh
node meclis/meclis.js yurut --is ./kayit-1
```

Yarıda kalırsa aynı komutu yeniden ver: biten işleri atlar, kalanı sürdürür.

Tek üyeye tek soru:

```sh
echo "Bu dosyayı üç maddede özetle." | node meclis/uye.js reader --klasor ./projem --dosya notlar.txt
```

**Kendi yöntemlerini ekle.** `meclis/beceriler/AD/SKILL.md` biçiminde yazdığın rehberleri başkan görür, uygun olanı ilgili üyeye verir. Örnek olarak banka hareketi eşleştirme rehberi var.

**Claude Code ile kullan.** `CLAUDE.md` dosyana şunu eklemen yeter:

```text
Orta ve büyük işte isteği istek.txt dosyasına yaz, sonra
`node /yol/council-mcp/meclis/meclis.js planla --klasor PROJE --is BOS_KLASOR < istek.txt` ile plan çıkar.
Dosya yazılacaksa `--yaz` ekle. Planı kontrol et, sonra `yurut --is BOS_KLASOR` komutunu arka planda çalıştır. Çıkış kodu 2 ise iş bitmemiştir, raporu oku.
"kota freni" görürsen GPT'yi başka yoldan çağırma.
```

## Bilmen gereken sınırlar

- **Dosyaların modelin sağlayıcısına gider.** Kişisel veri, parola veya anahtar içeren klasörde kullanma.
- `--dosya` yalnız `--klasor` içinden dosya kabul eder. Ama GPT üyeleri kendileri dosya ararken klasörün dışını da okuyabilir.
- Aboneliği yalnız sağlayıcının resmî programıyla ve kendi hesabınla kullan. OpenAI [hesabın başkasına açılmasına izin vermiyor](https://openai.com/policies/row-terms-of-use/).
- Fren, Codex'in 5 saatlik ve haftalık kotayı birlikte bildirdiği hesaplar içindir. Biri eksikse GPT'yi başlatmaz.
- Süre ve kota işe göre değişir. Tek küçük kod işi (plan, kod, test, denetim: 4 GPT çağrısı) 1 dakika 20 saniye sürdü ve 5 saatlik kotayı %0'dan %2'ye çıkardı. Büyük denemeler 7 ile 25 dakika arasında bitti, bazılarında son düzeltmeyi elle yaptırmak gerekti.
- Kota doluyken yeni işin reddedildiği gerçek hesapta görüldü. Çalışan işin yarıda kesilmesi yalnız sahte kotayla sınandı.
- Modellerin aynı fikirde olması doğru oldukları anlamına gelmez. Son sözü sen söyle.
- `meclis/` Windows'ta gerçek işlerde kullanıldı. Linux'ta yalnız otomatik testleri çalışıyor.

## MCP sunucusu

`council.config.json` hazırsa asistanına şöyle eklenir:

```json
{
  "mcpServers": {
    "council": {
      "command": "node",
      "args": ["/yol/council-mcp/server.js", "/yol/council.config.json"],
      "env": { "CLOUD_API_KEY": "..." }
    }
  }
}
```

`list_models` modelleri listeler, `ask_model` tek modele, `ask_council` aynı anda birkaç modele sorar. Yarım kalan cevabı tam gibi göstermez, kota dolunca yedeğe geçip bunu yazar, büyük dosyayı parça parça okur.

## Nasıl yapıldı?

Kodun çoğunu benim yönlendirmemle yapay zekâ modelleri yazdı. `meclis/`, kendi projelerimde kullandığım özel sürümün herkesin kurabileceği hâlidir. MIT lisansı.

---

# English

Two small tools that let several language models work on one job. Plain Node.js, no dependencies.

- **`server.js`**: an [MCP](https://modelcontextprotocol.io) server that hands work to several models at once and keeps going when a quota runs out.
- **`meclis/`** ("council"): a command line tool that plans a job, splits it among models, has the result reviewed and sends faulty work back once. It stops before it uses up your GPT quota. Its messages, options and prompts are in Turkish.

## The `meclis` tool

```sh
npm install -g @openai/codex && codex login
cp council.config.example.json council.config.json      # text models, any OpenAI-compatible endpoint
cp meclis/uyeler.example.json meclis/uyeler.json        # who is good at what, and who replaces whom
node meclis/kota.js                                     # show the live quota; calls no model
node meclis/meclis.js planla --yaz --klasor ./project --is ./run-1 < request.txt   # plan only
node meclis/meclis.js yurut --is ./run-1                # run it; repeat the command to resume
```

`planla` = plan, `yurut` = run, `--klasor` = project folder, `--is` = empty folder for the run's records, `--yaz` = allow writing. Without `--yaz` no member can write. Exit code 2 means the job is not finished.

**Look outside first.** The council twice missed a ready-made fix that had already been published, and the user found it instead. A written rule to do research was not enough, so the tool now enforces it. Each plan states whether an outside search is needed and why. If it is, a job named `tarama` searches for the symptom in plain words, then the program's forks and sister projects, then their release notes. Without a link, a date and a list of the places checked, the search counts as failed and no job that writes files can start. The tool cannot judge whether a source is relevant; the review step and the user's approval of the plan cover that.

**Quota brake.** The first version ignored quotas and took the 5-hour GPT window from 8% to 100% in one day. Now the live quota is read before each GPT job and every 20 seconds during it:

| Window | No new job from | Running job stopped at |
|---|---|---|
| 5-hour | 60% | 75% |
| Weekly | 70% | 80% |

One run also starts no new GPT job after spending 20 points of the 5-hour window. If the quota cannot be read, GPT does not start. The limits are at the top of [`meclis/kota.js`](meclis/kota.js).

**Limits.** Your files go to the model providers. Attached files must be inside the project folder, but GPT members can read outside it when they look for files themselves. Use only your own account through the provider's official program. One small coding job (4 GPT calls) took 80 seconds and moved the 5-hour quota from 0% to 2%; larger trials took 7 to 25 minutes and some needed a final fix by hand. Refusing new work on a full quota was seen on a real account; stopping a running job was tested only with a fake quota. Used for real work on Windows; on Linux only the automated tests run.

# The MCP server

### Why

The hard part was not sending requests. It was the quiet failures, and those shaped the design:

| What goes wrong | What the server does |
|---|---|
| A stream breaks and half an answer looks complete | Returns an error unless the stream says it finished |
| A model stops sending data without closing the connection | Separate limits for silence and for total time |
| A quota runs out (HTTP 429) | Asks the fallback model and marks the answer `[QUOTA: a -> b]` |
| Any other error | Reports it, never reroutes silently |
| A file is too big for a model | Reads it in parts, two at a time, then merges the notes and says how many parts were unread |
| One member of the council fails | The other answers still arrive |

### Use

Needs Node.js 20 or later and at least one endpoint that speaks the OpenAI chat completions format, local or remote.

```sh
cp council.config.example.json council.config.json   # then edit it
node server.js council.config.json
```

Keys stay in environment variables; the config only names them (`apiKeyEnv`). Add it to an MCP client:

```json
{
  "mcpServers": {
    "council": {
      "command": "node",
      "args": ["/path/to/council-mcp/server.js", "/path/to/council.config.json"],
      "env": { "CLOUD_API_KEY": "..." }
    }
  }
}
```

| Tool | Does |
|---|---|
| `list_models` | Lists the configured models and their fallbacks |
| `ask_model` | Gives one task to one model, with optional `files` |
| `ask_council` | Runs several tasks in parallel |

Model settings: `provider`, `id`, and optionally `fallback`, `chunkChars`, `idleMs`, `totalMs`, `extra` (added to the request body).

### Limits

- **Files you list are sent to the provider.** The guard refuses names that suggest secrets (`.env`, `*.pem`, `id_ed25519` and so on). It does not look inside files, so a key pasted into `notes.txt` gets through.
- Text files only, 3 MB per task, at most 12 parts.
- Merging notes from parts can lose detail. For exact work, send the relevant section.
- Models agreeing with each other is not proof that they are right.

### Tests

```sh
npm test
```

A fake provider reproduces the failures above. The `meclis` tests use fake members and a fake quota, so they spend nothing.

### How it was made

Most of this code was written by AI models under my direction. It is a provider-neutral version of private tools I use in my own projects.

MIT licence.
