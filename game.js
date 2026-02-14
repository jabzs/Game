// CONFIGURATION
const GRID_SIZE = 60;
console.log("GAME.JS LOADED: Starting Execution");
const TILE_SIZE = 40;
const VIEWPORT_SIZE = 800; // Canvas resolution

// Debug overlay removed

const COSTS = {
    road: 10,
    residential: 50,
    commercial: 100,
    industrial: 150,
    power: 1000,
    water: 800,
    park: 500,
    dense_residential: 200,
    airport: 5000,
    school: 1500,
    hospital: 2500,
    police: 2000,
    demolish: 5
};

const COLORS = {
    empty: 'transparent',
    grass: '#10b981', // Emerald 500
    road: '#1e1e1e', // Asphalt Dark
    residential: '#22c55e',
    dense_residential: '#15803d',
    commercial: '#3b82f6',
    industrial: '#f59e0b',
    power: '#facc15',
    water: '#38bdf8',
    park: '#4ade80',
    airport: '#64748b',
    school: '#f472b6', // Pinkish
    hospital: '#f87171', // Reddish
    police: '#60a5fa', // Blueish
    heatmap: {
        power: 'rgba(250, 204, 21, 0.4)',
        water: 'rgba(56, 189, 248, 0.4)',
        pollution: 'rgba(168, 85, 247, 0.6)',
        happiness: 'rgba(74, 222, 128, 0.6)',
        desirability: 'rgba(251, 191, 36, 0.5)'
    }
};

const MILESTONES = [
    { name: 'Hamlet', xp: 0, unlock: ['residential', 'road', 'power', 'water', 'demolish', 'commercial', 'industrial'] },
    { name: 'Village', xp: 2000, unlock: ['park'] },
    { name: 'Town', xp: 10000, unlock: ['school', 'police'] },
    { name: 'City', xp: 50000, unlock: ['dense_residential', 'hospital'] },
    { name: 'Metropolis', xp: 200000, unlock: ['airport'] }
];

let state = {
    money: 5000,
    population: 0,
    happiness: 100,
    pollution: 0,
    year: 1,
    month: 1,
    day: 1,
    hour: 8,
    isTutorial: false,
    selectedTool: 'select',
    viewMode: 'normal',
    grid: [],
    traffic: [],
    crates: [],
    camera: { x: -400, y: -400 },
    demand: { r: 60, c: 40, i: 30 },
    stats: { power: 0, water: 0, pollution: 0 },
    isNight: false,
    milestoneIndex: 0,
    tutorialStep: 0,
    xp: 0,
    totalXp: 0,
    zoom: 1.0
};

// UI ELEMENTS
const canvas = document.getElementById('game-canvas');
const ctx = canvas ? canvas.getContext('2d') : null;
const elements = {
    money: document.getElementById('stat-money'),
    moneyDelta: document.getElementById('money-delta'),
    pop: document.getElementById('stat-pop'),
    happiness: document.getElementById('stat-happiness'),
    milestone: document.getElementById('stat-milestone'),
    time: document.getElementById('stat-time'),
    demandR: document.getElementById('demand-r'),
    demandC: document.getElementById('demand-c'),
    demandI: document.getElementById('demand-i'),
    supplyP: document.getElementById('supply-power'),
    supplyW: document.getElementById('supply-water'),
    news: document.getElementById('news-feed'),
    clockIcon: document.getElementById('day-night-indicator')
};

let lastMouseX = 0;
let lastMouseY = 0;

// RENDER LOOP
// RENDER HELPER: Draw detailed buildings
function drawBuilding(ctx, x, y, size, type, level, state) {
    const half = size / 2;
    const cx = x + half;
    const cy = y + half;

    ctx.save();

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(x + 2, y + 2, size, size);

    if (type === 'road') {
        ctx.fillStyle = COLORS.road;
        ctx.fillRect(x, y, size, size);

        // Lane markings (White dashed lines)
        ctx.strokeStyle = '#ffffff';
        ctx.setLineDash([8, 8]); // Longer dashes
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + half, y);
        ctx.lineTo(x + half, y + size);
        ctx.moveTo(x, y + half);
        ctx.lineTo(x + size, y + half);
        ctx.stroke();
        ctx.setLineDash([]);
    }
    else if (type === 'residential') {
        // Lawn
        ctx.fillStyle = COLORS.residential; // Green zone color for lawn
        ctx.fillRect(x, y, size, size);

        const padding = 6;
        const houseSize = size - padding * 2;
        const houseX = x + padding;
        const houseY = y + padding + 4; // Shifted down for perspective

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(houseX + 4, houseY + 4, houseSize, houseSize);

        // House Body (White/Cream)
        ctx.fillStyle = '#f8fafc'; // Slate 50
        ctx.fillRect(houseX, houseY, houseSize, houseSize);

        // Door
        ctx.fillStyle = '#7c2d12'; // Wood brown
        ctx.fillRect(houseX + houseSize / 2 - 3, houseY + houseSize - 8, 6, 8);

        // Windows
        ctx.fillStyle = '#93c5fd'; // Light blue glass
        ctx.fillRect(houseX + 3, houseY + 6, 6, 6);
        ctx.fillRect(houseX + houseSize - 9, houseY + 6, 6, 6);

        // Roof (Pitched / Gabled)
        ctx.fillStyle = '#b91c1c'; // Red Roof
        ctx.beginPath();
        // Triangle shape
        ctx.moveTo(houseX - 2, houseY); // Eaves left
        ctx.lineTo(houseX + houseSize / 2, houseY - 12); // Peak
        ctx.lineTo(houseX + houseSize + 2, houseY); // Eaves right
        ctx.closePath();
        ctx.fill();

        // Roof shading (one side darker)
        ctx.fillStyle = 'rgba(0,0,0,0.1)';
        ctx.beginPath();
        ctx.moveTo(houseX + houseSize / 2, houseY - 12);
        ctx.lineTo(houseX + houseSize + 2, houseY);
        ctx.lineTo(houseX + houseSize / 2, houseY);
        ctx.fill();

        // Level indicator (Stories / Larger House)
        if (level > 1) {
            // Add a second floor or extension visuals
            ctx.fillStyle = '#f1f5f9';
            ctx.fillRect(houseX + 4, houseY - 6, houseSize - 8, 6);
            // Re-draw roof higher? Simplified: just add a dormer window or chimney
            ctx.fillStyle = '#57534e'; // Chimney
            ctx.fillRect(houseX + 4, houseY - 10, 4, 8);
        }
    }
    else if (type === 'commercial') {
        ctx.fillStyle = '#bfdbfe'; // Pavement
        ctx.fillRect(x, y, size, size);

        // Building
        ctx.fillStyle = COLORS.commercial;
        ctx.fillRect(x + 5, y + 5, size - 10, size - 10);

        // Glass Windows
        ctx.fillStyle = '#93c5fd';
        ctx.fillRect(x + 8, y + 8, size - 16, 4);
        ctx.fillRect(x + 8, y + 16, size - 16, 4);
        if (level > 1) ctx.fillRect(x + 8, y + 24, size - 16, 4);
    }
    else if (type === 'industrial') {
        ctx.fillStyle = '#9ca3af'; // Concrete
        ctx.fillRect(x, y, size, size);

        // Factory
        ctx.fillStyle = COLORS.industrial;
        ctx.fillRect(x + 2, y + 10, size - 4, size - 12);

        // Smokestacks
        ctx.fillStyle = '#4b5563';
        ctx.fillRect(x + 4, y + 2, 6, 12);
        ctx.fillRect(x + 14, y + 2, 6, 12);

        // Smoke (Animated slightly by time)
        const offset = Math.sin(Date.now() / 200) * 2;
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath();
        ctx.arc(x + 7 + offset, y - 5, 4, 0, Math.PI * 2);
        ctx.arc(x + 17 + offset, y - 5, 5, 0, Math.PI * 2);
        ctx.fill();
    }
    else if (type === 'park') {
        ctx.fillStyle = '#86efac'; // Bright Grass
        ctx.fillRect(x, y, size, size);
        ctx.font = '20px serif';
        ctx.fillText('🌳', cx, cy);

        // Paths
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.stroke();
    }
    else {
        // Fallback for others (Services, Utilities)
        ctx.fillStyle = COLORS[type] || '#ccc';
        ctx.fillRect(x + 2, y + 2, size - 4, size - 4);

        // Border
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
    }

    ctx.restore();
}

