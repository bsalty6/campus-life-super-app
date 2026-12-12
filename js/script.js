/* Campus Life Super App - script.js (shared by all pages) */

const CAMPUS = { lat: 42.5035, lon: -90.6808 };


const STUDY_SPOTS = [
  { name: "Library", lat: 42.50323511746102, lon: -90.67985172202826, noise: "Quiet", hours: "Check the Loras library website" },
  { name: "Lounge", lat: 42.50421186048267, lon: -90.67905037186392, noise: "Group", hours: "Check the Loras website" },
  { name: "Outside seating", lat: 42.50445101398347, lon: -90.67895223521292, noise: "Group", hours: "Open anytime" }
];
// Base address for TheMealDB (free, no API key needed)
const MEALDB = "https://www.themealdb.com/api/json/v1/1";

// Run setup code once the page has finished loading
document.addEventListener("DOMContentLoaded", () => {
  initHome();
  initDining();
  initMap();
});

/* =========================================================
   HOME PAGE: greeting, live clock, weather (API #1: Open-Meteo)
   ========================================================= */
function initHome() {
  const greeting = document.getElementById("greeting");
  if (!greeting) return; // this page has no greeting, so it isn't the home page

  // The greeting changes with the time of day
  const hour = new Date().getHours();
  greeting.textContent = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  // Real-time clock: show the time now, then update it every second
  const clock = document.getElementById("clock");
  function updateClock() {
    const now = new Date();
    clock.textContent = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }) +
      ", " + now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  updateClock();
  setInterval(updateClock, 1000);

  // Weather loads when the page opens and again each time the button is clicked
  loadWeather();
  document.getElementById("refresh-weather").addEventListener("click", loadWeather);
}

// Turns Open-Meteo's numeric weather code into plain words
function describeWeather(code) {
  if (code === 0) return "Clear sky";
  if (code <= 3) return "Partly cloudy";
  if (code === 45 || code === 48) return "Foggy";
  if (code >= 51 && code <= 57) return "Drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "Rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "Snow";
  if (code >= 95) return "Thunderstorm";
  return "Mixed conditions";
}

// Gets current weather from Open-Meteo (no API key needed) and fills in the weather card
async function loadWeather() {
  const card = document.getElementById("weather-card");
  const status = document.getElementById("weather-status");
  // Soft fail: the card stays hidden until real data arrives
  if (!card.hidden) status.textContent = "Refreshing weather...";

  const url = "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${CAMPUS.lat}&longitude=${CAMPUS.lon}` +
    "&current=temperature_2m,weather_code&temperature_unit=fahrenheit";

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Request failed: " + response.status);
    const data = await response.json();

    const temp = Math.round(data.current.temperature_2m);
    const desc = describeWeather(data.current.weather_code);

    document.getElementById("weather-temp").textContent = temp + "\u00B0F";
    document.getElementById("weather-desc").textContent = desc;

    // Simple advice based on the conditions and temperature
    let tip = "Comfortable for the walk to class.";
    if (desc === "Rain" || desc === "Drizzle" || desc === "Thunderstorm") tip = "Bring an umbrella.";
    else if (desc === "Snow") tip = "Wear boots and watch for ice.";
    else if (temp < 35) tip = "Wear a heavy coat.";
    else if (temp < 55) tip = "Bring a jacket.";
    document.getElementById("weather-tip").textContent = tip;
    status.textContent = "Updated just now.";
    card.hidden = false; // show the card now that there is data
  } catch (error) {
    console.error(error);
    // If the card was never shown, leave it hidden. If this was a refresh, keep the old data and say so.
    if (!card.hidden) status.textContent = "Weather could not refresh. Try again in a moment.";
  }
}

/* =========================================================
   DINING PAGE: meal cards (API #2: TheMealDB)
   ========================================================= */
