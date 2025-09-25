// Глобальные переменные игры
let currentScreen = 'nickname-screen';
let gameState = 'menu'; // menu, playing, paused, dead
let canvas, ctx;
let player;
let gameObjects = [];
let particles = [];
let score = 0;
let gameSpeed = 3;
let cameraX = 0;
let keys = {};
let lastTime = 0;
let obstacleSpawner = 0;
let difficultyMultiplier = 1;

// Настройки игры
const GAME_CONFIG = {
    GRID_SIZE: 50,
    GRAVITY: 0.8,
    JUMP_FORCE: -15,
    MAX_FALL_SPEED: 20,
    CANVAS_HEIGHT: 400,
    PLAYER_START_X: 100,
    PLAYER_START_Y: 300
};

// Типы игровых режимов
const PLAYER_MODES = {
    CUBE: 'cube',
    SHIP: 'ship', 
    WAVE: 'wave',
    BALL: 'ball',
    SPIDER: 'spider',
    ROBOT: 'robot'
};

// Система сохранения данных
class SaveSystem {
    static save(key, data) {
        localStorage.setItem(`geometryRush_${key}`, JSON.stringify(data));
    }
    
    static load(key, defaultValue = null) {
        const stored = localStorage.getItem(`geometryRush_${key}`);
        return stored ? JSON.parse(stored) : defaultValue;
    }
    
    static remove(key) {
        localStorage.removeItem(`geometryRush_${key}`);
    }
}

