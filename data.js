// Kalori Takip — besin ve aktivite veritabanı
//
// Besin değerleri 100 g başınadır: [ad, kategori, kcal, protein(g), karbonhidrat(g), yağ(g), porsiyon adı, porsiyon gramı, etiketler]
// Kaynaklar: TÜRKOMP (Ulusal Gıda Kompozisyon Veri Tabanı), USDA FoodData Central ve
// Türkiye Beslenme Rehberi (TÜBER 2022) porsiyon ölçüleri. Değerler tarife göre değişebilen yaklaşık değerlerdir.
//
// Etiketler (öneri motoru için): P = ana protein, V = sebze/çorba/salata yanı, K = karbonhidrat,
// B = kahvaltıya uygun, S = ara öğüne uygun

const FOOD_ROWS = [
  // Kahvaltılık
  ['Yumurta (haşlanmış)', 'Kahvaltılık', 155, 13, 1.1, 11, '1 adet', 50, 'PB'],
  ['Yumurta (sahanda, yağlı)', 'Kahvaltılık', 196, 13.6, 0.8, 15, '1 adet', 46, 'PB'],
  ['Omlet (2 yumurtalı)', 'Kahvaltılık', 154, 11, 1.5, 12, '1 porsiyon', 120, 'PB'],
  ['Menemen', 'Kahvaltılık', 95, 5, 5, 6.5, '1 porsiyon', 200, 'PB'],
  ['Beyaz peynir (tam yağlı)', 'Kahvaltılık', 270, 17, 1.5, 22, '1 dilim', 30, 'PBS'],
  ['Beyaz peynir (az yağlı)', 'Kahvaltılık', 180, 20, 2, 10, '1 dilim', 30, 'PBS'],
  ['Kaşar peyniri', 'Kahvaltılık', 370, 26, 1.5, 29, '1 dilim', 20, 'PB'],
  ['Lor peyniri', 'Kahvaltılık', 100, 12, 3, 4.5, '2 yemek kaşığı', 40, 'PBS'],
  ['Siyah zeytin', 'Kahvaltılık', 200, 1.6, 6, 19, '1 adet', 4, 'B'],
  ['Yeşil zeytin', 'Kahvaltılık', 145, 1, 3.8, 15, '1 adet', 4, 'B'],
  ['Bal', 'Kahvaltılık', 304, 0.3, 82, 0, '1 tatlı kaşığı', 10, 'B'],
  ['Reçel', 'Kahvaltılık', 250, 0.4, 63, 0.1, '1 tatlı kaşığı', 15, 'B'],
  ['Tereyağı', 'Kahvaltılık', 717, 0.9, 0.1, 81, '1 tatlı kaşığı', 10, ''],
  ['Tahin', 'Kahvaltılık', 595, 17, 21, 54, '1 yemek kaşığı', 15, 'B'],
  ['Pekmez', 'Kahvaltılık', 290, 0, 74, 0, '1 yemek kaşığı', 20, 'B'],
  ['Sucuk', 'Kahvaltılık', 450, 22, 2, 40, '1 dilim', 10, ''],
  ['Yulaf ezmesi', 'Kahvaltılık', 389, 16.9, 66, 6.9, '3 yemek kaşığı', 30, 'BKS'],
  ['Simit', 'Hamur işi', 320, 10, 60, 5, '1 adet', 100, 'BK'],
  ['Poğaça', 'Hamur işi', 380, 8, 45, 18, '1 adet', 70, 'B'],
  ['Su böreği', 'Hamur işi', 250, 9, 25, 13, '1 porsiyon', 150, 'B'],
  ['Gözleme (peynirli)', 'Hamur işi', 240, 9, 30, 9, '1 adet', 200, 'B'],

  // Ekmek ve tahıllar
  ['Beyaz ekmek', 'Ekmek & Tahıl', 265, 9, 49, 3.2, '1 dilim', 30, 'K'],
  ['Tam buğday ekmeği', 'Ekmek & Tahıl', 247, 13, 41, 3.4, '1 dilim', 30, 'BK'],
  ['Çavdar ekmeği', 'Ekmek & Tahıl', 259, 8.5, 48, 3.3, '1 dilim', 30, 'BK'],
  ['Lavaş', 'Ekmek & Tahıl', 275, 9, 56, 1.2, '1 adet', 60, 'K'],
  ['Pirinç pilavı', 'Ekmek & Tahıl', 165, 3, 30, 3.8, '1 porsiyon', 150, 'K'],
  ['Bulgur pilavı', 'Ekmek & Tahıl', 140, 3.5, 25, 3, '1 porsiyon', 150, 'K'],
  ['Makarna (haşlanmış)', 'Ekmek & Tahıl', 158, 5.8, 31, 0.9, '1 porsiyon', 150, 'K'],
  ['Patates (haşlanmış)', 'Ekmek & Tahıl', 87, 1.9, 20, 0.1, '1 orta boy', 150, 'K'],
  ['Patates kızartması', 'Ekmek & Tahıl', 312, 3.4, 41, 15, '1 porsiyon', 120, ''],

  // Et, tavuk, balık
  ['Tavuk göğsü (ızgara)', 'Et & Tavuk & Balık', 165, 31, 0, 3.6, '1 porsiyon', 150, 'P'],
  ['Tavuk but (derisiz, fırın)', 'Et & Tavuk & Balık', 209, 26, 0, 10.9, '1 porsiyon', 150, 'P'],
  ['Izgara köfte', 'Et & Tavuk & Balık', 250, 18, 6, 17, '1 adet', 30, 'P'],
  ['Dana biftek (yağsız, ızgara)', 'Et & Tavuk & Balık', 220, 28, 0, 12, '1 porsiyon', 150, 'P'],
  ['Kıymalı sebze yemeği', 'Et & Tavuk & Balık', 110, 7, 6, 6.5, '1 porsiyon', 250, 'PV'],
  ['Somon (fırın)', 'Et & Tavuk & Balık', 206, 22, 0, 12, '1 porsiyon', 150, 'P'],
  ['Levrek / Çupra (ızgara)', 'Et & Tavuk & Balık', 125, 24, 0, 3, '1 porsiyon', 200, 'P'],
  ['Hamsi tava', 'Et & Tavuk & Balık', 250, 19, 8, 16, '1 porsiyon', 150, ''],
  ['Ton balığı (suda, süzülmüş)', 'Et & Tavuk & Balık', 116, 26, 0, 1, '1 kutu', 80, 'PS'],
  ['Tavuk sote', 'Et & Tavuk & Balık', 140, 18, 4, 6, '1 porsiyon', 200, 'P'],

  // Hazır / dışarıda
  ['Tavuk döner dürüm', 'Dışarıda / Fast food', 230, 13, 24, 9, '1 adet', 280, ''],
  ['Et döner (porsiyon)', 'Dışarıda / Fast food', 260, 20, 3, 19, '1 porsiyon', 150, ''],
  ['Lahmacun', 'Dışarıda / Fast food', 210, 9, 29, 6, '1 adet', 120, ''],
  ['Kıymalı pide', 'Dışarıda / Fast food', 250, 11, 30, 9, '1 adet', 300, ''],
  ['Hamburger', 'Dışarıda / Fast food', 260, 13, 26, 11, '1 adet', 220, ''],
  ['Pizza (karışık)', 'Dışarıda / Fast food', 270, 11, 32, 11, '1 dilim', 110, ''],
  ['Mantı (yoğurtlu)', 'Dışarıda / Fast food', 180, 8, 22, 7, '1 porsiyon', 250, ''],
  ['İskender', 'Dışarıda / Fast food', 230, 12, 12, 15, '1 porsiyon', 350, ''],

  // Çorbalar
  ['Mercimek çorbası', 'Çorba', 70, 3.5, 10, 1.8, '1 kase', 250, 'V'],
  ['Ezogelin çorbası', 'Çorba', 70, 3, 11, 1.8, '1 kase', 250, 'V'],
  ['Tavuk suyu çorba', 'Çorba', 45, 3, 4, 2, '1 kase', 250, 'V'],
  ['Domates çorbası', 'Çorba', 55, 1.5, 7, 2.5, '1 kase', 250, 'V'],
  ['Yayla çorbası', 'Çorba', 65, 2.8, 8, 2.5, '1 kase', 250, 'V'],

  // Baklagil ve sebze yemekleri
  ['Kuru fasulye', 'Baklagil & Sebze yemeği', 120, 6.5, 14, 4.5, '1 porsiyon', 250, 'P'],
  ['Nohut yemeği', 'Baklagil & Sebze yemeği', 130, 6.5, 16, 4.5, '1 porsiyon', 250, 'P'],
  ['Yeşil mercimek yemeği', 'Baklagil & Sebze yemeği', 110, 7, 15, 2.5, '1 porsiyon', 250, 'P'],
  ['Zeytinyağlı taze fasulye', 'Baklagil & Sebze yemeği', 75, 1.8, 7, 4.5, '1 porsiyon', 200, 'V'],
  ['Zeytinyağlı pırasa', 'Baklagil & Sebze yemeği', 80, 1.5, 9, 4.5, '1 porsiyon', 200, 'V'],
  ['Karnıyarık', 'Baklagil & Sebze yemeği', 130, 5, 8, 9, '1 porsiyon', 250, ''],
  ['İmam bayıldı', 'Baklagil & Sebze yemeği', 120, 1.5, 8, 9.5, '1 porsiyon', 200, 'V'],
  ['Zeytinyağlı yaprak sarma', 'Baklagil & Sebze yemeği', 180, 3, 25, 8, '1 adet', 25, ''],
  ['Ispanak yemeği', 'Baklagil & Sebze yemeği', 70, 3, 5, 4.5, '1 porsiyon', 200, 'V'],
  ['Fırın sebze', 'Baklagil & Sebze yemeği', 75, 1.8, 9, 3.8, '1 porsiyon', 200, 'V'],

  // Salata ve çiğ sebze
  ['Çoban salata (zeytinyağlı)', 'Salata & Sebze', 60, 1, 5, 4, '1 porsiyon', 200, 'VB'],
  ['Mevsim salata (yağsız)', 'Salata & Sebze', 20, 1.2, 3.5, 0.2, '1 porsiyon', 200, 'V'],
  ['Domates', 'Salata & Sebze', 18, 0.9, 3.9, 0.2, '1 orta boy', 120, 'VBS'],
  ['Salatalık', 'Salata & Sebze', 15, 0.7, 3.6, 0.1, '1 orta boy', 150, 'VBS'],
  ['Yeşil biber', 'Salata & Sebze', 20, 0.9, 4.6, 0.2, '1 adet', 30, 'VB'],
  ['Cacık', 'Salata & Sebze', 45, 2.5, 3.5, 2.3, '1 kase', 200, 'V'],
  ['Zeytinyağı', 'Salata & Sebze', 884, 0, 0, 100, '1 yemek kaşığı', 13, ''],

  // Süt ürünleri
  ['Yoğurt (tam yağlı)', 'Süt ürünleri', 61, 3.5, 4.7, 3.3, '1 kase', 200, 'VBS'],
  ['Yoğurt (az yağlı)', 'Süt ürünleri', 45, 4, 5, 1.5, '1 kase', 200, 'VBS'],
  ['Süzme yoğurt', 'Süt ürünleri', 97, 9, 4, 5, '1 kase', 150, 'PBS'],
  ['Süt (tam yağlı)', 'Süt ürünleri', 61, 3.2, 4.8, 3.3, '1 su bardağı', 200, 'BS'],
  ['Süt (yarım yağlı)', 'Süt ürünleri', 46, 3.3, 4.8, 1.5, '1 su bardağı', 200, 'BS'],
  ['Ayran', 'Süt ürünleri', 35, 1.7, 2.4, 1.9, '1 bardak', 200, 'VS'],
  ['Kefir', 'Süt ürünleri', 55, 3.3, 4, 3, '1 bardak', 200, 'BS'],

  // Meyveler
  ['Elma', 'Meyve', 52, 0.3, 14, 0.2, '1 orta boy', 180, 'BS'],
  ['Muz', 'Meyve', 89, 1.1, 23, 0.3, '1 orta boy', 120, 'BS'],
  ['Portakal', 'Meyve', 47, 0.9, 12, 0.1, '1 orta boy', 180, 'BS'],
  ['Mandalina', 'Meyve', 53, 0.8, 13, 0.3, '1 adet', 90, 'BS'],
  ['Armut', 'Meyve', 57, 0.4, 15, 0.1, '1 orta boy', 180, 'BS'],
  ['Çilek', 'Meyve', 32, 0.7, 7.7, 0.3, '1 kase', 150, 'BS'],
  ['Üzüm', 'Meyve', 69, 0.7, 18, 0.2, '1 kase', 150, 'S'],
  ['Karpuz', 'Meyve', 30, 0.6, 7.6, 0.2, '1 dilim', 300, 'S'],
  ['Kuru kayısı', 'Meyve', 241, 3.4, 63, 0.5, '1 adet', 8, 'S'],
  ['Hurma', 'Meyve', 282, 2.5, 75, 0.4, '1 adet', 8, 'S'],

  // Kuruyemiş
  ['Ceviz içi', 'Kuruyemiş', 654, 15, 14, 65, '1 avuç', 30, 'BS'],
  ['Fındık', 'Kuruyemiş', 628, 15, 17, 61, '1 avuç', 30, 'S'],
  ['Badem', 'Kuruyemiş', 579, 21, 22, 50, '1 avuç', 30, 'S'],
  ['Leblebi', 'Kuruyemiş', 370, 22, 58, 6, '1 avuç', 30, 'S'],
  ['Ay çekirdeği', 'Kuruyemiş', 584, 21, 20, 51, '1 avuç', 30, ''],

  // Tatlı ve atıştırmalık
  ['Baklava', 'Tatlı & Atıştırmalık', 430, 6, 50, 23, '1 dilim', 40, ''],
  ['Sütlaç', 'Tatlı & Atıştırmalık', 120, 3.5, 20, 3, '1 kase', 200, ''],
  ['Künefe', 'Tatlı & Atıştırmalık', 330, 7, 38, 17, '1 porsiyon', 150, ''],
  ['Sütlü çikolata', 'Tatlı & Atıştırmalık', 535, 7.7, 59, 30, '1 kare', 6, ''],
  ['Bitter çikolata (%70)', 'Tatlı & Atıştırmalık', 598, 7.8, 46, 43, '1 kare', 6, 'S'],
  ['Bisküvi', 'Tatlı & Atıştırmalık', 460, 7, 70, 17, '1 adet', 8, ''],
  ['Cips', 'Tatlı & Atıştırmalık', 536, 7, 53, 35, '1 küçük paket', 35, ''],
  ['Dondurma', 'Tatlı & Atıştırmalık', 207, 3.5, 24, 11, '1 top', 50, ''],

  // İçecekler
  ['Çay (şekersiz)', 'İçecek', 1, 0, 0.3, 0, '1 ince belli bardak', 100, ''],
  ['Türk kahvesi (şekersiz)', 'İçecek', 10, 0.2, 1.7, 0.1, '1 fincan', 65, ''],
  ['Filtre kahve (sade)', 'İçecek', 2, 0.1, 0, 0, '1 kupa', 250, ''],
  ['Latte (yarım yağlı süt)', 'İçecek', 45, 3, 4.5, 1.6, '1 orta boy', 350, ''],
  ['Küp şeker', 'İçecek', 400, 0, 100, 0, '1 adet', 4, ''],
  ['Kola', 'İçecek', 42, 0, 10.6, 0, '1 kutu', 330, ''],
  ['Portakal suyu', 'İçecek', 45, 0.7, 10.4, 0.2, '1 su bardağı', 200, ''],
];

