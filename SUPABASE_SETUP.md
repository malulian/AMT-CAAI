# Supabase Setup Guide - לוגבוק טכנאים

## 1. Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Note down your project URL and API keys from **Settings > API**

## 2. Run Database Migration

Go to **SQL Editor** in your Supabase dashboard and run the contents of:
```
supabase/migrations/001_initial_schema.sql
```

This creates all tables, RLS policies, triggers, and functions.

## 3. Create Storage Bucket

In Supabase dashboard, go to **Storage** and create a new bucket:
- **Name**: `uploads`
- **Public**: Yes (for signature images to be accessible)

Add a storage policy to allow authenticated users to upload:
```sql
CREATE POLICY "Users can upload signatures"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'uploads' AND auth.role() = 'authenticated');

CREATE POLICY "Public can read uploads"
ON storage.objects FOR SELECT
USING (bucket_id = 'uploads');
```

## 4. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Edit `.env`:
```
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
PORT=3001
```

**Important**: The `SUPABASE_SERVICE_ROLE_KEY` is for server-side only and should NEVER be exposed to the client.

## 5. Install Dependencies

```bash
npm install
cd client && npm install
cd ../server && npm install
```

## 6. Run Development

```bash
npm run dev
```

This starts both the frontend (port 5173) and backend (port 3001).

## 7. Deploy to Production

### Frontend (Static Site)
Build the frontend:
```bash
npm run build
```

Deploy `client/dist/` to any static hosting:
- Vercel
- Netlify
- Supabase Hosting
- Cloudflare Pages

### Backend (API Server)
Deploy the server to:
- Railway
- Render
- Fly.io
- Any Node.js hosting

Set these environment variables on your server hosting:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `PORT`
- `NODE_ENV=production`

## Architecture

```
┌─────────────┐     ┌──────────────┐     ┌─────────────────┐
│   Frontend   │────>│  Express API │────>│    Supabase      │
│  (React/Vite)│     │   (Server)   │     │  - Auth          │
│              │────>│              │     │  - PostgreSQL DB │
│              │     │  PDF/Word    │     │  - Storage       │
│              │────>│  Export      │     │                  │
│  Supabase.js │     └──────────────┘     └─────────────────┘
│  (Direct)    │──────────────────────────────────┘
└─────────────┘
```

- **Authentication**: Handled by Supabase Auth (frontend + server)
- **Database**: Supabase PostgreSQL with Row Level Security
- **File Storage**: Supabase Storage for signature images
- **Export**: Express server for PDF/Word generation
- **API Keys**: Managed in PostgreSQL, validated by server
