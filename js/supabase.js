const SUPABASE_URL = "https://kubdgzbplyycqzbxinys.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt1YmRnemJwbHl5Y3F6YnhpbnlzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0ODE5ODYsImV4cCI6MjExMzA1Nzk4Nn0.R9FBGUdrJ2J1ybLKQCOOgrO0LpgNgQH231DJ1LpNjIc";

window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);
