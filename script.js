// GeoStore Finder - Two Page Application

// Global variables
let map;
let userMarker;
let storeMarkers = [];
let userLocation = null;

// API Base URL
const API_BASE_URL = 'http://localhost:5000/api';

// DOM Elements
const landingPage = document.getElementById('landingPage');
const appPage = document.getElementById('appPage');
const useCurrentLocationBtn = document.getElementById('useCurrentLocation');
const areaTags = document.querySelectorAll('.area-tag');
const changeLocationBtn = document.getElementById('changeLocationBtn');
const currentLocationText = document.getElementById('currentLocationText');
const loadingOverlay = document.getElementById('loadingOverlay');
const searchBtn = document.getElementById('searchBtn');
const productInput = document.getElementById('productInput');
const categoryBadges = document.querySelectorAll('.category-badge');

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    setupEventListeners();
    loadProductSuggestions();
});

/**
 * Setup Event Listeners
 */
function setupEventListeners() {
    // Use Current Location button
    useCurrentLocationBtn.addEventListener('click', handleUseCurrentLocation);
    
    // Area tags
    areaTags.forEach(tag => {
        tag.addEventListener('click', function() {
            const lat = parseFloat(this.dataset.lat);
            const lng = parseFloat(this.dataset.lng);
            selectLocation({ latitude: lat, longitude: lng }, this.textContent);
        });
    });
    
    // Change Location button - Go back to landing page
    changeLocationBtn.addEventListener('click', showLandingPage);
    
    // Search button
    searchBtn.addEventListener('click', searchForProduct);
    
    // Product input enter key
    productInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            searchForProduct();
        }
    });
    
    // Category badges
    categoryBadges.forEach(badge => {
        badge.addEventListener('click', function() {
            const productName = this.dataset.product;
            productInput.value = productName;
            searchForProduct();
        });
    });
}

/**
 * Handle "Use Current Location" button click
 */
function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
        alert('Geolocation is not supported by your browser. Please select a popular area.');
        return;
    }
    
    showLoading(true, 'Getting your location...');
    
    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const location = {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
            };
            
            // Get address from coordinates
            const address = await getAddressFromCoordinates(location.latitude, location.longitude);
            selectLocation(location, address);
        },
        (error) => {
            showLoading(false);
            let errorMessage = 'Unable to retrieve location. ';
            
            switch(error.code) {
                case error.PERMISSION_DENIED:
                    errorMessage += 'Location access denied. Please select a popular area below.';
                    break;
                case error.POSITION_UNAVAILABLE:
                    errorMessage += 'Location information unavailable.';
                    break;
                case error.TIMEOUT:
                    errorMessage += 'Location request timed out.';
                    break;
                default:
                    errorMessage += 'An unknown error occurred.';
            }
            
            alert(errorMessage);
        },
        {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
        }
    );
}

/**
 * Select location and navigate to app page
 */
async function selectLocation(location, locationName) {
    userLocation = location;
    
    showLoading(true, 'Finding nearby stores...');
    
    // Send location to backend
    try {
        await sendLocationToBackend(location);
    } catch (error) {
        console.error('Error sending location:', error);
    }
    
    // Navigate to app page
    showAppPage(locationName);
    
    // Initialize map
    initializeMap();
    updateUserMarkerOnMap(location);
    
    showLoading(false);
}

/**
 * Show landing page (Page 1)
 */
function showLandingPage() {
    landingPage.classList.remove('hidden');
    appPage.classList.add('hidden');
    
    // Reset map
    if (map) {
        map.remove();
        map = null;
    }
    userLocation = null;
    storeMarkers = [];
    
    // Clear search
    productInput.value = '';
    document.getElementById('storesList').innerHTML = `
        <div class="empty-state" id="emptyState">
            <div class="empty-icon">
                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="currentColor"/>
                </svg>
            </div>
            <p>Enter a product and click Search to find stores near you</p>
        </div>
    `;
    document.getElementById('storeCount').textContent = '0 stores';
}

