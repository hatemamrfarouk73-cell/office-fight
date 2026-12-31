# حرب المكتب

لعبة 3D جماعية في مكتب مصري: احدف أدوات المكتب على زمايلك واتفادى اللي جاي عليك.

**العب:** https://hatemamrfarouk73-cell.github.io/office-fight/

**النسخة التانية، Office War:** https://hatemamrfarouk73-cell.github.io/office-fight/v2/ (عداد قتلات، شاشة بالعرض، شرب مياه للعلاج، وضع العفريت)

النسختين منفصلتين، وكل واحدة ليها غرفها. النسخة الأصلية زي ما كانت في `src/` و `docs/index.html` (commit `cfa1a9c`).

- كل لينك فيه كود غرفة بعد علامة `#`. أي حد يفتح نفس اللينك بيدخل نفس الغرفة، من غير حساب.
- `src/` الكود، `./build.sh` بيجمّعه في `docs/` (الموقع المنشور).
- `v2/src/` كود النسخة التانية، `cd v2 && ./build.sh` بيجمّعها في `docs/v2/` وبتستخدم نفس الصور والموديلات من `docs/assets`.
- للتجربة على جهازك: `cd docs && python3 -m http.server` وافتح `http://localhost:8000/v2/`.
- صفحة الأرقام (كام واحد لعب): `docs/v2/stats.html`، والعدّاد نفسه في `v2/src/public-count.js`.
- الاتصال مباشر بين الأجهزة (WebRTC)، ولو مش متاح بيعدّي مشفّر من خلال وسطاء MQTT عامين.
- الشخصيات والحركات من Microsoft Rocketbox (MIT)، ومكتبات three.js و MQTT.js (MIT).