// Класс игрока
class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.velocityX = 0;
        this.velocityY = 0;
        this.mode = PLAYER_MODES.CUBE;
        this.size = GAME_CONFIG.GRID_SIZE * 0.8;
        this.gravityDirection = 1; // 1 = вниз, -1 = вверх
        this.onGround = false;
        this.jumpHeld = false;
        this.robotJumpTime = 0;
        this.angle = 0;
        this.skin = SaveSystem.load('playerSkin', 'default');
    }
    
    update() {
        this.handleInput();
        this.updatePhysics();
        this.updatePosition();
        this.checkBounds();
    }
    
    handleInput() {
        const isJumping = keys.space || keys.mouseDown || keys.touch;
        
        switch(this.mode) {
            case PLAYER_MODES.CUBE:
                this.handleCubeInput(isJumping);
                break;
            case PLAYER_MODES.SHIP:
                this.handleShipInput(isJumping);
                break;
            case PLAYER_MODES.WAVE:
                this.handleWaveInput(isJumping);
                break;
            case PLAYER_MODES.BALL:
                this.handleBallInput(isJumping);
                break;
            case PLAYER_MODES.SPIDER:
                this.handleSpiderInput(isJumping);
                break;
            case PLAYER_MODES.ROBOT:
                this.handleRobotInput(isJumping);
                break;
        }
    }
    
    handleCubeInput(isJumping) {
        if (isJumping && this.onGround && !this.jumpHeld) {
            this.velocityY = GAME_CONFIG.JUMP_FORCE * this.gravityDirection;
            this.onGround = false;
            this.jumpHeld = true;
        } else if (!isJumping) {
            this.jumpHeld = false;
        }
    }
    
    handleShipInput(isJumping) {
        if (isJumping) {
            this.velocityY -= 1.2 * this.gravityDirection;
        } else {
            this.velocityY += 0.8 * this.gravityDirection;
        }
        // Поворот корабля в зависимости от скорости
        this.angle = Math.atan2(this.velocityY, gameSpeed) * (180 / Math.PI);
    }
    
    handleWaveInput(isJumping) {
        const waveSpeed = 8;
        if (isJumping) {
            this.velocityY = -waveSpeed * this.gravityDirection;
        } else {
            this.velocityY = waveSpeed * this.gravityDirection;
        }
        this.angle = this.velocityY > 0 ? 45 : -45;
    }
    
    handleBallInput(isJumping) {
        if (isJumping && !this.jumpHeld) {
            this.gravityDirection *= -1;
            this.jumpHeld = true;
        } else if (!isJumping) {
            this.jumpHeld = false;
        }
    }
    
    handleSpiderInput(isJumping) {
        if (isJumping && !this.jumpHeld) {
            this.gravityDirection *= -1;
            // Телепортация на противоположную сторону
            if (this.gravityDirection === 1) {
                this.y = GAME_CONFIG.CANVAS_HEIGHT - GAME_CONFIG.GRID_SIZE;
            } else {
                this.y = GAME_CONFIG.GRID_SIZE;
            }
            this.velocityY = 0;
            this.jumpHeld = true;
        } else if (!isJumping) {
            this.jumpHeld = false;
        }
    }
    
    handleRobotInput(isJumping) {
        if (isJumping && this.onGround) {
            this.robotJumpTime += 16; // ~1 frame
            if (this.robotJumpTime > 500) this.robotJumpTime = 500; // Максимум 500мс
        } else if (!isJumping && this.robotJumpTime > 0 && this.onGround) {
            // Прыжок от 0.5 до 3 клеток в зависимости от времени
            const jumpPower = 0.5 + (this.robotJumpTime / 500) * 2.5;
            this.velocityY = -(jumpPower * 10) * this.gravityDirection;
            this.robotJumpTime = 0;
            this.onGround = false;
        }
    }
    
    updatePhysics() {
        // Применяем гравитацию для всех режимов кроме wave
        if (this.mode !== PLAYER_MODES.WAVE) {
            this.velocityY += GAME_CONFIG.GRAVITY * this.gravityDirection;
        }
        
        // Ограничиваем скорость падения
        if (this.gravityDirection === 1) {
            this.velocityY = Math.min(this.velocityY, GAME_CONFIG.MAX_FALL_SPEED);
        } else {
            this.velocityY = Math.max(this.velocityY, -GAME_CONFIG.MAX_FALL_SPEED);
        }
    }
    
    updatePosition() {
        this.y += this.velocityY;
        
        // Проверка столкновения с землей
        const groundY = this.gravityDirection === 1 ? 
            GAME_CONFIG.CANVAS_HEIGHT - this.size :
            0;
        
        if ((this.gravityDirection === 1 && this.y >= groundY) ||
            (this.gravityDirection === -1 && this.y <= groundY)) {
            this.y = groundY;
            this.velocityY = 0;
            this.onGround = true;
        } else {
            this.onGround = false;
        }
    }
    
    checkBounds() {
        if (this.y < 0) {
            this.y = 0;
            this.velocityY = Math.max(0, this.velocityY);
        }
        if (this.y > GAME_CONFIG.CANVAS_HEIGHT - this.size) {
            this.y = GAME_CONFIG.CANVAS_HEIGHT - this.size;
            this.velocityY = Math.min(0, this.velocityY);
        }
    }
    
    draw() {
        ctx.save();
        ctx.translate(this.x + this.size/2, this.y + this.size/2);
        ctx.rotate(this.angle * Math.PI / 180);
        
        // Рисуем игрока в зависимости от режима
        switch(this.mode) {
            case PLAYER_MODES.CUBE:
                this.drawCube();
                break;
            case PLAYER_MODES.SHIP:
                this.drawShip();
                break;
            case PLAYER_MODES.WAVE:
                this.drawWave();
                break;
            case PLAYER_MODES.BALL:
                this.drawBall();
                break;
            case PLAYER_MODES.SPIDER:
                this.drawSpider();
                break;
            case PLAYER_MODES.ROBOT:
                this.drawRobot();
                break;
        }
        
        ctx.restore();
    }
    
    drawCube() {
        ctx.fillStyle = this.getSkinColor();
        ctx.fillRect(-this.size/2, -this.size/2, this.size, this.size);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.strokeRect(-this.size/2, -this.size/2, this.size, this.size);
    }
    
    drawShip() {
        ctx.fillStyle = this.getSkinColor();
        ctx.beginPath();
        ctx.moveTo(this.size/2, 0);
        ctx.lineTo(-this.size/3, -this.size/3);
        ctx.lineTo(-this.size/4, 0);
        ctx.lineTo(-this.size/3, this.size/3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }
    
    drawWave() {
        ctx.strokeStyle = this.getSkinColor();
        ctx.lineWidth = 6;
        ctx.beginPath();
        for (let i = -this.size/2; i <= this.size/2; i += 5) {
            const y = Math.sin(i * 0.2) * this.size/4;
            if (i === -this.size/2) ctx.moveTo(i, y);
            else ctx.lineTo(i, y);
        }
        ctx.stroke();
    }
    
    drawBall() {
        ctx.fillStyle = this.getSkinColor();
        ctx.beginPath();
        ctx.arc(0, 0, this.size/2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }
    
    drawSpider() {
        ctx.fillStyle = this.getSkinColor();
        // Тело паука
        ctx.fillRect(-this.size/3, -this.size/4, this.size*2/3, this.size/2);
        // Ноги
        ctx.strokeStyle = this.getSkinColor();
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
            const angle = (i * Math.PI) / 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(angle) * this.size/2, Math.sin(angle) * this.size/2);
            ctx.stroke();
        }
    }
    
    drawRobot() {
        ctx.fillStyle = this.getSkinColor();
        // Голова
        ctx.fillRect(-this.size/3, -this.size/2, this.size*2/3, this.size/2);
        // Тело
        ctx.fillRect(-this.size/4, -this.size/4, this.size/2, this.size/2);
        // Глаза
        ctx.fillStyle = '#fff';
        ctx.fillRect(-this.size/4, -this.size/3, this.size/8, this.size/8);
        ctx.fillRect(this.size/8, -this.size/3, this.size/8, this.size/8);
    }
    
    getSkinColor() {
        const skinColors = {
            default: '#1FB8CD',
            red: '#FF5459',
            green: '#4CAF50',
            blue: '#2196F3',
            yellow: '#FFEB3B',
            purple: '#9C27B0'
        };
        return skinColors[this.skin] || skinColors.default;
    }
    
    getBounds() {
        return {
            left: this.x,
            right: this.x + this.size,
            top: this.y,
            bottom: this.y + this.size
        };
    }
}