/**
 * Clean location name to ensure English
 */
function cleanLocationName(locationName) {
    if (!locationName) return '';
    
    // Remove Kannada and other non-Latin characters
    // Keep only ASCII characters (English letters, numbers, punctuation)
    return locationName
        .replace(/[^\x00-\x7F]/g, '') // Remove non-ASCII
        .replace(/\s+/g, ' ') // Normalize spaces
        .trim();
}

/**
 * Show app page (Page 2)
 */
function showAppPage(locationName) {
    landingPage.classList.add('hidden');
    appPage.classList.remove('hidden');
    
    // Update location text - ensure it's in English
    const cleanedLocation = cleanLocationName(locationName);
    currentLocationText.textContent = cleanedLocation || `${userLocation.latitude.toFixed(4)}, ${userLocation.longitude.toFixed(4)}`;
}

/**
 * Initialize Leaflet Map
 */
function initializeMap() {
    if (map) return; // Already initialized
    
    map = L.map('map').setView([userLocation.latitude, userLocation.longitude], 13);
    
    // Add OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 18
    }).addTo(map);
}

/**
 * Update user marker on map
 */
async function updateUserMarkerOnMap(location) {
    if (!map) return;
    
    // Remove existing user marker
    if (userMarker) {
        map.removeLayer(userMarker);
    }
    
    // Get address from coordinates
    const address = await getAddressFromCoordinates(location.latitude, location.longitude);
    
    // Create custom icon for user
    const userIcon = L.divIcon({
        className: 'user-marker',
        html: '<div style="background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%); width: 20px; height: 20px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3);"></div>',
        iconSize: [20, 20],
        iconAnchor: [10, 10]
    });
    
    // Add new marker
    userMarker = L.marker([location.latitude, location.longitude], { icon: userIcon })
        .addTo(map)
        .bindPopup(`<b>Your Location</b><br>${address}`);
    
    // Center map on user location
    map.setView([location.latitude, location.longitude], 13);
}

/**
 * Get complete address from coordinates using reverse geocoding (English only)
 * Includes: Street, Landmark, Area, City, State
 */
