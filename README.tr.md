# FreshRSS için Content Studio

[English](README.md) · Türkçe

Haber, bülten ve blog oku, YouTube izle, podcast dinle. Her akış kendi FreshRSS hesabındaki bir kategoriye bağlanır. Göstergeler paneline takip etmek istediğin serileri ekleyebilirsin.

<p>
  <img src="docs/screenshots/news.png" width="68%" alt="News">
  <img src="docs/screenshots/podcasts-mobile.png" width="26%" alt="Podcasts">
</p>

Örnek haberler ve podcast ilerlemesi, sentetik FreshRSS demosundan.

## Hızlı kurulum

1. Projenin **GitHub → Releases → v1.0.0** sayfasından **content-studio-1.0.0.zip** dosyasını indir ve aç.
2. **xExtension-ContentStudio** klasörünü FreshRSS’in extensions dizinine kopyala. Eklentinin metadata.json dosyası bu klasörün içinde olmalı.
3. **Ayarlar → Eklentiler → Content Studio** üzerinden eklentiyi etkinleştir ve ayarlarını aç.
4. **Haberler**, **YouTube**, **Bültenler**, **Bloglar** ve **Podcastler** için ayrı ayrı mevcut kategori seç. Boş bıraktığın akışlar gizlenir. Podcast için özgün program RSS adreslerini bir FreshRSS kategorisine ekleyebilirsin.
5. Ayarları kaydet ve normal akış görünümünü yenile. Üstteki akış bağlantılarını ve görünüm seçeneklerini kullan.

Alternatif olarak **Code → Download ZIP** ile indirip yalnızca içteki **xExtension-ContentStudio** klasörünü kopyala. Güncellerken eklentiyi devre dışı bırak, klasörü tamamen değiştir ve yeniden etkinleştir. Kategori eşleştirmelerini kontrol et.

**☰ Kaynaklar** aboneliklerini açar. **◐** tema satırını gösterir veya gizler. **⚙ → Content Studio · Araçlar** üzerinden FreshRSS kontrollerine, konu filtresine ve etkinleştirdiysen model incelemesine ulaşabilirsin. Haberler şeridinde elle eklenen serilerin son değeri ve değişimi görünür. Uzak seriler seçildiğinde yüklenir.

Docker kurulumunda klasörü /var/www/FreshRSS/extensions/xExtension-ContentStudio yoluna bağlayabilir veya kendi kalıcı extensions dizinine kopyalayabilirsin. Aynı kategorilerde görünümü değiştiren diğer eklentileri kapat.

**FreshRSS 1.30.4** ile test edildi. PHP 8.1+ ve DOM, mbstring, cURL gerekir. Oynatma eşitlemesi, model sonucu içe aktarma, göstergeler ve isteğe bağlı tam metin için FreshRSS oturumu gerekir.

## Özellikler

- **Haberler:** Kapaklı kartlar, akış içinde okuma, konu seçimi, başlık süzme ve benzer haberleri gruplama. İstersen model çıktısıyla gruplamayı ve süzmeyi iyileştirebilirsin.
- **YouTube:** Kapatınca duran oynatıcı, yüklü öğelerde arama, izlendi filtresi ve kaldığın yerden devam etme.
- **Bültenler ve Bloglar:** Ayrı okuyucu paneli, isteğe bağlı tam metin ve kaynak bağlantıları.
- **Podcastler:** RSS ekinden oynatma, 5 ve 15 saniye ileri/geri, dinleme durumu ve kaldığın yerden devam etme.
- **Göstergeler:** Kendi tarih/değer serilerin ya da herkese açık HTTPS CSV/JSON kaynağından gelen seriler için grafik ve tablo.
- **Görünüm:** Minimalist, Brutalism, Luxury, Uygulamaya özel, Blue Face ve iOS. Her temada Gündüz, Gece ve Dark modları bulunur.

Aynı FreshRSS hesabıyla açılan cihazlarda oynatma konumu eşitlenir. Eşitlemeyi ayarlardan kapatabilir ve **Oynatma geçmişi** düğmesinden kayıtları temizleyebilirsin. Ses ve video, özgün kaynağından oynatılır.

## İsteğe bağlı ayarlar

**Göstergeler:** Ayarlardaki JSON alanına [örnekteki](README.md#indicators) gibi tarih/değer satırları koy. Bir HTTPS kaynak kullanacaksan url ve format alanlarını gir. CSV başlığı date,value olmalı. JSON, aynı alanları içeren bir dizi veya points alanı içeren bir nesne olabilir. Özel erişim anahtarı gerektiren kaynağı eklentiye girme. Veriyi önceden hazırlayıp tarih/değer olarak ekleyebilirsin.

**Model ile haber inceleme:** Ayarı aç, Haberler’den bir başlık grubu dışa aktar ve dosyayı paylaşmadan önce incele. Modelin döndürdüğü JSON’u içe aktarınca gruplar, konu etiketleri ve gizlenecek başlıklar uygulanır. Eklenti kendiliğinden bir model çağırmaz. [Türkçe model kurulumu](docs/MODELS.tr.md)

**Linkding ve tam metin:** Linkding’e kaydetmek için kendi yeni yer imi adresini ayarlara yaz. Tam metin için izin verdiğin genel HTTPS kaynak ve yönlendirme alan adlarını tek tek ekle. Metin alınamazsa RSS özeti kullanılabilir.

Eklentiyi devre dışı bırakınca standart FreshRSS görünümü geri gelir. Kayıtlı konumları ve model sınıflandırmalarını temizlemek için kendi temizleme düğmelerini kullan. [Güvenlik ve veri akışı](SECURITY.md) · [Lisans](LICENSE)