// RENDER LOOP
function render() {
    try {
        // Clear Background (Under-world)
        ctx.fillStyle = '#064e3b';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.translate(state.camera.x, state.camera.y);
        ctx.scale(state.zoom, state.zoom);

        // World Grass Background
        ctx.fillStyle = '#065f46';
        ctx.fillRect(0, 0, GRID_SIZE * TILE_SIZE, GRID_SIZE * TILE_SIZE);

        // World Grid Lines (Visible hint)
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i <= GRID_SIZE; i++) {
            ctx.moveTo(i * TILE_SIZE, 0); ctx.lineTo(i * TILE_SIZE, GRID_SIZE * TILE_SIZE);
            ctx.moveTo(0, i * TILE_SIZE); ctx.lineTo(GRID_SIZE * TILE_SIZE, i * TILE_SIZE);
        }
        ctx.stroke();

        // Draw World Grid
        for (let y = 0; y < GRID_SIZE; y++) {
            for (let x = 0; x < GRID_SIZE; x++) {
                // Optimization: Cull off-screen tiles
                const wx = x * TILE_SIZE * state.zoom + state.camera.x;
                const wy = y * TILE_SIZE * state.zoom + state.camera.y;
                const drawSize = TILE_SIZE * state.zoom;

                if (wx < -drawSize || wy < -drawSize || wx > canvas.width || wy > canvas.height) continue;

                const tile = state.grid[y][x];
                const px = x * TILE_SIZE;
                const py = y * TILE_SIZE;

                // Empty tile (Grass)
                if (tile.type === 'empty') {
                    // Draw Tile "Grid" Border
                    ctx.strokeStyle = 'rgba(0,0,0,0.05)';
                    ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);

                    // Slight variation for texture
                    if ((x + y) % 2 === 0) {
                        ctx.fillStyle = 'rgba(255,255,255,0.03)';
                        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                    }
                    continue;
                }

                // Draw Building
                drawBuilding(ctx, px, py, TILE_SIZE, tile.type, tile.level, state);

                // Icons for services (Overlay on top of drawn building)
                ctx.fillStyle = 'white';
                ctx.font = '20px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';

                if (tile.type === 'power') ctx.fillText('⚡', px + TILE_SIZE / 2, py + TILE_SIZE / 2);
                else if (tile.type === 'water') ctx.fillText('💧', px + TILE_SIZE / 2, py + TILE_SIZE / 2);
                else if (tile.type === 'school') ctx.fillText('🏫', px + TILE_SIZE / 2, py + TILE_SIZE / 2);
                else if (tile.type === 'hospital') ctx.fillText('🏥', px + TILE_SIZE / 2, py + TILE_SIZE / 2);
                else if (tile.type === 'police') ctx.fillText('🚓', px + TILE_SIZE / 2, py + TILE_SIZE / 2);
                else if (tile.type === 'airport') ctx.fillText('✈️', px + TILE_SIZE / 2, py + TILE_SIZE / 2);

                // Overlay Views
                if (state.viewMode !== 'normal') {
                    ctx.save();
                    if (state.viewMode === 'power') {
                        ctx.fillStyle = tile.powered ? COLORS.heatmap.power : 'rgba(0,0,0,0.5)';
                    } else if (state.viewMode === 'water') {
                        ctx.fillStyle = tile.watered ? COLORS.heatmap.water : 'rgba(0,0,0,0.5)';
                    } else if (state.viewMode === 'pollution') {
                        const val = Math.min(1, tile.pollution / 50);
                        ctx.fillStyle = `rgba(168, 85, 247, ${val})`;
                    } else if (state.viewMode === 'happiness') {
                        const h = tile.happiness / 100;
                        ctx.fillStyle = `rgba(${255 * (1 - h)}, ${255 * h}, 0, 0.4)`;
                    }
                    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                    ctx.restore();
                }
            }
        }

        // Draw Traffic
        updateTraffic();
        state.traffic.forEach(c => {
            ctx.fillStyle = c.color;
            ctx.shadowColor = 'black';
            ctx.shadowBlur = 4;
            ctx.beginPath();
            ctx.rect(c.x - 3, c.y - 3, 6, 6); // Car is a box now
            ctx.fill();
            ctx.shadowBlur = 0;
        });

        // Draw Bonus Crates
        drawBonusCrates(ctx);

        // Hover Effect
        const mouseX = (lastMouseX - state.camera.x);
        const mouseY = (lastMouseY - state.camera.y);
        const gx = Math.floor(mouseX / (TILE_SIZE * state.zoom));
        const gy = Math.floor(mouseY / (TILE_SIZE * state.zoom));
        if (gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE) {
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 2;
            ctx.strokeRect(gx * TILE_SIZE, gy * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        }

        ctx.restore();
        requestAnimationFrame(render);
    } catch (e) {
        logToScreen("RENDER CRASH: " + e.message);
        console.error("Render Crash:", e);
    }
}
// RESIZE LOGIC
function resizeCanvas() {
    const wrapper = document.getElementById('canvas-wrapper');
    if (wrapper && canvas) {
        canvas.width = wrapper.clientWidth;
        canvas.height = wrapper.clientHeight;
        requestAnimationFrame(render);
    }
}
window.addEventListener('resize', resizeCanvas);