async function getAddressFromCoordinates(latitude, longitude) {
    try {
        const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1&accept-language=en`,
            {
                headers: {
                    'Accept-Language': 'en'
                }
            }
        );
        
        if (!response.ok) {
            throw new Error('Reverse geocoding failed');
        }
        
        const data = await response.json();
        const address = data.address;
        
        // Build complete address with all available components
        let addressParts = [];
        
        // 1. Street/Road (most specific location)
        if (address.house_number && address.road) {
            addressParts.push(`${address.house_number}, ${address.road}`);
        } else if (address.road) {
            addressParts.push(address.road);
        } else if (address.street) {
            addressParts.push(address.street);
        } else if (address.pedestrian) {
            addressParts.push(address.pedestrian);
        }
        
        // 2. Landmark/POI (if available)
        if (address.tourism) {
            addressParts.push(`Near ${address.tourism}`);
        } else if (address.amenity) {
            addressParts.push(`Near ${address.amenity}`);
        } else if (address.shop) {
            addressParts.push(`Near ${address.shop}`);
        } else if (address.building && address.building !== 'yes') {
            addressParts.push(address.building);
        }
        
        // 3. Area/Neighbourhood/Suburb
        if (address.suburb) {
            addressParts.push(address.suburb);
        } else if (address.neighbourhood) {
            addressParts.push(address.neighbourhood);
        } else if (address.residential) {
            addressParts.push(address.residential);
        } else if (address.district) {
            addressParts.push(address.district);
        }
        
        // 4. City/Town/Village
        if (address.city) {
            addressParts.push(address.city);
        } else if (address.town) {
            addressParts.push(address.town);
        } else if (address.village) {
            addressParts.push(address.village);
        } else if (address.county) {
            addressParts.push(address.county);
        }
        
        // 5. State
        if (address.state) {
            addressParts.push(address.state);
        }
        
        // 6. Postcode/PIN
        if (address.postcode) {
            addressParts.push(address.postcode);
        }
        
        // Build full address
        let fullAddress = addressParts.join(', ');
        
        // Clean non-ASCII characters (remove Kannada/Hindi)
        fullAddress = fullAddress.replace(/[^\x00-\x7F]/g, '').replace(/\s+/g, ' ').trim();
        
        // Remove empty parts and clean up
        fullAddress = fullAddress.replace(/,\s*,/g, ',').replace(/\s+/g, ' ').trim();
        
        // Fallback to display_name if no structured address
        if (!fullAddress && data.display_name) {
            const englishParts = data.display_name.split(',').filter(part => {
                return /^[\x00-\x7F]*$/.test(part.trim()) || /[a-zA-Z]/.test(part);
            });
            fullAddress = englishParts.slice(0, 5).join(', ');
        }
        
        return fullAddress || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
    } catch (error) {
        console.error('Error getting address:', error);
        return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
    }
}

/**
 * Send location to backend
 */
async function sendLocationToBackend(location) {
    try {
        const response = await fetch(`${API_BASE_URL}/get-user-location`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(location)
        });
        
        const data = await response.json();
        console.log('Location sent to backend:', data);
        return data;
    } catch (error) {
        console.error('Error sending location to backend:', error);
        throw error;
    }
}

/**
 * Load product suggestions for autocomplete
 */
async function loadProductSuggestions() {
    try {
        const response = await fetch(`${API_BASE_URL}/get-products`);
        const data = await response.json();
        
        const datalist = document.getElementById('productSuggestions');
        datalist.innerHTML = '';
        
        data.products.forEach(product => {
            const option = document.createElement('option');
            option.value = product.name;
            option.label = product.category;
            datalist.appendChild(option);
        });
        
        console.log(`Loaded ${data.products.length} product suggestions`);
    } catch (error) {
        console.error('Error loading products:', error);
    }
}

/**
 * Search for a product in nearby stores
 */
async function searchForProduct() {
    const productName = productInput.value.trim();
    
    if (!productName) {
        alert('Please enter a product name');
        return;
    }
    
    if (!userLocation) {
        alert('Please select your location first');
        return;
    }
    
    showLoadingIndicator(true);
    
    try {
        const response = await fetch(`${API_BASE_URL}/search-product`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                product_name: productName,
                user_latitude: userLocation.latitude,
                user_longitude: userLocation.longitude
            })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            displayStores(data.stores);
            updateStoreCount(data.count);
        } else {
            showError(data.error || 'Search failed');
        }
    } catch (error) {
        console.error('Error searching for product:', error);
        showError('Unable to connect to server. Please ensure the backend is running.');
    } finally {
        showLoadingIndicator(false);
    }
}

/**
 * Display stores in the list and on map
 */
function displayStores(stores) {
    const storesList = document.getElementById('storesList');
    storesList.innerHTML = '';
    
    // Clear existing markers
    clearStoreMarkers();
    
    if (stores.length === 0) {
        storesList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5z" fill="currentColor"/>
                    </svg>
                </div>
                <p>No stores found with this product</p>
            </div>
        `;
        return;
    }
    
    // Create bounds to fit all markers
    const bounds = [[userLocation.latitude, userLocation.longitude]];
    
    stores.forEach((store, index) => {
        // Create store card
        const storeCard = createStoreCard(store, index);
        storesList.appendChild(storeCard);
        
        // Add marker to map
        addStoreMarkerToMap(store, index);
        
        // Add to bounds
        bounds.push([store.latitude, store.longitude]);
    });
    
    // Fit map to show all markers
    if (bounds.length > 0 && map) {
        map.fitBounds(bounds, { padding: [50, 50] });
    }
}

