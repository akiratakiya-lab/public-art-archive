
import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';

import {
  MapContainer,
  TileLayer,
  ZoomControl,
  Marker,
  Popup,
  Tooltip,
  useMap,
  useMapEvents
} from 'react-leaflet';

import MarkerClusterGroup from 'react-leaflet-cluster';

const DATA_URL = '/data/artworks.geojson';

// Create a custom marker representing a geographical location.
function createLocationIcon(artworkCount, showLabel, artworkName) {
  const marker = document.createElement('div');
  marker.className = 'artwork-marker';

  const dot = document.createElement('span');
  dot.className = 'artwork-marker-dot';
  marker.appendChild(dot);

  if (showLabel) {
    const label = document.createElement('span');
    label.className = 'artwork-marker-label';

    label.textContent =
      artworkCount > 1
        ? `${artworkCount} artworks`
        : artworkName || 'Untitled artwork';

    marker.appendChild(label);
  }

  return L.divIcon({
    className: 'artwork-div-icon',
    html: marker,
    iconSize: [16, 16],
    iconAnchor: [8, 8]
  });
}

// Track the current map zoom level.
function MapZoomTracker({ onZoomChange }) {
  useMapEvents({
    zoomend: (event) => {
      onZoomChange(event.target.getZoom());
    }
  });

  return null;
}

// Move the map to a selected search result.
function MapSearchController({ targetLocation }) {
  const map = useMap();

  useEffect(() => {
    if (targetLocation) {
      map.flyTo(targetLocation.coordinates, 17, {
        duration: 1
      });
    }
  }, [map, targetLocation]);

  return null;
}

// Highlight matching text in search results.
function HighlightMatch({ text, query }) {
  const value = String(text || '');
  const search = query.trim();

  if (!search) return value;

  const index = value.toLowerCase().indexOf(search.toLowerCase());

  if (index === -1) return value;

  return (
    <>
      {value.slice(0, index)}
      <mark>
        {value.slice(index, index + search.length)}
      </mark>
      {value.slice(index + search.length)}
    </>
  );
}

// Display the photograph associated with an artwork.
function ArtworkPhoto({ artwork }) {
  const [imageFailed, setImageFailed] = useState(false);

  const registrationId = artwork.id
    ? String(artwork.id).trim()
    : '';

  if (!registrationId) {
    return (
      <div className="artwork-photo-placeholder">
        Photograph not available
      </div>
    );
  }

  const prefix = registrationId.split('-')[0];

  const imagePath =
    `/images/artworks/${prefix}/${registrationId}.jpg`;

  if (imageFailed) {
    return (
      <div className="artwork-photo-placeholder">
        Photograph not available
      </div>
    );
  }

  return (
    <img
      className="artwork-photo"
      src={imagePath}
      alt={`Photograph of ${artwork.name || 'untitled artwork'}`}
      loading="lazy"
      onError={() => setImageFailed(true)}
    />
  );
}