function initDining() {
  const grid = document.getElementById("meal-grid");
  if (!grid) return; // this page has no meal grid, so it isn't the dining page

  const select = document.getElementById("category-select");
  const form = document.getElementById("meal-form");

  loadCategories();

  // Choosing a different category loads that category's meals
  select.addEventListener("change", () => loadMealsByCategory(select.value));

  // Submitting the form searches by name (or uses the category if the search box is empty)
  form.addEventListener("submit", (event) => {
    event.preventDefault(); // stops the browser from reloading the page
    const term = document.getElementById("meal-search").value.trim();
    if (term) searchMeals(term);
    else loadMealsByCategory(select.value);
  });
}

// Fills the dropdown with TheMealDB's categories, then loads the first category's meals
async function loadCategories() {
  const select = document.getElementById("category-select");
  const status = document.getElementById("meal-status");
  try {
    const response = await fetch(`${MEALDB}/categories.php`);
    const data = await response.json();
    select.innerHTML = "";
    data.categories.forEach((cat) => {
      const option = document.createElement("option");
      option.value = cat.strCategory;
      option.textContent = cat.strCategory;
      select.appendChild(option);
    });
    loadMealsByCategory(select.value);
  } catch (error) {
    console.error(error);
    status.textContent = "Categories could not load. Check your connection and reload the page.";
  }
}

// Gets all meals in one category
async function loadMealsByCategory(category) {
  await fetchMeals(`${MEALDB}/filter.php?c=${encodeURIComponent(category)}`, category + " meals");
}

// Gets meals whose name matches what the user typed
async function searchMeals(term) {
  await fetchMeals(`${MEALDB}/search.php?s=${encodeURIComponent(term)}`, `results for "${term}"`);
}

// Shared helper: requests a meal list, then hands it to renderMeals()
async function fetchMeals(url, label) {
  const status = document.getElementById("meal-status");
  status.textContent = "Loading meals...";
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Request failed: " + response.status);
    const data = await response.json();
    renderMeals(data.meals || []); // the API sends null when nothing matches
    status.textContent = data.meals
      ? `Showing ${data.meals.length} ${label}.`
      : `No ${label} found. Try another search.`;
  } catch (error) {
    console.error(error);
    status.textContent = "Meals could not load. Check your connection and try again.";
  }
}

// Builds one Bootstrap card per meal. textContent is used (not innerHTML) so text from the API
// can't inject HTML into the page.
function renderMeals(meals) {
  const grid = document.getElementById("meal-grid");
  grid.innerHTML = ""; // clear old cards first
  meals.forEach((meal) => {
    const col = document.createElement("div");
    col.className = "col-sm-6 col-lg-3";

    const card = document.createElement("article");
    card.className = "card meal-card h-100";

    const img = document.createElement("img");
    img.src = meal.strMealThumb;
    img.alt = meal.strMeal; // alt text is the meal name
    img.loading = "lazy";
    img.className = "card-img-top";

    const body = document.createElement("div");
    body.className = "card-body";
    const title = document.createElement("h3");
    title.className = "h6 card-title mb-0";
    title.textContent = meal.strMeal;

    body.appendChild(title);
    card.append(img, body);
    col.appendChild(card);
    grid.appendChild(col);
  });
  // TODO (later): "View details" button with a Bootstrap modal
  // TODO (later): "Add to favorites" saved with localStorage
}

/* =========================================================
   MAP PAGE: Leaflet map, study spot markers, list, and filter
   ========================================================= */
   const FAVORITES_KEY = "campusFavoriteSpots";

// Reads the saved favorites (a list of spot names). Returns an empty list if nothing is saved
// or if the browser blocks localStorage.
function getFavorites() {
  try {
    return JSON.parse(localStorage.getItem(FAVORITES_KEY)) || [];
  } catch (error) {
    return [];
  }
}

function isFavorite(name) {
  return getFavorites().includes(name);
}

