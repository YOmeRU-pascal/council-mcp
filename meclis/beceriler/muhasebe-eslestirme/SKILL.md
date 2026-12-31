---
name: muhasebe-eslestirme
description: Banka hareketlerini kayıtlarla yerel ve denetlenebilir biçimde eşleştirip istisnaları sınıflandır.
---

# Banka ödeme mutabakatı
1. Veriyi yalnız yerel ortamda işle. Gerekli olmayan alanları alma; ham kayıtları değiştirme, eşleşme sonucunu ayrı raporla. Gerçek mali veriyi örnek veya testte kullanma.
2. Tutarları kayan nokta değil tam sayı kuruş olarak sakla. Ondalık girdiyi doğrula; kuruştan fazla hassasiyeti reddet veya açıkça tanımlı yuvarlama kuralıyla incelemeye gönder.
3. Önce dönem, hesap, para birimi, yön ve tutarı kontrol et. Tarih farkını yalnız açıklanmış takas/işleme gecikmesi toleransında kabul et.
4. Tam tutar ve güçlü, benzersiz referans eşleşmesi “kesin” olabilir. Güçlü kısmi kanıt “olası”; çakışan, eksik veya çelişkili kanıt “belirsiz” olarak işaretlenir. Otomatik eşleştirme belirsizi kapatamaz.
5. Eksik ödeme: kaydı kısmi kapat, kalan bakiyeyi açık bırak. Fazla ödeme: yalnız ödenen tutarı ayır, fazlayı alacak/inceleme kalemi yap; kendiliğinden iade veya başka borca mahsup etme.
6. Aynı adlı kişileri adla birleştirme; benzersiz hesap/işlem referansı ve yetkili doğrulama ara. Açıklamasız havaleyi belirsiz bırak; tahminle kişiye ya da faturaya bağlama.
7. Bölünmüş ödemelerde birden çok banka hareketini tek borca bağlamak için toplamın kuruşu kuruşuna eşit olması, tarihlerin makul olması ve benzersiz kanıt bulunması gerekir. Her parçayı ayrı izlenebilir tut.
8. Mükerrer olasılığını aynı tutar, yön, yakın tarih ve referansla işaretle; kayıtları silme veya birleştirme. İki hareketin gerçekten ayrı olup olmadığını insan onaylasın.
9. Kesin eşleşme dahil kayıt bağlantısı, gerekçe, kaynak satır kimliği ve inceleyen bilgisi sakla. Olası/belirsiz, fazla ödeme, mükerrer ve düzeltmeler insan onayı gerektirir.
10. Kapanışta banka açılış bakiyesi + hareket toplamı = kapanış bakiyesi; defter toplamı, eşleşenler ve açıklanmış zamanlama farklarıyla ayrıca uzlaşmalı. Fark sıfır değilse mutabakatı tamamlandı sayma; farkı raporla.
11. Aidat gibi düzenli küçük ödemelerde, kişi ve dönem kanıtı borcu destekliyorsa ve küsurat farkı yazılı tolerans içindeyse eşleşmeyi “olası” olarak işaretle. Ödeme eksi borç farkını işaretiyle tam sayı kuruş olarak göster. Tolerans tanımlı değilse farkı incelemeye bırak.
12. Bir kişinin bir havaleyle birden çok ayı ödemesini ayrı bir toplu ödeme olarak değerlendir. Açık dönemleri ve her ayın borcunu listele, toplamı kuruş olarak hareketle karşılaştır ve dönem dağılımını açıklama veya benzersiz kanıtla doğrula. Birden fazla dağılım mümkünse belirsiz bırak. Her ayın payını ve ortak banka hareketi kimliğini kaydet, hareketi toplamda bir kez say.
13. OCR ile okunan dekontta tutarı ve işlem tarihini bir insan özgün dekont görüntüsünden gözle doğrular. Alanlardan biri okunamıyorsa veya ayrışıyorsa eşleşmeyi kesinleştirme.

Kaynaklar: https://www.jpmorgan.com/insights/treasury/treasury-and-payments-advisory/bank-reconciliation-how-to-reconcile-a-business-bank-account (banka/defter ayrımı, mükerrer ve kontrol); https://sao.wa.gov/sites/default/files/2026-03/2026%20Best%20Practices%20for%20Bank%20Reconciliations.pdf (kaynak kayıtları ve izlenebilir kontrol); https://www.dualentry.com/blog/bank-reconciliation (denge farkı tek başına hatasızlık kanıtı değildir).