// GUIDE CONTENT
const GUIDE_CONTENT = `
    <h3>🏗️ Getting Started</h3>
    <p>Welcome to City Architect! Your goal is to build a thriving city by managing resources, zoning land, and keeping your citizens happy.</p>
    
    <h3>Zones & Buildings</h3>
    <ul>
        <li><b>Residential (Green):</b> Where people live. Requires Road access.</li>
        <li><b>Commercial (Blue):</b> Shops and offices. Provides jobs and tax income.</li>
        <li><b>Industrial (Yellow):</b> Factories. Provides jobs but creates pollution. Keep away from homes!</li>
        <li><b>Roads:</b> Connect everything. Citizens won't move in without road access.</li>
    </ul>

    <h3>📊 RCI Demand (The Bars)</h3>
    <p>The colored bars at the top show what your city needs next:</p>
    <ul>
        <li><b style="color:#22c55e">Green (R):</b> Residential Demand. People want to move in! Build houses.</li>
        <li><b style="color:#3b82f6">Blue (C):</b> Commercial Demand. Sims want shops and jobs. Build commercial zones.</li>
        <li><b style="color:#f59e0b">Yellow (I):</b> Industrial Demand. The city needs more goods and jobs. Build industry.</li>
    </ul>

    <h3>Resources</h3>
    <ul>
        <li><b>⚡ Power:</b> Essential for all buildings. Build Power Plants.</li>
        <li><b>💧 Water:</b> Essential for life. Build Water Pumps.</li>
    </ul>

    <h3>Services</h3>
    <p>As your city grows, citizens will demand services:</p>
    <ul>
        <li><b>🌳 Parks:</b> Reduce pollution effects and boost happiness.</li>
        <li><b>🏫 Schools:</b> Educate citizens (Unlock at Pop 500).</li>
        <li><b>🚓 Police:</b> Keep crime low (Unlock at Pop 500).</li>
        <li><b>🏥 Hospitals:</b> Keep citizens healthy (Unlock at Pop 2000).</li>
    </ul>

    <h3>Controls</h3>
    <ul>
        <li><b>Left Click:</b> Select tool / Place building</li>
        <li><b>Drag (Inspect Tool):</b> Pan camera</li>
        <li><b>System Controls:</b> Save/Load/Reset are at the bottom right.</li>
    </ul>
`;

// TUTORIAL UPDATE
const TUTORIAL = {
    active: false,
    step: 0,
    steps: [
        {
            title: "Welcome Mayor!",
            text: "Welcome to City Architect. <br><br>Your goal: Build a huge metropolis.<br>Let's learn the basics.",
            target: null,
            check: () => true
        },
        {
            title: "Camera Controls",
            text: "Select the <b>Inspect Tool (🔍)</b> and <b>Drag</b> on the map to move the camera view.",
            target: '[data-tool="select"]',
            check: () => state.camera.x < -100 || state.camera.y < -100
        },
        {
            title: "Road Network",
            text: "Everything needs connection. Select the <b>Road Tool</b> and draw at least 5 segments.",
            target: '[data-tool="road"]',
            check: () => countType('road') >= 5
        },
        {
            title: "Residential Zones",
            text: "People need homes. Paint <b>Residential Zones (Green)</b> near your roads.",
            target: '[data-tool="residential"]',
            check: () => countType('residential') >= 3
        },
        {
            title: "Power & Water",
            text: "Homes are empty without utilities. Build a <b>Power Plant</b> and a <b>Water Pump</b>.",
            target: '[data-tool="power"]',
            check: () => countType('power') > 0 && countType('water') > 0
        },
        {
            title: "Commercial Zones",
            text: "Sims need basic shops. Build some <b>Commercial Zones (Blue)</b>.",
            target: '[data-tool="commercial"]',
            check: () => countType('commercial') > 0
        },
        {
            title: "Industrial Zones",
            text: "Industry provides jobs but renders pollution. Build <b>Industrial Zones (Yellow)</b> far away from homes.",
            target: '[data-tool="industrial"]',
            check: () => countType('industrial') > 0
        },
        {
            title: "Info Views",
            text: "Use the sidebar to check <b>Power</b> and <b>Water</b> coverage, or <b>Pollution</b> levels.",
            target: '.view-toggles',
            check: () => state.viewMode !== 'normal'
        },
        {
            title: "Game Guide",
            text: "You are ready! If you get lost, click the <b>Book Icon (📖)</b> in the bottom right for a full guide.",
            target: '#btn-guide',
            check: () => true
        }
    ]
};

function initTutorial() {
    TUTORIAL.active = true;
    TUTORIAL.step = 0;

    // Reset state
    const overlay = document.getElementById('tutorial-overlay');
    overlay.classList.remove('minimized');

    setupTutorialControls();
    showTutorialStep();
}

function setupTutorialControls() {
    const minBtn = document.getElementById('tut-minimize-btn');
    if (minBtn) {
        minBtn.onclick = toggleTutorial;
    }
    document.getElementById('tut-skip-btn').onclick = endTutorial;
}

function toggleTutorial() {
    const overlay = document.getElementById('tutorial-overlay');
    const btn = document.getElementById('tut-minimize-btn');
    overlay.classList.toggle('minimized');

    if (overlay.classList.contains('minimized')) {
        btn.innerText = "+";
        btn.title = "Expand Tutorial";
    } else {
        btn.innerText = "_";
        btn.title = "Minimize Tutorial";
    }
}

