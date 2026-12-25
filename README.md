# The Sweet Tooth & Catering

Draft website for The Sweet Tooth & Catering, 376 Marcus Garvey Blvd, Brooklyn.

It is a static site with no build step. Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000
```

To deploy on Vercel, import this repo, choose the "Other" framework preset and leave the build command empty.

## Files

- `index.html`: the whole site. Edit the `M` array for menu items and prices, `F` for the flavor picker, and `H` for opening hours (minutes past midnight). All three are in the script at the bottom.
- `img/`: food photos
- `fonts/`: Archivo, Barlow and Old Standard TT, with their licenses
