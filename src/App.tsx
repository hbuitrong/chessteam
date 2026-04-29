/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { Chess, Square } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { Copy, RotateCcw, Play, Pause, Maximize2, Settings, Trophy } from 'lucide-react';
import { openingBook, lookupByMoves } from '@chess-openings/eco.json';
import confetti from 'canvas-confetti';
import { motion, AnimatePresence } from 'motion/react';

const moveSound = new Audio('https://images.chesscomfiles.com/chess-themes/sounds/_MP3_/default/move-self.mp3');
const captureSound = new Audio('https://images.chesscomfiles.com/chess-themes/sounds/_MP3_/default/capture.mp3');
const notifySound = new Audio('https://images.chesscomfiles.com/chess-themes/sounds/_MP3_/default/notify.mp3');
const checkSound = new Audio('https://images.chesscomfiles.com/chess-themes/sounds/_MP3_/default/move-check.mp3');
const castleSound = new Audio('https://images.chesscomfiles.com/chess-themes/sounds/_MP3_/default/castle.mp3');
const promoteSound = new Audio('https://images.chesscomfiles.com/chess-themes/sounds/_MP3_/default/promote.mp3');
const illegalSound = new Audio('https://images.chesscomfiles.com/chess-themes/sounds/_MP3_/default/illegal.mp3');
const gameEndSound = new Audio('https://images.chesscomfiles.com/chess-themes/sounds/_MP3_/default/game-end.mp3');
const applauseSound = new Audio('https://assets.mixkit.co/active_storage/sfx/2013/2013-preview.mp3');

// Helper to play sounds with reset
const playEffect = (audio: HTMLAudioElement) => {
  audio.currentTime = 0;
  audio.play().catch(() => {
    // If blocked, try again on next interaction
  });
};

const icySeaPieces = ['wP', 'wN', 'wB', 'wR', 'wQ', 'wK', 'bP', 'bN', 'bB', 'bR', 'bQ', 'bK'];
const customPieces = icySeaPieces.reduce((acc, piece) => {
  acc[piece] = ({ squareWidth }: { squareWidth: number }) => (
    <img 
      src={`https://images.chesscomfiles.com/chess-themes/pieces/icy_sea/150/${piece.toLowerCase()}.png`} 
      style={{ width: squareWidth, height: squareWidth }} 
      referrerPolicy="no-referrer" 
      alt={piece} 
    />
  );
  return acc;
}, {} as Record<string, any>);

function playClockClick() {
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    // Professional mechanical "clack" sound
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1200, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, audioCtx.currentTime + 0.05);
    
    gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
    gainNode.gain.linearRampToValueAtTime(1, audioCtx.currentTime + 0.002);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
    
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.05);
  } catch (e) {
    setTimeout(() => {
        notifySound.currentTime = 0;
        notifySound.play().catch(() => {});
    }, 150);
  }
}

function playAlarm() {
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    for (let i = 0; i < 3; i++) {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, audioCtx.currentTime + i * 0.2);
        gainNode.gain.setValueAtTime(0, audioCtx.currentTime + i * 0.2);
        gainNode.gain.linearRampToValueAtTime(0.5, audioCtx.currentTime + i * 0.2 + 0.05);
        gainNode.gain.linearRampToValueAtTime(0, audioCtx.currentTime + i * 0.2 + 0.15);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + i * 0.2);
        osc.stop(audioCtx.currentTime + i * 0.2 + 0.15);
    }
  } catch (e) {}
}

const HorseLogo = ({ size = 20, className = "" }: { size?: number, className?: string }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <path d="M18.8 19.4c0-2-2.5-3.5-2.5-3.5s-2-1.5-1.5-2.5c0 0 3.5-1.5 4-6 0 0 .5-4-3-5 0 0-2.5-1-5 .5 0 0-6 3.5-6 11.5 0 0 0 2 0 2l-2.5 3h16z" />
    <path d="M12 12c.5 0 1 .5 1 1" />
  </svg>
);