function showTutorialStep() {
    const data = TUTORIAL.steps[TUTORIAL.step];
    if (!data) {
        endTutorial();
        return;
    }

    // UI Overlay
    const overlay = document.getElementById('tutorial-overlay');
    document.getElementById('tut-title').innerText = data.title;
    document.getElementById('tut-text').innerHTML = data.text;
    overlay.classList.remove('hidden');

    // Highlight Button
    document.querySelectorAll('.highlight').forEach(el => el.classList.remove('highlight'));
    if (data.target) {
        const el = document.querySelector(data.target);
        if (el) el.classList.add('highlight');
    }

    const nextBtn = document.getElementById('tut-next-btn');
    nextBtn.onclick = () => {
        if (data.check()) {
            TUTORIAL.step++;
            showTutorialStep();
            addNews("Tutorial Step Completed!", "success");

            // Auto-expand if minimized to show new instructions
            if (overlay.classList.contains('minimized')) {
                toggleTutorial();
            }
        } else {
            addNews("Complete the task first!", "error");
        }
    };

    // Sidebar Toggles
    const toggleLeft = document.getElementById('toggle-left');
    if (toggleLeft) {
        toggleLeft.onclick = () => {
            const sidebar = document.getElementById('sidebar-left');
            const container = document.getElementById('game-container');
            sidebar.classList.toggle('collapsed');
            container.classList.toggle('left-collapsed');
            toggleLeft.innerText = sidebar.classList.contains('collapsed') ? '▶' : '◀';
            setTimeout(resizeCanvas, 350);
        };
    }

    const toggleRight = document.getElementById('toggle-right');
    if (toggleRight) {
        toggleRight.onclick = () => {
            const sidebar = document.getElementById('sidebar-right');
            const container = document.getElementById('game-container');
            sidebar.classList.toggle('collapsed');
            container.classList.toggle('right-collapsed');
            toggleRight.innerText = sidebar.classList.contains('collapsed') ? '◀' : '▶';
            setTimeout(resizeCanvas, 350);
        };
    }

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
        if (state.isTutorial) return;
        switch (e.key) {
            case '1': setTool('select'); break;
            case '2': setTool('road'); break;
            case '3': setTool('residential'); break;
            case '4': setTool('commercial'); break;
            case '5': setTool('industrial'); break;
            case 'Delete':
            case 'Backspace': setTool('demolish'); break;
        }
    });
}

function endTutorial() {
    TUTORIAL.active = false;
    document.getElementById('tutorial-overlay').classList.add('hidden');
    document.querySelectorAll('.highlight').forEach(el => el.classList.remove('highlight'));

    if (state.isTutorial) {
        localStorage.setItem('tutorial_complete_v1', 'true');
        state.isTutorial = false;

        if (confirm("Tutorial Completed! Would you like to build your real city now? (This will reset the tutorial map)")) {
            // Manual Reset instead of reload
            state.money = 5000;
            state.xp = 0;
            state.milestoneIndex = 0;
            state.grid = [];
            for (let y = 0; y < GRID_SIZE; y++) {
                state.grid[y] = [];
                for (let x = 0; x < GRID_SIZE; x++) {
                    state.grid[y][x] = { type: 'empty', level: 1, powered: false, watered: false, pollution: 0, happiness: 100, landValue: 50 };
                }
            }
            state.camera = { x: 0, y: 0 };
            updateUI();
            updateLockedTools();
            addNews("Your real city journey begins now!", "success");
        } else {
            addNews("Tutorial finished. Continue building or use Reset for a new city.", "info");
        }
    } else {
        addNews("Tutorial Completed. You are on your own now!");
    }
}

function countType(type) {
    let count = 0;
    for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
            if (state.grid[y][x].type === type) count++;
        }
    }
    return count;
}

function setupSystemControls() {
    // ... existing ...
    const guideBtn = document.getElementById('btn-guide');
    const guideModal = document.getElementById('guide-modal');
    const guideClose = document.getElementById('guide-close-btn');

    if (guideBtn) {
        guideBtn.onclick = () => {
            document.getElementById('guide-content').innerHTML = GUIDE_CONTENT;
            guideModal.classList.remove('hidden');
        };
    }
    if (guideClose) {
        guideClose.onclick = () => guideModal.classList.add('hidden');
    }

    // ... rest of setupSystemControls (re-bind existing)
    const saveBtn = document.getElementById('btn-save');
    const loadBtn = document.getElementById('btn-load');
    const helpBtn = document.getElementById('btn-help');
    const recenterBtn = document.getElementById('btn-recenter');
    const resetBtn = document.getElementById('btn-reset');

    if (saveBtn) saveBtn.onclick = saveGame;
    if (loadBtn) loadBtn.onclick = loadGame;
    if (helpBtn) helpBtn.onclick = initTutorial;
    if (recenterBtn) recenterBtn.onclick = recenterCamera;
    if (resetBtn) resetBtn.onclick = resetGame;
}

// ... (Rest of game.js) ... 
// Ensure renderBuilding handles new types visually
// In `renderBuilding`, allow default fallthrough for new types






// UTILITIES
function logToScreen(msg) {
    console.log(msg);
}

// INITIALIZE
// INITIALIZE
function init() {
    logToScreen("INIT: Function Called");

    // Setup UI Events immediately
    setupEvents();
    setupTooltips();
    setupSidebarToggles();
    if (typeof setupViewToggles === 'function') setupViewToggles();
    setupSystemControls();
    if (typeof setupFeedback === 'function') setupFeedback();

    // Initial Resize
    resizeCanvas();

    // Show Start Screen
    showStartScreen();
}

function showStartScreen() {
    const screen = document.getElementById('start-screen');
    const btnContinue = document.getElementById('btn-continue');

    // Check for save
    const save = localStorage.getItem('citySave_v2');
    if (save) {
        btnContinue.classList.remove('hidden');
    } else {
        btnContinue.classList.add('hidden');
    }

    screen.classList.remove('hidden');
}

function startNewGame() {
    if (confirm("Start a new city? Any unsaved progress will be lost.")) {
        localStorage.removeItem('citySave_v2');
        // Do NOT remove tutorial flag here to avoid loops
        document.getElementById('start-screen').classList.add('hidden');

        // Initialize Game State
        state.money = 5000;
        state.population = 0;
        state.xp = 0;
        state.milestoneIndex = 0;
        state.year = 1;
        state.month = 1;
        state.day = 1;
        state.demand = { r: 60, c: 40, i: 30 };
        state.stats = { power: 0, water: 0, pollution: 0 };
        state.camera = { x: 0, y: 0 };
        state.zoom = 1.0;
        state.crates = [];
        state.traffic = [];

        // Clean Grid
        state.grid = [];
        for (let y = 0; y < GRID_SIZE; y++) {
            state.grid[y] = [];
            for (let x = 0; x < GRID_SIZE; x++) {
                state.grid[y][x] = {
                    type: 'empty', level: 1,
                    powered: false, watered: false,
                    pollution: 0, happiness: 100, landValue: 50
                };
            }
        }

        // Start Loop
        resizeCanvas();
        requestAnimationFrame(render);

        // Check for existing completion
        const tutorialDone = localStorage.getItem('tutorial_complete_v1') === 'true';

        if (tutorialDone) {
            state.isTutorial = false;
            updateLockedTools(); // UNLOCK TOOLS FOR NEW CITY
            addNews("Welcome back, Mayor! Starting new city.", "success");
        } else {
            state.isTutorial = true;
            setTimeout(initTutorial, 800);
            updateLockedTools(); // SET INITIAL TOOL STATES
            addNews("Welcome! Let's learn how to play.", "info");
        }

        updateUI();
    }
}

