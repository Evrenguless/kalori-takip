# 🥗 Kalori Takip

Tarayıcıda çalışan, mobil uyumlu kalori, aktivite ve kilo takip uygulaması. Kurulum ya da sunucu gerektirmez; veriler yalnızca kullanıcının kendi tarayıcısında (localStorage) saklanır.

## Özellikler

- **Kişisel hesaplamalar:** Bazal metabolizma (Mifflin-St Jeor, Harris-Benedict), günlük toplam harcama (TDEE), VKİ, sağlıklı kilo aralığı, tahmini yağ oranı, protein / karbonhidrat / yağ ve su ihtiyacı
- **Öğün başına anlık kalori:** Her öğünün altına ne yediğini yaz; kalori yazarken hesaplanır, Enter ile eklenir. Ses ve fotoğrafla ekleme de var.
- **Yürüyüş ve aktivite:** Süre ya da adım sayısından MET değerleriyle net yakılan kalori
- **Sonuçlar:** Günlük kalori açığı, bu hızla 1 hafta / 1 ay sonra tahmini kilo, hedefe yüzde kaç yaklaşıldığı ve tahmini varış tarihi, grafikler ve geçmiş
- **Su ve kilo takibi**, yedekleme / geri yükleme, koyu tema, ana ekrana eklenebilir (PWA)

## Yapay zekâ (isteğe bağlı)

Daha isabetli kalori tahmini ve fotoğraftan tanıma için [Groq](https://console.groq.com/keys) üzerinden ücretsiz bir API anahtarı alıp uygulamadaki **Ayarlar** sayfasına girin. Anahtar yalnızca sizin tarayıcınızda saklanır ve sadece `api.groq.com` adresine gönderilir. Anahtar girilmezse uygulama yerleşik besin veritabanıyla çalışır.

## Yerelde çalıştırma

```bash
python3 -m http.server 5173
```

Ardından tarayıcıda `http://localhost:5173` adresini açın.

## Kaynaklar

BMR: Mifflin-St Jeor (1990), revize Harris-Benedict (1984) · Vücut yağı: Deurenberg (1991) · VKİ: Dünya Sağlık Örgütü · MET değerleri: Compendium of Physical Activities · Besin değerleri: TÜRKOMP, USDA FoodData Central, TÜBER 2022.

> Bilgilendirme amaçlıdır, tıbbi tavsiye değildir.