// Класс препятствий
class Obstacle {
    constructor(x, y, type, width = 1, height = 1) {
        this.x = x;
        this.y = y;
        this.type = type; // 'spike', 'block'
        this.width = width * GAME_CONFIG.GRID_SIZE;
        this.height = height * GAME_CONFIG.GRID_SIZE;
        this.skin = SaveSystem.load('obstacleSkin', 'default');
    }
    
    update() {
        // Препятствия не двигаются сами по себе
    }
    
    draw() {
        ctx.save();
        ctx.translate(this.x - cameraX, this.y);
        
        if (this.type === 'spike') {
            this.drawSpike();
        } else if (this.type === 'block') {
            this.drawBlock();
        }
        
        ctx.restore();
    }
    
    drawSpike() {
        ctx.fillStyle = this.getSkinColor();
        ctx.beginPath();
        ctx.moveTo(0, this.height);
        ctx.lineTo(this.width/2, 0);
        ctx.lineTo(this.width, this.height);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
    
    drawBlock() {
        ctx.fillStyle = this.getSkinColor();
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.strokeRect(0, 0, this.width, this.height);
    }
    
    getSkinColor() {
        const skinColors = {
            default: '#B4413C',
            dark: '#444444',
            neon: '#00FF00',
            ice: '#87CEEB'
        };
        return skinColors[this.skin] || skinColors.default;
    }
    
    getBounds() {
        return {
            left: this.x - cameraX,
            right: this.x - cameraX + this.width,
            top: this.y,
            bottom: this.y + this.height
        };
    }
    
    checkCollision(player) {
        const playerBounds = player.getBounds();
        const obstacleBounds = this.getBounds();
        
        return playerBounds.left < obstacleBounds.right &&
               playerBounds.right > obstacleBounds.left &&
               playerBounds.top < obstacleBounds.bottom &&
               playerBounds.bottom > obstacleBounds.top;
    }
}

// Класс орбов и пэдов
class Orb {
    constructor(x, y, type, color) {
        this.x = x;
        this.y = y;
        this.type = type; // 'orb', 'pad'
        this.color = color; // 'yellow', 'blue', 'pink', 'green', 'black', 'red'
        this.size = type === 'orb' ? 30 : GAME_CONFIG.GRID_SIZE;
        this.height = type === 'pad' ? GAME_CONFIG.GRID_SIZE / 8 : 30;
        this.used = false;
        this.pulseTime = 0;
    }
    
    update() {
        this.pulseTime += 16;
    }
    
    draw() {
        if (this.used) return;
        
        ctx.save();
        ctx.translate(this.x - cameraX + this.size/2, this.y + this.size/2);
        
        const pulse = Math.sin(this.pulseTime * 0.01) * 0.1 + 1;
        ctx.scale(pulse, pulse);
        
        if (this.type === 'orb') {
            this.drawOrb();
        } else if (this.type === 'pad') {
            this.drawPad();
        }
        
        ctx.restore();
    }
    