function continueGame() {
    document.getElementById('start-screen').classList.add('hidden');

    const save = localStorage.getItem('citySave_v2');
    if (save) {
        loadGame();
        updateLockedTools();
        addNews("Welcome back, Mayor!", "success");
    }

    // Start Loop
    requestAnimationFrame(render);
    setInterval(tick, 1000);
    setInterval(autoSave, 60000);
}

// ... (keep setupViewToggles and setupEvents as is)

// (Functions moved to end or refactored)

function setupViewToggles() {
    document.querySelectorAll('.view-btn').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.viewMode = btn.dataset.view;
            addNews(`Switched to ${btn.innerText} view.`);
            canvas.style.cursor = 'crosshair'; // Reset cursor

            // Show Happiness Legend if in happiness view
            const legend = document.getElementById('happiness-legend');
            if (state.viewMode === 'happiness') legend.classList.remove('hidden');
            else legend.classList.add('hidden');
        };
    });
}

function setupEvents() {
    let isPanning = false;
    let startX, startY;

    // Mouse Tracking for Hover & Panning
    window.addEventListener('mousemove', e => {
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const scX = canvas.width / rect.width;
        const scY = canvas.height / rect.height;
        lastMouseX = (e.clientX - rect.left) * scX;
        lastMouseY = (e.clientY - rect.top) * scY;

        if (isPanning) {
            state.camera.x = lastMouseX - startX;
            state.camera.y = lastMouseY - startY;
        }
    });

    canvas.addEventListener('mousedown', (e) => {
        const rect = canvas.getBoundingClientRect();
        const scX = canvas.width / rect.width;
        const scY = canvas.height / rect.height;
        const clickX = (e.clientX - rect.left) * scX;
        const clickY = (e.clientY - rect.top) * scY;

        console.log("Canvas Click at:", clickX, clickY);
        addNews(`Click detected at ${Math.floor(clickX)},${Math.floor(clickY)}`, "info");

        // Supply Crates
        if (state.crates) {
            const wX = (clickX - state.camera.x) / state.zoom;
            const wY = (clickY - state.camera.y) / state.zoom;
            for (let i = 0; i < state.crates.length; i++) {
                const c = state.crates[i];
                if (Math.hypot(wX - c.x, wY - c.y) < 30) {
                    state.crates.splice(i, 1);
                    state.money += 500;
                    addNews("📦 Found a supply crate!", "success");
                    return;
                }
            }
        }

        // Action
        if (state.selectedTool === 'select') {
            isPanning = true;
            startX = clickX - state.camera.x;
            startY = clickY - state.camera.y;
            canvas.style.cursor = 'grabbing';
        } else {
            const gx = Math.floor((clickX - state.camera.x) / (TILE_SIZE * state.zoom));
            const gy = Math.floor((clickY - state.camera.y) / (TILE_SIZE * state.zoom));
            if (gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE) {
                placeBuilding(gx, gy);
            }
        }
    });

    window.addEventListener('mouseup', () => {
        isPanning = false;
        if (canvas) canvas.style.cursor = state.selectedTool === 'select' ? 'grab' : 'crosshair';
    });

    // Zoom Logic
    window.addEventListener('wheel', e => {
        e.preventDefault();
        const zoomSpeed = 0.1;
        if (e.deltaY > 0) state.zoom = Math.max(0.5, state.zoom - zoomSpeed);
        else state.zoom = Math.min(2.0, state.zoom + zoomSpeed);
    }, { passive: false });

    // Toolbar Buttons
    document.querySelectorAll('.tool-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.classList.contains('locked')) return;
            document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.selectedTool = btn.dataset.tool;
            canvas.style.cursor = state.selectedTool === 'select' ? 'grab' : 'crosshair';
            state.viewMode = ['power', 'water'].includes(state.selectedTool) ? state.selectedTool : 'normal';
        });
    });

    // Sidebar Toggles
    const toggleLeft = document.getElementById('toggle-left');
    if (toggleLeft) {
        toggleLeft.onclick = () => {
            const sidebar = document.getElementById('sidebar-left');
            const container = document.getElementById('game-container');
            sidebar.classList.toggle('collapsed');
            container.classList.toggle('left-collapsed');
            toggleLeft.innerText = sidebar.classList.contains('collapsed') ? '▶' : '◀';
            setTimeout(resizeCanvas, 350);
        };
    }

    const toggleRight = document.getElementById('toggle-right');
    if (toggleRight) {
        toggleRight.onclick = () => {
            const sidebar = document.getElementById('sidebar-right');
            const container = document.getElementById('game-container');
            sidebar.classList.toggle('collapsed');
            container.classList.toggle('right-collapsed');
            toggleRight.innerText = sidebar.classList.contains('collapsed') ? '◀' : '▶';
            setTimeout(resizeCanvas, 350);
        };
    }

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
        if (state.isTutorial) return;
        switch (e.key) {
            case '1': setTool('select'); break;
            case '2': setTool('road'); break;
            case '3': setTool('residential'); break;
            case '4': setTool('commercial'); break;
            case '5': setTool('industrial'); break;
            case 'Delete':
            case 'Backspace': setTool('demolish'); break;
        }
    });
}

function placeBuilding(x, y) {
    // Safety check for grid initialization
    console.log(`placeBuilding: ${x}, ${y}, Tool: ${state.selectedTool}`);

    if (!state.grid[y] || !state.grid[y][x]) {
        console.error("Grid access error", x, y);
        addNews("Error: Grid not ready!");
        return;
    }

    const tile = state.grid[y][x];
    const tool = state.selectedTool;

    if (tool === 'demolish') {
        if (tile.type !== 'empty') {
            state.money -= COSTS.demolish;
            tile.type = 'empty';
            tile.level = 1;
        }
        return;
    }

    // Check if occupied (unless it's just a level upgrade logic which is separate)
    if (tile.type !== 'empty') {
        addNews(`Failed: Spot is ${tile.type}`);
        return;
    }

    if (state.money < COSTS[tool]) {
        addNews(`Failed: Need ${COSTS[tool]}, have ${state.money}`, "error");
        return;
    }

    if (tile.type === 'empty' && state.money >= COSTS[tool]) {
        state.money -= COSTS[tool];
        tile.type = tool;
        addNews(`Success: Constructed ${tool} at ${x},${y}`);
        showFloater(elements.money, `-§${COSTS[tool]}`, "expense");
        updateSimulation();
    }
}

