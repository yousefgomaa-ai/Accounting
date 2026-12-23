# Stickman Studio — فيديوهات ستيك مان وموشن جرافيك

بيطلّع فيديو رأسي 1080×1920، 60 فريم، من غير صوت، واسم القناة فوق.

## أسهل طريقة: الواجهة
```
node studio/cli.mjs serve        # http://localhost:4173/app.html
```
1. **ابدأ:** اختار قالب وغيّر الجمل، أو اكتب سيناريو بالكلام (عربي أو إنجليزي).
2. **المشاهد:** عدّل المكان والحركات والكلام والموشن جرافيك والأثاث والكاميرا. تقدر تسحب الشخصية على الصورة نفسها.
3. **المراجعة:** بتقولك لو جملة مش هتلحق تتقري، أو حد بيتكلم بره الكادر، أو الفيديو أطول من 30 ثانية.
4. **طلّع الفيديو:** من المتصفح مباشرة، أو رندر على الجهاز بجودة أعلى.

## السيناريو بالكلام
كل سطر بيحصل بعد اللي قبله، و`+` في أول السطر معناها "في نفس الوقت". فيه مثال كامل جاهز في تبويب "ابدأ".

## من كلود كود
| الأمر | بيعمل إيه |
|---|---|
| `/video <الفكرة>` | بيكتب القصة ويطلّع لقطات للمراجعة، ولما تقول "رندر" بيطلّع الفيديو |
| `/studio-catalog` | بيعرض كل الموجود بالصور |
| `/studio-add <حاجة جديدة>` | بيضيف مكان / شكل / حركة / حاجة في الإيد / موشن جرافيك |

## أوامر مباشرة
```
node studio/cli.mjs new                          # القوالب
node studio/cli.mjs new tips my_tips title="3 عادات"
node studio/cli.mjs script idea.txt my_video     # سيناريو -> قصة
node studio/cli.mjs check  studio/stories/my_video.json
node studio/cli.mjs stills studio/stories/my_video.json 1 4 8 12
node studio/cli.mjs render studio/stories/my_video.json
node studio/cli.mjs catalog                      # كل المتاح بالأسماء
node studio/cli.mjs gallery                      # كل المتاح بالصور
```
التفاصيل: `STORY_FORMAT.md` (شكل القصة)، `CLAUDE.md` (قواعد التشغيل)، `ROADMAP_AR.md` (اللي جاي).
