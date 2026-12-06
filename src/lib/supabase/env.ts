// Public Supabase settings. Each variable is referenced literally so Next.js
// can inline it into the browser bundle.

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;

/**
 * Supabase now issues a "publishable" key (sb_publishable_...) in place of the
 * legacy anon key. Both work the same here; the anon name is kept as a
 * fallback so existing local setups keep working.
 */
export const SUPABASE_PUBLISHABLE_KEY = (process.env
  .NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!;
