<img src="docs/icon.png" width="96" alt="شعار حاسبة العدادات">

# حاسبة العدادات

تطبيق أندرويد يقسم فاتورة الكهرباء المشتركة على الشقق حسب قراءة عداد كل شقة. يشتغل بدون نت، وبدون إعلانات، وبياناتك محفوظة في جوالك.

## التحميل

ملف التثبيت الجاهز: [release/hasibat-aladadat-2.1.apk](release/hasibat-aladadat-2.1.apk) (أندرويد 10 فما فوق)

<img src="docs/screens/1_home.png" width="200" alt="الرئيسية"> <img src="docs/screens/3_bill.png" width="200" alt="تفاصيل فاتورة"> <img src="docs/screens/2_compare.png" width="200" alt="مقارنة الشهور"> <img src="docs/screens/4_receipt.png" width="200" alt="إيصال كصورة">

الأسماء والأرقام في الصور تجريبية.

## المميزات

- متابعة مين دفع ومين باقي عليه، مع مجموع المتأخرات.
- رسالة واتساب لكل شقة بمبلغها، أو للفاتورة كاملة.
- إيصال كصورة، وتقرير PDF لكل فاتورة أو للسنة.
- مقارنة الشهور وتنبيه إذا زاد استهلاك شقة 25% أو أكثر.
- صورة للعداد مع كل قراءة.
- تذكير شهري بموعد القراءة.
- قفل بالبصمة أو رمز الجوال.
- نسخة احتياطية بملف JSON.

## التحديث

ثبّت الملف الجديد فوق القديم بدون حذفه، وتبقى الفواتير والإعدادات.

## البناء من المصدر

المتطلبات: JDK 17 أو أحدث، وAndroid SDK (platform 35).

```bash
echo "sdk.dir=/path/to/android-sdk" > local.properties
./gradlew assembleRelease
```

بدون مفتاح توقيع يطلع الملف غير موقّع. للتوقيع: حط مفتاحك في `app/release.jks`، وانسخ `keystore.properties.example` إلى `keystore.properties` واملأ القيم. لا ترفع المفتاح ولا كلمة مروره.

## الخطوط

Alexandria وIBM Plex Sans Arabic برخصة SIL OFL، ونصها في `app/src/main/assets/fonts/LICENSE.txt`.
