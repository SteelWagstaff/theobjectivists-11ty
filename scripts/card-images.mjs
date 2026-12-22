// Make small WebP copies of the homepage card images referenced in style.css.
// Cards render at most ~325px wide, so 640px covers high-density screens.
// Run after changing a card image:  pnpm run card-images
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const css = 'src/assets/css/style.css';
const srcDir = 'src/assets/images';
const outDir = 'src/assets/images/cards';
fs.mkdirSync(outDir, { recursive: true });

// Matches `.ch-img-1 { background-image: url('../images/X.jpg') ... }`, on one line or several.
const rule =
  /(\.(?:ch|bk|sc|ma)-img-\d+ \{\s*background-image: url\(')\.\.\/images\/(?:cards\/)?([^')]+?)\.(?:jpe?g|png|webp)('\))/g;
let text = fs.readFileSync(css, 'utf8');
const jobs = [];
text = text.replace(rule, (_, pre, name, post) => {
  jobs.push(name);
  return `${pre}../images/cards/${name}.webp${post}`;
});

let before = 0,
  after = 0;
for (const name of [...new Set(jobs)]) {
  const src = ['jpg', 'jpeg', 'png']
    .map((e) => path.join(srcDir, `${name}.${e}`))
    .find(fs.existsSync);
  if (!src) {
    console.warn(`missing source for ${name}`);
    continue;
  }
  const out = path.join(outDir, `${name}.webp`);
  await sharp(src)
    .resize({ width: 640, height: 960, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 78 })
    .toFile(out);
  before += fs.statSync(src).size;
  after += fs.statSync(out).size;
}
fs.writeFileSync(css, text);
console.log(
  `${jobs.length} card images: ${Math.round(before / 1024)} KB -> ${Math.round(after / 1024)} KB`
);
