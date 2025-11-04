// 游戏配置常量
const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;
const NEXT_BLOCK_SIZE = 20;

// DOM元素
const canvas = document.getElementById('tetris');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('nextPiece');
const nextCtx = nextCanvas.getContext('2d');
const scoreElement = document.getElementById('score');
const levelElement = document.getElementById('level');
const linesElement = document.getElementById('lines');
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const resetBtn = document.getElementById('resetBtn');
const gameOverElement = document.getElementById('gameOver');
const finalScoreElement = document.getElementById('finalScore');
const playAgainBtn = document.getElementById('playAgainBtn');
const themeBtn = document.getElementById('themeBtn');

// 设置画布尺寸
canvas.width = COLS * BLOCK_SIZE;
canvas.height = ROWS * BLOCK_SIZE;
nextCanvas.width = 4 * NEXT_BLOCK_SIZE;
nextCanvas.height = 4 * NEXT_BLOCK_SIZE;

// 方块颜色
const COLORS = [
    null,
    '#FF0D72',  // Z
    '#0DC2FF',  // S
    '#0DFF72',  // I
    '#F538FF',  // O
    '#FF8E0D',  // L
    '#FFE138',  // J
    '#3877FF'   // T
];

// 方块形状定义
const SHAPES = [
    [],
    // Z
    [[0, 0, 0],
     [1, 1, 0],
     [0, 1, 1]],
    // S
    [[0, 0, 0],
     [0, 1, 1],
     [1, 1, 0]],
    // I
    [[0, 0, 0, 0],
     [1, 1, 1, 1],
     [0, 0, 0, 0],
     [0, 0, 0, 0]],
    // O
    [[1, 1],
     [1, 1]],
    // L
    [[0, 0, 0],
     [1, 1, 1],
     [1, 0, 0]],
    // J
    [[0, 0, 0],
     [1, 1, 1],
     [0, 0, 1]],
    // T
    [[0, 0, 0],
     [1, 1, 1],
     [0, 1, 0]]
];

// 游戏状态变量
let board = [];
let score = 0;
let lines = 0;
let level = 1;
let dropInterval = 1000; // 初始下落速度（毫秒）
let dropCounter = 0;
let lastTime = 0;
let gameRunning = false;
let paused = false;

// 主题相关变量
const themes = ['classic', 'dark', 'colorful'];
const themeNames = ['经典', '暗黑', '彩色'];
let currentThemeIndex = 0;

// 当前方块和下一个方块
let currentPiece = null;
let nextPiece = null;

// 初始化游戏板
function initBoard() {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

// 创建新方块
function createPiece(type) {
    return {
        type: type || Math.floor(Math.random() * 7) + 1,
        shape: SHAPES[type || Math.floor(Math.random() * 7) + 1],
        x: Math.floor(COLS / 2) - Math.floor(SHAPES[type || 1][0].length / 2),
        y: 0
    };
}

// 绘制方块
function drawBlock(ctx, x, y, color, blockSize = BLOCK_SIZE) {
    ctx.fillStyle = color;
    ctx.fillRect(x * blockSize, y * blockSize, blockSize - 1, blockSize - 1);
    
    // 添加边框效果
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.strokeRect(x * blockSize, y * blockSize, blockSize - 1, blockSize - 1);
}

// 绘制游戏板
function drawBoard() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // 绘制游戏板上的方块
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            if (board[y][x]) {
                drawBlock(ctx, x, y, COLORS[board[y][x]]);
            }
        }
    }
    
    // 绘制当前方块
    if (currentPiece) {
        for (let y = 0; y < currentPiece.shape.length; y++) {
            for (let x = 0; x < currentPiece.shape[y].length; x++) {
                if (currentPiece.shape[y][x]) {
                    drawBlock(
                        ctx, 
                        currentPiece.x + x, 
                        currentPiece.y + y, 
                        COLORS[currentPiece.type]
                    );
                }
            }
        }
    }
}

// 绘制下一个方块预览
function drawNextPiece() {
    nextCtx.fillStyle = '#000';
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
    
    if (nextPiece) {
        // 居中显示下一个方块
        const offsetX = Math.floor((4 - nextPiece.shape[0].length) / 2);
        const offsetY = Math.floor((4 - nextPiece.shape.length) / 2);
        
        for (let y = 0; y < nextPiece.shape.length; y++) {
            for (let x = 0; x < nextPiece.shape[y].length; x++) {
                if (nextPiece.shape[y][x]) {
                    drawBlock(
                        nextCtx, 
                        offsetX + x, 
                        offsetY + y, 
                        COLORS[nextPiece.type],
                        NEXT_BLOCK_SIZE
                    );
                }
            }
        }
    }
}