    drawOrb() {
        ctx.fillStyle = this.getColor();
        ctx.beginPath();
        ctx.arc(0, 0, this.size/2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        // Внутренний блеск
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath();
        ctx.arc(-this.size/6, -this.size/6, this.size/4, 0, Math.PI * 2);
        ctx.fill();
    }
    
    drawPad() {
        ctx.fillStyle = this.getColor();
        ctx.beginPath();
        ctx.arc(0, this.height/2, this.size/2, 0, Math.PI, true);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
    
    getColor() {
        const colors = {
            yellow: '#FFEB3B',
            blue: '#2196F3',
            pink: '#E91E63',
            green: '#4CAF50',
            black: '#424242',
            red: '#F44336'
        };
        return colors[this.color] || colors.yellow;
    }
    
    activate(player) {
        if (this.used) return;
        
        this.used = true;
        
        switch(this.color) {
            case 'yellow':
                player.velocityY = -18 * player.gravityDirection;
                break;
            case 'blue':
                player.gravityDirection *= -1;
                break;
            case 'pink':
                player.velocityY = -12 * player.gravityDirection;
                break;
            case 'green':
                player.gravityDirection *= -1;
                player.velocityY = -15 * player.gravityDirection;
                break;
            case 'black':
                player.velocityY = 25 * player.gravityDirection;
                break;
            case 'red':
                player.velocityY = -25 * player.gravityDirection;
                break;
        }
        
        // Создаем частицы
        this.createParticles();
    }
    
    createParticles() {
        for (let i = 0; i < 10; i++) {
            particles.push(new Particle(
                this.x - cameraX + this.size/2,
                this.y + this.size/2,
                this.getColor()
            ));
        }
    }
    
    checkActivation(player) {
        if (this.used) return false;
        
        const playerBounds = player.getBounds();
        const orbX = this.x - cameraX;
        
        const inRange = playerBounds.left < orbX + this.size &&
                       playerBounds.right > orbX &&
                       playerBounds.top < this.y + this.size &&
                       playerBounds.bottom > this.y;
        
        if (this.type === 'orb') {
            return inRange && (keys.space || keys.mouseDown || keys.touch);
        } else {
            return inRange; // Пэды активируются автоматически
        }
    }
}

// Класс порталов
class Portal {
    constructor(x, y, mode, gravity = null) {
        this.x = x;
        this.y = y;
        this.mode = mode; // null для порталов гравитации
        this.gravity = gravity; // 1 или -1
        this.width = GAME_CONFIG.GRID_SIZE;
        this.height = GAME_CONFIG.GRID_SIZE * 2;
        this.used = false;
    }
    
    update() {
        // Порталы не обновляются
    }
    
    draw() {
        ctx.save();
        ctx.translate(this.x - cameraX, this.y);
        
        // Внешняя рамка
        ctx.strokeStyle = this.getColor();
        ctx.lineWidth = 4;
        ctx.strokeRect(0, 0, this.width, this.height);
        
        // Внутреннее свечение
        ctx.fillStyle = this.getColor() + '40';
        ctx.fillRect(4, 4, this.width - 8, this.height - 8);
        
        ctx.restore();
    }
    
    getColor() {
        if (this.mode) {
            const modeColors = {
                [PLAYER_MODES.CUBE]: '#1FB8CD',
                [PLAYER_MODES.SHIP]: '#FF5722',
                [PLAYER_MODES.WAVE]: '#9C27B0',
                [PLAYER_MODES.BALL]: '#4CAF50',
                [PLAYER_MODES.SPIDER]: '#795548',
                [PLAYER_MODES.ROBOT]: '#607D8B'
            };
            return modeColors[this.mode];
        } else {
            return this.gravity === 1 ? '#2196F3' : '#FFEB3B';
        }
    }
    
    activate(player) {
        if (this.used) return;
        
        if (this.mode) {
            player.mode = this.mode;
            player.angle = 0;
            player.velocityY = 0;
        } else if (this.gravity) {
            player.gravityDirection = this.gravity;
        }
        
        this.used = true;
        setTimeout(() => { this.used = false; }, 1000);
    }
    
    checkActivation(player) {
        const playerBounds = player.getBounds();
        const portalBounds = {
            left: this.x - cameraX,
            right: this.x - cameraX + this.width,
            top: this.y,
            bottom: this.y + this.height
        };
        
        return playerBounds.left < portalBounds.right &&
               playerBounds.right > portalBounds.left &&
               playerBounds.top < portalBounds.bottom &&
               playerBounds.bottom > portalBounds.top;
    }
}

// Класс частиц
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 10;
        this.vy = (Math.random() - 0.5) * 10;
        this.life = 1;
        this.color = color;
        this.size = Math.random() * 6 + 2;
    }
    
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.2;
        this.life -= 0.02;
        this.size *= 0.98;
    }
    
