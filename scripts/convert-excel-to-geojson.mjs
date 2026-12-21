
import XLSX from 'xlsx';
import fs from 'node:fs';

const inputPath = 'data-source/artworks-cleaned.xlsx';
const outputPath = 'public/data/artworks-from-excel.geojson';

// Read the Excel workbook
const fileBuffer = fs.readFileSync(inputPath);
const workbook = XLSX.read(fileBuffer);

const sheetName = 'Data Lengkap (Revisi)';
const worksheet = workbook.Sheets[sheetName];

if (!worksheet) {
  throw new Error(`Worksheet not found: ${sheetName}`);
}

const rows = XLSX.utils.sheet_to_json(worksheet, {
  defval: '',
  raw: false,
});

// Clean values and remove placeholder characters
function clean(value) {
  const result = String(value ?? '').trim();

  if (result === '.' || result === '-') {
    return '';
  }

  return result;
}

// Check registration IDs
const seenIds = new Set();

for (const row of rows) {
  const id = clean(row['Nomor Registrasi']);

  if (!id) {
    throw new Error('A record has no registration ID.');
  }

  if (seenIds.has(id)) {
    throw new Error(`Duplicate registration ID found: ${id}`);
  }

  seenIds.add(id);
}

// Keep only explicitly public records
const publicRecords = rows.filter(
  row => clean(row['Status Hak Cipta dan Izin Publikasi']) === 'Terbuka untuk Publik'
);

const features = [];
const missingCoordinateIds = [];

// Convert records into GeoJSON features
for (const row of publicRecords) {
  const id = clean(row['Nomor Registrasi']);
  const coordinateText = clean(row['Koordinat']);

  // Records without coordinates stay in Excel, but not on the map
  if (!coordinateText) {
    missingCoordinateIds.push(id);
    continue;
  }

  const coordinateParts = coordinateText.split(/\s+/);

  const latitude = Number(coordinateParts[0]);
  const longitude = Number(coordinateParts[1]);

  if (
    coordinateParts.length < 2 ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error(`Invalid coordinates for ${id}: ${coordinateText}`);
  }

  features.push({
    type: 'Feature',

    geometry: {
      type: 'Point',
      coordinates: [longitude, latitude],
    },

    properties: {
      id,
      name: clean(row['Nama Karya/Situs']),
      alternativeName: clean(row['Nama Lain']),
      category: clean(row['Kategori']),
      creator: clean(row['Pencipta atau Perancang']),
      year: clean(row['Tahun']),
      material: clean(row['Material']),
      technique: clean(row['Teknik']),
      description: clean(row['Deskripsi Visual']),
      address: clean(row['Alamat']),
      district: clean(row['Kecamatan']),
      subdistrict: clean(row['Kelurahan']),
      accessibility: clean(row['Aksesibilitas']),
    },
  });
}

// Assemble the GeoJSON FeatureCollection
const geojson = {
  type: 'FeatureCollection',
  features,
};

// Create output directory if necessary
fs.mkdirSync('public/data', { recursive: true });

// Write preview file
fs.writeFileSync(
  outputPath,
  JSON.stringify(geojson, null, 2),
  'utf8'
);

// Report
console.log('\nEXCEL TO GEOJSON CONVERSION');
console.log('---------------------------');
console.log('Total Excel records:', rows.length);
console.log('Explicitly public records:', publicRecords.length);
console.log('Records with coordinates:', features.length);
console.log('Records without coordinates:', missingCoordinateIds.length);
console.log('Unique registration IDs:', seenIds.size);
console.log('Output:', outputPath);

if (missingCoordinateIds.length > 0) {
  console.log('\nPUBLIC RECORDS WITHOUT COORDINATES:');
  console.log(missingCoordinateIds);
}

console.log('\nConversion completed successfully!');
