import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const projectDir = process.cwd();
const sourceDir = path.resolve(projectDir, '..', 'Photos');
const outputDir = path.join(projectDir, 'public', 'images', 'artworks');
const geojsonPath = path.join(projectDir, 'public', 'data', 'artworks.geojson');

const geojson = JSON.parse(await fs.readFile(geojsonPath, 'utf8'));
const publicIds = new Set(
  geojson.features.map(feature => feature.properties.id)
);

async function getImages(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...await getImages(fullPath));
    } else if (/\.(jpg|jpeg|webp)$/i.test(entry.name)) {
      files.push(fullPath);
    }
  }

  return files;
}

const sourceFiles = await getImages(sourceDir);

const approvedFiles = sourceFiles.filter(file => {
  const id = path.parse(file).name;
  return publicIds.has(id) && !id.startsWith('BB-');
});

console.log(`Approved photographs to process: ${approvedFiles.length}`);

let processed = 0;
let skipped = 0;
let totalBytes = 0;

for (const file of approvedFiles) {
  const id = path.parse(file).name;
  const collection = id.split('-')[0];
  const destinationFolder = path.join(outputDir, collection);
  const destination = path.join(destinationFolder, `${id}.jpg`);

  await fs.mkdir(destinationFolder, { recursive: true });

  try {
    await fs.access(destination);
    skipped++;
    continue;
  } catch {
    // Destination does not exist; proceed.
  }

  await sharp(file)
    .rotate()
    .resize({
      width: 2000,
      height: 2000,
      fit: 'inside',
      withoutEnlargement: true
    })
    .jpeg({
      quality: 82,
      mozjpeg: true,
      progressive: true
    })
    .toFile(destination);

  const stats = await fs.stat(destination);
  totalBytes += stats.size;
  processed++;

  if (processed % 20 === 0) {
    console.log(`Processed ${processed}/${approvedFiles.length}`);
  }
}

console.log('\nPHOTO PROCESSING COMPLETE');
console.log(`Processed: ${processed}`);
console.log(`Already existed (skipped): ${skipped}`);
console.log(`New output size: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
