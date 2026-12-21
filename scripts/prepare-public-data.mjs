
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
);

const inputPath = path.join(
  projectRoot,
  'data-source',
  'artworks-source.geojson'
);

const outputDirectory = path.join(
  projectRoot,
  'public',
  'data'
);

const outputPath = path.join(
  outputDirectory,
  'artworks.geojson'
);

function cleanValue(value) {
  if (
    value === undefined ||
    value === null ||
    value === '' ||
    value === '-'
  ) {
    return undefined;
  }

  return value;
}

function prepareProperties(properties) {
  const fields = {
    id: properties['Nomor Registrasi'],
    name: properties['Nama Karya/Situs'],
    alternativeName: properties['Nama Lain'],
    creator: properties['Pencipta atau Perancang'],
    year: properties['Tahun'],
    material: properties['Material'],
    technique: properties['Teknik'],
    description: properties['Deskripsi Visual'],
    district: properties['Kecamatan'],
    subdistrict: properties['Kelurahan'],
    address: properties['Alamat'],
    accessibility: properties['Aksesibilitas']
  };

  return Object.fromEntries(
    Object.entries(fields)
      .map(([key, value]) => [key, cleanValue(value)])
      .filter(([, value]) => value !== undefined)
  );
}

const source = JSON.parse(
  fs.readFileSync(inputPath, 'utf8')
);

const publicFeatures = source.features
  .filter((feature) =>
    feature.properties[
      'Status Hak Cipta dan Izin Publikasi'
    ] === 'Terbuka untuk Publik'
  )
  .map((feature) => ({
    type: 'Feature',
    geometry: feature.geometry,
    properties: prepareProperties(feature.properties)
  }));

const publicDataset = {
  type: 'FeatureCollection',
  name: 'Public Art Archive - Banjarmasin',
  features: publicFeatures
};

fs.mkdirSync(outputDirectory, { recursive: true });

fs.writeFileSync(
  outputPath,
  JSON.stringify(publicDataset, null, 2),
  'utf8'
);

console.log('Public dataset prepared!');
console.log(`Records included: ${publicFeatures.length}`);
console.log(`Output: ${outputPath}`);