    draw() {
        if (this.life <= 0) return;
        
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// Генератор уровней
class LevelGenerator {
    constructor() {
        this.lastObstacleX = 0;
        this.patterns = this.initPatterns();
    }
    
    initPatterns() {
        return {
            [PLAYER_MODES.CUBE]: [
                { obstacles: [{ type: 'spike', x: 0, y: GAME_CONFIG.CANVAS_HEIGHT - GAME_CONFIG.GRID_SIZE }] },
                { obstacles: [{ type: 'block', x: 0, y: GAME_CONFIG.CANVAS_HEIGHT - GAME_CONFIG.GRID_SIZE }] },
                { 
                    obstacles: [
                        { type: 'block', x: 0, y: GAME_CONFIG.CANVAS_HEIGHT - GAME_CONFIG.GRID_SIZE },
                        { type: 'block', x: GAME_CONFIG.GRID_SIZE, y: GAME_CONFIG.CANVAS_HEIGHT - GAME_CONFIG.GRID_SIZE * 2 }
                    ]
                }
            ],
            [PLAYER_MODES.SHIP]: [
                { obstacles: [{ type: 'block', x: 0, y: 100, width: 1, height: 1 }] },
                { obstacles: [{ type: 'block', x: 0, y: 250, width: 1, height: 1 }] }
            ]
        };
    }
    
    generate(playerMode, startX) {
        const modePatterns = this.patterns[playerMode] || this.patterns[PLAYER_MODES.CUBE];
        const pattern = modePatterns[Math.floor(Math.random() * modePatterns.length)];
        
        const spacing = 200 + Math.random() * 100 * difficultyMultiplier;
        
        pattern.obstacles.forEach(obs => {
            gameObjects.push(new Obstacle(
                startX + obs.x,
                obs.y,
                obs.type,
                obs.width || 1,
                obs.height || 1
            ));
        });
        
        // Случайно добавляем орбы
        if (Math.random() < 0.3) {
            const orbColors = ['yellow', 'blue', 'pink', 'green', 'red'];
            const orbColor = orbColors[Math.floor(Math.random() * orbColors.length)];
            gameObjects.push(new Orb(
                startX + 50 + Math.random() * 100,
                GAME_CONFIG.CANVAS_HEIGHT - GAME_CONFIG.GRID_SIZE - 50,
                'orb',
                orbColor
            ));
        }
        
        // Порталы режимов (редко)
        if (Math.random() < 0.1) {
            const modes = Object.values(PLAYER_MODES);
            const newMode = modes[Math.floor(Math.random() * modes.length)];
            gameObjects.push(new Portal(
                startX + 150,
                GAME_CONFIG.CANVAS_HEIGHT - GAME_CONFIG.GRID_SIZE * 2,
                newMode
            ));
        }
        
        return startX + spacing;
    }
}

// Управление игрой
class GameManager {
    constructor() {
        this.levelGenerator = new LevelGenerator();
        this.isPaused = false;
        this.isGameOver = false;
    }
    
    init() {
        canvas = document.getElementById('game-canvas');
        ctx = canvas.getContext('2d');
        
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
        
        this.setupControls();
        this.resetGame();
    }
    
    resizeCanvas() {
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;
        GAME_CONFIG.CANVAS_HEIGHT = rect.height;
    }
    
    setupControls() {
        // Клавиатура
        document.addEventListener('keydown', (e) => {
            if (e.code === 'Space') {
                e.preventDefault();
                keys.space = true;
            }
        });
        
        document.addEventListener('keyup', (e) => {
            if (e.code === 'Space') {
                keys.space = false;
            }
        });
        
        // Мышь
        canvas.addEventListener('mousedown', (e) => {
            if (!e.target.closest('#pause-btn')) {
                keys.mouseDown = true;
            }
        });
        
        canvas.addEventListener('mouseup', () => {
            keys.mouseDown = false;
        });
        
        // Касания
        canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            keys.touch = true;
        });
        
        canvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            keys.touch = false;
        });
        
        // Мобильная кнопка
        document.getElementById('mobile-jump').addEventListener('touchstart', (e) => {
            e.preventDefault();
            keys.touch = true;
        });
        
        document.getElementById('mobile-jump').addEventListener('touchend', (e) => {
            e.preventDefault();
            keys.touch = false;
        });
    }
    
    resetGame() {
        player = new Player(GAME_CONFIG.PLAYER_START_X, GAME_CONFIG.PLAYER_START_Y);
        gameObjects = [];
        particles = [];
        score = 0;
        gameSpeed = 3;
        cameraX = 0;
        obstacleSpawner = 0;
        difficultyMultiplier = 1;
        this.isGameOver = false;
        this.isPaused = false;
        
        // Генерируем начальные препятствия
        for (let i = 0; i < 10; i++) {
            obstacleSpawner = this.levelGenerator.generate(player.mode, obstacleSpawner);
        }
        
        this.updateScore();
    }
    
    update() {
        if (this.isPaused || this.isGameOver) return;
        
        // Обновляем игрока
        player.update();
        
        // Обновляем камеру
        cameraX += gameSpeed;
        
        // Увеличиваем счет
        score += gameSpeed / 10;
        
        // Постепенно увеличиваем сложность
        difficultyMultiplier = 1 + (score / 10000);
        gameSpeed = 3 + (score / 5000);
        
        // Генерируем новые препятствия
        if (obstacleSpawner < cameraX + canvas.width + 500) {
            obstacleSpawner = this.levelGenerator.generate(player.mode, obstacleSpawner);
        }
        
        // Обновляем игровые объекты
        gameObjects.forEach(obj => {
            obj.update();
            
            // Проверяем столкновения с препятствиями
            if (obj instanceof Obstacle && obj.checkCollision(player)) {
                this.gameOver();
            }
            
            // Проверяем активацию орбов и порталов
            if (obj instanceof Orb && obj.checkActivation(player)) {
                obj.activate(player);
            }
            
            if (obj instanceof Portal && obj.checkActivation(player)) {
                obj.activate(player);
            }
        });
        
        // Удаляем объекты за экраном
        gameObjects = gameObjects.filter(obj => obj.x > cameraX - 200);
        
        // Обновляем частицы
        particles.forEach(particle => particle.update());
        particles = particles.filter(particle => particle.life > 0);
        
        this.updateScore();
    }
    
    draw() {
        // Очищаем canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Рисуем фон
        this.drawBackground();
        
        // Рисуем игровые объекты
        gameObjects.forEach(obj => obj.draw());
        
        // Рисуем частицы
        particles.forEach(particle => particle.draw());
        
        // Рисуем игрока
        player.draw();
        
        // Рисуем землю
        this.drawGround();
    }
    
    drawBackground() {
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, '#87CEEB');
        gradient.addColorStop(1, '#4682B4');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    
    drawGround() {
        ctx.fillStyle = '#2F4F2F';
        ctx.fillRect(0, canvas.height - 20, canvas.width, 20);
    }
    
    updateScore() {
        document.getElementById('current-score').textContent = Math.floor(score);
    }
    
    gameOver() {
        this.isGameOver = true;
        gameState = 'dead';
        
        // Сохраняем результат
        this.saveScore();
        
        // Показываем экран смерти
        document.getElementById('final-score').textContent = Math.floor(score);
        document.getElementById('best-score').textContent = SaveSystem.load('bestScore', 0);
        showScreen('death-screen');
    }
    
    saveScore() {
        const currentScore = Math.floor(score);
        const bestScore = SaveSystem.load('bestScore', 0);
        
        if (currentScore > bestScore) {
            SaveSystem.save('bestScore', currentScore);
        }
        
        // Сохраняем в дневной лидерборд
        const today = new Date().toDateString();
        let dailyLeaderboard = SaveSystem.load('dailyLeaderboard', {});
        if (!dailyLeaderboard[today]) {
            dailyLeaderboard[today] = [];
        }
        
        const playerName = SaveSystem.load('playerName', 'Игрок');
        dailyLeaderboard[today].push({ name: playerName, score: currentScore });
        dailyLeaderboard[today].sort((a, b) => b.score - a.score);
        dailyLeaderboard[today] = dailyLeaderboard[today].slice(0, 10);
        
        SaveSystem.save('dailyLeaderboard', dailyLeaderboard);
        
        // Сохраняем в общий лидерборд
        let globalLeaderboard = SaveSystem.load('globalLeaderboard', []);
        globalLeaderboard.push({ name: playerName, score: currentScore });
        globalLeaderboard.sort((a, b) => b.score - a.score);
        globalLeaderboard = globalLeaderboard.slice(0, 50);
        
        SaveSystem.save('globalLeaderboard', globalLeaderboard);
    }
    
    pause() {
        this.isPaused = !this.isPaused;
        gameState = this.isPaused ? 'paused' : 'playing';
        
        if (this.isPaused) {
            showScreen('pause-screen');
        } else {
            hideAllScreens();
            showScreen('game-screen');
        }
    }
}