function MapView() {
  const [artworks, setArtworks] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedLocation, setSelectedLocation] = useState(null);
  const [selectedArtwork, setSelectedArtwork] = useState(null);

  const [zoom, setZoom] = useState(14);

  // Search state.
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTarget, setSearchTarget] = useState(null);
  const searchRef = useRef(null);

  // Filter state.
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [selectedSubdistrict, setSelectedSubdistrict] = useState('');
  const [selectedYear, setSelectedYear] = useState('');

  // Fetch the artwork dataset.
  useEffect(() => {
    const controller = new AbortController();

    async function loadArtworks() {
      try {
        const response = await fetch(DATA_URL, {
          signal: controller.signal
        });

        if (!response.ok) {
          throw new Error(
            `Could not load artwork data: ${response.status}`
          );
        }

        const data = await response.json();
        setArtworks(data);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadArtworks();

    return () => controller.abort();
  }, []);

  // Group artworks that share exactly the same coordinates.
  const locations = useMemo(() => {
    if (!artworks) return [];

    const groups = new Map();

    artworks.features.forEach((feature) => {
      if (
        !feature.geometry ||
        feature.geometry.type !== 'Point'
      ) {
        return;
      }

      const [longitude, latitude] = feature.geometry.coordinates;
      const coordinateKey = `${longitude},${latitude}`;

      if (!groups.has(coordinateKey)) {
        groups.set(coordinateKey, {
          id: coordinateKey,
          coordinates: [latitude, longitude],
          artworks: []
        });
      }

      groups.get(coordinateKey).artworks.push(feature.properties);
    });

    return Array.from(groups.values());
  }, [artworks]);

  // Create a flat list of all artworks.
  const allArtworks = useMemo(() => {
    return locations.flatMap((location) => location.artworks);
  }, [locations]);

  // Get available districts from the dataset.
  const districts = useMemo(() => {
    const values = allArtworks
      .map((artwork) => String(artwork.district || '').trim())
      .filter((value) => value && value !== '.');

    return [...new Set(values)].sort((a, b) =>
      a.localeCompare(b, 'id')
    );
  }, [allArtworks]);

  // Get subdistrict options.
  // When a district is selected, only its subdistricts are shown.
  const subdistricts = useMemo(() => {
    const values = allArtworks
      .filter((artwork) => {
        return (
          !selectedDistrict ||
          artwork.district === selectedDistrict
        );
      })
      .map((artwork) => String(artwork.subdistrict || '').trim())
      .filter((value) => value && value !== '.');

    return [...new Set(values)].sort((a, b) =>
      a.localeCompare(b, 'id')
    );
  }, [allArtworks, selectedDistrict]);

  // Get available years from the dataset.
  const years = useMemo(() => {
    const values = allArtworks
      .map((artwork) => String(artwork.year || '').trim())
      .filter((value) => value && value !== '.');

    return [...new Set(values)].sort((a, b) =>
      b.localeCompare(a, undefined, { numeric: true })
    );
  }, [allArtworks]);

  // Filter locations using the selected district, subdistrict and year.
  const filteredLocations = useMemo(() => {
    if (
      !selectedDistrict &&
      !selectedSubdistrict &&
      !selectedYear
    ) {
      return locations;
    }
  
    return locations
      .map((location) => ({
        ...location,
        artworks: location.artworks.filter((artwork) => {
          const matchesDistrict =
            !selectedDistrict ||
            artwork.district === selectedDistrict;

          const matchesSubdistrict =
            !selectedSubdistrict ||
            String(artwork.subdistrict || '').trim() ===
              selectedSubdistrict;

          const matchesYear =
            !selectedYear ||
            String(artwork.year || '').trim() === selectedYear;

          return (
            matchesDistrict &&
            matchesSubdistrict &&
            matchesYear
          );
        })
      }))
      .filter((location) => location.artworks.length > 0);
  }, [
    locations,
    selectedDistrict,
    selectedSubdistrict,
    selectedYear
  ]);
  const filteredArtworkCount = filteredLocations.reduce(
  (total, location) => total + location.artworks.length,
  0
);

const totalArtworkCount = allArtworks.length;

  const showLabels = zoom >= 15;

  // Close search results when clicking outside the search area.
  useEffect(() => {
    function handleOutsideClick(event) {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target)
      ) {
        setSearchOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === 'Escape') {
        setSearchOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  // Find artworks matching the search query and active filters.
  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) return [];

    return filteredLocations
      .flatMap((location) =>
        location.artworks.map((artwork) => ({
          artwork,
          location
        }))
      )
      .filter(({ artwork }) => {
        const searchableFields = [
          artwork.name,
          artwork.id,
          artwork.creator,
          artwork.address
        ];

        return searchableFields.some((field) =>
          String(field || '').toLowerCase().includes(query)
        );
      })
      .slice(0, 8);
  }, [filteredLocations, searchQuery]);

  // Clear the current selection when filters change.
  function clearSelection() {
    setSelectedLocation(null);
    setSelectedArtwork(null);
    setSearchTarget(null);
  }

  if (loading) {
    return <div className="map-message">Loading artwork data...</div>;
  }

  if (error) {
    return (
      <div className="map-message">
        Unable to load artwork data: {error}
      </div>
    );
  }

  return (
    <div className="map-layout">

      {/* Search and filter interface */}
      <div className="map-search" ref={searchRef}>

        <div className="map-search-input-wrapper">
          <span className="map-search-icon">⌕</span>

          <input
            type="text"
            className="map-search-input"
            placeholder="Search artworks, creators, addresses..."
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setSearchOpen(true);
            }}
            onFocus={() => setSearchOpen(true)}
          />

          {searchQuery && (
            <button
              className="map-search-clear"
              onClick={() => {
                setSearchQuery('');
                setSearchOpen(false);
                setSearchTarget(null);
              }}
              aria-label="Clear search"
            >
              &times;
            </button>
          )}
        </div>

        {/* District, subdistrict and year filters */}
        <div className="map-search-filters">

          <div className="map-search-filter">
            <label htmlFor="district-filter">
              District
            </label>

            <select
              id="district-filter"
              value={selectedDistrict}
              onChange={(event) => {
                setSelectedDistrict(event.target.value);
                setSelectedSubdistrict('');
                clearSelection();
              }}
            >
              <option value="">All districts</option>

              {districts.map((district) => (
                <option key={district} value={district}>
                  {district}
                </option>
              ))}
            </select>
          </div>
          
        
          <div className="map-search-filter">
            <label htmlFor="subdistrict-filter">
              Subdistrict
            </label>

            <select
              id="subdistrict-filter"
              value={selectedSubdistrict}
              onChange={(event) => {
                setSelectedSubdistrict(event.target.value);
                clearSelection();
              }}
            >
              <option value="">All subdistricts</option>

              {subdistricts.map((subdistrict) => (
                <option key={subdistrict} value={subdistrict}>
                  {subdistrict}
                </option>
              ))}
            </select>
          </div>

          <div className="map-search-filter">
            <label htmlFor="year-filter">
              Year
            </label>

            <select
              id="year-filter"
              value={selectedYear}
              onChange={(event) => {
                setSelectedYear(event.target.value);
                clearSelection();
              }}
            >
              <option value="">All years</option>

              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
                </div>

        {/* Active filters */}
        {(selectedDistrict || selectedSubdistrict || selectedYear) && (
          <div className="map-active-filters">
            {selectedDistrict && (
              <button
                className="map-filter-chip"
                onClick={() => {
                  setSelectedDistrict('');
                  setSelectedSubdistrict('');
                  clearSelection();
                }}
              >
                {selectedDistrict}
                <span>&times;</span>
              </button>
            )}

            {selectedSubdistrict && (
              <button
                className="map-filter-chip"
                onClick={() => {
                  setSelectedSubdistrict('');
                  clearSelection();
                }}
              >
                {selectedSubdistrict}
                <span>&times;</span>
              </button>
            )}

            {selectedYear && (
              <button
                className="map-filter-chip"
                onClick={() => {
                  setSelectedYear('');
                  clearSelection();
                }}
              >
                {selectedYear}
                <span>&times;</span>
              </button>
            )}
          </div>
        )}

        {/* Results summary and reset button */}
        <div className="map-results-summary">
          <span>
            Showing <strong>{filteredArtworkCount}</strong> of{" "}
            <strong>{totalArtworkCount}</strong> artworks
          </span>

          <button
            className="map-reset-button"
            onClick={() => {
              setSearchQuery("");
              setSelectedDistrict("");
              setSelectedSubdistrict("");
              setSelectedYear("");
              setSearchOpen(false);
              setSearchTarget(null);
              clearSelection();
            }}
          >
            Reset filters
          </button>
        </div>

        {/* Search results */}
        {searchOpen && searchQuery.trim() && (
          <div className="map-search-results">
            {searchResults.length > 0 ? (
              searchResults.map(({ artwork, location }, index) => (
                <button
                  key={artwork.id || index}
                  className="map-search-result"
                  onClick={() => {
                    setSearchTarget(location);
                    setSelectedLocation(location);
                    setSelectedArtwork(artwork);
                    setSearchOpen(false);
                  }}
                >
                  <strong>
                    <HighlightMatch
                      text={artwork.name || 'Untitled artwork'}
                      query={searchQuery}
                    />
                  </strong>

                  <span>
                    <HighlightMatch
                      text={artwork.creator || 'Unknown creator'}
                      query={searchQuery}
                    />
                  </span>

                  <span>
                    <HighlightMatch
                      text={artwork.address || 'Address not available'}
                      query={searchQuery}
                    />
                  </span>

                  <span>
                    <HighlightMatch
                      text={artwork.id || 'No registration ID'}
                      query={searchQuery}
                    />
                  </span>
                </button>
              ))
            ) : (
              <p className="map-search-empty">
                No matching artworks found.
              </p>
            )}
          </div>
        )}

      </div>

      <MapContainer
        center={[-3.3186, 114.5944]}
        zoom={14}
        scrollWheelZoom={true}
        zoomControl={false}
        className="map-container"
      >
        <MapZoomTracker onZoomChange={setZoom} />
        <MapSearchController targetLocation={searchTarget} />
        <ZoomControl position="bottomleft" />

        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MarkerClusterGroup
          chunkedLoading
          spiderfyOnMaxZoom={true}
          showCoverageOnHover={false}
        >
          {filteredLocations.map((location) => {
            const artworkCount = location.artworks.length;

            return (
              <Marker
                key={location.id}
                position={location.coordinates}
                icon={createLocationIcon(
                  artworkCount,
                  showLabels,
                  location.artworks[0]?.name
                )}
              >
                <Tooltip
                  direction="top"
                  offset={[0, -10]}
                  opacity={0.95}
                >
                  <strong>
                    {artworkCount}{' '}
                    {artworkCount === 1 ? 'artwork' : 'artworks'}
                  </strong>
                  <br />
                  {location.artworks
                    .slice(0, 3)
                    .map((artwork) => artwork.name || 'Untitled artwork')
                    .join(', ')}

                  {artworkCount > 3 && '...'}
                </Tooltip>

                <Popup>
                  <div className="location-popup">
                    <strong>Artwork location</strong>
                    <p>
                      {artworkCount} documented{' '}
                      {artworkCount === 1 ? 'artwork' : 'artworks'}
                    </p>

                    <button
                      onClick={() => {
                        setSelectedArtwork(null);
                        setSelectedLocation(location);
                      }}
                    >
                      View artworks
                    </button>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MarkerClusterGroup>
      </MapContainer>

      {/* Location collection sidebar */}
      {selectedLocation && (
        <aside className="artwork-panel">
          <button
            className="close-button"
            onClick={() => {
              setSelectedLocation(null);
              setSelectedArtwork(null);
            }}
            aria-label="Close location information"
          >
            &times;
          </button>

          {selectedArtwork ? (
            <>
              <button
                className="back-button"
                onClick={() => setSelectedArtwork(null)}
              >
                &larr; Back to artworks
              </button>

              <p className="panel-label">ARTWORK DETAILS</p>

              <h2>{selectedArtwork.name || 'Untitled artwork'}</h2>

              <ArtworkPhoto artwork={selectedArtwork} />

              
              <div className="artwork-information">
                {selectedArtwork.id && (
                  <p>
                    <span>Registration ID</span>
                    {selectedArtwork.id}
                  </p>
                )}

                {selectedArtwork.alternativeName && (
                  <p>
                    <span>Alternative Name</span>
                    {selectedArtwork.alternativeName}
                  </p>
                )}

                {selectedArtwork.category && (
                  <p>
                    <span>Category</span>
                    {selectedArtwork.category}
                  </p>
                )}

                {selectedArtwork.creator && (
                  <p>
                    <span>Creator</span>
                    {selectedArtwork.creator}
                  </p>
                )}

                {selectedArtwork.year && (
                  <p>
                    <span>Year</span>
                    {selectedArtwork.year}
                  </p>
                )}

                {selectedArtwork.material && (
                  <p>
                    <span>Material</span>
                    {selectedArtwork.material}
                  </p>
                )}

                {selectedArtwork.technique && (
                  <p>
                    <span>Technique</span>
                    {selectedArtwork.technique}
                  </p>
                )}

                {selectedArtwork.description && (
                  <p>
                    <span>Description</span>
                    {selectedArtwork.description}
                  </p>
                )}

                {selectedArtwork.address && (
                  <p>
                    <span>Address</span>
                    {selectedArtwork.address}
                  </p>
                )}

                {selectedArtwork.subdistrict && (
                  <p>
                    <span>Subdistrict</span>
                    {selectedArtwork.subdistrict}
                  </p>
                )}

                {selectedArtwork.district && (
                  <p>
                    <span>District</span>
                    {selectedArtwork.district}
                  </p>
                )}

                {selectedArtwork.accessibility && (
                  <p>
                    <span>Accessibility</span>
                    {selectedArtwork.accessibility}
                  </p>
                )}
              </div>

            </>
          ) : (
            <>
              <p className="panel-label">ARTWORK LOCATION</p>

              <h2>
                {selectedLocation.artworks.length} documented{' '}
                {selectedLocation.artworks.length === 1
                  ? 'artwork'
                  : 'artworks'}
              </h2>

              <div className="location-artwork-list">
                {selectedLocation.artworks.map((artwork, index) => (
                  <button
                    key={artwork.id || index}
                    className="location-artwork-item"
                    onClick={() => setSelectedArtwork(artwork)}
                  >
                    <strong>
                      {artwork.name || 'Untitled artwork'}
                    </strong>

                    <span>
                      {artwork.creator || 'Unknown creator'}
                    </span>

                    <span>
                      {artwork.year || 'Year unknown'}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </aside>
      )}

    </div>
  );
}

export default MapView;
