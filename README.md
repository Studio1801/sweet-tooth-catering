# The Sweet Tooth & Catering

Draft website for The Sweet Tooth & Catering, 376 Marcus Garvey Blvd, Brooklyn.

It is a static site with no build step. Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000
```

To deploy on Vercel, import this repo, choose the "Other" framework preset and leave the build command empty.

## Files

- `index.html`: the whole site. In the script at the bottom, edit `M` for menu items and prices, `B` for the menu headings and photos, `SIG` for starred signatures, `F` for the cheesecake photos and `H` for opening hours (minutes past midnight).
- `img/`: food photos
- The hero lettering is custom SVG inside `index.html`: one drawing for wide screens, one for phones. Changing its words means redrawing it.
- `fonts/`: Caprasimo and Libre Franklin, with their licenses
