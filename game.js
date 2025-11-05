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

// 监控面板DOM元素
const eventList = document.getElementById('eventList');
const eventFilter = document.getElementById('eventFilter');

// 回放控制DOM元素
const recordSelect = document.getElementById('recordSelect');
const playBtn = document.getElementById('playBtn');
const pauseReplayBtn = document.getElementById('pauseReplayBtn');
const stopReplayBtn = document.getElementById('stopReplayBtn');
const speedSlider = document.getElementById('speedSlider');
const speedValue = document.getElementById('speedValue');
const progressBar = document.getElementById('progressBar');

// 回放相关变量
let isReplaying = false;
let replayTimer = null;
let currentReplayIndex = 0;
let selectedRecord = null;
let replaySpeed = 1;
let replayStartTime = 0;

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

// 监控面板相关变量
let eventHistory = [];
let maxEvents = 1000; // 最大事件数量
let gameStartTime = 0;

// 事件类型
const EVENT_TYPES = {
    LEFT_MOVE: '左移',
    RIGHT_MOVE: '右移',
    ROTATE: '旋转',
    SOFT_DROP: '加速下落',
    HARD_DROP: '硬下落',
    LINE_CLEAR: '消除行',
    LEVEL_UP: '升级',
    GAME_START: '游戏开始',
    GAME_OVER: '游戏结束'
};

// 记录事件
function recordEvent(eventType, additionalData = {}) {
    if (!gameRunning && eventType !== EVENT_TYPES.GAME_START && eventType !== EVENT_TYPES.GAME_OVER) {
        return;
    }
    
    const timestamp = Date.now() - gameStartTime;
    const event = {
        id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
        type: eventType,
        timestamp: timestamp,
        formattedTime: formatTime(timestamp),
        data: {
            score: score,
            level: level,
            lines: lines,
            board: JSON.parse(JSON.stringify(board)), // 深拷贝当前棋盘状态
            currentPiece: JSON.parse(JSON.stringify(currentPiece)), // 深拷贝当前方块状态
            ...additionalData
        }
    };
    
    eventHistory.unshift(event);
    
    // 限制事件数量
    if (eventHistory.length > maxEvents) {
        eventHistory.pop();
    }
    
    // 更新监控面板
    updateMonitorPanel();
}

// 格式化时间（毫秒转mm:ss.ms）
function formatTime(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const seconds = (totalSeconds % 60).toString().padStart(2, '0');
    const milliseconds = (ms % 1000).toString().padStart(3, '0');
    return `${minutes}:${seconds}.${milliseconds}`;
}

// 保存游戏记录到localStorage
function saveGameRecord() {
    const gameRecord = {
        id: Date.now().toString(36),
        startTime: gameStartTime,
        endTime: Date.now(),
        duration: Date.now() - gameStartTime,
        score: score,
        lines: lines,
        level: level,
        eventHistory: eventHistory,
        timestamp: Date.now()
    };
    
    // 从localStorage获取已保存的记录
    const savedRecords = JSON.parse(localStorage.getItem('tetrisGameRecords') || '[]');
    
    // 添加新记录
    savedRecords.unshift(gameRecord);
    
    // 限制记录数量（最多保存10条）
    if (savedRecords.length > 10) {
        savedRecords.pop();
    }
    
    // 保存回localStorage
    localStorage.setItem('tetrisGameRecords', JSON.stringify(savedRecords));
}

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
    
    // 记录旋转事件
    recordEvent(EVENT_TYPES.ROTATE, {
        pieceType: rotatedPiece.type,
        oldShape: piece.shape,
        newShape: rotatedShape,
        newX: rotatedPiece.x,
        newY: rotatedPiece.y
    });
    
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
        
        // 记录消除行事件
        recordEvent(EVENT_TYPES.LINE_CLEAR, {
            linesCleared: linesCleared,
            newScore: score,
            newLevel: level
        });
        
        // 更新等级（每消除10行升一级）
        const newLevel = Math.floor(lines / 10) + 1;
        if (newLevel > level) {
            // 记录升级事件
            recordEvent(EVENT_TYPES.LEVEL_UP, {
                oldLevel: level,
                newLevel: newLevel
            });
            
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
    
    // 记录游戏结束事件
    recordEvent(EVENT_TYPES.GAME_OVER);
    
    // 保存游戏记录到localStorage
    saveGameRecord();
}

