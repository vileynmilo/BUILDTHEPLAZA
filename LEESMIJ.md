# Bouw het plein – online zetten

De map `site/` is de volledige website. De galerij wordt bewaard in een gratis Supabase-database.
Bezoekers hebben geen account nodig: elk toestel krijgt automatisch een anonieme id en kan één paviljoen bewaren (opnieuw bewaren vervangt het vorige).

## 1. Database aanmaken (Supabase, ± 10 min)
1. Maak een gratis account op supabase.com en klik **New project**. Kies als regio **Frankfurt (eu-central-1)** of een andere EU-regio.
2. Ga naar **SQL Editor → New query**, plak de inhoud van `setup.sql` en klik **Run**.
3. Ga naar **Authentication → Sign In / Providers** en zet **Allow anonymous sign-ins** aan.
4. Ga naar **Authentication → Rate Limits** en zet de limiet voor anonieme aanmeldingen hoger (standaard 30 per uur per IP-adres; op een tentoonstelling zitten veel mensen op dezelfde wifi). 500 is een veilige waarde.
5. Ga naar **Project Settings → API** (of **API Keys**) en kopieer de **Project URL** en de **anon / publishable key**.

## 2. Sleutels invullen
Open `site/config.js` in een teksteditor en vervang `https://JOUW-PROJECT.supabase.co` en `JOUW-PUBLIEKE-SLEUTEL` door je eigen gegevens. Bewaren.
(Deze sleutel mag publiek zijn; de regels in `setup.sql` zorgen dat iedereen enkel zijn eigen ontwerp kan aanpassen.)

## 3. Website online zetten (GitHub Pages, gratis)
1. Maak een account op github.com en klik **New repository**, bv. `bouw-het-plein`, zichtbaarheid **Public**.
2. Klik **uploading an existing file** en sleep de **inhoud** van de map `site/` erin (index.html, config.js, galerij.js, plein.png, relief2.png en de map modellen). **Commit changes.**
3. Ga naar **Settings → Pages**, kies bij *Branch* `main` en map `/ (root)`, klik **Save**.
4. Na 1–2 minuten staat de site op `https://JOUWNAAM.github.io/bouw-het-plein/`.

Alternatief: sleep de map `site/` naar app.netlify.com/drop (account nodig om de site te houden).

## 4. QR-code
Stuur het adres door, dan maak ik er een QR-code van om af te drukken.

## Beheer
- **Ontwerp verwijderen** (bv. ongepaste naam): Supabase → **Table Editor → paviljoenen**, rij aanvinken → Delete.
- **Meest gekozen blokken**: de query onderaan `setup.sql` in de SQL Editor, of gewoon de galerij op de site.
- **Gratis plan**: Supabase pauzeert een gratis project na 7 dagen weinig activiteit. Zet het dan terug aan via het dashboard (**Resume project**); de gegevens blijven bewaard.