// 检查方块位置是否有效
function isValidMove(piece, offsetX = 0, offsetY = 0) {
    for (let y = 0; y < piece.shape.length; y++) {
        for (let x = 0; x < piece.shape[y].length; x++) {
            if (piece.shape[y][x]) {
                const newX = piece.x + x + offsetX;
                const newY = piece.y + y + offsetY;
                
                // 检查边界
                if (newX < 0 || newX >= COLS || newY >= ROWS) {
                    return false;
                }
                
                // 检查与已有方块的碰撞（忽略顶部边界外的部分）
                if (newY >= 0 && board[newY][newX]) {
                    return false;
                }
            }
        }
    }
    return true;
}

// 旋转方块
function rotate(piece) {
    const rotatedShape = Array.from({ length: piece.shape[0].length }, () => 
        Array(piece.shape.length).fill(0)
    );
    
    for (let y = 0; y < piece.shape.length; y++) {
        for (let x = 0; x < piece.shape[y].length; x++) {
            rotatedShape[x][piece.shape.length - 1 - y] = piece.shape[y][x];
        }
    }
    
    const rotatedPiece = {
        ...piece,
        shape: rotatedShape
    };
    
    // 如果旋转后位置无效，尝试墙踢（wall kick）
    if (!isValidMove(rotatedPiece)) {
        // 尝试向左移动
        if (isValidMove(rotatedPiece, -1, 0)) {
            rotatedPiece.x--;
        }
        // 尝试向右移动
        else if (isValidMove(rotatedPiece, 1, 0)) {
            rotatedPiece.x++;
        }
        // 尝试向上移动（对于I型方块有用）
        else if (isValidMove(rotatedPiece, 0, -1)) {
            rotatedPiece.y--;
        }
        // 如果都不行，放弃旋转
        else {
            return piece;
        }
    }
    
    return rotatedPiece;
}

// 将当前方块锁定到游戏板
function lockPiece() {
    for (let y = 0; y < currentPiece.shape.length; y++) {
        for (let x = 0; x < currentPiece.shape[y].length; x++) {
            if (currentPiece.shape[y][x]) {
                const boardY = currentPiece.y + y;
                const boardX = currentPiece.x + x;
                
                // 检查游戏是否结束（方块超出顶部）
                if (boardY < 0) {
                    gameOver();
                    return;
                }
                
                board[boardY][boardX] = currentPiece.type;
            }
        }
    }
    
    // 检查是否有完整的行可以消除
    checkLines();
    
    // 生成新方块
    spawnNextPiece();
}

// 检查并消除完整的行
function checkLines() {
    let linesCleared = 0;
    
    for (let y = ROWS - 1; y >= 0; y--) {
        if (board[y].every(cell => cell !== 0)) {
            // 移除当前行
            board.splice(y, 1);
            // 在顶部添加新行
            board.unshift(Array(COLS).fill(0));
            // 因为删除了一行，需要重新检查当前位置
            y++;
            linesCleared++;
        }
    }
    
    // 更新分数和等级
    if (linesCleared > 0) {
        lines += linesCleared;
        linesElement.textContent = lines;
        
        // 根据消除行数计算分数
        const linePoints = [0, 100, 300, 500, 800]; // 0, 1, 2, 3, 4行的分数
        score += linePoints[linesCleared] * level;
        scoreElement.textContent = score;
        
        // 更新等级（每消除10行升一级）
        const newLevel = Math.floor(lines / 10) + 1;
        if (newLevel > level) {
            level = newLevel;
            levelElement.textContent = level;
            // 增加下落速度
            dropInterval = Math.max(100, 1000 - (level - 1) * 100);
        }
    }
}

// 生成下一个方块
function spawnNextPiece() {
    // 使用预先准备好的下一个方块
    currentPiece = nextPiece || createPiece();
    // 生成新的下一个方块
    nextPiece = createPiece();
    // 绘制下一个方块预览
    drawNextPiece();
    
    // 检查新方块是否可以放置
    if (!isValidMove(currentPiece)) {
        gameOver();
    }
}

// 游戏结束
function gameOver() {
    gameRunning = false;
    paused = false;
    finalScoreElement.textContent = score;
    gameOverElement.style.display = 'flex';
    updateButtonStates();
}

// 移动方块
function movePiece(offsetX, offsetY) {
    if (!gameRunning || paused) return;
    
    if (isValidMove(currentPiece, offsetX, offsetY)) {
        currentPiece.x += offsetX;
        currentPiece.y += offsetY;
        drawBoard();
    } else if (offsetY > 0) {
        // 如果向下移动无效，锁定方块
        lockPiece();
        drawBoard();
    }
}

// 硬降（直接落下）
function hardDrop() {
    if (!gameRunning || paused) return;
    
    while (isValidMove(currentPiece, 0, 1)) {
        currentPiece.y++;
    }
    lockPiece();
    drawBoard();
    
    // 硬降加分
    score += 2 * level;
    scoreElement.textContent = score;
}

