// Each object describes one building and its approximate rectangular answer area.
// Replace one entry with the instructor's required location once it is announced.
const locations = [
    { name: 'Bayramian Hall', bounds: { north: 34.24070, south: 34.23993, east: -118.53039, west: -118.53121 } },
    { name: 'Manzanita Hall', bounds: { north: 34.23770, south: 34.23700, east: -118.52972, west: -118.53042 } },
    { name: 'Bookstein Hall', bounds: { north: 34.24233, south: 34.24157, east: -118.53012, west: -118.53102 } },
    { name: 'Valera Hall', bounds: { north: 34.24009, south: 34.23941, east: -118.53178, west: -118.53248 } },
    { name: 'Extended University Commons', bounds: { north: 34.24092, south: 34.24024, east: -118.53265, west: -118.53329 } }
];

const question = document.getElementById('question');
const questionLabel = document.getElementById('question-label');
const progress = document.getElementById('progress');
const score = document.getElementById('score');
const timer = document.getElementById('timer');
const feedback = document.getElementById('feedback');
const history = document.getElementById('history');
const results = document.getElementById('results');
const restart = document.getElementById('restart');
const highScore = document.getElementById('high-score');
const storageKey = 'csun-map-quiz-best-v1';

let map;
let currentQuestion = 0;
let correctAnswers = 0;
let startTime = 0;
let timerInterval = null;
let playing = false;
let rectangles = [];
let best = loadBest();

// Called automatically by the Google Maps API when its script has loaded.
function initMap() {
    map = new google.maps.Map(document.getElementById('map'), {
        center: { lat: 34.2397, lng: -118.5315 },
        zoom: 17,
        mapTypeId: 'roadmap',
        renderingType: 'RASTER',
        disableDefaultUI: true,
        gestureHandling: 'none',
        disableDoubleClickZoom: true,
        keyboardShortcuts: false,
        clickableIcons: false,
        zoomControl: false,
        styles: [
            { featureType: 'all', elementType: 'labels', stylers: [{ visibility: 'off' }] },
            { featureType: 'poi', elementType: 'geometry', stylers: [{ saturation: -35 }] }
        ]
    });

    // Fit all quiz areas on screen once, without enabling user panning or zooming.
    const campusBounds = new google.maps.LatLngBounds();
    locations.forEach(function (location) {
        campusBounds.union(new google.maps.LatLngBounds(location.bounds));
    });
    map.fitBounds(campusBounds, 45);
    map.addListener('dblclick', checkAnswer);
    restart.addEventListener('click', startGame);
    restart.disabled = false;
    startGame();
}

// Clear the previous round, including its rectangles and timer.
function startGame() {
    clearInterval(timerInterval);
    rectangles.forEach(function (rectangle) { rectangle.setMap(null); });
    rectangles = [];
    currentQuestion = 0;
    correctAnswers = 0;
    score.textContent = '0';
    history.replaceChildren();
    results.hidden = true;
    feedback.className = '';
    feedback.textContent = 'Double-click the building on the map.';
    timer.textContent = '00:00';
    startTime = Date.now();
    playing = true;
    timerInterval = setInterval(updateTimer, 200);
    displayBest();
    showQuestion();
}

function showQuestion() {
    progress.textContent = (currentQuestion + 1) + ' / ' + locations.length;
    questionLabel.textContent = 'QUESTION ' + (currentQuestion + 1);
    question.textContent = 'Where is ' + locations[currentQuestion].name + '?';
}

// Compare the double-click coordinates with the current building's bounds.
function checkAnswer(event) {
    if (!playing || !event.latLng) return;

    const location = locations[currentQuestion];
    const bounds = new google.maps.LatLngBounds(location.bounds);
    const correct = bounds.contains(event.latLng);

    if (correct) correctAnswers++;
    score.textContent = correctAnswers;

    // Always reveal the real answer area, not the spot where the user guessed.
    const color = correct ? '#16803d' : '#dc2626';
    const rectangle = new google.maps.Rectangle({
        map: map,
        bounds: location.bounds,
        strokeColor: color,
        strokeOpacity: 1,
        strokeWeight: 2,
        fillColor: color,
        fillOpacity: 0.27,
        clickable: false
    });
    rectangles.push(rectangle);

    feedback.className = correct ? 'correct' : 'incorrect';
    feedback.textContent = location.name + ': ' + (correct ? 'Correct!' : 'Incorrect. The correct area is highlighted in red.');
    // Restart the CSS animation so repeated correct or incorrect answers still animate.
    void feedback.offsetWidth;
    feedback.classList.add('flash');

    const item = document.createElement('li');
    item.textContent = location.name;
    const outcome = document.createElement('span');
    outcome.textContent = correct ? 'Correct' : 'Incorrect';
    outcome.className = correct ? 'correct' : 'incorrect';
    item.appendChild(outcome);
    history.appendChild(item);

    currentQuestion++;
    if (currentQuestion === locations.length) finishGame();
    else showQuestion();
}

function formatTime(milliseconds) {
    const totalSeconds = Math.floor(milliseconds / 1000);
    const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    return minutes + ':' + seconds;
}

function updateTimer() {
    timer.textContent = formatTime(Date.now() - startTime);
}

function finishGame() {
    playing = false;
    clearInterval(timerInterval);
    const elapsed = Date.now() - startTime;
    timer.textContent = formatTime(elapsed);
    questionLabel.textContent = 'FINISHED';
    question.textContent = 'All five locations answered!';
    document.getElementById('final-score').textContent = correctAnswers + ' correct, ' + (locations.length - correctAnswers) + ' incorrect';
    document.getElementById('final-time').textContent = 'Completion time: ' + formatTime(elapsed);
    results.hidden = false;

    // More correct answers win; faster completion breaks a tie.
    if (!best || correctAnswers > best.score || (correctAnswers === best.score && elapsed < best.time)) {
        best = { score: correctAnswers, time: elapsed };
        try { localStorage.setItem(storageKey, JSON.stringify(best)); } catch (error) { /* Game still works if storage is blocked. */ }
    }
    displayBest();
}

function loadBest() {
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        if (saved && Number.isInteger(saved.score) && saved.score >= 0 && saved.score <= locations.length && Number.isFinite(saved.time) && saved.time >= 0) return saved;
    } catch (error) { /* Missing or unavailable storage is not fatal. */ }
    return null;
}

function displayBest() {
    highScore.textContent = best ? best.score + '/' + locations.length + ' · ' + formatTime(best.time) : '—';
}

function mapLoadError() {
    playing = false;
    clearInterval(timerInterval);
    restart.disabled = true;
    question.textContent = 'Map could not load';
    feedback.textContent = 'Check the API key, Maps JavaScript API settings, website restrictions, and internet connection. Then reload the page.';
    feedback.className = 'incorrect';
}

// Google calls this global function if API authentication fails.
window.gm_authFailure = mapLoadError;
window.initMap = initMap;
window.mapLoadError = mapLoadError;
displayBest();
