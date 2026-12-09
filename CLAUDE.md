# Greenspace Bus — working rules

A separate Greenspace product (see Greenspace Parking for the parking app). Same brand and workflow rules.

## Brand: everything new follows the app

Anything new we make — a page, screen, slide deck, document, letter, contract, poster, video, email or platform —
uses the Greenspace app's look. No other palettes, fonts or logo variants.

**Logo** (use exactly this SVG; on a green background use the inverted version: white square, green pin, white P):

```svg
<svg viewBox="0 0 36 36"><rect width="36" height="36" rx="10" fill="#0E9F5B"/><path d="M18 6.5c-5 0-9 3.8-9 8.7 0 6.3 9 14.3 9 14.3s9-8 9-14.3c0-4.9-4-8.7-9-8.7z" fill="#fff"/><path d="M15.4 20.6v-9h3.4a2.9 2.9 0 0 1 0 5.8h-3.4" fill="none" stroke="#0E9F5B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="27.5" cy="8.5" r="2.6" fill="#C8F5DD"/></svg>
```

**Wordmark:** "Green" in ink + "space" in brand green, Manrope 700, tight letter spacing (−0.02em). On green, "Green" white + "space" #C8F5DD.

**Fonts:** Manrope (700/800) for headings and numbers; Inter (400–700) for body text. Both are Google Fonts
(also available in Google Docs and Slides).

**Colours** (from `index.html` `:root`):

| Token | Hex | Use |
|---|---|---|
| ink | `#0B1A13` | text, dark surfaces |
| ink-2 | `#2A3A32` | secondary text |
| muted | `#64746C` | captions, labels |
| line | `#E2EAE5` | borders, dividers |
| surface | `#FFFFFF` | cards |
| surface-2 / bg | `#F2F7F4` / `#F4F8F5` | page background, soft panels |
| brand | `#0E9F5B` | primary buttons, accents, free spaces |
| brand-deep | `#077A44` | text on soft green, pressed states |
| brand-soft | `#E8F7EF` | soft green panels, pills |
| mint | `#3DDC97` | accent on dark backgrounds |

**Shapes and feel:** white rounded cards (radius 16–28px) with a 1px `#E2EAE5` border or a soft shadow, generous
white space, pill-shaped tags in brand-soft with brand-deep text, primary buttons in brand green with white text.
Light backgrounds by default; brand green reserved for cover/statement moments. Real app screenshots in a phone frame
beat illustrations. No stock gradients, dark "tech" themes or unrelated colours.

## Contact details for documents, letters and emails

Sign as **John Philip Miñao**, Founder, Greenspace · **+639 45 712 4990** · **philip@greenspaceparking.com** ·
greenspaceparking.com. Use these instead of placeholders.

## Workflow rules

- Design first: show mockups and get approval before building.
- Push to GitHub only when the user says "ship it"; bundle changes into one push (Netlify deploys cost credits).
  Say whether `supabase/schema.sql` needs to be run.
- Never put secrets (service_role key, database password, VAPID private key, webhook secret, device keys) in
  `config.js`, GitHub or chat.
