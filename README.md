# Flags of the World

An interactive SVG world map where every country is filled with its flag.
Zoom with the mouse wheel, pinch or the buttons; drag to pan.

Built with [Vite](https://vite.dev), [D3](https://d3js.org) (`d3-geo`, `d3-zoom`),
[world-atlas](https://github.com/topojson/world-atlas) (Natural Earth borders) and
[flag-icons](https://github.com/lipis/flag-icons) (SVG flags).

## Development

```sh
npm install
npm run dev      # local dev server
npm run build    # static site in dist/
```

## Deployment

Every push to `main` is built and deployed to GitHub Pages by
`.github/workflows/deploy.yml`. In the repository settings, set
**Pages → Build and deployment → Source** to **GitHub Actions**.