// 移动方块
function movePiece(offsetX, offsetY) {
    if (!gameRunning || paused) return;
    
    let eventType = null;
    if (offsetX < 0) {
        eventType = EVENT_TYPES.LEFT_MOVE;
    } else if (offsetX > 0) {
        eventType = EVENT_TYPES.RIGHT_MOVE;
    } else if (offsetY > 0) {
        eventType = EVENT_TYPES.SOFT_DROP;
    }
    
    if (isValidMove(currentPiece, offsetX, offsetY)) {
        currentPiece.x += offsetX;
        currentPiece.y += offsetY;
        drawBoard();
        
        // 记录移动事件
        if (eventType) {
            recordEvent(eventType, {
                pieceType: currentPiece.type,
                newX: currentPiece.x,
                newY: currentPiece.y
            });
        }
    } else if (offsetY > 0) {
        // 如果向下移动无效，锁定方块
        lockPiece();
        drawBoard();
    }
}

// 硬降（直接落下）
function hardDrop() {
    if (!gameRunning || paused) return;
    
    const startY = currentPiece.y;
    while (isValidMove(currentPiece, 0, 1)) {
        currentPiece.y++;
    }
    lockPiece();
    drawBoard();
    
    // 硬降加分
    score += 2 * level;
    scoreElement.textContent = score;
    
    // 记录硬降事件
    recordEvent(EVENT_TYPES.HARD_DROP, {
        pieceType: currentPiece.type,
        startY: startY,
        endY: currentPiece.y,
        dropDistance: currentPiece.y - startY
    });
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
    gameStartTime = Date.now();
    eventHistory = [];
    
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
    
    // 记录游戏开始事件
    recordEvent(EVENT_TYPES.GAME_START);
    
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

// 更新监控面板 - 实现虚拟滚动
function updateMonitorPanel() {
    if (!eventList) return;
    
    // 应用事件筛选
    const filter = eventFilter.value;
    const filteredEvents = filter === 'all' 
        ? eventHistory.slice() // 全部事件
        : eventHistory.filter(event => event.type === filter);
    
    // 清空事件列表
    eventList.innerHTML = '';
    
    // 虚拟滚动容器
    const virtualContainer = document.createElement('div');
    virtualContainer.className = 'virtual-container';
    
    // 计算总高度
    const itemHeight = 60; // 每个事件项的高度（根据CSS调整）
    const totalHeight = filteredEvents.length * itemHeight;
    virtualContainer.style.height = `${totalHeight}px`;
    
    // 可见区域容器
    const visibleContainer = document.createElement('div');
    visibleContainer.className = 'visible-container';
    visibleContainer.style.height = '200px'; // 可见区域高度
    visibleContainer.style.overflow = 'auto';
    visibleContainer.style.position = 'relative';
    
    // 内容容器
    const contentContainer = document.createElement('div');
    contentContainer.className = 'content-container';
    contentContainer.style.position = 'absolute';
    contentContainer.style.top = '0';
    contentContainer.style.left = '0';
    contentContainer.style.width = '100%';
    contentContainer.style.height = `${totalHeight}px`;
    
    // 生成可见区域内的事件项
    function renderVisibleItems() {
        const scrollTop = visibleContainer.scrollTop;
        const visibleHeight = visibleContainer.clientHeight;
        
        // 计算可见区域的起始和结束索引
        const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight));
        const endIndex = Math.min(filteredEvents.length - 1, Math.ceil((scrollTop + visibleHeight) / itemHeight));
        
        // 清空内容容器
        contentContainer.innerHTML = '';
        
        // 生成可见区域内的事件项
        for (let i = startIndex; i <= endIndex; i++) {
            const event = filteredEvents[i];
            const eventItem = document.createElement('div');
            eventItem.className = `event-item ${event.type.toLowerCase().replace(/\s+/g, '-')}`;
            eventItem.style.height = `${itemHeight}px`;
            eventItem.style.position = 'absolute';
            eventItem.style.top = `${i * itemHeight}px`;
            eventItem.style.left = '0';
            eventItem.style.width = '100%';
            
            // 时间戳
            const timeElement = document.createElement('div');
            timeElement.className = 'event-time';
            timeElement.textContent = event.formattedTime;
            
            // 事件类型
            const typeElement = document.createElement('div');
            typeElement.className = 'event-type';
            typeElement.textContent = event.type;
            
            // 事件数据
            const dataElement = document.createElement('div');
            dataElement.className = 'event-data';
            
            // 根据事件类型显示不同的数据
            switch (event.type) {
                case EVENT_TYPES.LINE_CLEAR:
                    dataElement.textContent = `消除${event.data.linesCleared}行，得分${event.data.newScore}`;
                    break;
                case EVENT_TYPES.LEVEL_UP:
                    dataElement.textContent = `升级到${event.data.newLevel}级`;
                    break;
                case EVENT_TYPES.HARD_DROP:
                    dataElement.textContent = `硬降${event.data.dropDistance}格`;
                    break;
                default:
                    dataElement.textContent = `得分: ${event.data.score}，等级: ${event.data.level}`;
            }
            
            eventItem.appendChild(timeElement);
            eventItem.appendChild(typeElement);
            eventItem.appendChild(dataElement);
            
            // 添加点击事件，高亮对应操作时刻的游戏状态
            eventItem.addEventListener('click', () => {
                highlightGameState(event);
            });
            
            contentContainer.appendChild(eventItem);
        }
    }
    
    // 监听滚动事件
    visibleContainer.addEventListener('scroll', renderVisibleItems);
    
    // 初始化渲染
    renderVisibleItems();
    
    // 构建DOM结构
    visibleContainer.appendChild(contentContainer);
    virtualContainer.appendChild(visibleContainer);
    eventList.appendChild(virtualContainer);
}

