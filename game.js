
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const messageBox = document.getElementById("message");
const messageTitle = messageBox.querySelector("h2");
const messageText = messageBox.querySelector("p");
const startBtn = document.getElementById("startBtn");

const W = canvas.width;
const H = canvas.height;

const keys = {};

let gameRunning = false;
let gameOver = false;
let level = 0;
let score = 0;
let lives = 3;
let starsCollected = 0;
let timeLeft = 90;
let lastTime = 0;
let gustTimer = 0;
let gustActive = false;
let gustDirection = 1;
let selectedRing = 0;
let tetherAttached = false;
let tetherSnapped = false;
let snapTimer = 0;
let gateOpen = false;
let messageTimer = 0;

const levels = [
  {
    name: "EASY",
    target: [2, 4, 6],
    tokens: 4,
    time: 90,
    wind: 7,
    range: 250
  },
  {
    name: "MEDIUM",
    target: [3, 7, 1],
    tokens: 5,
    time: 75,
    wind: 5,
    range: 220
  },
  {
    name: "HARD",
    target: [6, 2, 5],
    tokens: 6,
    time: 60,
    wind: 3.5,
    range: 190
  }
];

let player = {
  x: 110,
  y: 400,
  speed: 220,
  radius: 15
};

let astrolabe = {
  x: 650,
  y: 270,
  radius: 95
};

let rings = [];
let tokens = [];
let particles = [];
let stars = [];

