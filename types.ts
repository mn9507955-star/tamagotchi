export enum GameStatus {
  SELECT_EGG = 'SELECT_EGG',
  EGG = 'EGG',
  IDLE = 'IDLE',
  EATING = 'EATING',
  PLAYING = 'PLAYING', // Interactive mode
  SLEEPING = 'SLEEPING',
  SICK = 'SICK',
  HEALING = 'HEALING',
  DYING = 'DYING', // Final dance state
  DEAD = 'DEAD',
  SHOP = 'SHOP',
  GARDEN = 'GARDEN',
  WORKSHOP = 'WORKSHOP',
  CLEANING = 'CLEANING',
  REFUSAL = 'REFUSAL',
  DISCIPLINING = 'DISCIPLINING',
  GRIM = 'GRIM',
  AMBULANCE = 'AMBULANCE',
  NANNY = 'NANNY', // Pause Mode
}

export enum PetType {
  CYAN_BLOB = 'CYAN_BLOB',
  PINK_FLUFF = 'PINK_FLUFF',
  ORANGE_SPIKE = 'ORANGE_SPIKE',
}

export enum AccessoryType {
  NONE = 'NONE',
  BOW = 'BOW',
  GLASSES = 'GLASSES',
  HAT = 'HAT',
  PILOT_GOGGLES = 'PILOT_GOGGLES',
  FAIRY_WINGS = 'FAIRY_WINGS',
}

export enum PetPersonality {
  ENERGETIC = 'ENERGETIC', 
  SHY = 'SHY',             
  GLUTTON = 'GLUTTON',     
  CALM = 'CALM',           
}

export enum MaterialType {
  WOOD = 'WOOD',
  FABRIC = 'FABRIC',
  PLASTIC = 'PLASTIC',
  PAINT = 'PAINT',
}

export enum ThemeType {
  DEFAULT = 'DEFAULT',
  SPACE = 'SPACE',
  CASTLE = 'CASTLE',
}

export interface PetStats {
  name: string; // Pet Name
  generation: number; // Generation count
  hunger: number;    
  happiness: number; 
  energy: number;
  hygiene: number; 
  mood: number;       
  personality: PetPersonality;    
  birthTime: number; 
  lastGiftDay: number; 
  coins: number;
  lastSaveTime: number;
  materials: Record<MaterialType, number>;
  unlockedThemes: ThemeType[];
  currentTheme: ThemeType;
  isCalling: boolean; // Attention Alert Flag
  poopCount: number; // Number of poops on screen
  pauseStartTime: number; // Timestamp when Nanny was called (0 if active)
  isImmortal: boolean; // Cheat: Stats don't decay
}

export type ActionType = 'FEED' | 'PLAY' | 'SLEEP' | 'HEAL' | 'SHOP' | 'GARDEN' | 'WORKSHOP' | 'DECOR' | 'CLEAN' | 'DISCIPLINE' | 'STATS' | 'NANNY' | 'NONE';

export interface InventoryItem {
  id: AccessoryType;
  name: string;
  price: number;
  icon: string;
}

export interface CraftingRecipe {
  id: string;
  name: string;
  type: 'ACCESSORY' | 'THEME';
  resultId: AccessoryType | ThemeType;
  ingredients: { material: MaterialType; count: number }[];
  icon: string;
}