// Инициализация PWA
function initPWA() {
    // Регистрация Service Worker
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(console.error);
    }
    
    // Обработка установки PWA
    let deferredPrompt;
    window.addEventListener('beforeinstallprompt', (e) => {
        deferredPrompt = e;
    });
}

// Управление экранами
function showScreen(screenId) {
    hideAllScreens();
    document.getElementById(screenId).classList.remove('hidden');
    currentScreen = screenId;
}

function hideAllScreens() {
    document.querySelectorAll('.screen, .modal').forEach(screen => {
        screen.classList.add('hidden');
    });
}

// Система магазина
class ShopManager {
    constructor() {
        this.playerSkins = [
            { id: 'default', name: 'Стандартный', price: 0, owned: true },
            { id: 'red', name: 'Красный', price: 5, owned: false },
            { id: 'green', name: 'Зеленый', price: 5, owned: false },
            { id: 'blue', name: 'Синий', price: 5, owned: false },
            { id: 'yellow', name: 'Желтый', price: 10, owned: false },
            { id: 'purple', name: 'Фиолетовый', price: 10, owned: false }
        ];
        
        this.obstacleSkins = [
            { id: 'default', name: 'Стандартные', price: 0, owned: true },
            { id: 'dark', name: 'Темные', price: 8, owned: false },
            { id: 'neon', name: 'Неоновые', price: 12, owned: false },
            { id: 'ice', name: 'Ледяные', price: 15, owned: false }
        ];
        
        this.loadPurchases();
    }
    
    loadPurchases() {
        const ownedPlayerSkins = SaveSystem.load('ownedPlayerSkins', ['default']);
        const ownedObstacleSkins = SaveSystem.load('ownedObstacleSkins', ['default']);
        
        this.playerSkins.forEach(skin => {
            skin.owned = ownedPlayerSkins.includes(skin.id);
        });
        
        this.obstacleSkins.forEach(skin => {
            skin.owned = ownedObstacleSkins.includes(skin.id);
        });
    }
    
    renderShop() {
        this.renderPlayerSkins();
        this.renderObstacleSkins();
        this.updateCoinDisplay();
    }
    
    renderPlayerSkins() {
        const container = document.getElementById('players-shop');
        container.innerHTML = '';
        
        this.playerSkins.forEach(skin => {
            const skinEl = document.createElement('div');
            skinEl.className = 'shop-item';
            if (skin.owned) skinEl.classList.add('owned');
            if (SaveSystem.load('playerSkin', 'default') === skin.id) skinEl.classList.add('selected');
            
            skinEl.innerHTML = `
                <div class="shop-item-preview" style="background: ${this.getSkinColor(skin.id)}"></div>
                <div class="shop-item-name">${skin.name}</div>
                <div class="shop-item-price">${skin.price} монет</div>
                <button class="btn btn--sm shop-item-btn" data-skin="${skin.id}" data-type="player">
                    ${skin.owned ? (SaveSystem.load('playerSkin', 'default') === skin.id ? 'Выбран' : 'Выбрать') : 'Купить'}
                </button>
            `;
            
            container.appendChild(skinEl);
        });
    }
    