// 游戏循环
function gameLoop(time = 0) {
    if (!gameRunning) return;
    
    const deltaTime = time - lastTime;
    lastTime = time;
    
    dropCounter += deltaTime;
    if (dropCounter > dropInterval) {
        movePiece(0, 1);
        dropCounter = 0;
    }
    
    requestAnimationFrame(gameLoop);
}

// 开始游戏
function startGame() {
    if (gameRunning) return;
    
    gameRunning = true;
    paused = false;
    
    // 重新初始化游戏状态
    initBoard();
    score = 0;
    lines = 0;
    level = 1;
    dropInterval = 1000;
    
    // 更新UI
    scoreElement.textContent = score;
    linesElement.textContent = lines;
    levelElement.textContent = level;
    gameOverElement.style.display = 'none';
    
    // 生成初始方块
    spawnNextPiece();
    drawBoard();
    
    // 更新按钮状态
    updateButtonStates();
    
    // 开始游戏循环
    lastTime = 0;
    dropCounter = 0;
    requestAnimationFrame(gameLoop);
}

// 暂停/继续游戏
function togglePause() {
    if (!gameRunning) return;
    
    paused = !paused;
    
    if (!paused) {
        lastTime = 0;
        dropCounter = 0;
        requestAnimationFrame(gameLoop);
    }
    
    updateButtonStates();
}

// 重置游戏
function resetGame() {
    gameRunning = false;
    paused = false;
    
    // 清空游戏板
    initBoard();
    currentPiece = null;
    nextPiece = null;
    
    // 更新UI
    scoreElement.textContent = 0;
    linesElement.textContent = 0;
    levelElement.textContent = 1;
    gameOverElement.style.display = 'none';
    
    // 清空画布
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    nextCtx.fillStyle = '#000';
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
    
    // 更新按钮状态
    updateButtonStates();
}

// 更新按钮状态
function updateButtonStates() {
    startBtn.disabled = gameRunning && !paused;
    pauseBtn.disabled = !gameRunning;
    pauseBtn.textContent = paused ? '继续' : '暂停';
    resetBtn.disabled = !gameRunning && !paused;
}

// 键盘事件处理
function handleKeyPress(event) {
    if (!gameRunning || paused) {
        // 只有在游戏未运行时才能通过空格键开始游戏
        if (!gameRunning && event.code === 'Space') {
            startGame();
        }
        return;
    }
    
    switch (event.code) {
        case 'ArrowLeft':
            movePiece(-1, 0);
            break;
        case 'ArrowRight':
            movePiece(1, 0);
            break;
        case 'ArrowDown':
            movePiece(0, 1);
            // 软降加分
            score += 1;
            scoreElement.textContent = score;
            break;
        case 'ArrowUp':
            currentPiece = rotate(currentPiece);
            drawBoard();
            break;
        case 'Space':
            hardDrop();
            break;
        case 'Escape':
            togglePause();
            break;
    }
}

// 切换主题
function toggleTheme() {
    // 循环切换主题
    currentThemeIndex = (currentThemeIndex + 1) % themes.length;
    const currentTheme = themes[currentThemeIndex];
    
    // 更新文档的data-theme属性
    document.documentElement.setAttribute('data-theme', currentTheme);
    
    // 更新按钮文本
    themeBtn.textContent = `主题: ${themeNames[currentThemeIndex]}`;
    
    // 保存到localStorage
    localStorage.setItem('tetrisTheme', currentTheme);
    
    // 重新渲染游戏画面以应用新主题
    if (currentPiece) {
        drawBoard();
    }
    drawNextPiece();
}

// 加载保存的主题
function loadSavedTheme() {
    const savedTheme = localStorage.getItem('tetrisTheme');
    if (savedTheme && themes.includes(savedTheme)) {
        currentThemeIndex = themes.indexOf(savedTheme);
    }
    
    const currentTheme = themes[currentThemeIndex];
    document.documentElement.setAttribute('data-theme', currentTheme);
    themeBtn.textContent = `主题: ${themeNames[currentThemeIndex]}`;
}

// 初始化事件监听
function initEventListeners() {
    document.addEventListener('keydown', handleKeyPress);
    startBtn.addEventListener('click', startGame);
    pauseBtn.addEventListener('click', togglePause);
    resetBtn.addEventListener('click', resetGame);
    playAgainBtn.addEventListener('click', startGame);
    themeBtn.addEventListener('click', toggleTheme);
}

// 游戏初始化
function init() {
    initBoard();
    initEventListeners();
    drawBoard();
    drawNextPiece();
    updateButtonStates();
    loadSavedTheme();
}

// 启动游戏
init();