// Adds the spot to favorites if it isn't there, or removes it if it is
function toggleFavorite(name) {
  const favorites = getFavorites();
  const updated = favorites.includes(name)
    ? favorites.filter((fav) => fav !== name)
    : [...favorites, name];
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(updated));
  } catch (error) {
    console.error(error); // saving failed, but the rest of the page keeps working
  }
}
  function initMap() {
  const mapDiv = document.getElementById("map");
  if (!mapDiv) return; // this page has no map div, so it isn't the map page

  // Create the map centered on the campus coordinates (16 is the zoom level)
  const map = L.map("map").setView([CAMPUS.lat, CAMPUS.lon], 16);

  // Add OpenStreetMap tiles (the map pictures). The attribution credit is required.
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(map);

  // Build each marker and list item ONCE. The filter only shows or hides them afterward.
  const entries = STUDY_SPOTS.map((spot) => createSpotEntry(spot, map));

  document.getElementById("noise-filter").addEventListener("change", () => applyFilter(entries, map));
  applyFilter(entries, map); // set the starting view

    // Favorite button: saves or removes the spot shown in the details panel
  const favoriteButton = document.getElementById("favorite-btn");
  favoriteButton.addEventListener("click", () => {
    const name = favoriteButton.dataset.spot;
    toggleFavorite(name);
    updateFavoriteButton(name);
    // Refresh the stars in the list
    entries.forEach(({ spot, star }) => { star.hidden = !isFavorite(spot.name); });
  });
}

// Creates the marker and the list item for one spot and returns them together
function createSpotEntry(spot, map) {
  // Marker on the map: shows the name in a popup and updates the details panel when clicked
  const marker = L.marker([spot.lat, spot.lon]);
  marker.bindPopup(spot.name);
  marker.on("click", () => showDetails(spot));

  // List item: a real <button> so keyboard users can select a spot too
  const item = document.createElement("li");
  item.className = "list-group-item p-0";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn text-start w-100 py-2 px-3";
  button.append(spot.name);

  // A star that only shows when the spot is a favorite (screen readers hear "(favorite)")
  const star = document.createElement("span");
  star.className = "favorite-star ms-2";
  star.hidden = !isFavorite(spot.name);
  const starIcon = document.createElement("span");
  starIcon.setAttribute("aria-hidden", "true");
  starIcon.textContent = "\u2605";
  const starText = document.createElement("span");
  starText.className = "visually-hidden";
  starText.textContent = "(favorite)";
  star.append(starIcon, starText);
  button.appendChild(star);
  button.addEventListener("click", () => {
    map.setView([spot.lat, spot.lon], 17); // zoom in on the spot
    marker.openPopup();
    showDetails(spot);
  });
  item.appendChild(button);
  document.getElementById("spot-list").appendChild(item);

    return { spot, marker, item, star };
}

// Shows the markers and list items that match the filter and hides the rest
function applyFilter(entries, map) {
  const chosen = document.getElementById("noise-filter").value;

  entries.forEach(({ spot, marker, item }) => {
    const matches = chosen === "all" || spot.noise === chosen;
    item.hidden = !matches; // hidden items are also skipped by keyboard Tab
    if (matches) marker.addTo(map);
    else marker.remove();
  });
}

// Fills the details panel under the map and shows the favorite button for that spot
function showDetails(spot) {
  document.getElementById("spot-details-text").textContent =
    `${spot.name}. Noise level: ${spot.noise}. Hours: ${spot.hours}.`;

  const favoriteButton = document.getElementById("favorite-btn");
  favoriteButton.dataset.spot = spot.name; // remember which spot the button is for
  favoriteButton.hidden = false;
  updateFavoriteButton(spot.name);
}

// Sets the favorite button's text to match whether the spot is saved
function updateFavoriteButton(name) {
  document.getElementById("favorite-btn").textContent =
    isFavorite(name) ? "Remove from favorites" : "Save as favorite";
}