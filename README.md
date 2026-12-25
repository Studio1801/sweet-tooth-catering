# The Sweet Tooth & Catering

Website and website editor for the Bed-Stuy bakery at 376 Marcus Garvey Blvd, Brooklyn.

- `/` is the site.
- `/dashboard` is the editor: home page, videos, menu, our story, events, catering orders, reviews, hours and contact details, with a live preview.
- `/order-status?code=…` is a client's private catering order page. `EXAMPLE` is a sample.

## Run it

```
npm install
npm run dev        # http://localhost:4173, content saved in .st-data
```

`public/seed.js` holds the starting content. `public/render.js` draws the pages, `public/sign.js` draws the painted lettering, and `api/index.js` serves the editor.

## Demo mode and going live

On Vercel the editor starts in **demo mode**: no sign-in, and publishing only changes the browser you're using. Nobody else sees those changes.

To publish for everyone, connect a Vercel Blob store to the project, add these environment variables and redeploy:

| Name | Value |
| --- | --- |
| `SITE_STORAGE` | `blob` |
| `OWNER_PASSWORD` | the password for the editor (required for live publishing) |
| `SESSION_SECRET` | optional, any long random text |
| `GOOGLE_PLACES_API_KEY` | optional, shows live Google reviews in the editor |

## Before launch

Remove the `noindex` tag in `public/shell.html` and the "Design draft" line in `public/render.js`, and check prices, hours and photo permissions with the owner.

Fonts: Caprasimo, Libre Franklin and DM Sans, all under the SIL Open Font License (see `public/fonts`).
