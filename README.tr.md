<div align="center">

<svg viewBox="0 0 64 64" width="80" height="80" xmlns="http://www.w3.org/2000/svg">
  <g fill="none" stroke="#1f2933" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
    <rect x="6" y="14" width="44" height="34" rx="5" fill="#ffffff" />
    <path d="M12 31 C 18 22, 26 38, 36 29" stroke="#1f2933" stroke-width="5" />
    <path d="M42 18 L38 24 L45 23 Z" fill="#1f2933" />
    <path d="M42 18 L52 8 C 53.5 6.5, 56 6.5, 57.5 8 C 59 9.5, 59 12, 57.5 13.5 L45 23" fill="#ffffff" />
    <path d="M53.5 12 L56.5 15" />
  </g>
</svg>

# Penolune

**Tamamen tarayıcıda çalışan eksiksiz bir beyaz tahta animasyon stüdyosu — bir VideoScribe alternatifi**

Bir el; SVG çizimleri, metinleri ve görselleri beyaz bir tahtaya kademeli olarak çizer. Zaman çizelgesi,
çoklu sahneler, müzik ve video dışa aktarımı içerir — sunucu yok, harici servis yok.

![Whiteboard Animation](https://img.shields.io/badge/whiteboard-animation-4f8cff)
![Vite](https://img.shields.io/badge/Vite-5.x-646cff?logo=vite&logoColor=white)
![Vanilla JS](https://img.shields.io/badge/Vanilla-JS-f7df1e?logo=javascript&logoColor=black)
![License: Proprietary](https://img.shields.io/badge/License-Proprietary-red)

[English](README.md) · [العربية](README.ar.md) · **🌍 Türkçe**

</div>

---

## 📋 İçindekiler

- [Özellikler](#-özellikler)
- [Yapay Zeka Yönetmeni](#-yapay-zeka-yönetmeni-ai-director)
- [Hızlı Başlangıç](#-hızlı-başlangıç)
- [Nasıl Kullanılır](#-nasıl-kullanılır)
- [Klavye Kısayolları](#-klavye-kısayolları)
- [Kütüphaneler ve Renkler](#-kütüphaneler-ve-renkler)
- [Çizim Eli](#-çizim-eli-)
- [Çift Yönlü Metin](#-çift-yönlü-metin-bidi)
- [Animasyon Türleri](#-animasyon-türleri)
- [Teknoloji Yığını](#-teknoloji-yığını)
- [Proje Yapısı](#-proje-yapısı)
- [Teknik Notlar](#-teknik-notlar)
- [Lisans](#-lisans)

---

## ✨ Özellikler

- 🎨 **Yerleşik çizim kütüphanesi** — çevrimdışı çalışan 112 renkli çizim.
- 🌐 **Çevrimiçi kütüphane** — Iconify üzerinden 200.000+ ikon, otomatik olarak el ile çizilebilir sanata dönüştürülür.
- ✋ **Gerçekçi çizim elleri** — 13 gerçek el + özel renkli 4 vektör el, ayrıca kendi elini yükleyebilirsin.
- 🌍 **Uluslararasılaştırma (i18n)** — Metin yönlerini (RTL/LTR), başlıkları, varsayılan proje/sahne isimlerini ve arayüz yerleşimini çalışma zamanında otomatik olarak değiştiren tam çoklu dil desteği (varsayılan olarak İngilizce, Arapça ve Türkçe).
- 🔢 **Canlı Öğe Sayaçları** — Hem yerel kitaplık hem de çevrimiçi arama sekmeleri için kategori açılır listelerinde dinamik öğe sayacı rozetleri ve varlık ızgarasının üzerinde canlı arama sonucu göstergesi.
- 🔄 **Zaman Ayarlı ve Animasyonlu Çevirmeler** — Animasyonlu kart döndürme (Dalgalanma) ve zaman aralığına bağlı statik aynalama arasında seçim yapın; özel başlangıç/bitiş süreleri ve animasyon bittikten sonra yönün korunmasını sağlayan "Ters kalsın" seçeneği.
- 💬 **Açıklayıcı Araç İpuçları** — Kullanıcılara her seçeneğin tam olarak ne yaptığını göstermek için tahtadaki yüzen araç çubuğu butonlarında net, yerelleştirilmiş fare hover açıklamaları.
- 🔤 **Tam Arapça desteği** — sağdan sola yazım, otomatik yön algılama, önceden yüklenmiş Cairo fontu.
- ↔️ **Çevirme / aynalama** — herhangi bir öğeyi yatay veya dikey çevir (örneğin bir karakteri ters yöne baktırmak için); özellikler panelinden ya da tahtanın üzerindeki yüzen araç çubuğundan.
- 🎞️ **Zaman çizelgesi ve çoklu sahneler** — çizim sırasını düzenle ve her öğenin zamanlamasını kontrol et.
- 📐 **Hazır çözünürlükler** — 16:9 Full HD (1920×1080, varsayılan) ve HD, kare ve dikey formatlar.
- 🎵 **Ses** — videoyla senkronize müzik veya seslendirme ekle.
- 🎥 **Dışa aktarma** — WebCodecs ile *gerçek zamandan hızlı* kodlanan **MP4** (H.264 + AAC) veya **WebM** video (gerçek zamanlı MediaRecorder yedeğiyle), ayrıca PNG kare ve JSON proje dosyası.
- 🗂️ **Çoklu proje** — istediğiniz kadar projeyi oluşturup açabileceğiniz, yeniden adlandırıp çoğaltabileceğiniz ve silebileceğiniz bir "Projelerim" galerisi; her biri ayrı otomatik kaydedilir.
- 🎬 **İki stüdyo** — **Beyaz Tahta** stüdyosu (el her öğeyi çizer) ve **Motion Graphics** stüdyosu (öğeler el olmadan keyframe animasyonlarıyla girer/çıkar).
- 💾 **Otomatik kaydetme** — proje birincil olarak neredeyse sınırsız alan sunan **IndexedDB** veritabanında saklanır (ve yedek olarak **LocalStorage** kullanılır) ve JSON olarak içe/dışa aktarılabilir.
- 🚫 **Sunucusuz** — tamamen tarayıcıda çalışır, yükleme sonrası internet gerekmez (Cairo fontu hariç).
- 🤖 **Yapay Zeka Yönetmeni (AI Director)** — video fikrinizi doğal dilde anlatın, yapay zeka ikonlar, metin, seslendirme ve kamera yakınlaştırması ile eksiksiz çok sahneli bir beyaz tahta videosu üretsin — Gemini, OpenAI, Claude, DeepSeek ve özel uç noktaları destekler.

---

## 🤖 Yapay Zeka Yönetmeni (AI Director)

Penolune, bir metin istemini tam animasyonlu bir beyaz tahta videosuna dönüştüren yerleşik bir **Yapay Zeka Yönetmeni** içerir:

- **Çoklu sağlayıcı desteği** — Google Gemini, OpenAI ChatGPT, Anthropic Claude, DeepSeek veya herhangi bir OpenAI uyumlu uç nokta (örn. Ollama).
- **Akıllı arama** — isteğe bağlı olarak web'de arayın ve video içeriğini zenginleştirmek için kitap/makale özetleyin.
- **4 süre modu** — Shorts/Reels, Basit (2 dk'ya kadar), Standart (3–5 dk), YouTube Uzun (8–15 dk).
- **Önce görsel yaklaşımı** — yapay zeka metin yerine çizim ve ikonlara öncelik verir, tahta temiz ve ilgi çekici kalır.
- **Otomatik seslendirme** — OpenAI TTS veya StreamElements üzerinden TTS seslendirme üretir; tarayıcı konuşma sentezi yedek olarak kullanılır.
- **Etkileşimli senaryo düzenleyici** — oluşturmadan önce üretilen senaryoyu (sahneler, öğeler, anlatım, düzenler) önizleyin ve düzenleyin.
- **4 düzen şablonu** — Bölünmüş, Karşılaştırma, Adımlar/Akış ve Merkezi Odak — her sahne için otomatik seçilir.
- **Çizim sırasında kamera yakınlaştırması** — kamera, profesyonel bir görünüm için çizilen her öğeye otomatik olarak yakınlaşır.
- **Tam RTL desteği** — Arapça, İngilizce ve Türkçe istemlerle sorunsuz çalışır.

---

## 🚀 Hızlı Başlangıç

### Gereksinimler
- [Node.js](https://nodejs.org) (sürüm 18 veya üzeri)

### Kurulum ve çalıştırma
```bash
npm install
npm run dev      # http://localhost:5173 adresini aç
```

Üretim için:
```bash
npm run build    # dist/ klasörünü oluşturur
npm run preview  # üretim derlemesini önizle
```

### Çift tıklayarak başlatma (macOS & Windows)
* **macOS**: `Penolune.command` dosyasına çift tıkla — ilk çalıştırmada bağımlılıkları otomatik kurar ve stüdyoyu tarayıcında açar.
* **Windows**: `Penolune.bat` dosyasına çift tıkla — ilk çalıştırmada bağımlılıkları otomatik kurar ve stüdyoyu tarayıcında açar.

---

## 🎯 Nasıl Kullanılır

1. **Öğe ekle** — **çizim kütüphanesinden** (sağ) herhangi bir çizime tıklayarak tahtaya yerleştir.
   Ya da **metin**, **şekil** ekle veya bir **görsel/SVG yükle**.
2. **Zaman çizelgesinde düzenle** (alt): çizim sırasını değiştirmek için öğeleri sürükle veya ▲▼ kullan.
3. **Özellikleri düzenle** (sol): konum, boyut, döndürme, renk, dolgu, font ve animasyon türü ile zamanlaması
   (başlangıç gecikmesi / çizim süresi / duraklama / çıkış).
4. **Tahtada doğrudan taşı**: taşımak için sürükle, ölçeklemek için köşe tutamacı, döndürmek için üst tutamaç,
   yatay/dikey çevirmek için öğenin üzerindeki yüzen ⇆ / ⇅ düğmeleri.
5. **Oynat** — ▶ düğmesi veya **Boşluk** tuşu ile, kaydırıcıyla ileri-geri sar.
6. **Ses ekle** — proje panelinden (müzik/seslendirme).
7. **Dışa aktar**: 🎥 WebM video, 🖼️ PNG kare veya ⬇️ JSON proje dosyası.

---

## ⌨️ Klavye Kısayolları

| Tuş | İşlev |
|---|---|
| Boşluk | Oynat / Duraklat |
| Delete / Backspace | Seçili öğeyi sil |
| Ctrl/Cmd + S | Kaydet |
| Ctrl/Cmd + D | Öğeyi çoğalt |
| Ctrl/Cmd + Z | Geri al |
| Ctrl/Cmd + Shift + Z (veya Ctrl + Y) | Yinele |
| Ctrl/Cmd + C / V | Öğeyi kopyala / yapıştır (sahneler arası) |
| Ok tuşları | Seçili öğeyi ittir (Shift = daha büyük adım) |
| + / − | Seçili öğeyi yeniden boyutlandır |
| Escape | Seçimi kaldır |

---

## 🎨 Kütüphaneler ve Renkler

- **Yerleşik kütüphane**: 112 renkli çizim (çevrimdışı çalışır).
- **Çevrimiçi kütüphane 🌐 (200.000+ ikon)**: **Iconify API** üzerinden 150+ açık kütüphanede anında
  arama; istek üzerine getirilir ve otomatik olarak el ile çizilebilir sanata dönüştürülür:
  - **🎨 Renkli** — emoji ve karakterler (fluent-emoji, twemoji, noto, openmoji, emojione…).
  - **✏️ Çizgi** — ikonlar (tabler, mdi, lucide, ph, solar…) beyaz tahta tarzı için.
  - Herhangi bir kelime yaz (kedi, doktor, araba, kalp…) veya hızlı gözatma kategorilerini kullan.
- **SVG yükleme**: yüklediğin her SVG dosyası çizilebilir, renklendirilebilir bir öğeye dönüştürülür
  (path/rect/circle/ellipse/line/polygon ve kalıtsal stilleri destekleyen yerleşik SVG ayrıştırıcı).
- **Genel renk anahtarı**: tek bir düğme **tüm şekilleri** "🎨 renkli" ile "✏️ renksiz" (beyaz tahta tarzı)
  arasında değiştirir; her öğe ayrı ayrı da değiştirilebilir.

---

## ✋ Çizim Eli

- **Web'den 13 gerçekçi çizim eli** (kaleme tutarak tahtaya doğru yazan bir el — gerçek bir yazma duruşu),
  farklı stiller ve ten renkleriyle, tek tıkla seçilir.
- **Özel renkli 4 vektör el**: **ten, kalem, kol ve manşet** renklerini özgürce seç.
- **🔎 El arama**: binlerce el ikonunda ara ve rengini seç.
- **Kendi elini yükle**: gerçek bir el görseli yükle, ardından çizim noktasıyla hizalamak için **kalem ucuna tıkla**.
- El boyutunu kontrol et — tümü projeyle birlikte kaydedilir.

---

## 🔤 Çift Yönlü Metin (Bidi)

- **Arapça metin sağdan sola**, **Latin metni soldan sağa** yazılır — yön otomatik algılanır ve el doğru
  yönde hareket eder.
- Cairo fontu çizimden önce önceden yüklenir; böylece Arapça harfler tuval üzerinde bitişik ve net görünür.
- El, bir kalem tutan, profesyonelce gölgelendirilmiş bir vektör çizimdir ve kalem ucu çizim noktasıyla tam olarak örtüşür.

---

## 🎬 Animasyon Türleri

- **El çizimi (draw)** — çizimler ve şekiller için: el, çizgileri kademeli çizer, ardından renkler belirir.
- **El yazısı (write)** — metinler için: gerçek yazmayı taklit eden, dil yönünde bir açığa çıkarma.
- **Silme / solma / patlama (wipe/fade/pop)** — görseller için.
- **Çıkış**: duraklamadan sonra kal veya sönümlen.

---

## 🛠️ Teknoloji Yığını

| Araç | Rolü |
|---|---|
| **Vanilla JavaScript (ES Modülleri)** | Tüm uygulama mantığı, çerçeve yok |
| **Vite** | Geliştirme sunucusu ve derleme |
| **HTML5 Canvas** | Çizim ve render motoru |
| **MediaRecorder + captureStream** | WebM video dışa aktarımı |
| **Iconify API** | Çevrimiçi ikon kütüphanesi |
| **Google Fonts (Cairo)** | Metinler için Arapça font |
| **Gemini / OpenAI / Claude / DeepSeek** | Yapay zeka senaryo üretimi |
| **StreamElements TTS** | Metinden konuşmaya seslendirme |

---

## 📁 Proje Yapısı

```
Penolune/
├── index.html              # Giriş noktası + UI yapısı
├── src/
│   ├── main.js             # Uygulama başlatma
│   ├── styles.css          # Tüm stiller
│   ├── engine/             # Motor (UI'den bağımsız)
│   │   ├── project.js      #   Proje (sahneler + ayarlar)
│   │   ├── scene.js        #   Sahne (öğe grubu)
│   │   ├── element.js      #   Öğe (çizim/metin/görsel)
│   │   ├── renderer.js     #   Canvas render + el
│   │   ├── player.js       #   Oynatma ve zaman çizelgesi
│   │   ├── paths.js        #   SVG yol ölçümü
│   │   ├── textPaths.js    #   Metinden yola (HarfBuzz)
│   │   ├── svgImport.js    #   Yüklenen SVG ayrıştırıcı
│   │   ├── exporter.js     #   WebM / PNG dışa aktarma
│   │   ├── audio.js        #   Ses yönetimi
│   │   ├── db.js           #   IndexedDB depolama yardımcısı
│   │   └── util.js         #   Yardımcılar
│   ├── ai/                 # Yapay Zeka Yönetmeni
│   │   ├── prompt.js       #   Sistem istemi ve şema
│   │   ├── providers.js    #   LLM API sağlayıcıları
│   │   ├── builder.js      #   Senaryo → Proje derleyici
│   │   └── layout.js       #   Sahne düzen motoru
│   ├── ui/                 # Kullanıcı arayüzü
│   │   ├── app.js          #   Ana koordinatör
│   │   ├── topbar.js       #   Üst çubuk (kaydet/dışa aktar)
│   │   ├── library.js      #   Kütüphane paneli
│   │   ├── timeline.js     #   Zaman çizelgesi
│   │   ├── transport.js    #   Oynatma kontrolleri
│   │   ├── properties.js   #   Özellikler paneli
│   │   ├── canvasView.js   #   Tahta etkileşimi
│   │   ├── aiPanel.js      #   Yapay Zeka Yönetmeni penceresi
│   │   ├── i18n.js         #   Uluslararasılaştırma (i18n)
│   │   └── components.js   #   Ortak UI bileşenleri
│   └── data/               # Statik veriler
│       ├── library.js      #   Yerleşik çizim kütüphanesi
│       ├── online.js       #   Iconify kütüphane yapılandırması
│       ├── hand.js         #   Çizim elleri
│       └── names.js        #   Öğe adları
├── Penolune.command        # Çift tıklamayla başlatıcı (macOS)
└── vite.config.js
```

---

## 📝 Teknik Notlar

- Dışa aktarma WebCodecs ile (`VideoEncoder`/`AudioEncoder`) **gerçek zamandan hızlı** kodlar — 5
  dakikalık bir video bir dakikanın altında biter ve ses, anlatım ve müzik senkron kalsın diye çevrimdışı
  mikslenir. WebCodecs yoksa gerçek zamanlı `MediaRecorder` kaydına (yalnızca WebM) döner; o durumda
  sekmeyi ön planda tut.
- Nöral seslendirme (Microsoft Edge, ücretsiz, anahtarsız) hem geliştirme sunucusu hem de bağımsız
  üretim sunucusu (`server/standalone.mjs`) tarafından sunulur; statik bir dağıtım `localStorage.tts_endpoint`
  ile herhangi birine yönlendirilebilir.
- Projeler **IndexedDB**'de otomatik kaydedilir (çoklu proje + düzenli yedekler) ve JSON olarak içe/dışa aktarılabilir.
- Editörün kendisi yükleme sonrası sunucu veya internet gerektirmez — gerçek el yazısı motoru (opentype.js + HarfBuzz + Cairo fontu) tamamen paketlenmiştir ve çevrimdışı çalışır. Yalnızca çevrimiçi ikon kütüphanesi ve AI Yönetmeni ağı kullanır (ayrıca arayüzün Cairo web fontu Google Fonts’tan gelir).

---

## 📄 Lisans

**Tescilli — © 2026 Mohamad Khoja. Tüm hakları saklıdır.** Bu depo yalnızca referans amacıyla yayınlanmıştır; kullanma, kopyalama, değiştirme, dağıtma veya barındırma izni verilmez. Bkz. [LICENSE](LICENSE). Üçüncü taraf bileşenleri kendi lisansları altındadır — bkz. [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
