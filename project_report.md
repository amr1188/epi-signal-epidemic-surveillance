# تقرير مشروع Epi-Signal (EPIDEMIC-X)
## نظام مراقبة وتحليل وتنبؤ الأوبئة

---

## 1. نظرة عامة على المشروع

**Epi-Signal** هو نظام ذكي لمراقبة وتحليل الأوبئة والتنبؤ بها في الوقت الفعلي. يقوم النظام بجمع البيانات من مصادر عالمية موثوقة (منظمة الصحة العالمية WHO و Kaggle)، ثم يحللها باستخدام نماذج وبائية علمية مبنية على أبحاث منشورة في مجلات محكّمة (Lancet, NEJM, BMJ)، ويعرض النتائج على لوحة تحكم تفاعلية.

### ماذا يفعل النظام؟
- **يجمع بيانات حقيقية** من WHO و Kaggle تلقائياً
- **يحلل الأوبئة** باستخدام معادلات وبائية (R₀, CFR, Growth Rate)
- **يتنبأ بالمستقبل** — يتوقع عدد الحالات خلال 30 يوم
- **يصنّف المخاطر** من 0 إلى 100 لكل وباء
- **يعرض كل شيء** على داشبورد تفاعلي مع خريطة عالمية

---

## 2. التقنيات المستخدمة (Technology Stack)

### الواجهة الأمامية (Frontend)
| التقنية | الاستخدام |
|---|---|
| **React 18** + **TypeScript** | بناء واجهة المستخدم التفاعلية |
| **Vite** | أداة البناء السريعة (Development Server) |
| **Chart.js** | رسم الرسوم البيانية (Trends, Velocity, Breakdown) |
| **Leaflet.js** | خريطة العالم التفاعلية |
| **Framer Motion** | الحركات والانيميشن |
| **TanStack React Query** | إدارة جلب البيانات والتخزين المؤقت |
| **Lucide Icons** | الأيقونات |

### الواجهة الخلفية (Backend)
| التقنية | الاستخدام |
|---|---|
| **Python 3.12** | لغة البرمجة الأساسية |
| **FastAPI** | إطار عمل الـ REST API |
| **SQLAlchemy** | ORM للتعامل مع قاعدة البيانات |
| **SQLite** | قاعدة البيانات (خفيفة ولا تحتاج خادم) |
| **Pandas** | معالجة البيانات من CSV |
| **Uvicorn** | خادم ASGI لتشغيل FastAPI |

### مصادر البيانات
| المصدر | النوع | الرابط |
|---|---|---|
| **WHO DON** | أخبار تفشي الأمراض (JSON feed) | `who.int/api/hubs/diseaseoutbreaknews` |
| **WHO GHO** | مؤشرات صحية (OData API) | `ghoapi.azureedge.net/api/{INDICATOR}` |
| **Kaggle/GitHub** | بيانات COVID-19 التاريخية (CSV) | `github.com/datasets/covid-19` |

---

## 3. بنية المشروع (Project Structure)

