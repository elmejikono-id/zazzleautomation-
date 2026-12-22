# Supabase setup

This application uses the existing Supabase project. Its region is Ireland; that is acceptable, and a new project is not required.

1. Open SQL Editor in the Supabase dashboard.
2. Run the SQL in `migrations/202612220001_initial_schema.sql`.
3. In Project Settings → API, copy the Project URL and Publishable key.
4. In Vercel → Project → Settings → Environment Variables, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
5. Apply the variables to Production, Preview, and Development as needed, then redeploy.

The `design-files` Storage bucket is private. User files are stored under a folder named with the authenticated user's UUID.

Never put the Supabase service-role key in a browser variable or commit it to Git.