// 高亮对应操作时刻的游戏状态
function highlightGameState(event) {
    // 保存当前游戏状态
    const originalBoard = JSON.parse(JSON.stringify(board));
    const originalCurrentPiece = JSON.parse(JSON.stringify(currentPiece));
    const originalGameRunning = gameRunning;
    const originalPaused = paused;
    
    // 暂停游戏（如果正在运行）
    if (gameRunning && !paused) {
        pauseBtn.click();
    }
    
    // 显示历史游戏状态
    board = JSON.parse(JSON.stringify(event.data.board));
    currentPiece = JSON.parse(JSON.stringify(event.data.currentPiece));
    
    // 重绘游戏
    drawBoard();
    drawPiece();
    
    // 恢复原始游戏状态后短暂延迟
    setTimeout(() => {
        board = originalBoard;
        currentPiece = originalCurrentPiece;
        
        // 重绘游戏
        drawBoard();
        drawPiece();
        
        // 恢复游戏运行状态
        if (originalGameRunning && !originalPaused) {
            pauseBtn.click();
        }
    }, 1000);
}

// 初始化游戏记录列表
function initRecordList() {
    if (!recordSelect) return;
    
    // 清空记录列表
    recordSelect.innerHTML = '';
    
    // 从localStorage获取保存的记录
    const savedRecords = JSON.parse(localStorage.getItem('tetrisGameRecords') || '[]');
    
    // 生成记录列表
    savedRecords.forEach(record => {
        const option = document.createElement('option');
        option.value = record.id;
        
        // 格式化记录名称
        const date = new Date(record.timestamp);
        const formattedDate = date.toLocaleString('zh-CN', {
            year: '2-digit',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
        
        option.textContent = `${formattedDate} - 得分: ${record.score}，等级: ${record.level}`;
        recordSelect.appendChild(option);
    });
    
    // 如果有记录，默认选择第一条
    if (savedRecords.length > 0) {
        recordSelect.value = savedRecords[0].id;
        selectedRecord = savedRecords[0];
    }
    
    // 更新回放按钮状态
    updateReplayButtonStates();
}

// 更新游戏记录列表
function updateRecordList() {
    initRecordList();
}

// 更新回放按钮状态
function updateReplayButtonStates() {
    if (!playBtn || !pauseReplayBtn || !stopReplayBtn) return;
    
    const hasRecords = recordSelect && recordSelect.options.length > 0;
    playBtn.disabled = !hasRecords || isReplaying;
    pauseReplayBtn.disabled = !isReplaying;
    stopReplayBtn.disabled = !isReplaying;
}

// 开始回放
function startReplay() {
    if (!recordSelect || isReplaying) return;
    
    // 获取选中的记录
    const recordId = recordSelect.value;
    const savedRecords = JSON.parse(localStorage.getItem('tetrisGameRecords') || '[]');
    selectedRecord = savedRecords.find(record => record.id === recordId);
    
    if (!selectedRecord) return;
    
    // 初始化回放状态
    isReplaying = true;
    currentReplayIndex = 0;
    replayStartTime = Date.now();
    
    // 初始化游戏状态
    initBoard();
    score = 0;
    lines = 0;
    level = 1;
    dropInterval = 1000;
    currentPiece = null;
    nextPiece = null;
    
    // 更新UI
    scoreElement.textContent = score;
    linesElement.textContent = lines;
    levelElement.textContent = level;
    gameOverElement.style.display = 'none';
    
    // 开始回放学事件
    playNextReplayEvent();
    
    // 更新按钮状态
    updateReplayButtonStates();
}

// 播放下一个回放事件
function playNextReplayEvent() {
    if (!isReplaying || !selectedRecord) return;
    
    // 如果所有事件都已播放完毕
    if (currentReplayIndex >= selectedRecord.eventHistory.length) {
        stopReplay();
        return;
    }
    
    // 获取当前事件
    const currentEvent = selectedRecord.eventHistory[currentReplayIndex];
    
    // 计算事件应该发生的时间
    const eventTime = currentEvent.timestamp;
    const elapsedTime = Date.now() - replayStartTime;
    const expectedTime = eventTime / replaySpeed;
    
    // 如果时间还没到，延迟执行
    if (elapsedTime < expectedTime) {
        setTimeout(() => playNextReplayEvent(), 16); // 约60fps
        return;
    }
    
    // 执行事件
    executeReplayEvent(currentEvent);
    
    // 更新进度条
    updateReplayProgress();
    
    // 处理下一个事件
    currentReplayIndex++;
    playNextReplayEvent();
}

// 执行回放事件
function executeReplayEvent(event) {
    console.log('执行回放事件:', event);
    
    // 根据事件类型执行相应的操作
    switch (event.type) {
        case EVENT_TYPES.GAME_START:
            // 游戏开始事件不需要特殊处理
            break;
        case EVENT_TYPES.LEFT_MOVE:
            movePiece(-1, 0);
            break;
        case EVENT_TYPES.RIGHT_MOVE:
            movePiece(1, 0);
            break;
        case EVENT_TYPES.ROTATE:
            if (currentPiece) {
                currentPiece = rotate(currentPiece);
                drawBoard();
            }
            break;
        case EVENT_TYPES.SOFT_DROP:
            movePiece(0, 1);
            break;
        case EVENT_TYPES.HARD_DROP:
            hardDrop();
            break;
        case EVENT_TYPES.LINE_CLEAR:
            // 行消除事件已经在硬降时处理了，不需要单独处理
            break;
        case EVENT_TYPES.LEVEL_UP:
            // 等级提升事件已经在行消除时处理了，不需要单独处理
            break;
        case EVENT_TYPES.GAME_OVER:
            gameOver();
            break;
    }
}

// 更新回放进度
function updateReplayProgress() {
    if (!progressBar || !selectedRecord) return;
    
    const progress = (currentReplayIndex / selectedRecord.eventHistory.length) * 100;
    progressBar.style.width = `${progress}%`;
    progressBar.textContent = `${Math.round(progress)}%`;
}

// 暂停回放
function pauseReplay() {
    if (!isReplaying) return;
    
    isReplaying = false;
    
    // 更新按钮状态
    updateReplayButtonStates();
}

// 停止回放
function stopReplay() {
    if (!isReplaying) return;
    
    isReplaying = false;
    currentReplayIndex = 0;
    selectedRecord = null;
    
    // 重置游戏状态
    initBoard();
    score = 0;
    lines = 0;
    level = 1;
    dropInterval = 1000;
    currentPiece = null;
    nextPiece = null;
    
    // 更新UI
    scoreElement.textContent = score;
    linesElement.textContent = lines;
    levelElement.textContent = level;
    gameOverElement.style.display = 'none';
    drawBoard();
    drawNextPiece();
    
    // 重置进度条
    progressBar.style.width = '0%';
    progressBar.textContent = '0%';
    
    // 更新按钮状态
    updateReplayButtonStates();
}

// 设置回放速度
function setReplaySpeed(speed) {
    replaySpeed = speed;
    speedValue.textContent = `${speed}x`;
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

// 初始化事件监听
function initEventListeners() {
    document.addEventListener('keydown', handleKeyPress);
    startBtn.addEventListener('click', startGame);
    pauseBtn.addEventListener('click', togglePause);
    resetBtn.addEventListener('click', resetGame);
    playAgainBtn.addEventListener('click', startGame);
    
    // 监控面板事件
    if (eventFilter) {
        eventFilter.addEventListener('change', () => {
            updateMonitorPanel();
        });
    }
    
    // 回放控制事件
    if (recordSelect) {
        recordSelect.addEventListener('change', () => {
            const recordId = recordSelect.value;
            const savedRecords = JSON.parse(localStorage.getItem('tetrisGameRecords') || '[]');
            selectedRecord = savedRecords.find(record => record.id === recordId);
        });
    }
    
    if (playBtn) {
        playBtn.addEventListener('click', startReplay);
    }
    
    if (pauseReplayBtn) {
        pauseReplayBtn.addEventListener('click', pauseReplay);
    }
    
    if (stopReplayBtn) {
        stopReplayBtn.addEventListener('click', stopReplay);
    }
    
    if (speedSlider) {
        speedSlider.addEventListener('input', (e) => {
            setReplaySpeed(parseFloat(e.target.value));
        });
    }
}

// 游戏初始化
function init() {
    initBoard();
    initEventListeners();
    drawBoard();
    drawNextPiece();
    updateButtonStates();
}

// 启动游戏
init();
