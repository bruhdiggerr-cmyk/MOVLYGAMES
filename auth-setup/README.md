# Non-Local Accounts Setup

Movlygames supports real email + password accounts that anyone can sign in to from any device using **Supabase** (recommended, free tier) or **Firebase Authentication**.

## Option 1: Supabase (Recommended)

1. Create a free project at [supabase.com](https://supabase.com).
2. In **Authentication -> Providers -> Email**, make sure Email sign-in is enabled.
   - Optional: disable **Confirm email** under **Authentication -> Providers -> Email** if you want instant sign-in right after creating an account.
3. Open **SQL Editor** in Supabase and run `auth-setup/supabase-schema.sql` to create the `profiles` table and security policies.
4. Go to **Project Settings -> API** and copy your **Project URL** and **anon public key**.
5. Open `js/modules/auth.js` and paste them into `AUTH_CONFIG`:
   ```js
   const AUTH_CONFIG = {
     provider: 'supabase',
     supabaseUrl: 'https://YOUR_PROJECT_ID.supabase.co',
     supabaseAnonKey: 'YOUR_SUPABASE_ANON_KEY',
     firebaseApiKey: ''
   };
   ```

## Option 2: Firebase Authentication

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com).
2. Enable **Authentication -> Sign-in method -> Email/Password**.
3. Copy your **Web API Key** from **Project Settings -> General**.
4. In `js/modules/auth.js`, set `provider: 'firebase'` and paste your `firebaseApiKey`.
