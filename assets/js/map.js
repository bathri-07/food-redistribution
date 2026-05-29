// assets/js/map.js
window.App = window.App || {};

App.Map = {
  donations: [],
  map: null,
  markerCluster: null,
  userLat: null,
  userLng: null,
  userMarker: null,
  userCircle: null,
  NEARBY_RADIUS_KM: 5,

  initMap: () => {
    if (!document.getElementById("foodMap")) return;
    if (App.Map.map) return; // prevent double init

    App.Map.map = L.map("foodMap").setView([13.0827, 80.2707], 11);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors"
    }).addTo(App.Map.map);

    App.Map.markerCluster = L.markerClusterGroup();
    App.Map.map.addLayer(App.Map.markerCluster);

    // Fix grey/partial tiles: body starts as display:none for auth guard.
    // When auth completes it sets body to display:block — we watch for that
    // using a MutationObserver and then fire invalidateSize() multiple times
    // with staggered delays to guarantee tiles fill the full container.
    const forceMapRefresh = () => {
      [50, 200, 500, 1000].forEach(ms =>
        setTimeout(() => App.Map.map && App.Map.map.invalidateSize(), ms)
      );
    };

    if (document.body.style.display === 'none') {
      // Body is hidden — wait for auth to show it
      const bodyObserver = new MutationObserver(() => {
        if (document.body.style.display !== 'none') {
          bodyObserver.disconnect();
          forceMapRefresh();
        }
      });
      bodyObserver.observe(document.body, { attributes: true, attributeFilter: ['style'] });
    } else {
      // Body already visible — just refresh
      forceMapRefresh();
    }

    document.getElementById("nearMeBtn")?.addEventListener("click", App.Map.getUserLocation);

    // Fetch donations after Firestore is ready
    setTimeout(App.Map.fetchDonationsForMap, 1500);
  },

  fetchDonationsForMap: async () => {
    try {
      const snap = await db.collection('donations').where('status', '==', 'available').get();
      App.Map.donations = [];
      snap.forEach(doc => {
        const d = doc.data();
        if (d.lat && d.lng) {
          App.Map.donations.push({
            id: doc.id,
            foodType: d.foodType,
            category: d.category || 'Any',
            quantity: d.quantity,
            expiry: App.UI._fmt(d.expiryTime),
            lat: parseFloat(d.lat),
            lng: parseFloat(d.lng),
            location: d.location
          });
        }
      });
      if (App.Map.userLat && App.Map.userLng) {
        App.Map.showNearbyDonations();
      }
    } catch (err) {
      console.error("Error fetching map donations", err);
    }
  },

  getDistance: (lat1, lng1, lat2, lng2) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * Math.PI / 180) *
      Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  },

  showNearbyDonations: () => {
    if (!App.Map.markerCluster) return;
    App.Map.markerCluster.clearLayers();

    const categoryFilter = document.getElementById('filterCategory')?.value;
    const distanceFilter = parseInt(document.getElementById('filterDistance')?.value) || App.Map.NEARBY_RADIUS_KM;

    let filtered = App.Map.donations
      .map(d => ({ ...d, distance: App.Map.getDistance(App.Map.userLat, App.Map.userLng, d.lat, d.lng) }))
      .filter(d => d.distance <= distanceFilter);

    if (categoryFilter && categoryFilter !== 'all') {
      filtered = filtered.filter(d => d.category === categoryFilter);
    }

    filtered.sort((a, b) => a.distance - b.distance);

    const mapStatus = document.getElementById("mapStatus");
    if (filtered.length === 0) {
      if (mapStatus) mapStatus.textContent = `No donations match your criteria within ${distanceFilter} km.`;
      return;
    }

    if (mapStatus) mapStatus.textContent = `Showing ${filtered.length} donations nearby.`;

    filtered.forEach(d => {
      const marker = L.marker([d.lat, d.lng]);
      marker.bindPopup(`
        <div class="donation-popup">
          <h3 style="margin-bottom:4px;">${App.UI._esc(d.foodType)}</h3>
          <span style="display:inline-block; font-size:0.75rem; background:#e2e8f0; padding:2px 6px; border-radius:4px; margin-bottom:8px;">${App.UI._esc(d.category)}</span>
          <p><strong>Distance:</strong> ${d.distance.toFixed(2)} km</p>
          <p><strong>Quantity:</strong> ${App.UI._esc(d.quantity)}</p>
          <p><strong>Expiry:</strong> ${d.expiry}</p>
          <button class="btn btn-primary btn-sm" style="margin-top:8px; width:100%;"
                  onclick="App.Donations.claimDonation('${d.id}'); App.Map.map.closePopup();">
            Accept Food
          </button>
        </div>
      `);
      App.Map.markerCluster.addLayer(marker);
    });
  },

  getUserLocation: () => {
    const mapStatus = document.getElementById("mapStatus");
    if (!navigator.geolocation) {
      if (mapStatus) mapStatus.textContent = "Geolocation not supported by your browser.";
      return;
    }

    const btn = document.getElementById("nearMeBtn");
    if (btn) { btn.disabled = true; btn.textContent = "Locating..."; }
    if (mapStatus) mapStatus.textContent = "Fetching your location...";

    navigator.geolocation.getCurrentPosition(
      (position) => {
        App.Map.userLat = position.coords.latitude;
        App.Map.userLng = position.coords.longitude;
        const accuracy = position.coords.accuracy;

        if (btn) { btn.disabled = false; btn.textContent = "Near Me"; }
        if (mapStatus) {
          mapStatus.textContent = accuracy > 1000
            ? "Location found (low accuracy). Results may vary."
            : "Location found!";
        }

        if (App.Map.userMarker) App.Map.map.removeLayer(App.Map.userMarker);
        if (App.Map.userCircle) App.Map.map.removeLayer(App.Map.userCircle);

        App.Map.userMarker = L.marker([App.Map.userLat, App.Map.userLng])
          .addTo(App.Map.map)
          .bindPopup("📍 You are here")
          .openPopup();

        App.Map.userCircle = L.circle([App.Map.userLat, App.Map.userLng], {
          radius: accuracy,
          color: "#2563eb",
          fillColor: "#60a5fa",
          fillOpacity: 0.2
        }).addTo(App.Map.map);

        App.Map.map.setView([App.Map.userLat, App.Map.userLng], 13);

        // If donations already loaded, show nearby; else fetch first
        if (App.Map.donations.length > 0) {
          App.Map.showNearbyDonations();
        } else {
          App.Map.fetchDonationsForMap();
        }
      },
      (error) => {
        if (btn) { btn.disabled = false; btn.textContent = "Near Me"; }
        let msg = "Location failed. ";
        switch (error.code) {
          case 1: msg += "Permission denied. Please allow location access in your browser."; break;
          case 2: msg += "Position unavailable. Try again."; break;
          case 3: msg += "Request timed out. Try again."; break;
          default: msg += error.message;
        }
        if (mapStatus) mapStatus.textContent = msg;
        console.error("Geolocation error:", error);
      },
      { enableHighAccuracy: true, timeout: 25000, maximumAge: 0 }
    );
  }
};

// DOMContentLoaded may have already fired because scripts are at the end of <body>.
// Use this pattern to handle both cases safely.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', App.Map.initMap);
} else {
  App.Map.initMap();
}
