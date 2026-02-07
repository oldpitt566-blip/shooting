const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

// --- Device Detection ---
const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

let gameRunning = true;
let currentLevel = 1;
const maxLevel = 10;

const player = {
    x: canvas.width / 2,
    y: canvas.height / 2,
    size: 20,
    angle: 0,
    speed: 5,
    health: 100,
    hasPowerUp: false, // Add this property
    move: {
        up: false,
        down: false,
        left: false,
        right: false
    }
};

const powerUp = {
    x: 0,
    y: 0,
    size: 15,
    color: 'gold',
    active: false
};

let mouse = {
    x: 0,
    y: 0
};

// --- Touch State ---
let touch = {
    x: null,
    y: null,
    active: false
};

const bullets = [];
const enemyBullets = [];
const baseBulletSpeed = 5;
const enemies = [];

// --- Auto-fire mechanism for touch ---
let lastShotTime = 0;
const shotDelay = 150; // Milliseconds between shots

const levelConfig = [
    // level 1: Green Circles
    { enemyCount: 5, enemySpeed: 0.5, enemyBulletSpeed: 3, enemyShape: 'circle', enemyColor: 'green' },
    // level 2: Blue Squares
    { enemyCount: 7, enemySpeed: 0.6, enemyBulletSpeed: 3.2, enemyShape: 'square', enemyColor: 'blue' },
    // level 3: Red Triangles
    { enemyCount: 9, enemySpeed: 0.7, enemyBulletSpeed: 3.4, enemyShape: 'triangle', enemyColor: 'red' },
    // level 4: Yellow Circles
    { enemyCount: 11, enemySpeed: 0.8, enemyBulletSpeed: 3.6, enemyShape: 'circle', enemyColor: 'yellow' },
    // level 5: Cyan Squares
    { enemyCount: 13, enemySpeed: 0.9, enemyBulletSpeed: 3.8, enemyShape: 'square', enemyColor: 'cyan' },
    // level 6: Magenta Triangles
    { enemyCount: 15, enemySpeed: 1.0, enemyBulletSpeed: 4.0, enemyShape: 'triangle', enemyColor: 'magenta' },
    // level 7: Orange Circles
    { enemyCount: 17, enemySpeed: 1.1, enemyBulletSpeed: 4.2, enemyShape: 'circle', enemyColor: 'orange' },
    // level 8: Purple Squares
    { enemyCount: 20, enemySpeed: 1.2, enemyBulletSpeed: 4.4, enemyShape: 'square', enemyColor: 'purple' },
    // level 9: Brown Triangles
    { enemyCount: 23, enemySpeed: 1.3, enemyBulletSpeed: 4.6, enemyShape: 'triangle', enemyColor: 'brown' },
    // level 10: White Circles (more challenging)
    { enemyCount: 25, enemySpeed: 1.5, enemyBulletSpeed: 5.0, enemyShape: 'circle', enemyColor: 'white' },
];

function generateEnemies(count, speed, bulletSpeed, shape, color) {
    for (let i = 0; i < count; i++) {
        const size = Math.random() * 20 + 10;
        const x = Math.random() * (canvas.width - size * 2) + size;
        const y = Math.random() * (canvas.height - size * 2) + size;
        enemies.push({
            x,
            y,
            size,
            speed: speed,
            bulletSpeed: bulletSpeed,
            shootInterval: Math.random() * 2000 + 1000,
            lastShootTime: Date.now(),
            shape: shape, // Store shape
            color: color  // Store color
        });
    }
}

function startLevel(level) {
    // Clear old stuff
    enemies.length = 0;
    bullets.length = 0;
    enemyBullets.length = 0;
    
    // Reset power-up status
    player.hasPowerUp = false;
    
    // Spawn power-up at a random location
    powerUp.active = true;
    powerUp.x = Math.random() * (canvas.width - powerUp.size * 2) + powerUp.size;
    powerUp.y = Math.random() * (canvas.height - powerUp.size * 2) + powerUp.size;

    const config = levelConfig[level - 1];
    generateEnemies(config.enemyCount, config.enemySpeed, config.enemyBulletSpeed, config.enemyShape, config.enemyColor);
}

// --- Event Listeners based on device ---