```
epi-signal/
├── backend/                    ← الخادم (Python)
│   ├── main.py                 ← نقاط الـ API + تشغيل الخادم
│   ├── models.py               ← جداول قاعدة البيانات
│   ├── database.py             ← إعداد SQLite
│   ├── init_db.py              ← تهيئة الجداول
│   ├── analysis/
│   │   ├── epimath.py          ← ★ المعادلات الوبائية (R₀, CFR, التنبؤ)
│   │   └── test_epimath.py     ← اختبارات الوحدات
│   └── ingestion/
│       ├── who_client.py       ← جلب البيانات من WHO
│       └── kaggle_client.py    ← جلب البيانات من Kaggle
├── src/                        ← الواجهة الأمامية (React)
│   ├── App.tsx                 ← نقطة الدخول
│   ├── pages/Index.tsx         ← صفحة الداشبورد الرئيسية
│   ├── services/api.ts         ← دوال الاتصال بالـ API
│   ├── hooks/useEpiData.ts     ← React Hooks لجلب البيانات
│   └── components/dashboard/   ← مكونات الداشبورد
│       ├── DashboardSidebar    ← القائمة الجانبية
│       ├── StatsOverview       ← إحصائيات عامة
│       ├── WorldMap            ← خريطة العالم
│       ├── TrendChart          ← رسم الاتجاهات
│       ├── VelocityChart       ← توزيع الأمراض حسب الدول
│       ├── DiseaseBreakdown    ← توزيع الأمراض (دائري)
│       ├── RiskCards           ← بطاقات التحذير
│       ├── OutbreakTable       ← جدول الأوبئة التفصيلي
│       ├── OutbreakAnalysis    ← ★ تحليل الأوبئة والمنهجية
│       ├── ForecastTicker      ← شريط التنبؤات
│       └── DataPipeline        ← حالة خط البيانات
└── start.sh                    ← سكريبت تشغيل المشروع
```

---

## 4. كيف يعمل النظام — خطوة بخطوة

### المرحلة 1: جمع البيانات (Data Ingestion)

```mermaid
graph LR
    A[WHO DON API] --> D[Backend Python]
    B[WHO GHO API] --> D
    C[Kaggle CSV] --> D
    D --> E[(SQLite Database)]
```

1. يتصل الخادم بـ **WHO Disease Outbreak News** ويجلب آخر أخبار تفشي الأمراض
2. يتصل بـ **WHO GHO API** ويجلب مؤشرات الكوليرا، الحصبة، السل، الملاريا وغيرها
3. يحمّل بيانات **COVID-19** من GitHub (بديل لـ Kaggle)
4. يحلل كل سجل ويحسب المعادلات الوبائية
5. يخزّن النتائج في قاعدة بيانات SQLite

### المرحلة 2: التحليل الوبائي (Epidemiological Analysis)

