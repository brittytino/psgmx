# Landing page

The public page about the project. Plain HTML, CSS and JavaScript: nothing to
install or build. It is separate from the app, which every college runs itself.

```bash
npx serve apps/landing
```

On [Vercel](https://vercel.com/new), import the repository, set **Root Directory** to
`apps/landing`, choose **Other** as the framework and leave the build command empty.
Later pushes to the main branch update it.

- `index.html` holds the texts, `script.js` the hill, the questions and the preview.
- `shots/` are pictures of the real app with invented names. Take new ones when it
  looks different.
- Some apps show the preview picture of a shared link only with a full address: once you
  know yours, write it in front of `/share.jpg` in `index.html`.
