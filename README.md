# Pırıltı

Windows 10/11 için tek soruluk, klavye ile kullanılan AI penceresi. Arayüz React ve TypeScript, Windows katmanı Tauri 2 ve Rust ile yazıldı.

## Başlatma

Pirilti.exe dosyasını çalıştır. Pencereyi kapatsan bile uygulama bildirim alanında açık kalır. Tamamen kapatmak için yıldız simgesine sağ tıkla ve **Çıkış** seç. Windows ile otomatik başlatma isteğe bağlıdır. WebView2 Runtime ve oturum açılmış en az bir desteklenen komut satırı aracı gerekir.

| İşlem | Kısayol |
| --- | --- |
| Göster veya kapat | Alt + Q |
| Soruyu gönder | Enter |
| Yeni satır | Shift + Enter |
| Görsel veya video yapıştır (Codex) | Ctrl + V |
| Yanıttan sonra temizle | Ctrl + Enter |
| Menüyü kapat veya soruyu silip gizle | Esc |

Kısayol başka bir uygulamadaysa ilk uygun kombinasyon seçilir. Ayarlar bölümünde Kısayol düğmesine tıkla ve yeni tuşlara bas. Ctrl, Alt veya Win ile bir tuşu birlikte kullanabilir, Shift ekleyebilir ya da tek başına bir işlev tuşu seçebilirsin. Esc kaydı iptal eder. Pırıltı görünürken başka bir uygulama odakta olsa bile kısayol pencereyi kapatır. Tekrar bastığında pencere açılır. Pencere açıkken uygulama dışındaki boş bir yere tıklamak da pencereyi kapatır. Üst kenardan tutarak pencereyi taşıyabilirsin. Sistem tepsisindeki simgeye tıklayarak da açabilirsin.

## Karşılama mesajları

**Ayarlar → Karşılama mesajları** varsayılan olarak açıktır. Kapattığında boş soru alanında yalnızca seçtiğin hizmete göre “ChatGPT'ye sor”, “Gemini'a sor” veya “Claude'a sor” görünür. Tercihin cihazda saklanır. Bu ayar modelin yanıtlarında sana isminle hitap etmesini etkilemez.

Karşılama mesajları açıkken pencere her açıldığında seçili web arama moduna uygun rastgele bir öneri gösterilir. Kapalı modda yazma ve problem çözme, Otomatik modda genel sorular, Detaylı araştırma modunda ise araştırma ve kaynak karşılaştırma önerileri görürsün. Soru alanı boşken öneri metni 30 dakikada bir değişir. Yazmaya başladığında, görsel eklediğinde veya menü açtığında geçişler durur. Öneriler sorunun parçası olarak gönderilmez.

Pırıltı her açılışta ve öneri değiştiğinde bilgisayarın yerel saatine göre selam verir. Türkçede 05.00’ten itibaren “Günaydın”, 12.00’den itibaren “İyi günler”, 18.00’den itibaren “İyi akşamlar”, 22.00’den itibaren “İyi geceler” görünür.

## İsimle hitap

**Ayarlar → Adın** alanına en fazla 32 karakterlik bir isim veya takma ad yazabilirsin. Tercih otomatik olarak cihazda kaydedilir. Önerilerde bu isim görünür. Pırıltı, ismi her soruyla birlikte seçilen hizmete iletir ve modelden sana bu isimle hitap etmesini ister. Sadece kod veya çeviri gibi belirli bir çıktı istediğinde model hitabı atlayabilir. Alanı temizlediğinde sonraki sorulara isim eklenmez.

## Dil

İlk açılışta Windows görüntüleme dili kullanılır. Desteklenmeyen dillerde arayüz İngilizce açılır. **Ayarlar → Dil** menüsünden dilini değiştirebilir veya **Sistem** ile Windows diline dönebilirsin. Tercihin cihazda saklanır. Pırıltı her başlangıçta sistem dilini yeniden kontrol eder.