if (!isMobile) {
    // Desktop controls
    document.addEventListener('keydown', (e) => {
        if (e.key === 'w' || e.key === 'W') player.move.up = true;
        if (e.key === 's' || e.key === 'S') player.move.down = true;
        if (e.key === 'a' || e.key === 'A') player.move.left = true;
        if (e.key === 'd' || e.key === 'D') player.move.right = true;
    });

    document.addEventListener('keyup', (e) => {
        if (e.key === 'w' || e.key === 'W') player.move.up = false;
        if (e.key === 's' || e.key === 'S') player.move.down = false;
        if (e.key === 'a' || e.key === 'A') player.move.left = false;
        if (e.key === 'd' || e.key === 'D') player.move.right = false;
    });

    document.addEventListener('mousemove', (e) => {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
    });

    document.addEventListener('mousedown', (e) => {
        if (!gameRunning) return;
        const angle = Math.atan2(e.clientY - player.y, e.clientX - player.x);
        shoot(angle);
    });
} else {
    // Mobile/Tablet controls
    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        touch.active = true;
        const touchEvent = e.touches[0];
        touch.x = touchEvent.clientX;
        touch.y = touchEvent.clientY;
    }, { passive: false }); // Add passive: false

    canvas.addEventListener('touchmove', (e) => {
        e.preventDefault();
        if (touch.active) {
            const touchEvent = e.touches[0];
            touch.x = touchEvent.clientX;
            touch.y = touchEvent.clientY;
        }
    }, { passive: false }); // Add passive: false

    canvas.addEventListener('touchend', (e) => {
        e.preventDefault();
        touch.active = false;
        // Reset touch coordinates to null to prevent player from moving to last point
        touch.x = null;
        touch.y = null;
    }, { passive: false }); // Add passive: false
}

function shoot(angle) {
    // Forward bullet
    bullets.push({
        x: player.x,
        y: player.y,
        size: 5,
        speedX: Math.cos(angle) * baseBulletSpeed,
        speedY: Math.sin(angle) * baseBulletSpeed
    });

    // Backward bullet if power-up is active
    if (player.hasPowerUp) {
        bullets.push({
            x: player.x,
            y: player.y,
            size: 5,
            speedX: Math.cos(angle + Math.PI) * baseBulletSpeed,
            speedY: Math.sin(angle + Math.PI) * baseBulletSpeed
        });
    }
}



function checkBoundaries(entity) {
    const halfSize = entity.size / 2;
    if (entity.x - halfSize < 0) entity.x = halfSize;
    if (entity.x + halfSize > canvas.width) entity.x = canvas.width - halfSize;
    if (entity.y - halfSize < 0) entity.y = halfSize;
    if (entity.y + halfSize > canvas.height) entity.y = canvas.height - halfSize;
}

function update() {
    if (!gameRunning) {
        if (player.health <= 0) {
            drawGameOver();
        } else {
            drawWinScreen();
        }
        return;
    }

    // --- Player Movement ---
    if (isMobile) {
        if (touch.active && touch.x !== null) {
            const angleToTouch = Math.atan2(touch.y - player.y, touch.x - player.x);
            const dist = Math.hypot(touch.x - player.x, touch.y - player.y);
            
            // Move player towards the touch point, but don't overshoot it
            if (dist > player.speed) {
                player.x += Math.cos(angleToTouch) * player.speed;
                player.y += Math.sin(angleToTouch) * player.speed;
            } else {
                player.x = touch.x;
                player.y = touch.y;
            }
            player.angle = angleToTouch; // Update player angle to touch direction
        }
    } else {
        // Keyboard movement
        if (player.move.up) player.y -= player.speed;
        if (player.move.down) player.y += player.speed;
        if (player.move.left) player.x -= player.speed;
        if (player.move.right) player.x += player.speed;
        // Mouse angle
        player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
    }
    checkBoundaries(player);


    // --- Power-up Collision Detection ---
    if (powerUp.active) {
        const dist = Math.hypot(player.x - powerUp.x, player.y - powerUp.y);
        if (dist - powerUp.size - player.size / 2 < 1) {
            powerUp.active = false;
            player.hasPowerUp = true;
        }
    }


    // --- Auto Firing for Mobile ---
    if (isMobile && touch.active) {
        const currentTime = Date.now();
        if (currentTime - lastShotTime > shotDelay) {
            shoot(player.angle); // Use the new shoot function
            lastShotTime = currentTime;
        }
    }


    // Bullet movement and collision (player bullets vs enemies)
    bullets.forEach((bullet, bulletIndex) => {
        bullet.x += bullet.speedX;
        bullet.y += bullet.speedY;

        if (bullet.x < 0 || bullet.x > canvas.width || bullet.y < 0 || bullet.y > canvas.height) {
            setTimeout(() => bullets.splice(bulletIndex, 1), 0);
        }

        enemies.forEach((enemy, enemyIndex) => {
            const dist = Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y);
            if (dist - enemy.size - bullet.size < 1) {
                setTimeout(() => {
                    enemies.splice(enemyIndex, 1);
                    bullets.splice(bulletIndex, 1);
                }, 0);
            }
        });
    });

    // Enemy movement and attack
    enemies.forEach((enemy) => {
        const angleToPlayer = Math.atan2(player.y - enemy.y, player.x - enemy.x);
        enemy.x += Math.cos(angleToPlayer) * enemy.speed;
        enemy.y += Math.sin(angleToPlayer) * enemy.speed;
        checkBoundaries(enemy);


        const currentTime = Date.now();
        if (currentTime - enemy.lastShootTime > enemy.shootInterval) {
            const bulletAngle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
            enemyBullets.push({
                x: enemy.x,
                y: enemy.y,
                size: 3,
                speedX: Math.cos(bulletAngle) * enemy.bulletSpeed,
                speedY: Math.sin(bulletAngle) * enemy.bulletSpeed
            });
            enemy.lastShootTime = currentTime;
        }
    });

    // Enemy bullet movement and collision (enemy bullets vs player)
    enemyBullets.forEach((eBullet, eBulletIndex) => {
        eBullet.x += eBullet.speedX;
        eBullet.y += eBullet.speedY;

        if (eBullet.x < 0 || eBullet.x > canvas.width || eBullet.y < 0 || eBullet.y > canvas.height) {
            setTimeout(() => enemyBullets.splice(eBulletIndex, 1), 0);
        }

        const dist = Math.hypot(eBullet.x - player.x, eBullet.y - player.y);
        if (dist - (player.size / 2) - eBullet.size < 1) {
            player.health -= 10;
            setTimeout(() => enemyBullets.splice(eBulletIndex, 1), 0);
            if (player.health <= 0) {
                gameRunning = false;
            }
        }
    });

    // Level progression
    if (enemies.length === 0 && gameRunning) {
        if (currentLevel < maxLevel) {
            currentLevel++;
            startLevel(currentLevel);
        } else {
            gameRunning = false; // Player wins
        }
    }


    draw();
    requestAnimationFrame(update);
}

