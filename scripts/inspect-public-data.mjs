
import fs from 'node:fs';

const filePath = 'public/data/artworks.geojson';

const data = JSON.parse(
  fs.readFileSync(filePath, 'utf8')
);

const features = data.features;

console.log('\nPUBLIC ART DATASET INSPECTION');
console.log('-----------------------------');
console.log(`Total records: ${features.length}`);

const fields = new Set();

features.forEach((feature) => {
  Object.keys(feature.properties || {}).forEach((key) => {
    fields.add(key);
  });
});

console.log('\nFIELD SUMMARY');
console.log('-------------');

for (const field of fields) {
  const values = features
    .map((feature) => feature.properties[field])
    .filter((value) =>
      value !== null &&
      value !== undefined &&
      String(value).trim() !== ''
    );

  const uniqueValues = [
    ...new Set(values.map((value) => String(value).trim()))
  ];

  console.log(`\n${field}`);
  console.log(`  Populated: ${values.length}/${features.length}`);
  console.log(`  Unique values: ${uniqueValues.length}`);

  if (uniqueValues.length <= 15) {
    uniqueValues.forEach((value) => {
      console.log(`  - ${value}`);
    });
  } else {
    uniqueValues.slice(0, 10).forEach((value) => {
      console.log(`  - ${value}`);
    });

    console.log(`  ... and ${uniqueValues.length - 10} more`);
  }
}