Türkçe, İngilizce, Almanca, Fransızca, İspanyolca, Portekizce, İtalyanca, Lehçe, Ukraynaca, Arapça, Japonca, Korece ve Çince (basitleştirilmiş ve geleneksel) desteklenir. Yanıt dili varsayılan olarak sorunun dilidir. Yalnızca görsel gönderirsen uygulama seçili dilde açıklama ister.

## Görünüm

Sağ üstteki ayarlar düğmesinden Koyu, Açık veya Sistem seçeneğini seçebilirsin. Sistem seçiliyken pencere Windows’un uygulama temasını takip eder.

Saydamlık kapalıyken pencere tamamen opaktır. Açtığında çubukla %10–75 arasında bir değer seçebilirsin. İlk değer %42’dir. Saydamlığı kapatıp açtığında son seçtiğin değer geri gelir.

ChatGPT (Codex), Gemini (Antigravity), Claude (Claude Code) ve popüler API sağlayıcılarının simgeleri yerel olarak paketlenen [Lobe Icons](https://github.com/lobehub/lobe-icons) koleksiyonundan gelir; tanınmayan sağlayıcılarda genel bir simge kullanılır. Marka hakları ilgili sahiplerine aittir.

## Model ve düşünme düzeyi

Alt çubuktaki düğme seçili hizmeti ve modeli birlikte gösterir; tıklayınca tek panel açılır. Panelin üstündeki sekmelerden hizmet, altındaki arama alanı ve listeden o hizmetin modeli seçilir. Sekme değiştirmek model listesini o hizmete göre yeniler, seçim yapınca panel kapanır.

Kurulu hizmetlerin model listeleri açılışta arka planda yenilenir. Son başarılı liste cihazda saklanır. Menü tekrar açıldığında liste beş dakikadan eskiyse yenilenir.

Modelin yanındaki beyin simgesinden düşünme düzeyini seçebilirsin. Otomatik seçeneği hizmetin kendi ayarını kullanır. Gemini’de aynı modelin farklı düzeyleri tek satırda toplanır. İlk seçimde varsa Orta kullanılır. Düzeyi değiştirdiğinde uygulama ilgili Antigravity model kimliğini seçer. Daha önce seçtiğin düzey her model için ayrı hatırlanır. API sağlayıcılarında düşünme desteği olan modeller için Düşük, Orta ve Yüksek düzeyleri `reasoning_effort` alanıyla gönderilir; sunucu bu alanı reddederse istek alan olmadan bir kez yinelenir.

**Ayarlar → Kaydırmalı düşünme düzeyi** açıldığında düzeyler liste yerine noktalı bir kaydırıcıyla seçilir. Otomatik ilk duraktır; sağ üstteki düğmeyle de otomatiğe dönülebilir. Kaydırıcı yalnızca modelin desteklediği düzeyleri gösterir, en yüksek düzey Maksimum, Ultra veya Sürekli ise sağdaki ∞ düğmesi o düzeye götürür. Ayar kapalıyken klasik liste kullanılır.

## Web'de arama

Alt çubukta gönder düğmesinin yanındaki simgeye tıkla. İlk açılışta **Otomatik** seçilidir. Düğmede bu modda dünya, **Kapalı** modunda kilitli dünya, **Detaylı araştırma** modunda teleskop görünür. Tercihin cihazda saklanır ve Codex, Antigravity ve Claude Code için geçerlidir. API sağlayıcılarında web araması kullanılmaz ve bu düğme gizlenir. Menüde yukarı ve aşağı oklarla gezinebilir, Enter ile seçim yapabilirsin.

- **Kapalı** seçildiğinde modelden arama yapmadan yanıt vermesi istenir. Codex ve Claude Code'da web araçları kapatılır. Antigravity'de sıkı izinler korunur ve bir arama olayı algılanırsa istek durdurulur. Bu denetim arama sorgusunun gönderilmesini her zaman engelleyemez.
- **Otomatik** seçildiğinde model güncel bilgi veya doğrulama gerektiren sorularda arama yapmaya karar verir.
- **Detaylı araştırma** seçildiğinde modelden web'de arama yapması, birden çok kaynağı karşılaştırması ve bağlantılı bir yanıt hazırlaması istenir. Tamamlanmış bir web işlemi ve yanıtta bir web bağlantısı saptanamazsa uyarı gösterilir. Bu modda zaman aşımı sekiz dakika, diğer modlarda üç dakikadır.

Arama durumu sağlayıcının bildirdiği işlemlere göre güncellenir. Kaynak bağlantıları tıklanınca varsayılan tarayıcında açılır. Bağlantıların içeriği ve iddiaları destekleyip desteklemediği ayrıca doğrulanmaz.

Arama için seçtiğin hizmetin yerleşik araçları kullanılır. Arama sorguları hizmetin arama sağlayıcılarına iletilebilir. Özellikle detaylı araştırma daha uzun sürebilir ve ek kota tüketebilir. Kullanılabilirlik hesabına, modeline ve kurulu CLI sürümüne bağlıdır.

## Sağlayıcılar

- Codex için güncel Codex CLI ve kayıtlı oturum gerekir. Varsayılan modeli CLI seçer. Model listesi yerel Codex önbelleğinden okunur. Salt okunur ve geçici oturum açılır. Kabuk ve kancalar kapatılır.
- Antigravity için agy.exe ve açık oturum gerekir. Model menüsü agy models çıktısını kullanır. Yanıt parçalar halinde gösterilir. Araç izinleri strict seçilir.
- Claude Code için yerel claude.exe ve oturum gerekir. Model menüsü Claude Code'un bildirdiği güncel ve eski modelleri listeler. Tek seferlik print modu kullanılır. Arama açıkken yalnızca WebSearch ve WebFetch etkinleştirilir.
- API sağlayıcıları için OpenAI uyumlu bir adres ve API anahtarı yeterlidir. Sağlayıcı listesi [models.dev](https://models.dev) kataloğundan alınır.
- Model menüsüne elle geçerli bir model kimliği de yazabilirsin. Erişimin ve kullanım ücretlerin seçtiğin hizmete bağlıdır.

Soru, ek ve yanıt geçmişini Pırıltı kaydetmez. Tercihler cihazda kalır. Her istek yeni bir geçici dizinde başlar. Ekler Codex ve görsel destekli API modelleriyle kabul edilir: PNG veya JPEG görseller en fazla 8 MB, videolar en fazla 100 MB olabilir. Gönderdiğin içerik ilgili sağlayıcının hizmetine gider. CLI ve hizmet kendi kayıtlarını tutabilir. İptal, sunucuya ulaşmış bir isteğin ücretini geri almaz. Araç sınırlamaları tam bir güvenlik yalıtımı sağlamaz.

### API sağlayıcıları

Hizmet panelindeki **+** sekmesinden models.dev kataloğunu arayıp bir sağlayıcı seçebilirsin. Katalog 24 saatte bir yenilenir, indirilemezse son kaydedilen kopya kullanılır. Katalogda yalnızca OpenAI uyumlu, metin üretebilen modeller listelenir; `openai`, `groq`, `mistral`, `xai`, `cerebras`, `togetherai`, `deepinfra`, `perplexity`, `cohere`, `google` ve `anthropic` gibi adres alanı boş bırakılan sağlayıcılar için bilinen uyumluluk adresleri kullanılır. Yerel sunucularda (örn. LM Studio, `127.0.0.1`) anahtar zorunlu değildir; gerekirse temel adres elle değiştirilebilir.

Uzak sağlayıcılar için yalnızca HTTPS adresleri kabul edilir; düz HTTP yalnızca `localhost` ve `127.0.0.1` gibi yerel adreslerde kullanılabilir. Sağlayıcı eklenirken onayladığın temel adres kaydedilir; katalog sonradan değişse bile anahtar bu sabitlenmiş adrese gönderilir. Kayıtlı bir sağlayıcının temel adresini değiştirmek istersen API anahtarını yeniden girmen gerekir; eski anahtar yeni adrese kendiliğinden gönderilmez. API anahtarı, onayladığın temel adresle birlikte Windows Kimlik Bilgileri Yöneticisi'ne yazılır ve web arayüzüne geri döndürülmez; uygulama dosyalarında veya localStorage'da tutulmaz. Kayıtlı anahtarın bağlı olduğu adres, kayıtlı temel adresle eşleşmezse istek gönderilmez ve anahtarı yeniden girmen istenir. Anahtar ve adres birlikte kaydedilir; adres dosyasına yazma başarısız olursa anahtar önceki değerine geri alınır. Anahtar kaldırılırken Windows'un döndürdüğü hata denetlenir; silme başarısız olursa sağlayıcı kaydı korunur. Sağlayıcı eklemek ve kaldırmak için aynı ekrandaki düğmeler kullanılır. İstekler Rust tarafında, sağlayıcının `/chat/completions` uç noktasına doğrudan gönderilir; yanıt parçalar halinde akıtılır. Durdur düğmesi ve otomatik zaman aşımı hem gönderilmemiş isteği iptal eder hem de başlamış bağlantıyı kapatır; yarım kalan yanıt başarı sayılmaz. API sağlayıcılarında kota göstergesi bulunmaz ve web araması kullanılmaz.

## Görsel ve video

Görsel ve video ekleri ChatGPT (Codex) seçiliyken veya görsel kabul eden bir API modeli seçiliyken kullanılabilir. Görsel için PNG veya JPEG dosyası seçebilir ya da Ctrl + V ile yapıştırabilirsin; dosya en fazla 8 MB olabilir. Video için MP4, WebM veya MOV dosyası seçebilirsin; dosya en fazla 100 MB olabilir.

Pırıltı videoyu yüklemez. Video cihazında çözülür, süresine eşit aralıklarla en fazla 6 kare çıkarılır ve bu kareler JPEG görsel olarak Codex'e veya görsel destekli API modeline gönderilir. Çok kısa videolarda daha az kare gönderilir. WebView2'nin çözemediği bir video seçilirse ekleme başarısız olur. Görsel kabul etmeyen bir API modeli seçiliyken ek düğmesi gizlenir.

### Codex ile daha hızlı yanıt

Güncel bilgi gerektirmeyen metin sorularında **Web'de ara → Kapalı** seç. Uyumlu Codex sürümlerinde yanıt yazıldıkça görünür. Pırıltı, Codex imzasını yazmaya başladığında denetler. Bu modda ayrıca tek kullanımlık bir `app-server` süreci hazırlar. Taslak metin gönderilmez. Hazırlık, soruyu temizlediğinde veya kullanılmadan 60 saniye geçtiğinde sona erer.

Pırıltı, soruyu iletmeden önce sunucunun araçsız, harici talimatları devralmayan geçici oturumu doğrulamasını bekler. Bu destek yoksa, görsel eklediysen veya arama açıksa kullanıcı yapılandırmasını yok sayan `codex exec` yolunu kullanır ve metni tamamlandığında gösterir. Soru gönderildikten sonra hata alınırsa otomatik olarak tekrar gönderilmez.

## Hesap, kota ve güven

Pırıltı bağımsız bir uygulamadır. OpenAI, Google veya Anthropic tarafından geliştirilmemiştir ve bu şirketlerin resmî onayını taşımaz. Her kullanıcı kendi hesabıyla ilgili sağlayıcının aracında oturum açar. Kullanım seçilen hesabın kotasından düşebilir veya API ve ek kullanım ücretlerine yansıyabilir. Güncel limitler ve faturalar için sağlayıcının hesap ekranını kontrol et.

Pırıltı her CLI başlatmasından önce Windows Authenticode imzasını ve imzalayan kuruluşu denetler. Ağdan yeni sertifika iptal kayıtları indirmez. İmzasız, beklenmeyen bir kuruluş tarafından imzalanmış veya doğrulanamayan dosyaları atlar. Geçerli bir kopya bulunamazsa hizmet kullanılamaz. Bu durumda sağlayıcının resmî Windows sürümünü kur. Yayıncı denetimi dosyanın tam sürümünü, eklentilerini veya yerel yapılandırmasını doğrulamaz.

## Kalan kota

Ayarlar’daki **Kullanım limitlerini göster** seçeneği varsayılan olarak açıktır. Kapattığında kota göstergeleri gizlenir ve yeni kota sorgusu yapılmaz. Tercihin cihazda saklanır.

Bu seçenek açıkken hizmet paneli açıldığında Pırıltı, doğrulanmış araçlardan kalan yüzdeleri ve varsa yenilenme tarihlerini alır; kota satırları panelde seçili hizmetin altında görünür. Tarihler cihazın yerel saatine göredir. Sonuçlar yalnızca bellekte önbelleğe alınır. Menüyü beş dakika sonra yeniden açınca veriler yenilenir. Hesap değişikliğinde eski değerler bu süre içinde görünebilir. Kota için modele soru gönderilmez.

- Codex, app-server üzerinden `account/rateLimits/read` yanıtını kullanır.
- Antigravity, `agy usage --json` çıktısını model gruplarına göre gösterir. API anahtarıyla açılan oturumlarda bu bilgi sunulmayabilir.
- Claude Code, destekleyen sürümlerde deneysel `get_usage` isteğini kullanır. `skip_behaviors` ile geçmiş taraması kapatılır. Claude Code’un yerel oturum bilgileri Pırıltı tarafından okunmaz.

Yüzde bildirmeyen hesaplarda, eski sürümlerde ve bağlantı hatalarında tahmin gösterilmez. Kota, kalan soru sayısı değildir. Güncel değerler için sağlayıcının kullanım ekranına bakabilirsin.

## Claude Code ile dağıtım

Dağıtımdan önce [Anthropic’in Claude Code koşullarını](https://code.claude.com/docs/en/legal-and-compliance) ve [ticari hizmet sözleşmesini](https://www.anthropic.com/legal/commercial-terms) incele. Anthropic ile farklı bir anlaşma yoksa ürün içinde Claude Code çalıştırmak için ticari koşulları kabul etmek gerekir.

- Claude Code’u değiştirmeden kullan. Yerleşik oturum açma yöntemlerini kısıtlama. Pırıltı paketi Claude Code içermez.
- Her kullanıcı kendi hesabıyla doğrudan Claude Code üzerinden giriş yapmalı. Pırıltı içinde Claude.ai oturumu açtırma, oturum bilgilerini toplama veya abonelikleri ortak kullanıma açma.
- Kullanıcı adına kullanım satın alma, yeniden satış veya istekleri ortak bir hesaptan yönlendirme. Doğrudan API entegrasyonunda desteklenen API anahtarını veya bulut sağlayıcısını kullan.
- Ürün adında ve tanıtımında Anthropic ortaklığı veya onayı izlenimi verme. Dağıtımdan önce marka ve simge kullanımını ayrıca kontrol et.

## Geliştirme

Windows'ta güncel Node.js, Rust MSVC, Visual Studio C++ Build Tools ve WebView2 ile proje kökünde çalıştır.

```powershell
npm ci
npm run dev
cargo test --release --manifest-path src-tauri/Cargo.toml
npm run build
```

Yeniden derlemeden önce açık Pırıltı örneğini sistem tepsisinden kapat. Derleme programı proje köküne Pirilti.exe olarak kopyalar. Windows yükleyicisi gerekmez.
