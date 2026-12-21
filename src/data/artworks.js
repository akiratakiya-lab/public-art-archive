
const artworks = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {
        id: 'TEST-001',
        name: 'Test Artwork 01',
        creator: 'Sample Artist A',
        category: 'Monument'
      },
      geometry: {
        type: 'Point',
        coordinates: [114.5944, -3.3186]
      }
    },
    {
      type: 'Feature',
      properties: {
        id: 'TEST-002',
        name: 'Test Artwork 02',
        creator: 'Sample Artist B',
        category: 'Sculpture'
      },
      geometry: {
        type: 'Point',
        coordinates: [114.6010, -3.3220]
      }
    },
    {
      type: 'Feature',
      properties: {
        id: 'TEST-003',
        name: 'Test Artwork 03',
        creator: 'Sample Artist C',
        category: 'Public Installation'
      },
      geometry: {
        type: 'Point',
        coordinates: [114.5870, -3.3110]
      }
    }
  ]
};

export default artworks;