const BattleEffect = () => (
  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
    {/* Impact Star */}
    <motion.div
      initial={{ scale: 0.5 }}
      animate={{ 
        scale: [0.5, 2.2, 1.8],
        rotate: [0, 90, 0],
        opacity: [1, 1, 0]
      }}
      transition={{ duration: 0.5, ease: "backOut" }}
      className="w-full h-full flex items-center justify-center"
    >
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
        <motion.div
          key={angle}
          initial={{ x: 0, y: 0, opacity: 0 }}
          animate={{ 
            x: Math.cos((angle * Math.PI) / 180) * 50, 
            y: Math.sin((angle * Math.PI) / 180) * 50, 
            opacity: [1, 0],
            scale: [1, 0.5]
          }}
          transition={{ duration: 0.4 }}
          className="absolute w-2 h-8 bg-yellow-200 shadow-[0_0_10px_rgba(255,255,251,0.8)]"
          style={{ 
            rotate: `${angle}deg`, 
            borderRadius: '2px',
            clipPath: 'polygon(50% 0%, 100% 100%, 0% 100%)'
          }}
        />
      ))}
    </motion.div>

    {/* Single Expanding Ring */}
    <motion.div
      initial={{ scale: 0, opacity: 1, borderWidth: 8 }}
      animate={{ scale: 4, opacity: 0, borderWidth: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="absolute w-full h-full border-white/80 rounded-full blur-[2px]"
    />
  </div>
);

const BOARD_THEMES: Record<string, { dark: string, light: string, name: string }> = {
  classic: { dark: '#8ca2ad', light: '#dee3e6', name: 'Mặc định' },
  green: { dark: '#769656', light: '#eeeed2', name: 'Xanh lá' },
  brown: { dark: '#b58863', light: '#f0d9b5', name: 'Nâu' }
};

export default function App() {
  const [game, setGame] = useState(new Chess());
  
  // App settings state
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [boardTheme, setBoardTheme] = useState('green');
  const [zenMode, setZenMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [boardOrientation, setBoardOrientation] = useState<'white' | 'black'>('white');
  const boardSizes = [480, 600, 720, 840, 960];
  const [boardSizeIndex, setBoardSizeIndex] = useState(2); // Default to 560
  const boardWidth = boardSizes[boardSizeIndex];
  
  // Timer states
  const [totalTimeMinutes, setTotalTimeMinutes] = useState(5);
  const [incrementSeconds, setIncrementSeconds] = useState(0);
  const TOTAL_TIME = totalTimeMinutes * 60;
  const [whiteTime, setWhiteTime] = useState(TOTAL_TIME);
  const [blackTime, setBlackTime] = useState(TOTAL_TIME);
  const [activeTimer, setActiveTimer] = useState<'w' | 'b' | null>(null);
  
  const [activeAnimations, setActiveAnimations] = useState<Record<string, 'move' | 'capture'>>({});
  const [isShaking, setIsShaking] = useState(false);
  
  const [isGameOver, setIsGameOver] = useState(false);
  const [gameOverMessage, setGameOverMessage] = useState('');
  
  useEffect(() => {
    if (gameOverMessage && !gameOverMessage.includes('Hòa')) {
      // Trigger fireworks
      const duration = 3 * 1000;
      const animationEnd = Date.now() + duration;
      const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 200 };

      const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

      const interval: any = setInterval(function() {
        const timeLeft = animationEnd - Date.now();

        if (timeLeft <= 0) {
          return clearInterval(interval);
        }

        const particleCount = 50 * (timeLeft / duration);
        confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } });
        confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } });
      }, 250);

      // Play sounds
      playEffect(gameEndSound);
      playEffect(applauseSound);
    } else if (gameOverMessage) {
      playEffect(gameEndSound);
    }
  }, [gameOverMessage]);

  const [copyStatus, setCopyStatus] = useState(false);
  const [optionSquares, setOptionSquares] = useState({});
  const [lastMove, setLastMove] = useState<{from: string, to: string} | null>(null);
  const [moveFrom, setMoveFrom] = useState<Square | null>(null);
  
  const [viewIndex, setViewIndex] = useState(-1);
  const history = game.history({ verbose: true });

  const [openings, setOpenings] = useState<any>(null);
  const [currentOpening, setCurrentOpening] = useState<string>('');

  useEffect(() => {
    openingBook().then(book => setOpenings(book)).catch(console.error);
  }, []);

  useEffect(() => {
    setViewIndex(game.history().length - 1);
  }, [game]);

  useEffect(() => {
    if (openings && game.history().length > 0) {
      // Create a temporary clone using loadPgn
      const gameCopyForLookup = new Chess();
      gameCopyForLookup.loadPgn(game.pgn());
      const result = lookupByMoves(gameCopyForLookup, openings, { maxMovesBack: 15 });
      if (result.opening) {
        setCurrentOpening(`${result.opening.eco} - ${result.opening.name}`);
      }
    } else if (game.history().length === 0) {
      setCurrentOpening('');
    }
  }, [game.fen(), openings]);

  useEffect(() => {
    if (activeTimer === null && game.history().length === 0) {
      setWhiteTime(totalTimeMinutes * 60);
      setBlackTime(totalTimeMinutes * 60);
    }
  }, [totalTimeMinutes, activeTimer, game]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      const moveCount = game.history().length;
      
      if (e.key.toLowerCase() === 'f') {
        setBoardOrientation(prev => prev === 'white' ? 'black' : 'white');
      } else if (e.key === 'ArrowLeft') {
        setViewIndex(prev => Math.max(-1, prev - 1));
      } else if (e.key === 'ArrowRight') {
        setViewIndex(prev => Math.min(moveCount - 1, prev + 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [game]);

  const displayFen = viewIndex === -1 
    ? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' 
    : history[viewIndex].after;

  const isViewingHistory = viewIndex !== game.history().length - 1;

  const alarmsPlayed = useRef({
    w60: false, w30: false, w10: false,
    b60: false, b30: false, b10: false,
  });

  // Get valid moves for a square
  const getMoveOptions = (square: string) => {
    if (isGameOver || isViewingHistory) return false;
    
    // Check if it's the right color to pick up
    const piece = game.get(square as Square);
    if (!piece || piece.color !== game.turn()) {
      setOptionSquares({});
      return false;
    }

    const moves = game.moves({
      square,
      verbose: true,
    });
    if (moves.length === 0) {
      setOptionSquares({});
      return false;
    }

    const newSquares = {};
    moves.map((move) => {
      newSquares[move.to] = {
        backgroundImage:
          game.get(move.to) && game.get(move.to).color !== game.get(square).color
            ? "radial-gradient(circle, rgba(0,0,0,.15) 85%, transparent 85%)"
            : "radial-gradient(circle, rgba(0,0,0,.15) 25%, transparent 25%)",
      };
      return move;
    });
    newSquares[square] = {
      backgroundColor: "rgba(255, 255, 0, 0.4)",
    };
    setOptionSquares(newSquares);
    return true;
  };

  function onSquareClick(square: string) {
    if (isGameOver || isViewingHistory) return;

    // Reset if clicking same square
    if (moveFrom === square) {
      setMoveFrom(null);
      setOptionSquares({});
      return;
    }

    // Try making a move if we already had a source square
    if (moveFrom) {
      const result = onDrop(moveFrom, square);
      if (result) {
        setMoveFrom(null);
        setOptionSquares({});
        return;
      }
    }

    // Otherwise treat as picking up a piece
    const movesExist = getMoveOptions(square);
    if (movesExist) {
        setMoveFrom(square as Square);
    } else {
        setMoveFrom(null);
        setOptionSquares({});
    }
  }

  function onPieceDragBegin(square: string) {
    if (isGameOver || isViewingHistory || !square) return;
    const piece = game.get(square as Square);
    if (!piece || piece.color !== game.turn()) return;
    
    setMoveFrom(square as Square);
    getMoveOptions(square);
  }

  function onPieceDropEnd() {
    setMoveFrom(null);
    setOptionSquares({});
  }

  // Format time (MM:SS)
  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const checkGameOver = useCallback((currentGame: Chess) => {
    if (currentGame.isCheckmate()) {
      setIsGameOver(true);
      setActiveTimer(null);
      setGameOverMessage(`Chiếu bí! ${currentGame.turn() === 'w' ? 'Đen' : 'Trắng'} thắng.`);
      return true;
    } else if (currentGame.isDraw()) {
      setIsGameOver(true);
      setActiveTimer(null);
      setGameOverMessage('Hòa!');
      return true;
    } else if (currentGame.isStalemate()) {
      setIsGameOver(true);
      setActiveTimer(null);
      setGameOverMessage('Hòa do hết nước đi!');
      return true;
    }
    return false;
  }, []);

  // Timer effect
  useEffect(() => {
    if (activeTimer === null || isGameOver) return;

    const interval = setInterval(() => {
      if (activeTimer === 'w') {
        setWhiteTime((prev) => {
          if (!alarmsPlayed.current.w60 && prev <= 61 && prev > 59) { alarmsPlayed.current.w60 = true; playAlarm(); }
          if (!alarmsPlayed.current.w30 && prev <= 31 && prev > 29) { alarmsPlayed.current.w30 = true; playAlarm(); }
          if (!alarmsPlayed.current.w10 && prev <= 11 && prev > 9)  { alarmsPlayed.current.w10 = true; playAlarm(); }

          if (prev <= 1) {
            clearInterval(interval);
            setIsGameOver(true);
            setActiveTimer(null);
            setGameOverMessage('Hết giờ! Đen thắng.');
            return 0;
          }
          return prev - 1;
        });
      } else {
        setBlackTime((prev) => {
          if (!alarmsPlayed.current.b60 && prev <= 61 && prev > 59) { alarmsPlayed.current.b60 = true; playAlarm(); }
          if (!alarmsPlayed.current.b30 && prev <= 31 && prev > 29) { alarmsPlayed.current.b30 = true; playAlarm(); }
          if (!alarmsPlayed.current.b10 && prev <= 11 && prev > 9)  { alarmsPlayed.current.b10 = true; playAlarm(); }

          if (prev <= 1) {
            clearInterval(interval);
            setIsGameOver(true);
            setActiveTimer(null);
            setGameOverMessage('Hết giờ! Trắng thắng.');
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeTimer, isGameOver]);

  const onDrop = (sourceSquare: string, targetSquare: string) => {
    if (isGameOver || !targetSquare) return false;

    // Start timer on first move if not started
    if (activeTimer === null && game.history().length === 0) {
      if (game.turn() === 'b') return false; // White moves first
    }

    // Determine the piece color from the moving turn
    const currentTurnColor = game.turn();
    const draggedPiece = game.get(sourceSquare as Square);
    if (!draggedPiece || draggedPiece.color !== currentTurnColor) return false;

    try {
      // Create a copy of the game to validate the move
      const gameCopy = new Chess();
      gameCopy.loadPgn(game.pgn());
      
      let move = null;
      try {
        move = gameCopy.move({
          from: sourceSquare as Square,
          to: targetSquare as Square,
        });
      } catch (err1) {
        try {
          move = gameCopy.move({
            from: sourceSquare as Square,
            to: targetSquare as Square,
            promotion: "q",
          });
        } catch (err2) {
          return false; // Both attempts failed, invalid move
        }
      }

      if (!move) {
        playEffect(illegalSound);
        return false;
      }

      // Play sound based on move type
      const isCapture = move.captured || move.flags.includes('c') || move.flags.includes('e');
      const isCheck = move.flags.includes('+') || gameCopy.inCheck();
      const isCastle = move.flags.includes('k') || move.flags.includes('q');
      const isPromotion = move.flags.includes('p');

      if (isCheck) {
        playEffect(checkSound);
      } else if (isCapture) {
        playEffect(captureSound);
      } else if (isCastle) {
        playEffect(castleSound);
      } else if (isPromotion) {
        playEffect(promoteSound);
      } else {
        playEffect(moveSound);
      }
      
      // Trigger animations
      if (isCapture) {
        setIsShaking(true);
        setTimeout(() => setIsShaking(false), 400); 
        setActiveAnimations(prev => ({ ...prev, [targetSquare]: 'capture' }));
        setTimeout(() => {
          setActiveAnimations(prev => {
            const next = { ...prev };
            delete next[targetSquare];
            return next;
          });
        }, 500); 
      }
      
      // Clock click sound removed as per user request
      // Clean up previous selection state
      setMoveFrom(null);
      setOptionSquares({});

      setGame(gameCopy);
      setOptionSquares({});
      setLastMove({from: sourceSquare, to: targetSquare});
      
      const isOver = checkGameOver(gameCopy);
      if (!isOver) {
        setActiveTimer(gameCopy.turn());
      }
      
      if (activeTimer !== null || game.history().length === 0) {
        if (currentTurnColor === 'w') {
          setWhiteTime(prev => prev + incrementSeconds);
        } else {
          setBlackTime(prev => prev + incrementSeconds);
        }
      }

      return true;
    } catch (e) {
      return false; // Invalid move
    }
  };

  const handleManualTimerClick = (color: 'w' | 'b') => {
    if (!isGameOver && activeTimer === color) {
      if (color === 'w') {
        setWhiteTime((prev) => prev + incrementSeconds);
      } else {
        setBlackTime((prev) => prev + incrementSeconds);
      }
      setActiveTimer(color === 'w' ? 'b' : 'w');
    } else if (activeTimer === null && !isGameOver && game.history().length > 0) {
      setActiveTimer(game.turn());
    }
  };

  const resetGame = () => {
    setGame(new Chess());
    setWhiteTime(TOTAL_TIME);
    setBlackTime(TOTAL_TIME);
    setActiveTimer(null);
    setIsGameOver(false);
    setGameOverMessage('');
    setLastMove(null);
    alarmsPlayed.current = {
      w60: false, w30: false, w10: false,
      b60: false, b30: false, b10: false,
    };
  };

  const pauseGame = () => {
    if (!isGameOver) {
      setActiveTimer(null);
    }
  };

  const resumeGame = () => {
    if (!isGameOver && game.history().length > 0) {
      setActiveTimer(game.turn());
    } else if (!isGameOver && game.history().length === 0) {
      setActiveTimer('w'); // White starts
    }
  };

  const copyPGN = () => {
    const pgn = game.pgn();
    navigator.clipboard.writeText(pgn).then(() => {
      setCopyStatus(true);
      setTimeout(() => setCopyStatus(false), 2000);
    });
  };

  const isDark = theme === 'dark';

  return (
    <div className={`h-screen w-full flex flex-col md:flex-row font-sans overflow-hidden transition-colors duration-300 ${isDark ? 'bg-[#121212] text-white' : 'bg-[#e5e7eb] text-gray-900'}`}>
      
      {/* LEFT SECTION: Chessboard (70%) */}
      <main 
        className={`flex-1 flex flex-col items-center justify-center relative p-4 overflow-auto transition-colors duration-300 ${isDark ? 'bg-[#212121]' : 'bg-[#f3f4f6]'}`}
        style={{
          backgroundImage: isDark ? 'radial-gradient(#333 0.5px, transparent 0.5px)' : 'radial-gradient(#d1d5db 0.5px, transparent 0.5px)',
          backgroundSize: '20px 20px'
        }}
      >
          {/* Brand Header */}
          {!zenMode && (
            <div className="absolute top-6 left-6 flex items-center gap-2 z-10 pointer-events-none select-none">
              <div className={`p-1.5 rounded-lg ${isDark ? 'bg-blue-600 text-white' : 'bg-blue-500 text-white shadow-md'}`}>
                <HorseLogo size={20} />
              </div>
              <h1 className={`text-lg font-bold tracking-tight ${isDark ? 'text-white/90' : 'text-gray-900'}`}>
                Blue Horse <span className="opacity-50 font-medium">chessteam</span>
              </h1>
            </div>
          )}
          
          {/* Controls Overlay */}
          {!zenMode && (
            <>
              <div className="absolute top-6 right-6 flex items-center opacity-70 hover:opacity-100 transition-opacity z-10">
                <button 
                  onClick={() => setSettingsOpen(true)}
                  className={`p-3 rounded-full shadow-lg ${theme === 'dark' ? 'bg-[#1a1a1a] text-white hover:bg-[#333] border border-[#333]' : 'bg-white text-black hover:bg-gray-100 border border-gray-200'}`}
                >
                  <Settings size={22} className="animate-[spin_10s_linear_infinite]" style={{ animationPlayState: settingsOpen ? 'paused' : 'running' }} />
                </button>
              </div>
            </>
          )}

          {/* Settings Modal */}
          {settingsOpen && (
            <div className="absolute inset-0 bg-black/50 z-50 flex items-center justify-center backdrop-blur-sm" onClick={(e) => { if (e.target === e.currentTarget) setSettingsOpen(false); }}>
              <div className={`p-6 rounded-2xl w-full max-w-sm ${theme === 'dark' ? 'bg-[#1a1a1a] text-white border-[#333]' : 'bg-white text-gray-900 border-gray-200'} border shadow-2xl animate-in fade-in zoom-in duration-200`}>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold">Cài đặt</h2>
                  <button onClick={() => setSettingsOpen(false)} className="text-blue-500 font-medium hover:underline">Đóng</button>
                </div>

                <div className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium mb-2 opacity-80">Thời gian mỗi bên (phút)</label>
                    <input 
                      type="number" 
                      min="1" max="180" 
                      value={totalTimeMinutes} 
                      onChange={(e) => setTotalTimeMinutes(Math.max(1, parseInt(e.target.value) || 1))}
                      className={`w-full p-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-blue-500 ${theme === 'dark' ? 'bg-[#252525] border-[#444] text-white' : 'bg-gray-50 border-gray-300 text-black'}`} 
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 opacity-80">Cộng giờ mỗi nước (giây)</label>
                    <input 
                      type="number" 
                      min="0" max="60" 
                      value={incrementSeconds} 
                      onChange={(e) => setIncrementSeconds(Math.max(0, parseInt(e.target.value) || 0))}
                      className={`w-full p-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-blue-500 ${theme === 'dark' ? 'bg-[#252525] border-[#444] text-white' : 'bg-gray-50 border-gray-300 text-black'}`} 
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 opacity-80">Kích thước bàn cờ</label>
                    <div className="flex gap-2 justify-between">
                      {[0, 1, 2, 3, 4].map((idx) => (
                        <button 
                          key={idx}
                          onClick={() => setBoardSizeIndex(idx)} 
                          className={`flex-1 py-1 px-2 rounded-md border text-sm font-medium transition ${boardSizeIndex === idx ? 'bg-blue-600 text-white border-blue-600' : theme === 'dark' ? 'border-[#444] text-[#ccc] hover:bg-[#333]' : 'border-gray-300 text-gray-700 hover:bg-gray-100'}`}
                        >
                          {['S', 'M', 'L', 'XL', '2XL'][idx]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button 
                      onClick={() => setTheme(prev => prev === 'dark' ? 'light' : 'dark')}
                      className={`p-3 rounded-lg border text-sm font-medium flex flex-col items-center gap-1 transition ${theme === 'dark' ? 'bg-[#252525] border-[#444] hover:bg-[#333] text-white' : 'bg-gray-50 border-gray-300 hover:bg-gray-100 text-black'}`}
                    >
                      <span>{theme === 'dark' ? '🌙 Tối' : '☀️ Sáng'}</span>
                    </button>
                    <button 
                      onClick={() => setBoardOrientation(prev => prev === 'white' ? 'black' : 'white')}
                      className={`p-3 rounded-lg border text-sm font-medium flex flex-col items-center gap-1 transition ${theme === 'dark' ? 'bg-[#252525] border-[#444] hover:bg-[#333] text-white' : 'bg-gray-50 border-gray-300 hover:bg-gray-100 text-black'}`}
                    >
                      <span>🔁 Xoay (F)</span>
                    </button>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium mb-3 opacity-80">Chủ đề bàn cờ</label>
                    <div className="grid grid-cols-3 gap-2">
                      {Object.entries(BOARD_THEMES).map(([id, t]) => (
                        <button
                          key={id}
                          onClick={() => setBoardTheme(id)}
                          className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border-2 transition-all ${boardTheme === id ? 'border-blue-500 bg-blue-500/10' : theme === 'dark' ? 'border-[#333] hover:border-[#444] bg-[#222]' : 'border-gray-200 hover:border-gray-300 bg-gray-50'}`}
                        >
                          <div className="size-8 rounded-md overflow-hidden grid grid-cols-2 grid-rows-2">
                            <div style={{ backgroundColor: t.light }} />
                            <div style={{ backgroundColor: t.dark }} />
                            <div style={{ backgroundColor: t.dark }} />
                            <div style={{ backgroundColor: t.light }} />
                          </div>
                          <span className="text-[10px] font-bold uppercase tracking-tight">{t.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  <button 
                    onClick={() => { setZenMode(true); setSettingsOpen(false); }}
                    className={`w-full p-3 rounded-lg border text-sm font-medium transition flex items-center justify-center gap-2 ${theme === 'dark' ? 'bg-[#252525] border-[#444] hover:bg-[#333] text-white' : 'bg-gray-50 border-gray-300 hover:bg-gray-100 text-black'}`}
                  >
                    <span>🧘‍♂️ Bật Zen Mode</span>
                  </button>

                  <div className="pt-4 border-t border-opacity-20 border-current flex justify-center gap-3">
                    <button onClick={() => { setActiveTimer(activeTimer ? null : (game.turn() || 'w')); setSettingsOpen(false); }} className={`p-2 rounded-full border transition ${theme === 'dark' ? 'border-[#444] hover:bg-[#333]' : 'border-gray-300 hover:bg-gray-100'}`} title={activeTimer ? "Tạm dừng" : "Tiếp tục"}>
                      {activeTimer ? <Pause size={18} /> : <Play size={18} />}
                    </button>
                    <button onClick={resetGame} className={`p-2 rounded-full border transition ${theme === 'dark' ? 'border-[#444] hover:bg-[#333]' : 'border-gray-300 hover:bg-gray-100'}`} title="Đặt lại">
                      <RotateCcw size={18} />
                    </button>
                    <button onClick={copyPGN} disabled={game.history().length === 0} className={`p-2 rounded-full border transition ${copyStatus ? 'bg-green-600 text-white border-green-600' : theme === 'dark' ? 'border-[#444] hover:bg-[#333]' : 'border-gray-300 hover:bg-gray-100'} disabled:opacity-50`} title="Sao chép PGN">
                      <Copy size={18} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {zenMode && (
            <button 
              onClick={() => setZenMode(false)}
              className="absolute top-4 left-4 z-50 text-xs uppercase tracking-widest opacity-20 hover:opacity-100 transition-opacity bg-black/50 text-white px-3 py-2 rounded-lg"
            >
              Thoát Zen Mode
            </button>
          )}

          <div className="flex-1 flex items-center justify-center w-full min-h-0 relative">
            <div className="relative p-8 flex flex-col items-center select-none">
              {/* Custom Notation Labels Wrapper */}
              <div style={{ width: `${boardWidth}px`, height: `${boardWidth}px` }} className="relative flex items-center justify-center">
                
                {/* Left Numbers (Ranks) - Outside Board left edge (0.2cm ~= 8px) */}
                <div className="absolute left-[-22px] top-0 bottom-0 flex flex-col justify-between items-center text-[11px] font-bold opacity-70 pointer-events-none">
                  {(boardOrientation === 'white' ? ['8', '7', '6', '5', '4', '3', '2', '1'] : ['1', '2', '3', '4', '5', '6', '7', '8']).map(n => (
                    <div key={n} className="h-[12.5%] flex items-center">{n}</div>
                  ))}
                </div>

                {/* Bottom Letters (Files) - Outside Board bottom edge */}
                <div className="absolute bottom-[-22px] left-0 right-0 flex justify-between items-center text-[11px] font-bold opacity-70 pointer-events-none">
                  {(boardOrientation === 'white' ? ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] : ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a']).map(l => (
                    <div key={l} className="w-[12.5%] flex justify-center">{l}</div>
                  ))}
                </div>

                <motion.div 
                  style={{ width: `${boardWidth}px` }} 
                  animate={isShaking ? {
                    x: [0, -3, 3, -2, 2, 0],
                    y: [0, 1.5, -1.5, 1, -1, 0]
                  } : { x: 0, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="max-w-full aspect-square border-[2px] border-[#2a2a2a] shadow-[0_20px_50px_rgba(0,0,0,0.5)] transition-[width] duration-200"
                >
                  <Chessboard 
                    options={(() => {
                        const colors = BOARD_THEMES[boardTheme] || BOARD_THEMES.classic;
                        // Pre-calculate highlights for the entire board
                        const highlights: any = {
                          ...optionSquares,
                          ...(lastMove ? { 
                            [lastMove.from]: { backgroundColor: 'rgba(59, 130, 246, 0.5)' },
                            [lastMove.to]: { backgroundColor: 'rgba(59, 130, 246, 0.5)' } 
                          } : {}),
                          ...(moveFrom ? { [moveFrom]: { backgroundColor: 'rgba(234, 179, 8, 0.4)' } } : {}),
                        };

                        const squareRenderer = ({ square, children }: { square: string; children?: any }) => {
                          const file = square.charCodeAt(0) - 97;
                          const rank = parseInt(square[1]) - 1;
                          const isDarkSquare = (file + rank) % 2 === 0;
                          const sStyle = highlights[square] || {};
                          const animation = activeAnimations[square];

                          return (
                            <div 
                              id={`square-${square}`}
                              style={{
                                position: "relative",
                                width: "100%",
                                height: "100%",
                                backgroundColor: isDarkSquare ? colors.dark : colors.light,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                ...sStyle
                              }}
                            >
                              {/* Only render AnimatePresence if there's a capture animation to save performance */}
                              {animation === 'capture' && (
                                <AnimatePresence>
                                  <BattleEffect key={`battle-${square}`} />
                                </AnimatePresence>
                              )}

                              {/* Piece Layer */}
                              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10 }}>
                                {children}
                              </div>
                            </div>
                          );
                        };

                        return {
                          position: displayFen,
                          onPieceDrop: ({ sourceSquare, targetSquare }: { sourceSquare: string; targetSquare: string }) => {
                            if (isViewingHistory) return false;
                            return onDrop(sourceSquare, targetSquare || '');
                          },
                          onPieceDrag: ({ square }: { square: string }) => {
                            if (isViewingHistory) return false;
                            onPieceDragBegin(square || '');
                          },
                          onSquareClick: ({ square }: { square: string }) => {
                            if (isViewingHistory) return;
                            onSquareClick(square || '');
                          },
                          boardOrientation: boardOrientation,
                          showNotation: false,
                          darkSquareStyle: { backgroundColor: colors.dark },
                          lightSquareStyle: { backgroundColor: colors.light },
                          pieces: customPieces,
                          animationDurationInMs: 150,
                          squareRenderer
                        };
                      })()
                    }
                  />
                </motion.div>
              </div>
            </div>
          </div>

          {currentOpening && (
            <div className={`absolute top-16 left-6 z-20 pointer-events-none transition-all duration-300 ${currentOpening ? 'opacity-100' : 'opacity-0'} ${theme === 'dark' ? 'text-[#aaa]' : 'text-gray-500'}`}>
              <span className="text-[0.7rem] font-medium tracking-tight italic">{currentOpening}</span>
            </div>
          )}

          {gameOverMessage && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100]">
              <div className={`border p-8 rounded-2xl shadow-2xl flex flex-col items-center animate-in fade-in zoom-in duration-300 ${isDark ? 'bg-[#1a1a1a] border-[#333] text-white' : 'bg-white border-gray-200 text-gray-900'}`}>
                <h2 className="text-3xl font-bold mb-2">{gameOverMessage}</h2>
                <p className={`mb-6 font-medium ${isDark ? 'text-[#888]' : 'text-gray-500'}`}>Trò chơi đã kết thúc.</p>
                <button 
                  onClick={() => setGameOverMessage('')}
                  className={`border px-6 py-3 rounded-lg text-[0.8rem] uppercase tracking-[0.1em] transition ${isDark ? 'border-[#444] text-[#ccc] hover:bg-[#333] hover:text-white hover:border-[#666]' : 'border-gray-300 text-gray-700 hover:bg-gray-100'}`}
                >
                  Xem lại
                </button>
              </div>
            </div>
          )}
      </main>

      {/* RIGHT SECTION: Clock (30%) */}
      <aside className={`w-full md:w-[30%] flex flex-[0_0_auto] flex-col min-h-[300px] md:min-h-0 border-l transition-colors duration-300 ${isDark ? 'bg-[#1a1a1a] border-[#333]' : 'bg-gray-100 border-gray-300'}`}>
        {[boardOrientation === 'white' ? 'b' : 'w', boardOrientation === 'white' ? 'w' : 'b'].map((colorStr, idx) => {
            const color = colorStr as 'w' | 'b';
            const isWhite = color === 'w';
            const time = isWhite ? whiteTime : blackTime;
            const isActive = activeTimer === color;
            const isTop = idx === 0;
            
            const isLowTime = isActive && time <= 60;
            const bgClass = isActive
              ? (isLowTime ? 'bg-red-400 text-white' : 'bg-[#3b8c4c] text-white')
              : (isDark ? 'bg-[#1a1a1a] opacity-40 hover:opacity-70' : 'bg-gray-200 opacity-60 hover:opacity-100');

            return (
              <div key={color} className="flex-1 flex flex-col">
                {idx === 1 && (
                  <div className={`w-full flex justify-center py-2 transition-colors duration-300 ${isDark ? 'bg-[#1a1a1a]' : 'bg-gray-100'}`}>
                    <div className={`h-[1px] w-[80%] transition-colors duration-300 ${isDark ? 'bg-[#333]' : 'bg-gray-300'}`}></div>
                  </div>
                )}
                
                <div 
                  onClick={() => handleManualTimerClick(color)}
                  className={`flex-1 flex flex-col items-center justify-center cursor-pointer transition-all duration-300 relative group ${bgClass}`}
                >
                  <div className={`flex flex-col items-center ${isTop ? 'flex-col' : 'flex-col-reverse'}`}>
                    
                    <div className={`absolute top-6 left-6`}>
                      {isWhite ? (
                        <div className="w-10 h-10 rounded-full bg-white shadow-xl border border-gray-300"></div>
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[#111] border-[3px] border-white shadow-xl"></div>
                      )}
                    </div>

                    <span className={`font-mono font-[800] text-[6rem] lg:text-[7rem] xl:text-[8rem] tracking-[-4px] tabular-nums leading-none ${isActive ? 'text-white' : (isDark ? 'text-white' : 'text-gray-900')}`}>
                      {formatTime(time)}
                    </span>
                    
                    {/* Battery/Progress bar style Timer */}
                    <div className={`w-64 h-1.5 rounded-full overflow-hidden relative border ${isTop ? 'mt-8' : 'mb-8'} ${isDark ? 'bg-[#333] border-[#444]' : 'bg-gray-300 border-gray-400'}`}>
                      <div 
                        className={`h-full transition-all duration-1000 ${time < 60 ? 'bg-red-500' : 'bg-[#8ca2ad]'}`}
                        style={{ width: `${(time / TOTAL_TIME) * 100}%` }}
                      ></div>
                    </div>

                  </div>
                </div>
              </div>
          );
        })}
      </aside>

    </div>
  );
}