    renderObstacleSkins() {
        const container = document.getElementById('obstacles-shop');
        container.innerHTML = '';
        
        this.obstacleSkins.forEach(skin => {
            const skinEl = document.createElement('div');
            skinEl.className = 'shop-item';
            if (skin.owned) skinEl.classList.add('owned');
            if (SaveSystem.load('obstacleSkin', 'default') === skin.id) skinEl.classList.add('selected');
            
            skinEl.innerHTML = `
                <div class="shop-item-preview" style="background: ${this.getObstacleSkinColor(skin.id)}"></div>
                <div class="shop-item-name">${skin.name}</div>
                <div class="shop-item-price">${skin.price} монет</div>
                <button class="btn btn--sm shop-item-btn" data-skin="${skin.id}" data-type="obstacle">
                    ${skin.owned ? (SaveSystem.load('obstacleSkin', 'default') === skin.id ? 'Выбран' : 'Выбрать') : 'Купить'}
                </button>
            `;
            
            container.appendChild(skinEl);
        });
    }
    
    getSkinColor(skinId) {
        const colors = {
            default: '#1FB8CD',
            red: '#FF5459',
            green: '#4CAF50',
            blue: '#2196F3',
            yellow: '#FFEB3B',
            purple: '#9C27B0'
        };
        return colors[skinId] || colors.default;
    }
    
    getObstacleSkinColor(skinId) {
        const colors = {
            default: '#B4413C',
            dark: '#444444',
            neon: '#00FF00',
            ice: '#87CEEB'
        };
        return colors[skinId] || colors.default;
    }
    
    updateCoinDisplay() {
        const coins = SaveSystem.load('coins', 0);
        document.getElementById('shop-coin-count').textContent = coins;
    }
    
    buyOrSelectSkin(skinId, type) {
        const skins = type === 'player' ? this.playerSkins : this.obstacleSkins;
        const skin = skins.find(s => s.id === skinId);
        
        if (!skin) return;
        
        if (skin.owned) {
            // Выбираем скин
            SaveSystem.save(type === 'player' ? 'playerSkin' : 'obstacleSkin', skinId);
            this.renderShop();
        } else {
            // Покупаем скин
            const coins = SaveSystem.load('coins', 0);
            if (coins >= skin.price) {
                SaveSystem.save('coins', coins - skin.price);
                skin.owned = true;
                
                const ownedKey = type === 'player' ? 'ownedPlayerSkins' : 'ownedObstacleSkins';
                const owned = SaveSystem.load(ownedKey, type === 'player' ? ['default'] : ['default']);
                owned.push(skinId);
                SaveSystem.save(ownedKey, owned);
                
                SaveSystem.save(type === 'player' ? 'playerSkin' : 'obstacleSkin', skinId);
                this.renderShop();
            }
        }
    }
}

// Инициализация приложения
let gameManager;
let shopManager;

function initApp() {
    initPWA();
    
    gameManager = new GameManager();
    shopManager = new ShopManager();
    
    // Проверяем, есть ли сохраненный ник
    const savedName = SaveSystem.load('playerName');
    if (!savedName) {
        showScreen('nickname-screen');
    } else {
        showScreen('main-menu');
        updatePlayerInfo();
    }
    
    setupEventListeners();
    checkDailyRewards();
}

function setupEventListeners() {
    // Сохранение ника
    document.getElementById('save-nickname').addEventListener('click', () => {
        const nickname = document.getElementById('nickname-input').value.trim();
        if (nickname) {
            SaveSystem.save('playerName', nickname);
            showScreen('main-menu');
            updatePlayerInfo();
        }
    });
    
    // Главное меню
    document.getElementById('play-btn').addEventListener('click', startGame);
    document.getElementById('leaderboard-btn').addEventListener('click', () => {
        showLeaderboard();
        showScreen('leaderboard-screen');
    });
    document.getElementById('shop-btn').addEventListener('click', () => {
        shopManager.renderShop();
        showScreen('shop-screen');
    });
    document.getElementById('settings-btn').addEventListener('click', () => {
        showSettings();
        showScreen('settings-screen');
    });
    
    // Игровые кнопки
    document.getElementById('pause-btn').addEventListener('click', () => {
        gameManager.pause();
    });
    
    // Пауза
    document.getElementById('resume-btn').addEventListener('click', () => {
        gameManager.pause();
    });
    document.getElementById('restart-btn').addEventListener('click', () => {
        hideAllScreens();
        startGame();
    });
    document.getElementById('menu-btn').addEventListener('click', () => {
        hideAllScreens();
        showScreen('main-menu');
    });
    
    // Смерть
    document.getElementById('death-restart-btn').addEventListener('click', () => {
        hideAllScreens();
        startGame();
    });
    document.getElementById('death-menu-btn').addEventListener('click', () => {
        hideAllScreens();
        showScreen('main-menu');
    });
    
    // Лидерборд
    document.getElementById('daily-tab').addEventListener('click', () => {
        document.getElementById('daily-tab').classList.add('active');
        document.getElementById('global-tab').classList.remove('active');
        document.getElementById('daily-leaderboard').classList.remove('hidden');
        document.getElementById('global-leaderboard').classList.add('hidden');
    });
    document.getElementById('global-tab').addEventListener('click', () => {
        document.getElementById('global-tab').classList.add('active');
        document.getElementById('daily-tab').classList.remove('active');
        document.getElementById('global-leaderboard').classList.remove('hidden');
        document.getElementById('daily-leaderboard').classList.add('hidden');
    });
    document.getElementById('leaderboard-back').addEventListener('click', () => {
        showScreen('main-menu');
    });
    
    // Магазин
    document.getElementById('players-tab').addEventListener('click', () => {
        document.getElementById('players-tab').classList.add('active');
        document.getElementById('obstacles-tab').classList.remove('active');
        document.getElementById('players-shop').classList.remove('hidden');
        document.getElementById('obstacles-shop').classList.add('hidden');
    });
    document.getElementById('obstacles-tab').addEventListener('click', () => {
        document.getElementById('obstacles-tab').classList.add('active');
        document.getElementById('players-tab').classList.remove('active');
        document.getElementById('obstacles-shop').classList.remove('hidden');
        document.getElementById('players-shop').classList.add('hidden');
    });
    document.getElementById('shop-back').addEventListener('click', () => {
        showScreen('main-menu');
        updatePlayerInfo();
    });
    
    // Обработка покупок в магазине
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('shop-item-btn')) {
            const skinId = e.target.dataset.skin;
            const type = e.target.dataset.type;
            shopManager.buyOrSelectSkin(skinId, type);
        }
    });
    
    // Настройки
    document.getElementById('save-settings').addEventListener('click', () => {
        const newName = document.getElementById('settings-nickname').value.trim();
        if (newName) {
            SaveSystem.save('playerName', newName);
            showScreen('main-menu');
            updatePlayerInfo();
        }
    });
    document.getElementById('reset-progress').addEventListener('click', () => {
        if (confirm('Вы уверены, что хотите сбросить весь прогресс?')) {
            localStorage.clear();
            location.reload();
        }
    });
    document.getElementById('settings-back').addEventListener('click', () => {
        showScreen('main-menu');
    });
}