// SIMULATION
function tick() {
    console.log(`TICK (Day ${state.day})`);
    state.day++;
    if (state.day > 30) {
        state.day = 1;
        state.month++;
    }
    if (state.month > 12) {
        state.month = 1;
        state.year++;
    }

    state.isNight = (state.day > 15);
    elements.clockIcon.innerText = state.isNight ? "🌙 Night" : "🏙️ Day";

    // Demand fluctuation
    state.demand.r = Math.max(0, Math.min(100, (state.demand.r || 50) + (Math.random() - 0.5) * 5));
    state.demand.c = Math.max(0, Math.min(100, (state.demand.c || 30) + (Math.random() - 0.5) * 4));
    state.demand.i = Math.max(0, Math.min(100, (state.demand.i || 20) + (Math.random() - 0.5) * 3));

    updateSimulation();
    updateUI();
    if (Math.random() < 0.3) spawnTraffic();
    if (Math.random() < 0.05) spawnBonusCrate();
}

// RESIZE HANDLER


function updateSimulation() {
    let revenue = 0;
    let pop = 0;
    let pCap = 0, wCap = 0;
    let pUsed = 0, wUsed = 0;
    let totalHappiness = 0;
    let residentialCount = 0;

    // Reset grid stats
    for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
            const t = state.grid[y][x];
            t.pollution = (t.pollution || 0) * 0.9; // Decay
            if (t.type === 'industrial') t.pollution += 20;
            if (t.type === 'power') t.pollution += 10;
        }
    }

    // Spread pollution (simple blur)
    for (let y = 1; y < GRID_SIZE - 1; y++) {
        for (let x = 1; x < GRID_SIZE - 1; x++) {
            const t = state.grid[y][x];
            if (t.pollution > 1) {
                const spread = t.pollution * 0.1;
                state.grid[y + 1][x].pollution += spread;
                state.grid[y - 1][x].pollution += spread;
                state.grid[y][x + 1].pollution += spread;
                state.grid[y][x - 1].pollution += spread;
            }
        }
    }

    // Pass 1: Generators & Influences
    // Reset specific temporary stats if needed, or just do it here
    let parkMap = Array(GRID_SIZE).fill().map(() => Array(GRID_SIZE).fill(0));

    for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
            const t = state.grid[y][x];
            if (t.type === 'power') pCap += 100;
            if (t.type === 'water') wCap += 100;

            // Park Influence (Radius 4)
            if (t.type === 'park') {
                for (let dy = -4; dy <= 4; dy++) {
                    for (let dx = -4; dx <= 4; dx++) {
                        const ny = y + dy;
                        const nx = x + dx;
                        if (ny >= 0 && ny < GRID_SIZE && nx >= 0 && nx < GRID_SIZE) {
                            parkMap[ny][nx] = Math.min(40, parkMap[ny][nx] + 20); // Max 40 bonus from parks
                        }
                    }
                }
            }
        }
    }

    // Pass 2: Consumption & Effects
    for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
            const t = state.grid[y][x];
            if (t.type === 'empty') continue;

            // Calculate Happiness (Overhauled)
            let baseHappy = 100; // Optimistic start

            // Pollution Penalty (Reduced)
            // -1 happiness per 5 pollution, max -40
            const pollutionPenalty = Math.min(40, Math.floor(t.pollution / 5));
            baseHappy -= pollutionPenalty;

            // Park Bonus
            baseHappy += parkMap[y][x];

            t.happiness = Math.max(0, Math.min(100, baseHappy));
            t.landValue = t.happiness;

            if (t.type === 'road') revenue -= 1;
            else if (t.type === 'park') revenue -= 5;
            else if (['residential', 'commercial', 'industrial'].includes(t.type)) {
                t.powered = (pCap > pUsed);
                t.watered = (wCap > wUsed);
                if (t.powered) pUsed += 5;
                if (t.watered) wUsed += 5;

                if (t.type === 'residential') {
                    residentialCount++;

                    // Critical penalty for missing needs
                    if (!t.powered) t.happiness -= 30;
                    if (!t.watered) t.happiness -= 30;
                    t.happiness = Math.max(0, t.happiness); // Clamp again

                    totalHappiness += t.happiness;

                    const growthVal = (t.powered && t.watered && t.happiness > 60) ? 25 : 5; // BUFFED: 2.5x Growth
                    pop += growthVal * t.level;
                    revenue += 5 * t.level;

                    // BUFFED: 5x Upgrade Chance (was 0.01)
                    if (t.powered && t.watered && t.happiness > 80 && Math.random() < 0.05 && t.level < 5) {
                        t.level++;
                        addNews("A building upgraded!", "success");
                        // Visual feedback for upgrade
                        // showFloater(canvas, "⬆️", "success"); // Hard to target exact screen pos without projection
                    }
                } else if (t.type === 'commercial') {
                    revenue += 20 * t.level;
                } else if (t.type === 'industrial') {
                    revenue += 40 * t.level;
                }
            }
        }
    }

    state.population = pop;
    // FIX: Accurate income calculation. 
    // revenue is the calculated daily income.
    state.money += revenue;

    // XP Gain (Passive based on Population)
    // Formula: 1 XP per 10 pop per day? Or just 10% of pop.
    // Let's make it feel fast. 50% of Pop per day.
    const xpGain = Math.max(10, Math.floor(state.population * 0.5));
    state.xp = (state.xp || 0) + xpGain;

    state.stats.power = pCap > 0 ? (pUsed / pCap) * 100 : 0;
    state.stats.water = wCap > 0 ? (wUsed / wCap) * 100 : 0;
    state.stats.pollution = Math.min(100, pUsed / 2);
    const oldHappy = state.happiness || 100;
    state.happiness = residentialCount > 0 ? Math.floor(totalHappiness / residentialCount) : 100; // Default 100 if no residents

    // Feedback for Happiness Change
    if (Math.abs(state.happiness - oldHappy) >= 2) {
        const isUp = state.happiness > oldHappy;
        showFloater(elements.happiness, isUp ? "😊 Rising!" : "😡 Falling!", isUp ? "success" : "error");
    }

    checkMilestones();

    // UI Updates
    const delta = Math.floor(revenue);
    elements.moneyDelta.innerText = (delta >= 0 ? "+" : "") + `§${delta}`;
    elements.moneyDelta.className = "delta " + (delta >= 0 ? "plus" : "minus");
}

