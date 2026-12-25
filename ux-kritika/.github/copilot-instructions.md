# UX kritika

- React i Vite, JavaScript bez TypeScript-a. Običan CSS sa promenljivama, bez CSS biblioteka.
- Podaci, prijava i slike idu preko Supabase-a (@supabase/supabase-js). Nemamo sopstveni server.
- Rutiranje: HashRouter iz react-router-dom, jer se sajt objavljuje na GitHub Pages.
- U kodu sme da postoji samo Supabase publishable ključ (sb_publishable_...). Nikada ne koristi secret ni service_role ključ.
- Dizajn je izvor istine za izgled. Vrednosti boja i razmaka uzmi iz Figme.
- Pravi samo ono što je traženo. Bez novih biblioteka ako nisu navedene u zadatku.
- Komentari u kodu su kratki i na srpskom.