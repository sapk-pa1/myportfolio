# Portfolio

The website at [pawansapkotasharma.com.np](https://www.pawansapkotasharma.com.np): one page of prose, in the first person. Plain HTML, CSS and JavaScript with no build step.

```
public/
  index.html          every word on the site
  404.html
  assets/site.css
  assets/site.js      folding phrases, the wind, machine view
  assets/tesseract.js the turning shape behind the page
  assets/tokens.json  where sabda cuts each run of text (generated)
scripts/tokens.py     writes tokens.json
```

## Run it

```sh
python3 -m http.server 4173 --directory public
```

## Change the words

Edit `public/index.html`. To let a phrase open inside its sentence, put the phrase in `.f` and the longer answer right after it in `.more`.

Then regenerate the tokens, or the new text stays unpainted in machine view:

```sh
python3 scripts/tokens.py path/to/independent-matched-128k.pyz
```

## Keep it this way

- It is a person talking, not a product: no cards, panels, banners or slogans.
- Blue pen is what a person wrote or can press. Highlighter is what a machine read. There are no other colours.
- Everything can be read without JavaScript. The tesseract starts still for visitors who ask their device for less motion, and anyone can stop it from the page. Keep that control: moving backgrounds need one ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide)).
- Nothing loads from other servers. The typefaces are subsets of [Newsreader](https://github.com/google/fonts/tree/main/ofl/newsreader) and [Kalam](https://github.com/google/fonts/tree/main/ofl/kalam). Kalam holds only the letters in पवन and a few more, so new handwriting needs a new subset.