function drawEnemy(enemy) {
    ctx.fillStyle = enemy.color;
    ctx.beginPath();
    const halfSize = enemy.size / 2;

    switch (enemy.shape) {
        case 'circle':
            ctx.arc(enemy.x, enemy.y, halfSize, 0, Math.PI * 2);
            break;
        case 'square':
            ctx.fillRect(enemy.x - halfSize, enemy.y - halfSize, enemy.size, enemy.size);
            break;
        case 'triangle':
            ctx.moveTo(enemy.x, enemy.y - halfSize);
            ctx.lineTo(enemy.x + halfSize, enemy.y + halfSize);
            ctx.lineTo(enemy.x - halfSize, enemy.y + halfSize);
            ctx.closePath();
            break;
    }
    ctx.fill();
}


function drawPowerUp() {
    if (!powerUp.active) return;

    ctx.fillStyle = powerUp.color;
    ctx.beginPath();
    ctx.save();
    ctx.translate(powerUp.x, powerUp.y);
    ctx.moveTo(0, 0 - powerUp.size);
    for (let i = 0; i < 5; i++) {
        ctx.rotate(Math.PI / 5);
        ctx.lineTo(0, 0 - (powerUp.size * 0.5));
        ctx.rotate(Math.PI / 5);
        ctx.lineTo(0, 0 - powerUp.size);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawPowerUp(); // Draw the power-up

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    ctx.fillStyle = 'white';
    ctx.fillRect(-player.size / 2, -player.size / 2, player.size, player.size);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(player.size, 0);
    ctx.strokeStyle = 'red';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'red';
    ctx.font = '20px Arial';
    ctx.fillText(`Health: ${player.health}`, 10, 30);
    ctx.fillText(`Level: ${currentLevel}`, 10, 60);

    bullets.forEach(bullet => {
        ctx.fillStyle = 'yellow';
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.size, 0, Math.PI * 2);
        ctx.fill();
    });

    enemies.forEach(enemy => {
        drawEnemy(enemy); // Use the new helper function
    });

    enemyBullets.forEach(eBullet => {
        ctx.fillStyle = 'red';
        ctx.beginPath();
        ctx.arc(eBullet.x, eBullet.y, eBullet.size, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawGameOver() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'white';
    ctx.font = '50px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Game Over', canvas.width / 2, canvas.height / 2);
    ctx.font = '20px Arial';
    ctx.fillText('Refresh to play again', canvas.width / 2, canvas.height / 2 + 50);
}

function drawWinScreen() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'gold';
    ctx.font = '50px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('You Win!', canvas.width / 2, canvas.height / 2);
    ctx.font = '20px Arial';
    ctx.fillText('You completed all 10 levels!', canvas.width / 2, canvas.height / 2 + 50);
}


startLevel(currentLevel);
update();