هنا يأتي الجزء العلمي — ملف [epimath.py](file:///home/amr/Desktop/epi-signal/backend/analysis/epimath.py) يحتوي المعادلات:

#### أ) معدل الوفيات (CFR - Case Fatality Rate)
```
CFR = (عدد الوفيات ÷ عدد الحالات) × 100
```
مثال: إذا كان هناك 1000 حالة و 50 وفاة → CFR = 5%

#### ب) رقم التكاثر الأساسي (R₀ - Basic Reproduction Number)
- **R₀** = عدد الأشخاص الذين يصيبهم شخص واحد مصاب في مجتمع كله معرّض للعدوى
- النظام يستخدم **قيم R₀ المرجعية من WHO** للأمراض المعروفة:

| المرض | R₀ (المدى) | R₀ (النموذجي) | المصدر |
|---|---|---|---|
| COVID-19 | 2.0 – 8.0 | 5.7 | WHO |
| Measles (الحصبة) | 12.0 – 18.0 | 15.0 | WHO |
| Cholera (الكوليرا) | 1.4 – 2.8 | 1.8 | WHO |
| Ebola (إيبولا) | 1.5 – 2.5 | 1.8 | WHO |
| Malaria (الملاريا) | 1.0 – 100.0 | 1.5 | WHO |
| Tuberculosis (السل) | 0.26 – 4.3 | 1.0 | WHO |
| Dengue (حمى الضنك) | 1.1 – 4.0 | 2.5 | WHO |

- إذا كان المرض **معروفاً** → يستخدم قيمة WHO ويعدّلها حسب معدل النمو الحالي
- إذا كان المرض **غير معروف** → يستخدم معادلة: `R₀ ≈ 1.0 + (معدل_النمو × 0.02)`

#### ج) التنبؤ بالحالات خلال 30 يوم
```
المعامل_الأسبوعي = 1 + (معدل_النمو ÷ 100)
المعامل_اليومي = المعامل_الأسبوعي ^ (1/7)
الحالات_المتوقعة = الحالات_الحالية × المعامل_اليومي ^ 30
```

#### د) تصنيف الاتجاه (Trend)
| الشرط | التصنيف |
|---|---|
| معدل النمو > 5% | **صاعد (Rising)** ↑ |
| معدل النمو < -5% | **هابط (Declining)** ↓ |
| بين -5% و 5% | **مستقر (Stable)** → |
| بدون بيانات نمو + R₀ > 3 | **صاعد** (المرض شديد العدوى) |
| COVID-19 بدون نمو | **هابط** (مرحلة ما بعد الوباء) |

#### هـ) درجة المخاطرة (Risk Score 0-100)
تُحسب من 3 مكونات:

| المكوّن | الحد الأقصى | المعادلة |
|---|---|---|
| **حجم الحالات** | 45 نقطة | `log₁₀(الحالات) × 6` (لوغاريتمي لتقليل التحيز) |
| **تأثير الوفيات (CFR)** | 35 نقطة | `CFR × 3.5` |
| **سرعة النمو** | 20 نقطة | `معدل_النمو × 0.4` |

| المجموع | المستوى |
|---|---|
| ≥ 55 | 🔴 **حرج (Critical)** |
| ≥ 35 | 🟠 **عالي (High)** |
| ≥ 18 | 🟡 **متوسط (Moderate)** |
| < 18 | 🟢 **منخفض (Low)** |

### المرحلة 3: عرض البيانات (Dashboard)

يعرض الداشبورد النتائج عبر 7 أقسام (تابز):

---

## 5. شرح صفحات الداشبورد

### 5.1 لوحة القيادة (Dashboard - Command Center)

![لوحة القيادة الرئيسية](/home/amr/.gemini/antigravity/brain/a0704040-c799-4768-868c-60659e1bea78/dashboard_tab_1774293157151.png)

**ماذا تعرض؟**
- **الإحصائيات العامة**: إجمالي الحالات المتتبعة، الوفيات، المتعافين، عدد الأوبئة النشطة، الدول المتأثرة
- **خريطة مصغرة**: توزيع الأوبئة جغرافياً بألوان حسب مستوى الخطورة
- **بطاقات التحذير (Critical Risk Alerts)**: أخطر الأوبئة مع درجة المخاطرة و R₀
- **شريط التنبؤات (Forecast Ticker)**: شريط متحرك يعرض توقعات أعلى الأوبئة خطورة

---

### 5.2 الخريطة العالمية (Global Map)

![الخريطة العالمية](/home/amr/.gemini/antigravity/brain/a0704040-c799-4768-868c-60659e1bea78/map_tab_1774293171211.png)

**ماذا تعرض؟**
- خريطة تفاعلية (Leaflet.js) تعرض كل الأوبئة المتتبعة كنقاط على الخريطة
- حجم النقطة يعتمد على عدد الحالات
- لون النقطة يعتمد على مستوى الخطورة (أحمر = حرج، برتقالي = عالي، أصفر = متوسط، أخضر = منخفض)
- **عند الضغط على أي نقطة** تظهر نافذة تفصيلية تحتوي: اسم المرض، البلد، عدد الحالات والوفيات، CFR، R₀، اتجاه المرض (صاعد/مستقر/هابط)، وتوقع 30 يوم

---

### 5.3 التحليلات (Analytics)

![صفحة التحليلات](/home/amr/.gemini/antigravity/brain/a0704040-c799-4768-868c-60659e1bea78/analytics_tab_1774293188774.png)

**ماذا تعرض؟**
- **رسم الاتجاهات (Global Infection Trends)**: خط بياني يعرض تطور الحالات والوفيات والمتعافين خلال آخر 7 أشهر
- **توزيع الأمراض حسب الدول**: رسم أعمدة يوضح أكثر الأمراض انتشاراً وأكثر الدول تأثراً
- **تفكيك الأمراض (Disease Breakdown)**: رسم دائري (Doughnut Chart) يوضح نسبة كل مرض من إجمالي الحالات

---

### 5.4 سجل الأوبئة (Outbreaks)

![سجل الأوبئة](/home/amr/.gemini/antigravity/brain/a0704040-c799-4768-868c-60659e1bea78/outbreaks_tab_1774293204160.png)

**ماذا تعرض؟**
- جدول تفصيلي لجميع الأوبئة المتتبعة
- الأعمدة: المرض، البلد، الحالات، الوفيات، CFR، التوقع (30 يوم)، R₀، درجة المخاطرة، المصدر
- قابل للفرز حسب أي عمود
- يمكن تصفية حسب المصدر (WHO فقط أو Kaggle فقط)

---

### 5.5 تحليل الأوبئة (Outbreak Analysis) ⭐

![تحليل الأوبئة - المنهجية](/home/amr/.gemini/antigravity/brain/a0704040-c799-4768-868c-60659e1bea78/analysis_tab_1774293220745.png)

![تحليل الأوبئة - التفاصيل](/home/amr/.gemini/antigravity/brain/a0704040-c799-4768-868c-60659e1bea78/analysis_tab_2_1774293235285.png)

**هذه أهم صفحة في المشروع** — تشرح كيف يعمل التنبؤ:

**قسم المنهجية (Epi-Signal Prediction Methodology):**
- يشرح 4 مكونات: تقدير R₀، التوقعات 30 يوم، حساب المخاطرة، تصنيف الاتجاه
- يعرض مصادر البيانات: WHO DON, WHO GHO, Johns Hopkins, مراجع WHO R₀

**بطاقات الأمراض (قابلة للتوسيع):**
لكل مرض تعرض:
- **R₀ مع مرجع WHO** — مثلاً: R₀ = 1.5 (WHO: 1.0–100.0) للملاريا
- **توقع 30 يوم** — الحالات المتوقعة مع الزيادة المتوقعة
- **CFR** — معدل الوفيات
- **تفكيك درجة المخاطرة** — 3 أشرطة تقدم توضح كيف تم حسابها:
  - Case Scale: 45/45 نقطة (شريط أحمر)
  - CFR Impact: 0.8/35 نقطة (شريط برتقالي)
  - Growth Velocity: 0/20 نقطة (شريط أصفر)
- **تحليل الاتجاه** — لماذا صنّف كـ "مستقر" أو "صاعد" مع الشرح
- **المنهجية خطوة بخطوة** — أرقام مرتبة تشرح كل خطوة في التنبؤ
- **أكثر الدول تأثراً** — قائمة بأعلى 5 دول مع أرقامها

---

### 5.6 محرك المخاطر (Risk Engine)

![محرك المخاطر](/home/amr/.gemini/antigravity/brain/a0704040-c799-4768-868c-60659e1bea78/risk_tab_1774293252173.png)

**ماذا تعرض؟**
- قائمة بجميع الأوبئة مرتبة حسب درجة المخاطرة
- كل بطاقة تعرض: المرض، البلد، عدد الحالات والوفيات، CFR، R₀، مستوى الاتجاه
- ملونة حسب مستوى الخطورة (أحمر للحرج، برتقالي للعالي)

---

### 5.7 خط البيانات (Data Pipeline)

![خط البيانات](/home/amr/.gemini/antigravity/brain/a0704040-c799-4768-868c-60659e1bea78/pipeline_tab_1774293269498.png)

**ماذا تعرض؟**
- **مصادر البيانات الثلاثة** مع روابطها:
  - WHO Disease Outbreak News (REST API JSON)
  - WHO Global Health Observatory (OData API)
  - Kaggle COVID-19 Global Data (CSV من GitHub)
- **سجل عمليات الجلب** — كل عملية جلب بيانات مع: عدد السجلات، المدة، الوقت
- **إحصائيات خط البيانات**: إجمالي السجلات، نسبة النجاح، عدد العمليات
- **زر Re-run Pipeline** — لإعادة جلب البيانات يدوياً

---

## 6. واجهة الـ API (REST API Endpoints)

| المسار | الطريقة | الوصف |
|---|---|---|
| `/api/outbreaks` | GET | جميع الأوبئة (مع تصفية اختيارية) |
| `/api/stats` | GET | إحصائيات عامة |
| `/api/trends` | GET | بيانات الاتجاهات الشهرية |
| `/api/disease-distribution` | GET | توزيع الحالات حسب المرض |
| `/api/velocity` | GET | توزيع الأمراض حسب الدول |
| `/api/forecast` | GET | تنبؤات أعلى 10 أوبئة خطورة |
| `/api/outbreak-analysis` | GET | ★ تحليل تفصيلي مع المنهجية لكل مرض |
| `/api/pipeline` | GET | حالة خط البيانات |
| `/api/run-pipeline` | POST | إعادة تشغيل جلب البيانات |

---

## 7. كيف تشغّل المشروع

### المتطلبات
- Python 3.10+
- Node.js 18+
- npm

### خطوات التشغيل
```bash
# 1. افتح الطرفية في مجلد المشروع
cd epi-signal

# 2. شغّل المشروع (يشغّل الباك إند والفرونت إند معاً)
./start.sh

# 3. افتح المتصفح
# Frontend: http://localhost:8080
# Backend API: http://localhost:8000
```

### ماذا يفعل [start.sh](file:///home/amr/Desktop/epi-signal/start.sh)؟
1. ينشئ بيئة Python افتراضية (venv) إن لم توجد
2. يثبّت المكتبات المطلوبة (`pip install -r requirements.txt`)
3. يثبّت مكتبات Node.js (`npm install`)
4. يُهيّئ قاعدة البيانات
5. يجلب البيانات من WHO و Kaggle (أول مرة فقط)
6. يشغّل Backend (FastAPI على بورت 8000) و Frontend (Vite على بورت 8080)

---

## 8. مخطط تدفق البيانات

```mermaid
graph TD
    subgraph "مصادر البيانات"
        WHO_DON["WHO Disease Outbreak News"]
        WHO_GHO["WHO GHO API"]
        KAGGLE["Kaggle/GitHub CSV"]
    end

    subgraph "Backend (Python)"
        INGEST["Data Ingestion<br/>who_client.py + kaggle_client.py"]
        EPIMATH["Epi-Math Engine<br/>epimath.py"]
        DB[(SQLite Database)]
        API["FastAPI REST API<br/>main.py"]
    end

    subgraph "Frontend (React)"
        HOOKS["React Query Hooks<br/>useEpiData.ts"]
        COMPONENTS["Dashboard Components<br/>Charts, Maps, Tables"]
        UI["User Interface<br/>Dashboard"]
    end

    WHO_DON --> INGEST
    WHO_GHO --> INGEST
    KAGGLE --> INGEST
    INGEST --> EPIMATH
    EPIMATH --> DB
    DB --> API
    API --> HOOKS
    HOOKS --> COMPONENTS
    COMPONENTS --> UI
```

---

## 9. قاعدة البيانات (Database Schema)

### جدول Outbreak (الأوبئة)
| العمود | النوع | الوصف |
|---|---|---|
| id | Integer | المفتاح الأساسي |
| disease | String | اسم المرض |
| country | String | البلد |
| region | String | المنطقة |
| iso_code | String | رمز البلد |
| lat, lng | Float | الإحداثيات |
| cases | Integer | عدد الحالات |
| deaths | Integer | عدد الوفيات |
| recovered | Integer | عدد المتعافين |
| cfr | Float | معدل الوفيات |
| r0_estimate | Float | تقدير R₀ |
| predicted_cases_30d | Integer | التوقع خلال 30 يوم |
| trend_status | String | الاتجاه (rising/stable/declining) |
| risk_score | Float | درجة المخاطرة (0-100) |
| risk_level | String | مستوى الخطورة |
| growth_rate | Float | معدل النمو الأسبوعي |
| source | String | المصدر (who/kaggle) |
| report_date | Date | تاريخ التقرير |

### جدول TrendRecord (سجلات الاتجاه)
| العمود | النوع | الوصف |
|---|---|---|
| date_label | String | الشهر والسنة |
| cases | Integer | إجمالي الحالات |
| deaths | Integer | إجمالي الوفيات |
| recovered | Integer | إجمالي المتعافين |

### جدول IngestionLog (سجل عمليات الجلب)
| العمود | النوع | الوصف |
|---|---|---|
| source | String | المصدر (who/kaggle) |
| step_name | String | اسم العملية |
| status | String | الحالة (running/complete/failed) |
| records_processed | Integer | عدد السجلات |
| duration_seconds | Float | مدة العملية |

---

## 10. الاختبارات (Testing)

المشروع يحتوي 25 اختبار وحدة في [test_epimath.py](file:///home/amr/Desktop/epi-signal/backend/analysis/test_epimath.py):

| الاختبار | ماذا يفحص |
|---|---|
| [TestWHOR0Reference](file:///home/amr/Desktop/epi-signal/backend/analysis/test_epimath.py#25-50) | صحة قيم R₀ المرجعية (المدى والقيمة النموذجية) |
| [TestLookupR0](file:///home/amr/Desktop/epi-signal/backend/analysis/test_epimath.py#52-74) | البحث عن R₀ بالاسم الدقيق والجزئي |
| [TestEstimateR0Proxy](file:///home/amr/Desktop/epi-signal/backend/analysis/test_epimath.py#76-100) | تقدير R₀ لأمراض معروفة وغير معروفة |
| [TestProjections](file:///home/amr/Desktop/epi-signal/backend/analysis/test_epimath.py#102-118) | صحة التوقعات (COVID-19 يتوقع نمو، مرض بدون CFR يبقى ثابت) |
| [TestDetermineTrend](file:///home/amr/Desktop/epi-signal/backend/analysis/test_epimath.py#120-140) | تصنيف الاتجاه (صاعد/مستقر/هابط) |
| [TestRiskScoring](file:///home/amr/Desktop/epi-signal/backend/analysis/test_epimath.py#142-162) | حساب درجة المخاطرة ومعدل الوفيات |

**تشغيل الاختبارات:**
```bash
cd backend
source venv/bin/activate
python -m pytest analysis/test_epimath.py -v
# النتيجة: 25 passed ✅
```

---

## 11. ملخص — لماذا هذا المشروع مميز؟

1. **بيانات حقيقية** — ليس بيانات وهمية، يجلب من WHO مباشرة
2. **تحليل علمي** — يستخدم R₀ و CFR المعتمدة من WHO مع مراجع محكّمة
3. **شفافية كاملة** — صفحة "Outbreak Analysis" تشرح كيف تم كل حساب
4. **تنبؤ مبرر** — كل تنبؤ مصحوب بشرح المعادلة والمصدر
5. **تفاعلي بالكامل** — خريطة + رسوم بيانية + جداول + بطاقات
6. **مفتوح المصدر** — يعمل محلياً بأمر واحد ([./start.sh](file:///home/amr/Desktop/epi-signal/start.sh))
7. **25 اختبار ناجح** — التحليلات الوبائية مثبتة بالاختبارات

---

> **ملاحظة**: تم بناء هذا المشروع باستخدام أفضل الممارسات في هندسة البرمجيات مع فصل كامل بين الطبقات (Frontend ↔ API ↔ Analysis ↔ Database) مما يسهل الصيانة والتوسعة.
