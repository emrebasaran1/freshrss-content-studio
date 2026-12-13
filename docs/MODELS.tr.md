# İsteğe bağlı model ile haber inceleme

[English](MODELS.md) · Türkçe

1. Content Studio ayarlarında **Model ile haber inceleme** seçeneğini aç. Haberler’de **Başlıkları dışa aktar** düğmesi, görünümde yüklü en çok 60 başlığı ve kayıt kimliğini JSON olarak kaydeder. Kaynak bağlantıları, açıklamalar ve hesap ayarları bu dosyada yer almaz. Özel bir akışın başlığı da özel bilgi olabilir. Dosyayı paylaşmadan önce kontrol et.
2. [Terminal örneklerinden](MODELS.md#2-choose-a-model) birini kullan. ChatGPT veya Claude masaüstünde prompt komutunun oluşturduğu metni normal bir sohbete yapıştırıp yalnızca JSON çıktısını dosyaya kaydedebilirsin. Terminalde aynı metni Codex CLI veya Claude Code CLI’a verebilirsin. Python aracı, yerel Ollama’yı ve isteğe bağlı olarak OpenAI, Anthropic veya Gemini API’lerini de destekler. Verinin cihazında kalması gerekiyorsa yerelde çalışan bir Ollama modeli seç. Bulut API’sine gönderim için komutta ayrıca izin vermen gerekir.
3. Çıktıyı validate komutuyla kontrol et. Gizleme kararlarını gözden geçir ve FreshRSS’te **İnceleme JSON’unu içe aktar** düğmesini kullan. Model sonucu yalnızca görünümdeki grupları, konu etiketlerini ve gizlenen kartları etkiler. Öncelikli ifadeler gizleme kararından önce gelir. Sonuçları aynı menüden temizleyebilirsin.

Eklenti kendiliğinden hiçbir model çağırmaz. Anahtarlarını terminal ortamında sakla. Bunları FreshRSS ayarına, dışa aktarma dosyasına veya model istemine ekleme.
