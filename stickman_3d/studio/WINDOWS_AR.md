# تشغيل Stickman Studio على Windows

المشروع على الفرع `claude/determined-wozniak-ks6o9o` في مستودع `yousefgomaa-ai/Accounting`. لازم تنزّله على جهازك الأول.

```bat
:: 1) نزّل المشروع (مرة واحدة)  — محتاج Git و Node.js 20+
git clone https://github.com/yousefgomaa-ai/Accounting.git
cd Accounting
git checkout claude/determined-wozniak-ks6o9o

:: 2) الواجهة
cd stickman_3d\studio
node cli.mjs serve
:: افتح http://localhost:4173/app.html
```

للمعاينة والتعديل والحفظ مفيش حاجة تانية مطلوبة. **للرندر** (زر "رندر الفيديو") محتاج مرة واحدة:
```bat
npm install
npx playwright install chromium
winget install Gyan.FFmpeg
```
بعد تثبيت ffmpeg اقفل الـ Command Prompt وافتحه من جديد. اللقطات المصغّرة (contact sheet) محتاجة Python وPillow (`pip install pillow`) وهي اختيارية.

لتحديث النسخة بعد أي تعديل جديد: `git pull`.