/**
 * Create a store card element
 */
function createStoreCard(store, index) {
    const card = document.createElement('div');
    card.className = 'store-card';
    if (index === 0) {
        card.classList.add('nearest');
    }
    
    const firstProduct = store.products[0];
    const distanceValue = store.distance ? parseFloat(store.distance) : 0;
    const distanceText = distanceValue > 0 ? `${distanceValue.toFixed(2)} km` : 'Distance unavailable';
    
    card.innerHTML = `
        <div class="store-name">${store.name}</div>
        <div class="store-address">${store.address}</div>
        <div class="store-distance">${distanceText} away</div>
        <div class="store-products-preview">
            <strong>${firstProduct ? firstProduct.name : 'Product'}</strong>
            ${store.products.length > 1 ? `+ ${store.products.length - 1} more items` : ''}
        </div>
        <button class="btn-directions-small" onclick="event.stopPropagation(); getDirectionsToStore(${store.latitude}, ${store.longitude}, '${store.name.replace(/'/g, "\\'")}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M21.71 11.29l-9-9c-.39-.39-1.02-.39-1.41 0l-9 9c-.39.39-.39 1.02 0 1.41l9 9c.39.39 1.02.39 1.41 0l9-9c.39-.38.39-1.01 0-1.41zM14 14.5V12h-4v3H8v-4c0-.55.45-1 1-1h5V7.5l3.5 3.5-3.5 3.5z" fill="currentColor"/>
            </svg>
            Directions
        </button>
    `;
    
    card.addEventListener('click', () => {
        showStoreDetails(store);
    });
    
    return card;
}

/**
 * Add store marker to map
 */
