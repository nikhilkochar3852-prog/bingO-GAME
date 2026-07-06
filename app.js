document.addEventListener('DOMContentLoaded', () => {
    // Game State
    let player1Board = [];
    let player2Board = [];
    let calledNumbers = new Set();
    let currentPlayer = 1; // 1 or 2
    let gameActive = true;

    // DOM Elements
    const board1El = document.getElementById('board-1');
    const board2El = document.getElementById('board-2');
    const p1WordEl = document.getElementById('p1-word');
    const p2WordEl = document.getElementById('p2-word');
    const turnIndicator = document.getElementById('turn-indicator');
    const historyList = document.getElementById('history-list');
    
    // Modal Elements
    const keypadModal = document.getElementById('keypad-modal');
    const keypadGrid = document.getElementById('keypad-grid');
    const closeKeypadBtn = document.getElementById('close-keypad');
    const winnerModal = document.getElementById('winner-modal');
    const winnerText = document.getElementById('winner-text');
    const voiceBtn = document.getElementById('voice-btn');

    // Web Speech API Setup
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = SpeechRecognition ? new SpeechRecognition() : null;

    if (recognition) {
        recognition.lang = 'en-US';
        recognition.continuous = false;
        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript.trim();
            const number = parseInt(transcript);
            if (!isNaN(number) && number >= 1 && number <= 25) {
                processCallNumber(number);
            } else {
                alert(`Voice parsed "${transcript}", which is not a valid number (1-25).`);
            }
        };
    } else {
        voiceBtn.style.display = 'none'; // Hide if browser doesn't support
    }

    voiceBtn.addEventListener('click', () => {
        if (recognition && gameActive) recognition.start();
    });

    // Initialize Game
    function initGame(keepSameBoard = false) {
        gameActive = true;
        calledNumbers.clear();
        currentPlayer = 1;
        historyList.innerHTML = '';
        winnerModal.classList.add('hidden');
        updateTurnUI();

        if (!keepSameBoard) {
            player1Board = generateRandomBoard();
            player2Board = generateRandomBoard();
        } else {
            // Reset crossed state but keep numbers
            player1Board.forEach(row => row.forEach(cell => cell.isCrossed = false));
            player2Board.forEach(row => row.forEach(cell => cell.isCrossed = false));
        }

        renderBoard(player1Board, board1El, 1);
        renderBoard(player2Board, board2El, 2);
        updateBingoWord(player1Board, p1WordEl);
        updateBingoWord(player2Board, p2WordEl);
        buildKeypad();
    }

    // Generate 1-25 randomized grid
    function generateRandomBoard() {
        const numbers = Array.from({ length: 25 }, (_, i) => i + 1);
        for (let i = numbers.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
        }
        
        const board = [];
        for (let i = 0; i < 5; i++) {
            board.push(numbers.slice(i * 5, i * 5 + 5).map(num => ({ value: num, isCrossed: false })));
        }
        return board;
    }

    // Render Grid
    function renderBoard(board, container, playerNum) {
        container.innerHTML = '';
        board.forEach((row, r) => {
            row.forEach((cell, c) => {
                const cellEl = document.createElement('div');
                cellEl.classList.add('cell');
                if (cell.isCrossed) cellEl.classList.add('crossed');
                cellEl.innerText = cell.value;
                
                // Allow clicking cells to call numbers if it's that player's turn
                cellEl.addEventListener('click', () => {
                    if (gameActive && currentPlayer === playerNum && !cell.isCrossed) {
                        keypadModal.classList.remove('hidden'); // Open keypad
                    }
                });
                
                container.appendChild(cellEl);
            });
        });
    }

    // Build Floating Keypad
    function buildKeypad() {
        keypadGrid.innerHTML = '';
        for (let i = 1; i <= 25; i++) {
            const btn = document.createElement('button');
            btn.classList.add('keypad-btn');
            btn.innerText = i;
            if (calledNumbers.has(i)) {
                btn.disabled = true;
            }
            btn.addEventListener('click', () => {
                processCallNumber(i);
                keypadModal.classList.add('hidden');
            });
            keypadGrid.appendChild(btn);
        }
    }

    closeKeypadBtn.addEventListener('click', () => {
        keypadModal.classList.add('hidden');
    });

    // Process a called number
    function processCallNumber(num) {
        if (!gameActive || calledNumbers.has(num)) return;
        
        calledNumbers.add(num);
        
        // Add to history
        const li = document.createElement('li');
        li.innerText = `Player ${currentPlayer} called: ${num}`;
        historyList.prepend(li);

        // Cross off on both boards
        crossNumber(player1Board, num);
        crossNumber(player2Board, num);

        // Re-render
        renderBoard(player1Board, board1El, 1);
        renderBoard(player2Board, board2El, 2);
        
        // Update Keypad to disable called number
        buildKeypad();

        // Check Wins
        const p1Win = checkWin(player1Board, p1WordEl);
        const p2Win = checkWin(player2Board, p2WordEl);

        if (p1Win || p2Win) {
            gameActive = false;
            winnerText.innerText = p1Win && p2Win ? "IT'S A TIE!" : p1Win ? "PLAYER 1 WINS!" : "PLAYER 2 WINS!";
            winnerModal.classList.remove('hidden');
            return;
        }

        // Switch turns
        currentPlayer = currentPlayer === 1 ? 2 : 1;
        updateTurnUI();
        
        // Haptic Feedback (Vibration API if supported on mobile)
        if (navigator.vibrate) navigator.vibrate(50);
    }

    function crossNumber(board, num) {
        board.forEach(row => {
            row.forEach(cell => {
                if (cell.value === num) cell.isCrossed = true;
            });
        });
    }

    // Logic to check lines and spell BINGO
    function checkWin(board, wordEl) {
        let lines = 0;
        
        // Rows & Cols
        for (let i = 0; i < 5; i++) {
            if (board[i].every(c => c.isCrossed)) lines++;
            if (board.every(row => row[i].isCrossed)) lines++;
        }
        
        // Diagonals
        if (board.every((row, i) => row[i].isCrossed)) lines++;
        if (board.every((row, i) => row[4 - i].isCrossed)) lines++;

        updateBingoWord(board, wordEl, lines);
        return lines >= 5;
    }

    function updateBingoWord(board, wordEl, lines = 0) {
        const bingo = "BINGO";
        const earned = Math.min(lines, 5);
        let displayStr = "";
        
        for (let i = 0; i < 5; i++) {
            displayStr += (i < earned) ? bingo[i] : "_";
            displayStr += " ";
        }
        wordEl.innerText = displayStr.trim();
    }

    function updateTurnUI() {
        turnIndicator.innerText = `Player ${currentPlayer}'s Turn`;
        if (currentPlayer === 1) {
            document.getElementById('player1-section').classList.add('active-player');
            document.getElementById('player2-section').classList.remove('active-player');
        } else {
            document.getElementById('player2-section').classList.add('active-player');
            document.getElementById('player1-section').classList.remove('active-player');
        }
    }

    // Post Game Options
    document.getElementById('btn-same-board').addEventListener('click', () => initGame(true));
    document.getElementById('btn-new-board').addEventListener('click', () => initGame(false));

    // Start
    initGame();
});