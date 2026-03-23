# ✈️ AMT-CAAI — Technician Logbook / לוגבוק טכנאי מטוסים

A web application for aviation maintenance technicians (AMT) to manage and document their work records.

**Live App:** [caai-amt.netlify.app](https://caai-amt.netlify.app)

---

## Features

- 📋 **Work Records** — Create, edit, and manage maintenance records
- 🔍 **Search & Filter** — Search by client name, address, equipment, work type, and date range
- 🔃 **Column Sorting** — Click any column header to sort ascending/descending
- 🖨️ **Print / PDF Export** — Generate printable reports with:
  - Custom page size and orientation
  - Sort order selection
  - **Smart aircraft grouping** — groups related aircraft variants together (e.g. "Airtractor 802" and "Airtractor 802A" are placed in the same group)
- ✍️ **Digital Signatures** — Technician and client signature capture
- 👤 **Technician Profile** — License number, company name, and personal details
- 🔐 **Authentication** — Secure login via Supabase Auth

---

## Tech Stack

| Layer       | Technology                    |
|-------------|-------------------------------|
| Frontend    | React + Vite                  |
| Backend     | Supabase (Postgres + Auth)    |
| Edge Functions | Supabase Edge Functions (Deno) |
| Hosting     | Netlify                       |
| Styling     | Custom CSS (RTL / Hebrew)     |

---

## Getting Started

### Prerequisites

- Node.js 18+
- A [Supabase](https://supabase.com) project

### Setup

1. Clone the repo:
   ```bash
   git clone https://github.com/malulian/AMT-CAAI.git
   cd AMT-CAAI
   ```

2. Copy the example env file:
   ```bash
   cp client/.env.example client/.env
   ```

3. Fill in your Supabase credentials in `client/.env`:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key-here
   ```

4. Run the database migrations:
   ```bash
   # Via Supabase CLI or paste supabase/migrations/001_initial_schema.sql into the SQL editor
   ```

5. Install dependencies and start dev server:
   ```bash
   cd client
   npm install
   npm run dev
   ```

### Build for Production

```bash
cd client
npm install
npm run build
# Output is in client/dist/
```

---

## Deploying to Netlify

1. Build the project (see above)
2. Drag and drop the `client/dist/` folder into [Netlify Drop](https://app.netlify.com/drop)
3. Or connect the GitHub repo and set:
   - **Build command:** `cd client && npm install && npm run build`
   - **Publish directory:** `client/dist`
   - **Environment variables:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`

---

## Project Structure

```
AMT-CAAI/
├── client/                  # React frontend
│   ├── src/
│   │   ├── pages/           # App pages (Records, Export, Login, etc.)
│   │   ├── context/         # Auth context
│   │   └── utils/           # Supabase client
│   ├── index.html
│   └── vite.config.js
├── supabase/
│   ├── functions/           # Edge functions (API, PDF export)
│   └── migrations/          # SQL schema
└── README.md
```

---

## License

Private project. All rights reserved.
