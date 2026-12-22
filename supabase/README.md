# Supabase setup

1. Create a Supabase project in the Singapore region.
2. Open SQL Editor in the Supabase dashboard.
3. Run the SQL in `migrations/202612220001_initial_schema.sql`.
4. In Project Settings → API, copy the Project URL and anon/public key.
5. Add them to Vercel Environment Variables and local `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

The `design-files` Storage bucket is private. User files are stored under a folder named with the authenticated user's UUID.

Never put the Supabase service-role key in a browser variable or commit it to Git.