const FOODS = FOOD_ROWS.map((r, i) => ({
  id: 'f' + i, name: r[0], cat: r[1], kcal: r[2], p: r[3], c: r[4], f: r[5],
  por: r[6], g: r[7], tags: r[8],
}));

// Aktiviteler — MET değerleri: Compendium of Physical Activities (Ainsworth vd., 2011 / 2024 güncellemesi)
const ACTIVITIES = [
  { id: 'w1', name: 'Yavaş yürüyüş (3,2 km/s)', met: 2.8, speed: 3.2, walk: true },
  { id: 'w2', name: 'Normal yürüyüş (4,0 km/s)', met: 3.0, speed: 4.0, walk: true },
  { id: 'w3', name: 'Orta tempolu yürüyüş (4,8 km/s)', met: 3.5, speed: 4.8, walk: true },
  { id: 'w4', name: 'Tempolu yürüyüş (5,6 km/s)', met: 4.3, speed: 5.6, walk: true },
  { id: 'w5', name: 'Hızlı yürüyüş (6,4 km/s)', met: 5.0, speed: 6.4, walk: true },
  { id: 'w6', name: 'Çok hızlı yürüyüş (7,2 km/s)', met: 7.0, speed: 7.2, walk: true },
  { id: 'w7', name: 'Yokuş yukarı yürüyüş (~4,5 km/s)', met: 5.3, speed: 4.5, walk: true },
  { id: 'r1', name: 'Koşu (8 km/s)', met: 8.3 },
  { id: 'r2', name: 'Koşu (9,7 km/s)', met: 9.8 },
  { id: 'b1', name: 'Bisiklet (orta, 16–19 km/s)', met: 6.8 },
  { id: 's1', name: 'Yüzme (orta tempo)', met: 5.8 },
  { id: 'g1', name: 'Ağırlık antrenmanı (orta)', met: 3.5 },
  { id: 'g2', name: 'Ağırlık antrenmanı (yoğun)', met: 6.0 },
  { id: 'y1', name: 'Yoga', met: 2.5 },
  { id: 'p1', name: 'Pilates', met: 3.0 },
  { id: 'm1', name: 'Merdiven çıkma (yavaş)', met: 4.0 },
  { id: 'h1', name: 'Ev işleri (genel)', met: 3.3 },
];