function addStoreMarkerToMap(store, index) {
    if (!map) return;
    
    // Create custom icon
    const storeIcon = L.divIcon({
        className: 'store-marker',
        html: `<div style="background: ${index === 0 ? '#10b981' : '#4f46e5'}; width: 30px; height: 30px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center;"><span style="transform: rotate(45deg); color: white; font-weight: bold; font-size: 12px;">${index + 1}</span></div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 30]
    });
    
    const marker = L.marker([store.latitude, store.longitude], { icon: storeIcon })
        .addTo(map);
    
    const popupContent = `
        <div style="min-width: 220px; padding: 10px;">
            <h3 style="margin: 0 0 10px 0; font-size: 1.1rem; color: #1e293b;">${store.name}</h3>
            <p style="margin: 5px 0; color: #64748b; font-size: 0.9rem;">${store.address}</p>
            <p style="margin: 5px 0; color: #4f46e5; font-weight: 600;">${store.distance.toFixed(2)} km away</p>
            <p style="margin: 5px 0; color: #64748b; font-size: 0.9rem;">${store.products.length} products available</p>
            <button onclick="getDirectionsToStore(${store.latitude}, ${store.longitude}, '${store.name.replace(/'/g, "\\'")}')" 
                    style="margin-top: 10px; padding: 8px 16px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; border: none; border-radius: 8px; font-size: 0.9rem; font-weight: 600; cursor: pointer; width: 100%;">
                Get Directions
            </button>
        </div>
    `;
    
    marker.bindPopup(popupContent);
    storeMarkers.push(marker);
}

/**
 * Clear all store markers from map
 */
function clearStoreMarkers() {
    storeMarkers.forEach(marker => {
        if (map) map.removeLayer(marker);
    });
    storeMarkers = [];
}

/**
 * Update store count badge
 */
function updateStoreCount(count) {
    const storeCount = document.getElementById('storeCount');
    storeCount.textContent = `${count} store${count !== 1 ? 's' : ''}`;
}

/**
 * Show/hide loading indicator in stores panel
 */
function showLoadingIndicator(show) {
    const loadingIndicator = document.getElementById('loadingIndicator');
    const storesList = document.getElementById('storesList');
    
    if (show) {
        loadingIndicator.classList.remove('hidden');
        storesList.classList.add('hidden');
    } else {
        loadingIndicator.classList.add('hidden');
        storesList.classList.remove('hidden');
    }
}

/**
 * Show error message
 */
function showError(message) {
    const storesList = document.getElementById('storesList');
    storesList.innerHTML = `
        <div class="empty-state">
            <div class="empty-icon" style="background: #fee2e2;">
                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" fill="#ef4444"/>
                </svg>
            </div>
            <p style="color: #ef4444;">${message}</p>
        </div>
    `;
}

/**
 * Show store details modal
 */
function showStoreDetails(store) {
    const modal = document.getElementById('storeModal');
    const modalName = document.getElementById('modalStoreName');
    const modalAddress = document.getElementById('modalStoreAddress');
    const modalContact = document.getElementById('modalStoreContact');
    const modalDistance = document.getElementById('modalStoreDistance');
    
    // Populate store info
    modalName.textContent = store.name;
    modalAddress.textContent = store.address;
    modalContact.textContent = store.contact || 'N/A';
    modalDistance.textContent = `${store.distance.toFixed(2)} km from your location`;
    
    // Add directions button (remove existing first)
    const existingButton = modal.querySelector('.directions-button');
    if (existingButton) existingButton.remove();
    
    const directionsBtn = document.createElement('button');
    directionsBtn.className = 'btn btn-primary directions-button';
    directionsBtn.style.cssText = 'margin-top: 20px; width: 100%; justify-content: center; background: linear-gradient(135deg, #10b981 0%, #059669 100%);';
    directionsBtn.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M21.71 11.29l-9-9c-.39-.39-1.02-.39-1.41 0l-9 9c-.39.39-.39 1.02 0 1.41l9 9c.39.39 1.02.39 1.41 0l9-9c.39-.38.39-1.01 0-1.41zM14 14.5V12h-4v3H8v-4c0-.55.45-1 1-1h5V7.5l3.5 3.5-3.5 3.5z" fill="currentColor"/>
        </svg>
        Get Directions
    `;
    directionsBtn.onclick = () => getDirectionsToStore(store.latitude, store.longitude, store.name);
    
    modal.querySelector('.modal-body').appendChild(directionsBtn);
    
    // Show modal
    modal.classList.remove('hidden');
}

/**
 * Close modal
 */
function closeModal() {
    const modal = document.getElementById('storeModal');
    modal.classList.add('hidden');
}

// Close modal when clicking outside
const modal = document.getElementById('storeModal');
modal.addEventListener('click', function(event) {
    if (event.target === modal) {
        closeModal();
    }
});

/**
 * Get directions to store
 * Uses user's current location as starting point and store location as destination
 */
function getDirectionsToStore(storeLat, storeLng, storeName) {
    if (!userLocation) {
        alert('Please select your location first');
        return;
    }
    
    // Build Google Maps directions URL with exact coordinates
    const origin = `${userLocation.latitude},${userLocation.longitude}`;
    const destination = `${storeLat},${storeLng}`;
    
    // Create the directions URL
    const directionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&travelmode=driving`;
    
    console.log('Opening directions:');
    console.log('From (Your Location):', origin);
    console.log('To (Store):', destination);
    console.log('URL:', directionsUrl);
    
    // Open in new tab
    window.open(directionsUrl, '_blank');
}

/**
 * Show/hide loading overlay
 */
function showLoading(show, message = 'Loading...') {
    const loadingText = loadingOverlay.querySelector('p');
    if (loadingText) {
        loadingText.textContent = message;
    }
    
    if (show) {
        loadingOverlay.classList.remove('hidden');
    } else {
        loadingOverlay.classList.add('hidden');
    }
}

// Close loading overlay when clicking outside
loadingOverlay.addEventListener('click', function(e) {
    if (e.target === loadingOverlay) {
        showLoading(false);
    }
});
