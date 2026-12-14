import { geoNaturalEarth1, geoPath, geoGraticule10 } from 'd3-geo';
import { select } from 'd3-selection';
import { zoom, zoomIdentity } from 'd3-zoom';
import 'd3-transition';
import { feature } from 'topojson-client';
import world from 'world-atlas/countries-50m.json';
import isoCodes from 'i18n-iso-countries/codes.json';

// URL of every flag SVG, keyed by lower-case ISO 3166-1 alpha-2 code.
const flagModules = import.meta.glob('../node_modules/flag-icons/flags/4x3/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});
const flagUrls = {};
for (const [file, url] of Object.entries(flagModules)) {
  flagUrls[file.split("/").pop().replace(".svg", "")] = url;
}

// ISO numeric -> alpha-2, plus the few shapes that have no ISO numeric id.
const numericToAlpha2 = Object.fromEntries(isoCodes.map(([a2, , num]) => [num, a2.toLowerCase()]));
const nameToAlpha2 = { Kosovo: 'xk', 'N. Cyprus': 'cy', Somaliland: 'so', 'Indian Ocean Ter.': 'au' };

const WIDTH = 1000;
const HEIGHT = 500;
const FLAG_RATIO = 4 / 3;

const projection = geoNaturalEarth1().fitExtent([[10, 10], [WIDTH - 10, HEIGHT - 10]], { type: 'Sphere' });
const path = geoPath(projection);

const svg = select('#map').attr('viewBox', `0 0 ${WIDTH} ${HEIGHT}`);
const defs = svg.append('defs');
const root = svg.append('g');

root.append('path').attr('class', 'sphere').attr('d', path({ type: 'Sphere' }));
root.append('path').attr('class', 'graticule').attr('d', path(geoGraticule10()));

const tooltip = document.getElementById('tooltip');

/**
 * Split a country into groups of polygons that lie close together, so that
 * far-away territories (Alaska, French Guiana, ...) get their own flag instead
 * of stretching one flag across half the globe.
 */
function clusterPolygons(geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  const parts = polygons
    .map((coordinates) => {
      const polygon = { type: 'Polygon', coordinates };
      const [[x0, y0], [x1, y1]] = path.bounds(polygon);
      return { coordinates, x0, y0, x1, y1, area: path.area(polygon) };
    })
    .filter((p) => Number.isFinite(p.x0))
    .sort((a, b) => b.area - a.area);

  const clusters = [];
  for (const p of parts) {
    const cx = (p.x0 + p.x1) / 2;
    const cy = (p.y0 + p.y1) / 2;
    const home = clusters.find((c) => {
      const mx = Math.max((c.x1 - c.x0) * 0.4, 8);
      const my = Math.max((c.y1 - c.y0) * 0.4, 8);
      return cx >= c.x0 - mx && cx <= c.x1 + mx && cy >= c.y0 - my && cy <= c.y1 + my;
    });
    if (home) {
      home.coordinates.push(p.coordinates);
      home.x0 = Math.min(home.x0, p.x0);
      home.y0 = Math.min(home.y0, p.y0);
      home.x1 = Math.max(home.x1, p.x1);
      home.y1 = Math.max(home.y1, p.y1);
    } else {
      clusters.push({ ...p, coordinates: [p.coordinates] });
    }
  }
  return clusters;
}

const countries = feature(world, world.objects.countries).features;
let clipId = 0;

for (const country of countries) {
  const name = country.properties.name;
  const code = numericToAlpha2[country.id] ?? nameToAlpha2[name];
  const flag = flagUrls[code];
  const d = path(country);
  if (!d) continue;

  const g = root.append('g').attr('class', 'country').attr('data-name', name);

  if (flag) {
    for (const c of clusterPolygons(country.geometry)) {
      const id = `clip-${clipId++}`;
      defs
        .append('clipPath')
        .attr('id', id)
        .append('path')
        .attr('d', path({ type: 'MultiPolygon', coordinates: c.coordinates }));

      // Cover the cluster's bounding box with the flag, keeping its aspect ratio.
      const w = c.x1 - c.x0;
      const h = c.y1 - c.y0;
      const fw = Math.max(w, h * FLAG_RATIO);
      const fh = fw / FLAG_RATIO;
      g.append('image')
        .attr('href', flag)
        .attr('x', c.x0 - (fw - w) / 2)
        .attr('y', c.y0 - (fh - h) / 2)
        .attr('width', fw)
        .attr('height', fh)
        .attr('preserveAspectRatio', 'none')
        .attr('clip-path', `url(#${id})`);
    }
  } else {
    g.append('path').attr('class', 'fallback').attr('d', d);
  }

  g.append('path').attr('class', 'border').attr('d', d);
}

// Tooltip with the country name.
svg
  .on('pointermove', (event) => {
    const name = event.target.closest?.('.country')?.dataset.name;
    if (name && event.pointerType !== 'touch') {
      tooltip.textContent = name;
      tooltip.style.left = `${event.clientX}px`;
      tooltip.style.top = `${event.clientY}px`;
      tooltip.hidden = false;
    } else {
      tooltip.hidden = true;
    }
  })
  .on('pointerleave', () => (tooltip.hidden = true));

// Zoom, drag and pinch.
const zoomBehavior = zoom()
  .scaleExtent([1, 60])
  .translateExtent([[-WIDTH * 0.25, -HEIGHT * 0.25], [WIDTH * 1.25, HEIGHT * 1.25]])
  .on('zoom', (event) => root.attr('transform', event.transform));

svg.call(zoomBehavior);

select('#zoom-in').on('click', () => svg.transition().duration(250).call(zoomBehavior.scaleBy, 2));
select('#zoom-out').on('click', () => svg.transition().duration(250).call(zoomBehavior.scaleBy, 0.5));
select('#zoom-reset').on('click', () => svg.transition().duration(400).call(zoomBehavior.transform, zoomIdentity));