function random(min, max) {
  return Math.random() * (max - min) + min;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function currentLevel() {
  return levels[level];
}

function createBackgroundStars() {
  stars = [];

  for (let i = 0; i < 100; i++) {
    stars.push({
      x: random(0, W),
      y: random(0, H),
      size: random(1, 3),
      alpha: random(0.3, 1)
    });
  }
}

function createRings() {
  rings = [];

  for (let i = 0; i < 3; i++) {
    rings.push({
      angle: 0,
      target: currentLevel().target[i],
      locked: false,
      radius: 35 + i * 25
    });
  }
}

function createTokens() {
  tokens = [];

  for (let i = 0; i < currentLevel().tokens; i++) {
    tokens.push({
      x: random(250, 820),
      y: random(90, 450),
      vx: random(-25, 25),
      vy: random(-20, 20),
      radius: 10,
      collected: false
    });
  }
}

function resetLevel() {
  player.x = 110;
  player.y = 400;

  astrolabe.x = 650;
  astrolabe.y = 270;

  starsCollected = 0;
  timeLeft = currentLevel().time;
  gustTimer = 0;
  gustActive = false;
  selectedRing = 0;
  tetherAttached = false;
  tetherSnapped = false;
  snapTimer = 0;
  gateOpen = false;

  createRings();
  createTokens();

  updateHUD();
}

function startGame() {
  level = 0;
  score = 0;
  lives = 3;
  gameOver = false;
  gameRunning = true;

  resetLevel();

  messageBox.style.display = "none";
  lastTime = performance.now();

  requestAnimationFrame(gameLoop);
}

function updateHUD() {
  document.getElementById("level").textContent =
    "LEVEL " + (level + 1);

  document.getElementById("difficulty").textContent =
    currentLevel().name;

  document.getElementById("stars").textContent =
    starsCollected + " / " + currentLevel().tokens;

  document.getElementById("lives").textContent = lives;

  document.getElementById("timer").textContent =
    Math.max(0, Math.ceil(timeLeft));

  document.getElementById("score").textContent = score;
}

function showMessage(title, text, buttonText) {
  gameRunning = false;
  messageBox.style.display = "flex";

  messageTitle.textContent = title;
  messageText.textContent = text;
  startBtn.textContent = buttonText;
}

function loseLife(reason) {
  lives--;

  tetherAttached = false;
  tetherSnapped = true;
  snapTimer = 1.5;

  createParticles(player.x, player.y, "#ff6b8a", 15);

  if (lives <= 0) {
    gameOver = true;
    showMessage(
      "MISSION FAILED",
      reason + " Your score: " + score,
      "TRY AGAIN"
    );
  } else {
    player.x = 110;
    player.y = 400;
    timeLeft -= 5;
  }

  updateHUD();
}

function nextLevel() {
  score += 500;

  if (level < levels.length - 1) {
    level++;
    resetLevel();

    showMessage(
      "LEVEL COMPLETE!",
      "The sky gate opens. Prepare for " +
      currentLevel().name + " navigation!",
      "NEXT LEVEL"
    );
  } else {
    gameOver = true;

    showMessage(
      "VICTORY!",
      "You navigated all cloud docks before dawn! Final score: " +
      score,
      "PLAY AGAIN"
    );
  }
}

function fireHarpoon() {
  if (!gameRunning || tetherAttached) return;

  const d = distance(player, astrolabe);

  if (d < currentLevel().range) {
    tetherAttached = true;
    tetherSnapped = false;

    createParticles(astrolabe.x, astrolabe.y, "#7deaff", 10);
  } else {
    showFloatingText(
      player.x,
      player.y - 30,
      "OUT OF RANGE!",
      "#ff9b9b"
    );
  }
}

function toggleTether() {
  if (tetherAttached) {
    tetherAttached = false;
    return;
  }

  fireHarpoon();
}

function rotateRing(direction) {
  if (!gameRunning || !tetherAttached) return;

  const ring = rings[selectedRing];

  if (ring.locked) return;

  ring.angle =
    (ring.angle + direction + 12) % 12;

  createParticles(
    astrolabe.x,
    astrolabe.y,
    "#ffd76a",
    3
  );

  updateHUD();
}

function lockRing() {
  if (!gameRunning || !tetherAttached) return;

  const ring = rings[selectedRing];

  if (ring.locked) return;

  if (ring.angle === ring.target) {
    ring.locked = true;

    score += 100;

    createParticles(
      astrolabe.x,
      astrolabe.y,
      "#7dffb3",
      25
    );

    showFloatingText(
      astrolabe.x,
      astrolabe.y - 100,
      "RING LOCKED!",
      "#7dffb3"
    );

    if (rings.every(r => r.locked)) {
      gateOpen = true;

      showFloatingText(
        astrolabe.x,
        astrolabe.y - 130,
        "SKY GATE OPEN!",
        "#ffe18a"
      );
    }
  } else {
    showFloatingText(
      astrolabe.x,
      astrolabe.y - 100,
      "BEARING MISMATCH",
      "#ff9b9b"
    );
  }

  updateHUD();
}

function collectTokens() {
  for (const token of tokens) {
    if (token.collected) continue;

    if (distance(player, token) < player.radius + token.radius) {
      token.collected = true;
      starsCollected++;
      score += 50;

      createParticles(token.x, token.y, "#ffe18a", 12);

      updateHUD();
    }
  }
}

function updatePlayer(dt) {
  let dx = 0;
  let dy = 0;

  if (keys["ArrowLeft"] || keys["a"]) dx--;
  if (keys["ArrowRight"] || keys["d"]) dx++;
  if (keys["ArrowUp"] || keys["w"]) dy--;
  if (keys["ArrowDown"] || keys["s"]) dy++;

  if (dx !== 0 || dy !== 0) {
    const length = Math.hypot(dx, dy);

    dx /= length;
    dy /= length;

    player.x += dx * player.speed * dt;
    player.y += dy * player.speed * dt;
  }

  if (gustActive) {
    player.x += gustDirection * 90 * dt;
  }

  player.x = Math.max(20, Math.min(W - 20, player.x));
  player.y = Math.max(60, Math.min(H - 20, player.y));

  if (tetherAttached) {
    const d = distance(player, astrolabe);

    if (d > currentLevel().range) {
      tetherAttached = false;
      tetherSnapped = true;
      snapTimer = 1.5;

      loseLife("Your winch cable snapped!");
    }
  }
}

function updateTokens(dt) {
  for (const token of tokens) {
    if (token.collected) continue;

    token.x += token.vx * dt;
    token.y += token.vy * dt;

    if (gustActive) {
      token.x += gustDirection * 170 * dt;
      token.y += random(-20, 20) * dt;
    }

    if (token.x < 20 || token.x > W - 20) {
      token.vx *= -1;
    }

    if (token.y < 70 || token.y > H - 20) {
      token.vy *= -1;
    }

    token.x = Math.max(20, Math.min(W - 20, token.x));
    token.y = Math.max(70, Math.min(H - 20, token.y));
  }
}

function updateWind(dt) {
  gustTimer += dt;

  if (gustTimer >= currentLevel().wind) {
    gustTimer = 0;
    gustActive = true;
    gustDirection = Math.random() < 0.5 ? -1 : 1;

    showFloatingText(
      W / 2,
      90,
      "⚡ WIND GUST!",
      "#9be9ff"
    );

    setTimeout(() => {
      gustActive = false;
    }, 1800);
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;

    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

function createParticles(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x,
      y,
      vx: random(-100, 100),
      vy: random(-100, 100),
      life: random(0.3, 1),
      color,
      size: random(2, 5)
    });
  }
}

function floatingTexts() {
  return particles.filter(p => p.text);
}