function checkMilestones() {
    const next = MILESTONES[state.milestoneIndex + 1];
    if (next && (state.xp || 0) >= next.xp) {
        state.milestoneIndex++;
        addNews(`🎉 Level Up: ${next.name}!`, "success");
        addNews(`Unlocked: ${next.unlock.join(', ')}`, "success");
        updateLockedTools();
    }
}

function updateUI() {
    elements.money.innerText = `§${Math.floor(state.money).toLocaleString()}`;
    elements.pop.innerText = Math.floor(state.population).toLocaleString();
    elements.time.innerText = `Year ${state.year}, Month ${state.month}, Day ${state.day}`;

    // New Stats
    elements.happiness.innerText = `${Math.floor(state.happiness)}%`;
    elements.milestone.innerText = `Lv.${state.milestoneIndex + 1}: ${MILESTONES[state.milestoneIndex].name}`;

    elements.demandR.style.width = `${state.demand.r}%`;
    elements.demandC.style.width = `${state.demand.c}%`;
    elements.demandI.style.width = `${state.demand.i}%`;

    elements.supplyP.style.width = `${Math.min(100, state.stats.power)}%`;
    elements.supplyW.style.width = `${Math.min(100, state.stats.water)}%`;

    // XP Bar Update
    const currentMilestone = MILESTONES[state.milestoneIndex];
    const nextMilestone = MILESTONES[state.milestoneIndex + 1];
    const barFill = document.getElementById('xp-bar-fill');
    const barText = document.getElementById('xp-text');

    if (nextMilestone) {
        const prevXp = currentMilestone.xp;
        const targetXp = nextMilestone.xp;
        const currentXp = state.xp || 0;

        // Progress within current level
        const progress = Math.min(100, Math.max(0, ((currentXp - prevXp) / (targetXp - prevXp)) * 100));

        if (barFill) barFill.style.width = `${progress}%`;
        if (barText) barText.innerText = `${Math.floor(currentXp).toLocaleString()} / ${targetXp.toLocaleString()} XP`;
    } else {
        // Max Level
        if (barFill) {
            barFill.style.width = '100%';
            barFill.style.background = '#fbbf24'; // Gold
        }
        if (barText) barText.innerText = "Max Level";
    }
}

function addNews(text, type = "info") {
    const el = document.createElement('div');
    el.className = `news-item ${type}`;
    el.innerText = text;
    elements.news.prepend(el);
    if (elements.news.children.length > 8) elements.news.lastElementChild.remove();
}

// (Moved to top)

function recenterCamera() {
    // Center of map: (GRID_SIZE * TILE_SIZE) / 2
    // Center of viewport: canvas.width / 2, canvas.height / 2
    // Camera pos = Center of Viewport - Center of Map (Scaled by Zoom)

    const mapCenter = (GRID_SIZE * TILE_SIZE * state.zoom) / 2;
    state.camera.x = (canvas.width / 2) - mapCenter;
    state.camera.y = (canvas.height / 2) - mapCenter;

    requestAnimationFrame(render);
    addNews("Camera recentered.");
}

function resetGame() {
    if (confirm("Are you sure? This will delete your city and start a new game.")) {
        localStorage.removeItem('citySave_v2'); // Correct key
        localStorage.removeItem('tutorial_complete_v1'); // Reset Tutorial
        location.reload();
    }
}

function saveGame() {
    const data = JSON.stringify(state);
    localStorage.setItem('citySave_v2', data); // New Version
    addNews("Game Saved (v2)!", "success");
    showFloater(elements.money, "Saved!", "income");
}

function loadGame() {
    const data = localStorage.getItem('citySave_v2');
    if (data) {
        try {
            state = JSON.parse(data);

            // Validate Camera
            if (!state.camera || isNaN(state.camera.x) || isNaN(state.camera.y)) {
                state.camera = { x: -400, y: -400 };
                console.log("Resetting invalid camera.");
            }

            // Validate/Expand Grid (Migration)
            if (state.grid.length < GRID_SIZE || state.grid[0].length < GRID_SIZE) {
                console.log("Migrating grid to larger size...");
                for (let y = 0; y < GRID_SIZE; y++) {
                    if (!state.grid[y]) state.grid[y] = [];
                    for (let x = 0; x < GRID_SIZE; x++) {
                        if (!state.grid[y][x]) {
                            state.grid[y][x] = {
                                type: 'empty', level: 1,
                                powered: false, watered: false,
                                pollution: 0, happiness: 50, landValue: 50
                            };
                        }
                    }
                }
            }

            // Double check validation
            if (!state.grid || state.grid.length === 0) {
                console.log("Grid Corrupted! Regenerating...");
                state.grid = [];
                for (let y = 0; y < GRID_SIZE; y++) {
                    state.grid[y] = [];
                    for (let x = 0; x < GRID_SIZE; x++) {
                        state.grid[y][x] = {
                            type: 'empty', level: 1,
                            powered: false, watered: false,
                            pollution: 0, happiness: 50, landValue: 50
                        };
                    }
                }
            }

            addNews("Game Loaded!", "success");
            updateUI();
        } catch (e) {
            console.error("Save Load Fail", e);
            addNews("Save file corrupted.", "error");
        }
    } else {
        addNews("No save found.", "error");
    }
}

function autoSave() {
    if (!state.isTutorial && state.population > 0) saveGame();
}