function startGame() {
    gameManager.init();
    gameManager.resetGame();
    gameState = 'playing';
    showScreen('game-screen');
    gameLoop();
}

function updatePlayerInfo() {
    const playerName = SaveSystem.load('playerName', 'Игрок');
    const coins = SaveSystem.load('coins', 0);
    
    document.getElementById('current-player').textContent = playerName;
    document.getElementById('coin-count').textContent = coins;
}

function showLeaderboard() {
    // Дневной лидерборд
    const today = new Date().toDateString();
    const dailyLeaderboard = SaveSystem.load('dailyLeaderboard', {})[today] || [];
    const dailyContainer = document.getElementById('daily-leaderboard');
    
    if (dailyLeaderboard.length === 0) {
        dailyContainer.innerHTML = '<div class="no-records">Пока нет записей</div>';
    } else {
        dailyContainer.innerHTML = dailyLeaderboard.map((entry, index) => `
            <div class="leaderboard-item">
                <div class="leaderboard-rank">${index + 1}</div>
                <div class="leaderboard-name">${entry.name}</div>
                <div class="leaderboard-score">${entry.score}</div>
            </div>
        `).join('');
    }
    
    // Общий лидерборд
    const globalLeaderboard = SaveSystem.load('globalLeaderboard', []);
    const globalContainer = document.getElementById('global-leaderboard');
    
    if (globalLeaderboard.length === 0) {
        globalContainer.innerHTML = '<div class="no-records">Пока нет записей</div>';
    } else {
        globalContainer.innerHTML = globalLeaderboard.slice(0, 10).map((entry, index) => `
            <div class="leaderboard-item">
                <div class="leaderboard-rank">${index + 1}</div>
                <div class="leaderboard-name">${entry.name}</div>
                <div class="leaderboard-score">${entry.score}</div>
            </div>
        `).join('');
    }
}

function showSettings() {
    const currentName = SaveSystem.load('playerName', '');
    document.getElementById('settings-nickname').value = currentName;
}

function checkDailyRewards() {
    const today = new Date().toDateString();
    const lastRewardDate = SaveSystem.load('lastRewardDate', '');
    
    if (lastRewardDate !== today) {
        // Проверяем, был ли игрок победителем вчерашнего дня
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toDateString();
        
        const dailyLeaderboard = SaveSystem.load('dailyLeaderboard', {});
        const yesterdayLeaderboard = dailyLeaderboard[yesterdayStr];
        
        if (yesterdayLeaderboard && yesterdayLeaderboard.length > 0) {
            const playerName = SaveSystem.load('playerName', '');
            if (yesterdayLeaderboard[0].name === playerName) {
                // Игрок был победителем вчера, даем монетку
                const coins = SaveSystem.load('coins', 0);
                SaveSystem.save('coins', coins + 1);
            }
        }
        
        SaveSystem.save('lastRewardDate', today);
    }
}

// Игровой цикл
function gameLoop(currentTime = 0) {
    if (gameState === 'playing') {
        const deltaTime = currentTime - lastTime;
        lastTime = currentTime;
        
        gameManager.update();
        gameManager.draw();
        
        requestAnimationFrame(gameLoop);
    }
}

// Запускаем приложение
document.addEventListener('DOMContentLoaded', initApp);