function showFloatingText(x, y, text, color) {
  particles.push({
    x,
    y,
    vx: 0,
    vy: -35,
    life: 1.2,
    color,
    text
  });
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);

  gradient.addColorStop(0, "#07102d");
  gradient.addColorStop(0.55, "#172b53");
  gradient.addColorStop(1, "#32496d");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  for (const star of stars) {
    ctx.globalAlpha = star.alpha;

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;

  drawCloud(150, 100, 1.2);
  drawCloud(450, 80, 0.8);
  drawCloud(800, 130, 1.1);

  drawCloud(120, 510, 1.5);
  drawCloud(500, 520, 1.3);
  drawCloud(820, 500, 1.6);
}

function drawCloud(x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = "#b8d8f0";
  ctx.globalAlpha = 0.18;

  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.arc(35, -10, 40, 0, Math.PI * 2);
  ctx.arc(70, 0, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawDock() {
  ctx.fillStyle = "#4a688a";

  ctx.beginPath();
  ctx.moveTo(0, 455);
  ctx.lineTo(160, 435);
  ctx.lineTo(300, 465);
  ctx.lineTo(470, 440);
  ctx.lineTo(650, 460);
  ctx.lineTo(900, 430);
  ctx.lineTo(900, 540);
  ctx.lineTo(0, 540);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#7597b9";
  ctx.fillRect(0, 455, W, 12);

  ctx.fillStyle = "#253f5e";
  ctx.fillRect(0, 467, W, 73);

  ctx.strokeStyle = "#9db9d8";
  ctx.lineWidth = 3;

  for (let x = 30; x < W; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, 467);
    ctx.lineTo(x, 535);
    ctx.stroke();
  }
}

function drawAstrolabe() {
  const x = astrolabe.x;
  const y = astrolabe.y;

  // Astrolabe central body
  ctx.fillStyle = "#c19b56";
  ctx.beginPath();
  ctx.arc(x, y, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#ffe3a0";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Outer frame
  ctx.strokeStyle = "#d6b36b";
  ctx.lineWidth = 5;

  ctx.beginPath();
  ctx.arc(x, y, 100, 0, Math.PI * 2);
  ctx.stroke();

  // Three rotating altitude rings
  rings.forEach((ring, i) => {
    const radius = ring.radius;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((ring.angle / 12) * Math.PI * 2);

    ctx.strokeStyle = ring.locked ? "#75ffb5" : "#71dfff";
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Bearing marker
    ctx.fillStyle = ring.locked ? "#75ffb5" : "#ffe18a";

    ctx.beginPath();
    ctx.arc(radius, 0, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Target bearing marker
    const targetAngle = (ring.target / 12) * Math.PI * 2;

    const tx = x + Math.cos(targetAngle) * radius;
    const ty = y + Math.sin(targetAngle) * radius;

    ctx.fillStyle = "#ff7c9d";

    ctx.beginPath();
    ctx.arc(tx, ty, 5, 0, Math.PI * 2);
    ctx.fill();

    // Ring labels
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px Arial";
    ctx.textAlign = "center";

    ctx.fillText(
      "R" + (i + 1),
      x,
      y - radius + 15
    );
  });

  ctx.fillStyle = "#ffe18a";
  ctx.font = "bold 14px Arial";
  ctx.textAlign = "center";

  ctx.fillText("ASTROLABE", x, y + 125);

  ctx.fillStyle = "#b9d7ff";
  ctx.font = "12px Arial";

  ctx.fillText(
    "TARGET BEARINGS",
    x,
    y + 145
  );
}

function drawTokens() {
  for (const token of tokens) {
    if (token.collected) continue;

    ctx.save();
    ctx.translate(token.x, token.y);

    ctx.fillStyle = "#ffe18a";
    ctx.shadowColor = "#ffe18a";
    ctx.shadowBlur = 15;

    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(8, -3);
    ctx.lineTo(12, 0);
    ctx.lineTo(8, 4);
    ctx.lineTo(0, 12);
    ctx.lineTo(-8, 4);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-8, -3);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);

  // Character body
  ctx.fillStyle = "#4ed8ff";

  ctx.beginPath();
  ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Helmet
  ctx.fillStyle = "#dffaff";

  ctx.beginPath();
  ctx.arc(0, -5, 10, 0, Math.PI * 2);
  ctx.fill();

  // Face visor
  ctx.fillStyle = "#163b62";
  ctx.fillRect(-7, -7, 14, 5);

  // Harpoon pack
  ctx.fillStyle = "#ffcb6a";
  ctx.fillRect(-17, -6, 5, 14);

  ctx.restore();
}

function drawTether() {
  if (!tetherAttached) return;

  ctx.strokeStyle = "#7deaff";
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);

  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(astrolabe.x, astrolabe.y);
  ctx.stroke();

  ctx.setLineDash([]);

  ctx.fillStyle = "#7deaff";
  ctx.font = "bold 12px Arial";
  ctx.textAlign = "center";

  ctx.fillText(
    "WINCH TETHER",
    (player.x + astrolabe.x) / 2,
    (player.y + astrolabe.y) / 2 - 12
  );
}

function drawWind() {
  if (!gustActive) return;

  ctx.strokeStyle = "#9be9ff";
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.7;

  for (let i = 0; i < 12; i++) {
    const x = random(0, W);
    const y = random(70, H - 30);

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + gustDirection * random(20, 70), y);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;

  ctx.fillStyle = "#9be9ff";
  ctx.font = "bold 18px Arial";
  ctx.textAlign = "center";

  ctx.fillText("WIND GUST!", W / 2, 40);
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);

    if (p.text) {
      ctx.fillStyle = p.color;
      ctx.font = "bold 16px Arial";
      ctx.textAlign = "center";
      ctx.fillText(p.text, p.x, p.y);
    } else {
      ctx.fillStyle = p.color;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;
}

function drawRingInstructions() {
  ctx.fillStyle = "#dcecff";
  ctx.font = "14px Arial";
  ctx.textAlign = "left";

  ctx.fillText(
    "Selected Ring: " + (selectedRing + 1),
    25,
    35
  );

  ctx.fillText(
    "Bearing: " + rings[selectedRing].angle,
    25,
    58
  );

  ctx.fillText(
    "Target: " + rings[selectedRing].target,
    25,
    81
  );

  ctx.fillText(
    "Tether: " + (tetherAttached ? "CONNECTED" : "DISCONNECTED"),
    25,
    104
  );

  if (tetherAttached) {
    ctx.fillStyle = "#ffe18a";

    ctx.fillText(
      "← → Rotate | ENTER Lock",
      25,
      130
    );
  }
}

function drawGate() {
  if (!gateOpen) return;

  ctx.strokeStyle = "#ffe18a";
  ctx.lineWidth = 8;
  ctx.shadowColor = "#ffe18a";
  ctx.shadowBlur = 25;

  ctx.beginPath();
  ctx.ellipse(820, 270, 45, 90, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.shadowBlur = 0;

  ctx.fillStyle = "#ffe18a";
  ctx.font = "bold 14px Arial";
  ctx.textAlign = "center";

  ctx.fillText("SKY GATE", 820, 385);
}

function update(dt) {
  if (!gameRunning) return;

  timeLeft -= dt;

  if (timeLeft <= 0) {
    timeLeft = 0;

    loseLife("Dawn arrived before you completed the mission!");

    if (lives > 0) {
      timeLeft = currentLevel().time;
    }

    updateHUD();
    return;
  }

  updatePlayer(dt);
  updateTokens(dt);
  updateWind(dt);
  updateParticles(dt);
  collectTokens();

  if (snapTimer > 0) {
    snapTimer -= dt;
  }

  if (
    gateOpen &&
    starsCollected >= currentLevel().tokens &&
    player.x > 760 &&
    player.y > 200 &&
    player.y < 350
  ) {
    nextLevel();
  }

  updateHUD();
}

function draw() {
  drawBackground();
  drawDock();
  drawTokens();
  drawAstrolabe();
  drawTether();
  drawPlayer();
  drawWind();
  drawParticles();
  drawRingInstructions();
  drawGate();
}

function gameLoop(timestamp) {
  if (!gameRunning) return;

  const dt = Math.min((timestamp - lastTime) / 1000, 0.04);
  lastTime = timestamp;

  update(dt);
  draw();

  if (gameRunning) {
    requestAnimationFrame(gameLoop);
  }
}

document.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();

  keys[key] = true;

  if (
    ["arrowup", "arrowdown", "arrowleft", "arrowright", " "]
      .includes(key)
  ) {
    event.preventDefault();
  }

  if (!gameRunning) return;

  if (key === " ") {
    fireHarpoon();
  }

  if (key === "e") {
    toggleTether();
  }

  if (key === "1") selectedRing = 0;
  if (key === "2") selectedRing = 1;
  if (key === "3") selectedRing = 2;

  if (key === "arrowleft") {
    rotateRing(-1);
  }

  if (key === "arrowright") {
    rotateRing(1);
  }

  if (key === "enter") {
    lockRing();
  }
});

document.addEventListener("keyup", event => {
  keys[event.key.toLowerCase()] = false;
});

startBtn.addEventListener("click", () => {
  if (gameOver || level === 0) {
    startGame();
  } else {
    gameRunning = true;
    messageBox.style.display = "none";
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
  }
});

createBackgroundStars();
resetLevel();
draw();