function showFloater(targetEl, text, type) {
    if (!targetEl) return;
    const rect = targetEl.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = `floater ${type}`;
    el.innerText = text;
    el.style.left = `${rect.left + 20}px`;
    el.style.top = `${rect.top}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1500);
}

// TRAFFIC SYSTEM
function spawnTraffic() {
    if (state.traffic.length > 50) return;

    // Find a random road tile
    let attempts = 0;
    while (attempts < 10) {
        const x = Math.floor(Math.random() * GRID_SIZE);
        const y = Math.floor(Math.random() * GRID_SIZE);
        if (state.grid[y][x].type === 'road') {
            state.traffic.push({
                x: x * TILE_SIZE + TILE_SIZE / 2,
                y: y * TILE_SIZE + TILE_SIZE / 2,
                vx: (Math.random() - 0.5) * 2,
                vy: (Math.random() - 0.5) * 2,
                color: ['#ef4444', '#3b82f6', '#eab308'][Math.floor(Math.random() * 3)]
            });
            break;
        }
        attempts++;
    }
}

function updateTraffic() {
    for (let i = state.traffic.length - 1; i >= 0; i--) {
        const c = state.traffic[i];
        c.x += c.vx;
        c.y += c.vy;

        // Remove if out of bounds (approximate)
        if (c.x < 0 || c.x > GRID_SIZE * TILE_SIZE || c.y < 0 || c.y > GRID_SIZE * TILE_SIZE) {
            state.traffic.splice(i, 1);
        }
    }
}

console.log("Calling init()...");
// GLOBAL ERROR CATCH
window.onerror = function (msg, url, line, col, error) {
    const err = `System Error: ${msg} @ Line ${line}`;
    if (typeof addNews === 'function') addNews(err, "error");
    else alert(err);
    return false;
};

init();

// BONUS SYSTEM & TOOLTIPS
function spawnBonusCrate() {
    if (!state.crates) state.crates = [];
    if (state.crates.length >= 5) return;

    // Random position
    const x = Math.random() * (GRID_SIZE * TILE_SIZE);
    const y = Math.random() * (GRID_SIZE * TILE_SIZE);

    state.crates.push({ x, y, life: 30 }); // 30 seconds
    addNews("📦 A supply crate has appeared!", "info");
}

function drawBonusCrates(ctx) {
    if (!state.crates) return;
    for (let c of state.crates) {
        c.life -= 0.016; // Approx 60fps? No, called in render loop.
        // Wait, life logic: if life is seconds, we need delta time.
        // Let's just use ticks in tick()? 
        // Logic moved to tick? No, draw needs to be smooth.
        // Let's decrement in tick() and just draw here.

        // Pulsating effect
        const scale = 1 + Math.sin(Date.now() / 200) * 0.2;
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(scale, scale);
        ctx.font = '30px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('📦', 0, 0);
        ctx.restore();
    }
}

function setupTooltips() {
    const tooltip = document.getElementById('tooltip');
    if (!tooltip) return;

    document.body.addEventListener('mousemove', (e) => {
        if (!tooltip.classList.contains('hidden')) {
            let top = e.clientY + 15;
            let left = e.clientX + 15;

            if (left + 200 > window.innerWidth) left = e.clientX - 215;
            if (top + 100 > window.innerHeight) top = e.clientY - 100;

            tooltip.style.top = `${top}px`;
            tooltip.style.left = `${left}px`;
        }
    });

    document.querySelectorAll('.tool-btn').forEach(btn => {
        btn.addEventListener('mouseenter', () => {
            const tool = btn.dataset.tool;
            const type = btn.dataset.tooltipType;

            let html = `<strong>${tool.charAt(0).toUpperCase() + tool.slice(1).replace('_', ' ')}</strong>`;

            if (type === 'locked') {
                html += `<span class="locked-req">🔒 ${btn.dataset.req}</span>`;
            } else {
                if (btn.dataset.cost) html += `<span class="cost">${btn.dataset.cost}</span>`;
            }

            tooltip.innerHTML = html;
            tooltip.classList.remove('hidden');
        });

        btn.addEventListener('mouseleave', () => {
            tooltip.classList.add('hidden');
            tooltip.classList.add('hidden');
        });
    });
}

// Override updateLockedTools with custom tooltip logic
function updateLockedTools() {
    let unlocked = [];
    for (let i = 0; i <= state.milestoneIndex; i++) {
        unlocked = unlocked.concat(MILESTONES[i].unlock);
    }
    unlocked.push('select', 'inspect');

    document.querySelectorAll('.tool-btn').forEach(btn => {
        const tool = btn.dataset.tool;

        // Find unlock level
        let unlockLevel = 0;
        let unlockName = "Start";
        for (let i = 0; i < MILESTONES.length; i++) {
            if (MILESTONES[i].unlock.includes(tool)) {
                unlockLevel = i + 1; // 1-based level
                unlockName = MILESTONES[i].name;
                break;
            }
        }

        const cost = COSTS[tool] || 0;

        if (unlocked.includes(tool) || tool === 'select' || tool === 'demolish') {
            btn.classList.remove('locked');
            btn.dataset.tooltipType = 'unlocked';
            btn.dataset.cost = cost > 0 ? `§${cost}` : 'Free';
        } else {
            btn.classList.add('locked');
            btn.dataset.tooltipType = 'locked';
            btn.dataset.req = `Requires Lv.${unlockLevel} ${unlockName}`;
        }

        // Clear native title
        btn.removeAttribute('title');
    });
}

function setupSidebarToggles() {
    const container = document.getElementById('game-container');
    const toggleLeft = document.getElementById('toggle-left');
    const toggleRight = document.getElementById('toggle-right');

    if (toggleLeft) {
        toggleLeft.onclick = (e) => {
            container.classList.toggle('left-collapsed');
            const collapsed = container.classList.contains('left-collapsed');
            e.target.innerText = collapsed ? '▶' : '◀';
            resizeCanvas();
        };
    }

    if (toggleRight) {
        toggleRight.onclick = (e) => {
            container.classList.toggle('right-collapsed');
            const collapsed = container.classList.contains('right-collapsed');
            e.target.innerText = collapsed ? '◀' : '▶';
            resizeCanvas();
        };
    }
}

// FEEDBACK SYSTEM
function setupFeedback() {
    const btn = document.getElementById('btn-feedback');
    const modal = document.getElementById('feedback-modal');
    const submitBtn = document.getElementById('btn-submit-feedback');
    const cancelBtn = document.getElementById('btn-cancel-feedback');
    const textarea = document.getElementById('feedback-text');

    if (btn) {
        btn.onclick = () => {
            modal.classList.remove('hidden');
            textarea.value = ''; // Clear previous
            textarea.focus();
        };
    }

    if (cancelBtn) {
        cancelBtn.onclick = () => {
            modal.classList.add('hidden');
        };
    }

    if (submitBtn) {
        submitBtn.onclick = () => {
            const text = textarea.value.trim();
            if (text.length === 0) {
                addNews("Please enter some feedback first!", "error");
                return;
            }

            // Simulate sending (Save to LocalStorage)
            try {
                const logs = JSON.parse(localStorage.getItem('feedback_logs_v1') || '[]');
                logs.push({
                    timestamp: new Date().toISOString(),
                    text: text,
                    version: 'v1.2.0'
                });
                localStorage.setItem('feedback_logs_v1', JSON.stringify(logs));

                console.log("Feedback Sent:", text);
                addNews("Feedback sent! Thank you, Mayor.", "success");

                // Close Modal
                modal.classList.add('hidden');

                // Button Animation
                if (btn) {
                    btn.classList.add('sent-anim');
                    setTimeout(() => btn.classList.remove('sent-anim'), 500);
                }

            } catch (e) {
                console.error("Feedback Error", e);
                addNews("Error saving feedback.", "error");
            }
        };
    }
}
