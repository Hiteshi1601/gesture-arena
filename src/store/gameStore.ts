import { create } from 'zustand';

export type GameState = 'START' | 'PLAYING' | 'PAUSED' | 'RESULTS';
export type PowerUpType = 'SHIELD' | 'SPECIAL' | null;

export interface LeaderboardEntry {
  name: string;
  score: number;
  date: string;
}

interface GameStore {
  // Game States
  gameState: GameState;
  score: number;
  highScore: number;
  streak: number;
  combo: number;
  health: number;
  activePowerUp: PowerUpType;
  powerUpTimeLeft: number; // in seconds
  
  // Audio Settings
  volume: number;
  isMuted: boolean;
  
  // Leaderboard
  leaderboard: LeaderboardEntry[];
  
  // Actions
  startGame: () => void;
  endGame: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  resetGame: () => void;
  
  // Slicing/Collection Actions
  collectCoin: () => void;
  collectGem: () => void;
  hitBomb: () => void;
  sliceOrb: () => void;
  collectShield: () => void;
  triggerSpecial: () => void;
  
  // Utilities
  tickPowerUp: (dt: number) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  saveHighScore: (name: string) => void;
}

const DEFAULT_LEADERBOARD: LeaderboardEntry[] = [
  { name: 'CHAMP', score: 1250, date: '2026-06-19' },
  { name: 'SLASH_MASTER', score: 980, date: '2026-06-20' },
  { name: 'NINJA', score: 720, date: '2026-06-21' },
];

export const useGameStore = create<GameStore>((set, get) => {
  // Load high score and leaderboard from localStorage
  const savedHighScore = localStorage.getItem('gesture_arena_high_score');
  const savedLeaderboard = localStorage.getItem('gesture_arena_leaderboard');
  
  const initialHighScore = savedHighScore ? parseInt(savedHighScore, 10) : 0;
  const initialLeaderboard = savedLeaderboard 
    ? JSON.parse(savedLeaderboard) 
    : DEFAULT_LEADERBOARD;

  return {
    gameState: 'START',
    score: 0,
    highScore: initialHighScore,
    streak: 0,
    combo: 1,
    health: 100,
    activePowerUp: null,
    powerUpTimeLeft: 0,
    
    volume: 0.5,
    isMuted: false,
    
    leaderboard: initialLeaderboard,
    
    startGame: () => set({
      gameState: 'PLAYING',
      score: 0,
      streak: 0,
      combo: 1,
      health: 100,
      activePowerUp: null,
      powerUpTimeLeft: 0
    }),
    
    endGame: () => {
      const { score, highScore } = get();
      if (score > highScore) {
        localStorage.setItem('gesture_arena_high_score', score.toString());
        set({ highScore: score });
      }
      set({ gameState: 'RESULTS' });
    },
    
    pauseGame: () => {
      if (get().gameState === 'PLAYING') {
        set({ gameState: 'PAUSED' });
      }
    },
    
    resumeGame: () => {
      if (get().gameState === 'PAUSED') {
        set({ gameState: 'PLAYING' });
      }
    },
    
    resetGame: () => set({
      gameState: 'START',
      score: 0,
      streak: 0,
      combo: 1,
      health: 100,
      activePowerUp: null,
      powerUpTimeLeft: 0
    }),
    
    collectCoin: () => {
      const { score, streak, combo, activePowerUp } = get();
      const points = 10 * combo;
      const nextStreak = streak + 1;
      // Increase multiplier every 5 streak points up to max 5x (or 10x if SPECIAL is active)
      const maxCombo = activePowerUp === 'SPECIAL' ? 10 : 5;
      const nextCombo = Math.min(maxCombo, Math.floor(nextStreak / 5) + 1);
      
      set({
        score: score + points,
        streak: nextStreak,
        combo: nextCombo
      });
    },
    
    collectGem: () => {
      const { score, streak, combo, activePowerUp } = get();
      const points = 25 * combo;
      const nextStreak = streak + 1;
      const maxCombo = activePowerUp === 'SPECIAL' ? 10 : 5;
      const nextCombo = Math.min(maxCombo, Math.floor(nextStreak / 5) + 1);
      
      set({
        score: score + points,
        streak: nextStreak,
        combo: nextCombo
      });
    },
    
    sliceOrb: () => {
      const { score, streak, combo, activePowerUp } = get();
      const points = 15 * combo;
      const nextStreak = streak + 1;
      const maxCombo = activePowerUp === 'SPECIAL' ? 10 : 5;
      const nextCombo = Math.min(maxCombo, Math.floor(nextStreak / 5) + 1);
      
      set({
        score: score + points,
        streak: nextStreak,
        combo: nextCombo
      });
    },
    
    hitBomb: () => {
      const { health, activePowerUp } = get();
      // If shield is active, block damage but break shield
      if (activePowerUp === 'SHIELD') {
        set({ activePowerUp: null, powerUpTimeLeft: 0 });
        return;
      }
      
      const nextHealth = Math.max(0, health - 30);
      set({
        health: nextHealth,
        streak: 0,
        combo: 1
      });
      
      if (nextHealth <= 0) {
        get().endGame();
      }
    },
    
    collectShield: () => {
      set({
        activePowerUp: 'SHIELD',
        powerUpTimeLeft: 12 // Shield lasts 12 seconds
      });
    },
    
    triggerSpecial: () => {
      set({
        activePowerUp: 'SPECIAL',
        powerUpTimeLeft: 8 // Special score multiplier lasts 8 seconds
      });
    },
    
    tickPowerUp: (dt) => {
      const { powerUpTimeLeft, activePowerUp } = get();
      if (!activePowerUp) return;
      
      const nextTime = Math.max(0, powerUpTimeLeft - dt);
      if (nextTime <= 0) {
        set({ activePowerUp: null, powerUpTimeLeft: 0 });
      } else {
        set({ powerUpTimeLeft: nextTime });
      }
    },
    
    setVolume: (v) => set({ volume: v }),
    
    toggleMute: () => set((state) => ({ isMuted: !state.isMuted })),
    
    saveHighScore: (name) => {
      const { score, leaderboard } = get();
      const newEntry: LeaderboardEntry = {
        name: name.toUpperCase().slice(0, 12) || 'PLAYER',
        score,
        date: new Date().toISOString().split('T')[0]
      };
      
      const updatedList = [...leaderboard, newEntry]
        .sort((a, b) => b.score - a.score)
        .slice(0, 5); // Keep top 5
        
      localStorage.setItem('gesture_arena_leaderboard', JSON.stringify(updatedList));
      set({ leaderboard: updatedList });
    }
  };
});
