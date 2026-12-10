# 🚀 Deployment Guide - Clinic Management System (Dentora)

**Free hosting: Vercel (Frontend) + Render (Backend) + Supabase (Database)**

---

## 📋 Prerequisites

- GitHub account (repo must be pushed to GitHub)
- Supabase account (free)
- Render account (free)
- Vercel account (free)

---

## 🗄️ Step 1: Create Supabase Database (PostgreSQL)

1. Go to **[supabase.com](https://supabase.com)** → Sign up/Login
2. Click **"New Project"**
   - Organization: اختر أو أنشئ واحدة
   - Project name: `clinic-db` (أو أي اسم)
   - Database password: **احفظه!** (محتاجه في `DATABASE_URL`)
   - Region: اختر الأقرب لمصر/الشرق الأوسط (Frankfurt أو London)
3. انتظر المشروع يخلص إنشاء (2-3 دقايق)
4. اذهب إلى **Settings → Database** → انسخ **Connection string (URI)**
   ```
   postgresql://postgres:[YOUR-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres
   ```
   - استبدل `[YOUR-PASSWORD]` بالباسورد اللي اخترته
   - **هذا هو `DATABASE_URL`**

---

## 🖥️ Step 2: Deploy Backend on Render

1. Go to **[render.com](https://render.com)** → Sign up/Login with GitHub
2. Click **"New +"** → **"Web Service"**
3. Connect GitHub → اختر repository: `clinic-management-system`
4. Configure:
   - **Name**: `clinic-backend`
   - **Root Directory**: `backend`
   - **Runtime**: `Node`
   - **Build Command**: `npm install && npx prisma generate && npx prisma migrate deploy`
   - **Start Command**: `node src/index.js`
   - **Plan**: `Free`
5. **Environment Variables** (اضغط "Add Environment Variable" لكل واحدة):
   ```
   DATABASE_URL = postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres
   JWT_SECRET = (اضغط "Generate Value" → يولد 64 char عشوائي)
   FRONTEND_URL = https://YOUR-FRONTEND.vercel.app  (هتحطه بعد ما تعمل الفرونت)
   NODE_ENV = production
   ```
6. Click **"Create Web Service"**
7. انتظر الـ deploy يخلص (5-10 دقايق). أول مرة هيعمل `prisma migrate deploy` على Supabase.
8. لما يخلص، انسخ **URL الباكند** (زي: `https://clinic-backend.onrender.com`)

---

## 🌐 Step 3: Deploy Frontend on Vercel

1. Go to **[vercel.com](https://vercel.com)** → Sign up/Login with GitHub
2. Click **"Add New..."** → **"Project"**
3. Import GitHub repository: `clinic-management-system`
4. Configure:
   - **Framework Preset**: `Vite` (يت détecté تلقائي)
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build` (افتراضي)
   - **Output Directory**: `dist` (افتراضي)
5. **Environment Variables**:
   ```
   VITE_API_URL = https://YOUR-BACKEND.onrender.com/api
   ```
   (حط الـ URL اللي نسخته من Render + `/api` في الآخر)
6. Click **"Deploy"**
7. انتظر الـ deploy (2-3 دقايق)
8. انسخ **URL الفرونت** (زي: `https://clinic-frontend.vercel.app`)

---

## 🔗 Step 4: Link Everything Together

### 4.1 تحديث `FRONTEND_URL` في Render
1. ادخل على Render → `clinic-backend` → **Environment**
2. حدث `FRONTEND_URL` = `https://YOUR-FRONTEND.vercel.app`
3. اضغط **Save Changes** → هيعمل إعادة deploy تلقائي

### 4.2 اختبار الموقع
1. افتح `https://YOUR-FRONTEND.vercel.app`
2. سجل دخول:
   - Email: `admin@clinic.com`
   - Password: `admin123`
3. تأكد إن كل حاجة تشتغل: Dashboard، Patients، Visits، إلخ

---

## ⚠️ Important Notes

### Free Tier Limits
| Service | Limit |
|---------|-------|
| **Vercel** | 100 GB bandwidth/مجاني للأبد |
| **Render** | 750 ساعة/شهر (ينام بعد 15 دقيقة خمول) |
| **Supabase** | 500 MB PostgreSQL، 2 GB bandwidth |

### First Load Delay
- Backend على Render المجاني **ينام بعد 15 دقيقة خمول**
- أول طلب بعد النوم ياخد **30-60 ثانية** يصحى
- بعد كده سريع تاني

### Database Migrations
- أول deploy على Render: `prisma migrate deploy` يتعمل تلقائي
- أي تغيير في `schema.prisma` مستقبلاً:
  1. `npx prisma migrate dev` محليًا
  2. Commit & Push
  3. Render يعمل deploy تلقائي مع `prisma migrate deploy`

---

## 🔧 Local Development (بعد النشر)

### Backend
```bash
cd backend
cp .env.example .env
# حدث DATABASE_URL بالـ Supabase المحلي أو ابقى على SQLite للتطوير
npm install
npx prisma generate
npm run dev
```

### Frontend
```bash
cd frontend
cp .env.example .env.local
# حدث VITE_API_URL = http://localhost:3000/api
npm install
npm run dev
```

---

## 📞 Support

لو واجهت مشكلة:
1. Check Render logs → `clinic-backend` → Logs
2. Check Vercel logs → Project → Deployments → View Logs
3. Check Supabase → Logs → Database logs

---

**تم إعداد هذا الدليل لنظام Dentora - عيادة الأسنان**  
**مطور بواسطة: Eng Youssef Ayman**