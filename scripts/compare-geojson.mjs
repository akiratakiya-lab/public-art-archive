
import fs from 'node:fs';

const oldData = JSON.parse(
  fs.readFileSync('public/data/artworks.geojson', 'utf8')
);

const newData = JSON.parse(
  fs.readFileSync('public/data/artworks-from-excel.geojson', 'utf8')
);

const oldFeatures = oldData.features;
const newFeatures = newData.features;

const oldKeys = Object.keys(oldFeatures[0].properties).sort();
const newKeys = Object.keys(newFeatures[0].properties).sort();

const oldIds = new Set(
  oldFeatures.map(feature => feature.properties.id)
);

const newIds = new Set(
  newFeatures.map(feature => feature.properties.id)
);

const removedIds = [...oldIds].filter(id => !newIds.has(id));
const addedIds = [...newIds].filter(id => !oldIds.has(id));

console.log('\nDATASET COMPARISON');
console.log('------------------');

console.log('Old record count:', oldFeatures.length);
console.log('New record count:', newFeatures.length);

console.log('\nPROPERTY STRUCTURE');
console.log('Old properties:', oldKeys);
console.log('New properties:', newKeys);

console.log(
  'Properties only in old dataset:',
  oldKeys.filter(key => !newKeys.includes(key))
);

console.log(
  'Properties only in new dataset:',
  newKeys.filter(key => !oldKeys.includes(key))
);

console.log('\nREGISTRATION IDs');
console.log('IDs removed:', removedIds);
console.log('IDs added:', addedIds);

console.log('\nComparison completed!');
