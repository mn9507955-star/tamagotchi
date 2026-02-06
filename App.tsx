import React, { useState, useEffect, useCallback, useRef } from 'react';
import GameScreen from './components/GameScreen';
import { GameStatus, PetStats, PetType, AccessoryType, InventoryItem, PetPersonality, MaterialType, ThemeType, CraftingRecipe, ActionType } from './types';
import { Heart, Drumstick, Moon, Utensils, Gamepad2, X, Pill, ShoppingBag, Coins, Gift, Calendar, AlertTriangle, Sparkles, Brain, Hammer, TreePine, Palette, Maximize, Minimize, Paintbrush, Bath, BookOpen, Briefcase, ChevronRight, Candy, Zap, Megaphone, Lightbulb, Clock, PenLine, Save, Phone, Terminal, Shield, RotateCcw } from 'lucide-react';

const MAX_STAT = 100;
const TICK_RATE = 2000;
const MS_PER_DAY = 1000 * 60 * 60 * 24;

// --- SOUND SYSTEM (Web Audio API) ---
const SoundManager = {
    ctx: null as AudioContext | null,
    
    init: () => {
        if (!SoundManager.ctx) {
            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
            if (AudioContextClass) {
                SoundManager.ctx = new AudioContextClass();
            }
        }
        if (SoundManager.ctx && SoundManager.ctx.state === 'suspended') {
            SoundManager.ctx.resume();
        }
    },

    playTone: (freq: number, type: OscillatorType, duration: number, vol: number = 0.1, time: number = 0) => {
        SoundManager.init();
        if (!SoundManager.ctx) return;
        const ctx = SoundManager.ctx;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime + time);
        
        gain.gain.setValueAtTime(0, ctx.currentTime + time);
        gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + time + 0.01);
        gain.gain.setValueAtTime(vol, ctx.currentTime + time + duration - 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + time + duration);
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        osc.start(ctx.currentTime + time);
        osc.stop(ctx.currentTime + time + duration);
    },

    playSelect: () => { SoundManager.playTone(1200, 'square', 0.05, 0.05); },
    playConfirm: () => { 
        SoundManager.playTone(880, 'square', 0.08, 0.05, 0);
        SoundManager.playTone(1760, 'square', 0.1, 0.05, 0.08); 
    },
    playCancel: () => { SoundManager.playTone(150, 'sawtooth', 0.1, 0.08); },
    playEvent: () => { 
        const t = 0;
        const speed = 0.1;
        SoundManager.playTone(523.25, 'square', speed, 0.05, t);
        SoundManager.playTone(659.25, 'square', speed, 0.05, t + speed);
        SoundManager.playTone(783.99, 'square', speed, 0.05, t + speed*2);
        SoundManager.playTone(1046.50, 'square', 0.4, 0.05, t + speed*3);
    },
    playWhistle: () => {
        SoundManager.playTone(1500, 'triangle', 0.1, 0.1, 0);
        SoundManager.playTone(2000, 'triangle', 0.2, 0.1, 0.1);
    },
    playRefusal: () => {
        SoundManager.playTone(200, 'sawtooth', 0.3, 0.1, 0);
        SoundManager.playTone(150, 'sawtooth', 0.3, 0.1, 0.2);
    },
    playSiren: () => {
        const t = 0;
        for(let i=0; i<6; i++) {
             SoundManager.playTone(900, 'square', 0.3, 0.1, t + i*0.6);
             SoundManager.playTone(700, 'square', 0.3, 0.1, t + i*0.6 + 0.3);
        }
    },
    playSadMelody: () => { 
        const notes = [440, 392, 349, 329]; 
        notes.forEach((freq, i) => {
            SoundManager.playTone(freq, 'triangle', 0.8, 0.05, i * 0.6);
        });
    }
};

// ... (KEEPING CONSTANTS SHOP_ITEMS, RECIPES, MATERIAL_ICONS, PERSONALITY_LABELS, MENU_ICONS, SUBMENU_EAT, SUBMENU_CABINET as they were) ...
const SHOP_ITEMS: InventoryItem[] = [
  { id: AccessoryType.BOW, name: 'Cute Bow', price: 50, icon: '🎀' },
  { id: AccessoryType.GLASSES, name: 'Cool Shades', price: 100, icon: 'Hz' },
  { id: AccessoryType.HAT, name: 'Top Hat', price: 200, icon: '🎩' },
];

const RECIPES: CraftingRecipe[] = [
    { 
        id: 'r_goggles', name: 'Pilot Goggles', type: 'ACCESSORY', resultId: AccessoryType.PILOT_GOGGLES, 
        ingredients: [{ material: MaterialType.PLASTIC, count: 2 }, { material: MaterialType.PAINT, count: 1 }],
        icon: '🥽'
    },
    { 
        id: 'r_wings', name: 'Fairy Wings', type: 'ACCESSORY', resultId: AccessoryType.FAIRY_WINGS, 
        ingredients: [{ material: MaterialType.FABRIC, count: 2 }, { material: MaterialType.PAINT, count: 1 }],
        icon: '🧚‍♀️'
    },
    {
        id: 'r_theme_space', name: 'Space Theme', type: 'THEME', resultId: ThemeType.SPACE,
        ingredients: [{ material: MaterialType.PLASTIC, count: 3 }, { material: MaterialType.PAINT, count: 2 }],
        icon: '🚀'
    },
    {
        id: 'r_theme_castle', name: 'Castle Theme', type: 'THEME', resultId: ThemeType.CASTLE,
        ingredients: [{ material: MaterialType.WOOD, count: 3 }, { material: MaterialType.PAINT, count: 2 }],
        icon: '🏰'
    }
];

const MATERIAL_ICONS: Record<MaterialType, string> = {
    [MaterialType.WOOD]: '🪵',
    [MaterialType.FABRIC]: '🧶',
    [MaterialType.PLASTIC]: '🥤',
    [MaterialType.PAINT]: '🎨',
};

const PERSONALITY_LABELS: Record<PetPersonality, { label: string, icon: any, color: string }> = {
    [PetPersonality.ENERGETIC]: { label: 'Năng động', icon: Sparkles, color: 'text-yellow-500' },
    [PetPersonality.SHY]: { label: 'Nhút nhát', icon: Moon, color: 'text-indigo-400' },
    [PetPersonality.GLUTTON]: { label: 'Tham ăn', icon: Utensils, color: 'text-orange-500' },
    [PetPersonality.CALM]: { label: 'Điềm tĩnh', icon: Brain, color: 'text-emerald-500' },
};

const MENU_ICONS = [
    { id: 'FEED', icon: Utensils, label: 'Ăn' },
    { id: 'PLAY', icon: Gamepad2, label: 'Chơi' },
    { id: 'CLEAN', icon: Sparkles, label: 'Vệ sinh' },
    { id: 'HEAL', icon: Pill, label: 'Thuốc' },
    { id: 'CABINET', icon: Briefcase, label: 'Tủ đồ' },
    { id: 'STATS', icon: BookOpen, label: 'Sách' },
    { id: 'DISCIPLINE', icon: Megaphone, label: 'Dạy' },
    { id: 'LIGHTS', icon: Lightbulb, label: 'Ngủ' },
    { id: 'PHONE', icon: Phone, label: 'Gọi' },
];

const SUBMENU_EAT = [
    { id: 'MEAL', label: 'Cơm', icon: '🍚' },
    { id: 'SNACK', label: 'Kẹo', icon: '🍬' }
];

const SUBMENU_CABINET = [
    { id: 'SHOP', label: 'Cửa hàng', icon: '🛍️' },
    { id: 'CRAFT', label: 'Chế tạo', icon: '🔨' },
    { id: 'DECOR', label: 'Trang trí', icon: '🎨' },
];

// --- OFFLINE CALCULATION LOGIC ---
const calculateOfflineState = () => {
  const now = Date.now();
  
  const sStatus = localStorage.getItem('tama_status') as GameStatus | null;
  const sStats = localStorage.getItem('tama_stats');
  
  const defaultStats: PetStats = {
    name: 'Tama',
    generation: 1,
    hunger: 100, happiness: 100, energy: 100, mood: 100, hygiene: 100,
    personality: PetPersonality.ENERGETIC,
    birthTime: 0, lastGiftDay: 0, coins: 0, lastSaveTime: now,
    materials: { [MaterialType.WOOD]: 0, [MaterialType.FABRIC]: 0, [MaterialType.PLASTIC]: 0, [MaterialType.PAINT]: 0 },
    unlockedThemes: [ThemeType.DEFAULT],
    currentTheme: ThemeType.DEFAULT,
    isCalling: false,
    poopCount: 0,
    pauseStartTime: 0,
    isImmortal: false
  };
  
  let currentStatus = sStatus || GameStatus.SELECT_EGG;
  let currentStats = sStats ? JSON.parse(sStats) as PetStats : defaultStats;

  // Validation / Migration
  if (!currentStats.lastSaveTime || isNaN(currentStats.lastSaveTime)) currentStats.lastSaveTime = now;
  if (!currentStats.birthTime || isNaN(currentStats.birthTime)) currentStats.birthTime = 0;
  
  if (currentStats.isImmortal) {
      currentStats.lastSaveTime = now;
      return { status: currentStatus, stats: currentStats };
  }

  if (currentStatus !== GameStatus.DEAD && currentStatus !== GameStatus.SELECT_EGG && currentStatus !== GameStatus.EGG && currentStatus !== GameStatus.DYING && currentStatus !== GameStatus.NANNY) {
      const diff = now - currentStats.lastSaveTime;
      const hoursPassed = diff / (1000 * 60 * 60);

      if (hoursPassed > 0.05) { 
          let hungerMod = 1, happinessMod = 1, energyMod = 1;
          // Apply personality mods
          switch (currentStats.personality) {
              case PetPersonality.GLUTTON: hungerMod = 1.3; break;
              case PetPersonality.SHY: happinessMod = 1.3; break;
              case PetPersonality.ENERGETIC: energyMod = 1.3; break;
              case PetPersonality.CALM: hungerMod = 0.8; happinessMod = 0.8; energyMod = 0.8; break;
          }

          const HUNGER_DECAY = 15 * hungerMod;
          const HAPPINESS_DECAY = 10 * happinessMod;
          const ENERGY_DECAY = 10 * energyMod;
          const HYGIENE_DECAY = 8 + (currentStats.poopCount * 5);
          const SLEEP_RECOVERY = 20;

          if (currentStatus === GameStatus.SLEEPING) {
              currentStats.energy = Math.min(MAX_STAT, currentStats.energy + (hoursPassed * SLEEP_RECOVERY));
              currentStats.hunger = Math.max(0, currentStats.hunger - (hoursPassed * (HUNGER_DECAY * 0.5)));
              if (currentStats.energy >= 100) currentStatus = GameStatus.IDLE;
          } else {
              currentStats.hunger = Math.max(0, currentStats.hunger - (hoursPassed * HUNGER_DECAY));
              currentStats.happiness = Math.max(0, currentStats.happiness - (hoursPassed * HAPPINESS_DECAY));
              currentStats.energy = Math.max(0, currentStats.energy - (hoursPassed * ENERGY_DECAY));
              currentStats.hygiene = Math.max(0, currentStats.hygiene - (hoursPassed * HYGIENE_DECAY));
              currentStats.mood = 50;
              if (currentStatus === GameStatus.GARDEN) currentStatus = GameStatus.IDLE;
          }

          // Poop accumulation
          if (hoursPassed > 1) {
              const maxNewPoops = Math.floor(hoursPassed / 1); 
              currentStats.poopCount = Math.min(4, currentStats.poopCount + maxNewPoops);
          }

          // Death conditions
          if (hoursPassed > 24 && currentStats.hunger <= 0) {
              currentStatus = GameStatus.DEAD;
              currentStats.hunger = 0;
          } else if (currentStats.hunger <= 0) {
              currentStatus = GameStatus.DEAD;
          } else if (currentStats.energy <= 0) {
              currentStatus = GameStatus.SLEEPING;
              currentStats.energy = 0;
          }
          
          if (currentStats.poopCount >= 4) {
              currentStatus = GameStatus.GRIM;
          }

          if (currentStats.hunger < 20 || currentStats.happiness < 20 || currentStats.hygiene <= 0 || currentStats.poopCount > 0) {
              currentStats.isCalling = true;
          }
      }
  }

  currentStats.lastSaveTime = now;
  return { status: currentStatus, stats: currentStats };
};

const GameButton = ({ label, onClick, className = "", color = "yellow" }: { label: string, onClick: () => void, className?: string, color?: "yellow" | "blue" | "red" }) => {
    const handlePress = () => {
        if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(30);
        onClick();
    };

    let bgClass = "bg-yellow-400 shadow-[0_6px_0_rgb(202,138,4)] active:shadow-[0_2px_0_rgb(202,138,4)]";
    if (color === "blue") bgClass = "bg-sky-400 shadow-[0_6px_0_rgb(2,132,199)] active:shadow-[0_2px_0_rgb(2,132,199)]";
    if (color === "red") bgClass = "bg-rose-400 shadow-[0_6px_0_rgb(225,29,72)] active:shadow-[0_2px_0_rgb(225,29,72)]";

    return (
        <button 
            className={`
                group relative w-16 h-16 md:w-20 md:h-20 rounded-full 
                transition-all duration-75 active:translate-y-[4px]
                flex items-center justify-center
                border-2 border-white/20
                ${bgClass}
                ${className}
            `}
            onClick={handlePress}
        >
            <span className="font-bold text-white text-xl md:text-2xl drop-shadow-md">{label}</span>
            <div className="absolute top-2 left-3 w-4 h-2 bg-white/40 rounded-full -rotate-45 pointer-events-none"></div>
        </button>
    );
};

const App: React.FC = () => {
  const [initialData] = useState(() => calculateOfflineState());

  const [status, setStatus] = useState<GameStatus>(initialData.status);
  const [stats, setStats] = useState<PetStats>(initialData.stats);
  const [showDecorMenu, setShowDecorMenu] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showClock, setShowClock] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  
  const [isRenaming, setIsRenaming] = useState(false);
  const [tempName, setTempName] = useState("");

  const [showDevMenu, setShowDevMenu] = useState(false);
  const logoTapCountRef = useRef(0);
  const logoTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [menuIdx, setMenuIdx] = useState<number | null>(null);
  const [activeMenuType, setActiveMenuType] = useState<'NONE'|'EAT'|'CABINET'|'STATS'>('NONE');
  const [subMenuIdx, setSubMenuIdx] = useState<number>(0);
  
  const [petType, setPetType] = useState<PetType>(() => {
      const saved = localStorage.getItem('tama_petType');
      return saved ? (saved as PetType) : PetType.CYAN_BLOB;
  });

  const [accessory, setAccessory] = useState<AccessoryType>(() => {
      const saved = localStorage.getItem('tama_accessory');
      return saved ? (saved as AccessoryType) : AccessoryType.NONE;
  });

  const [inventory, setInventory] = useState<AccessoryType[]>(() => {
      const saved = localStorage.getItem('tama_inventory');
      return saved ? JSON.parse(saved) : [AccessoryType.NONE];
  });

  const [notification, setNotification] = useState<string | null>(null);
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });
  const screenRef = useRef<HTMLDivElement>(null);

  const vibrate = (ms: number | number[] = 30) => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(ms);
    }
  };

  const showToast = (msg: string) => {
      setNotification(msg);
      setTimeout(() => setNotification(null), 4000);
  };

  const toggleFullscreen = () => {
      if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch((e) => console.log(e));
          setIsFullscreen(true);
      } else {
          if (document.exitFullscreen) {
              document.exitFullscreen();
              setIsFullscreen(false);
          }
      }
  };

  // --- FIXED CHEAT MENU LOGIC ---
  const handleLogoTap = () => {
      // Initialize timer on first tap
      if (logoTapCountRef.current === 0) {
          logoTapTimerRef.current = setTimeout(() => {
              logoTapCountRef.current = 0;
              // Optional: Feedback that timer expired? No, keep it secret.
          }, 5000);
      }

      logoTapCountRef.current += 1;

      if (logoTapCountRef.current >= 10) {
          // Success!
          if (logoTapTimerRef.current) clearTimeout(logoTapTimerRef.current);
          setShowDevMenu(true);
          vibrate([100, 50, 100, 50, 200]);
          logoTapCountRef.current = 0;
      }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
        if ((e.key === 'd' || e.key === 'D') && !isRenaming) {
            setShowDevMenu(prev => !prev);
        }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRenaming]);

  // Dev Functions
  const devMaxStats = () => {
    setStats(prev => ({
        ...prev, hunger: MAX_STAT, happiness: MAX_STAT, energy: MAX_STAT, hygiene: MAX_STAT, mood: MAX_STAT, poopCount: 0
    }));
    vibrate(50);
    showToast("Cheat: Max Stats!");
  };

  const devAgeUp = () => {
    setStats(prev => ({ ...prev, birthTime: prev.birthTime - MS_PER_DAY }));
    vibrate(50);
    showToast("Cheat: Aged Up!");
  };

  const devToggleImmortal = () => {
      setStats(prev => {
          const newState = !prev.isImmortal;
          showToast(newState ? "Cheat: Immortal Mode ON 🛡️" : "Cheat: Immortal Mode OFF");
          return { ...prev, isImmortal: newState };
      });
      vibrate(50);
  };

  const devReset = () => {
      if (window.confirm("RESET GAME DATA? This cannot be undone.")) {
          localStorage.clear();
          window.location.reload();
      }
  };

  const devAddMoney = () => {
    setStats(prev => ({ ...prev, coins: prev.coins + 1000 }));
    vibrate(50);
    showToast("Cheat: +1000 Coins 💰");
  };

  const devKill = () => {
    setStatus(GameStatus.DYING);
    setShowDevMenu(false);
    showToast("Dev: Kill Command!");
  };

  useEffect(() => {
      const stateToSave = { ...stats, lastSaveTime: Date.now() };
      localStorage.setItem('tama_status', status);
      localStorage.setItem('tama_petType', petType);
      localStorage.setItem('tama_accessory', accessory);
      localStorage.setItem('tama_inventory', JSON.stringify(inventory));
      localStorage.setItem('tama_stats', JSON.stringify(stateToSave));
  }, [status, petType, accessory, inventory, stats]);

  useEffect(() => {
      const timer = setInterval(() => setCurrentTime(new Date()), 1000);
      return () => clearInterval(timer);
  }, []);

  // --- SAFE AGE CALCULATION ---
  const getDaysAlive = (birthTime: number) => {
      if (!birthTime || birthTime <= 0) return 0;
      return Math.floor((Date.now() - birthTime) / MS_PER_DAY) + 1;
  };

  useEffect(() => {
    if (status === GameStatus.DEAD || status === GameStatus.DYING || status === GameStatus.EGG || status === GameStatus.SELECT_EGG || status === GameStatus.NANNY) return;
    if (stats.isImmortal) return;

    const interval = setInterval(() => {
      setStats((prev) => {
        if (prev.isImmortal) return prev;

        let hungerDrop = 2, happinessDrop = 1, energyDrop = 1, hygieneDrop = 1, moodDrop = 2;

        switch (prev.personality) {
            case PetPersonality.GLUTTON: hungerDrop = 3; break;
            case PetPersonality.SHY: happinessDrop = 2; break;
            case PetPersonality.ENERGETIC: energyDrop = 2; break;
            case PetPersonality.CALM: hungerDrop = 1; happinessDrop = 0.5; energyDrop = 0.5; break;
        }

        if (prev.poopCount > 0) {
            hygieneDrop += (prev.poopCount * 1.5);
            happinessDrop += 0.5;
        }

        const newHunger = Math.max(0, prev.hunger - hungerDrop);
        const newHappiness = Math.max(0, prev.happiness - happinessDrop);
        const newMood = Math.max(0, prev.mood - moodDrop);
        const newHygiene = Math.max(0, prev.hygiene - hygieneDrop);

        const newEnergy = status === GameStatus.SLEEPING 
          ? Math.min(MAX_STAT, prev.energy + 5) 
          : Math.max(0, prev.energy - energyDrop);
        
        let newStatus = status;

        // Sickness check
        if (![GameStatus.SLEEPING, GameStatus.SICK, GameStatus.SHOP, GameStatus.HEALING, GameStatus.AMBULANCE, GameStatus.WORKSHOP, GameStatus.CLEANING, GameStatus.EATING, GameStatus.DISCIPLINING, GameStatus.REFUSAL, GameStatus.GRIM].includes(newStatus)) {
            const sickChance = (prev.mood < 20 || newHygiene < 20) ? 0.85 : 0.95;
            if (newHunger < 20 && newHappiness < 20 && Math.random() > sickChance) {
                newStatus = GameStatus.SICK;
            }
        }

        if (newEnergy === 0 && newStatus !== GameStatus.SLEEPING) {
             newStatus = GameStatus.SLEEPING;
             showToast("Bé mệt quá nên đã ngủ thiếp đi! 💤");
        }
        
        if (newHunger === 0) newStatus = GameStatus.DYING;
        
        let newPoopCount = prev.poopCount;
        let poopChance = 0.005;
        if (prev.hunger > 80) poopChance = 0.02;
        
        if (![GameStatus.SLEEPING, GameStatus.EGG, GameStatus.DYING, GameStatus.GRIM, GameStatus.AMBULANCE].includes(newStatus)) {
            if (Math.random() < poopChance && newPoopCount < 4) {
                newPoopCount++;
                SoundManager.playTone(200, 'sawtooth', 0.1, 0.1);
            }
        }
        
        if (newPoopCount >= 4 && !['GRIM', 'AMBULANCE', 'DYING'].includes(newStatus)) {
             newStatus = GameStatus.GRIM;
             SoundManager.playSadMelody();
             showToast("Nguy hiểm! Quá bẩn! Tử thần đã đến!");
        }

        let newIsCalling = prev.isCalling;
        const needsAttention = newHunger < 20 || newHappiness < 20 || newHygiene <= 0 || newPoopCount > 0 || newStatus === GameStatus.GRIM || newStatus === GameStatus.SICK;
        
        if (needsAttention) {
            newIsCalling = true;
        } else {
            if (!newIsCalling && newStatus === GameStatus.IDLE) {
                 if (Math.random() < 0.002) { 
                     newIsCalling = true;
                     SoundManager.playTone(1000, 'square', 0.2, 0.1); 
                     SoundManager.playTone(1000, 'square', 0.2, 0.1, 0.3);
                 }
            }
        }

        if (newStatus !== status) setStatus(newStatus);

        // Material Finding
        let newMaterials = { ...prev.materials };
        let foundMaterial = false;
        let foundMaterialName = '';
        if (status === GameStatus.GARDEN && Math.random() < 0.25) { 
             const matTypes = [MaterialType.WOOD, MaterialType.FABRIC, MaterialType.PLASTIC, MaterialType.PAINT];
             const found = matTypes[Math.floor(Math.random() * matTypes.length)];
             newMaterials[found] += 1;
             foundMaterial = true;
             foundMaterialName = MATERIAL_ICONS[found];
        }

        const currentDay = getDaysAlive(prev.birthTime);
        let newCoins = prev.coins;
        let newLastGiftDay = prev.lastGiftDay;
        if (prev.birthTime > 0 && currentDay > prev.lastGiftDay) {
            if (Math.random() < 0.1) {
                newCoins += Math.floor(Math.random() * 40) + 20; 
            }
            newLastGiftDay = currentDay;
        }
        
        if (foundMaterial) showToast(`Tìm thấy: ${foundMaterialName}`);

        return { 
            ...prev, 
            hunger: newHunger, happiness: newHappiness, energy: newEnergy, mood: newMood, hygiene: newHygiene,
            lastGiftDay: newLastGiftDay, coins: newCoins, materials: newMaterials,
            lastSaveTime: Date.now(), isCalling: newIsCalling, poopCount: newPoopCount
        };
      });
    }, TICK_RATE);
    return () => clearInterval(interval);
  }, [status, stats.isImmortal]);

  useEffect(() => {
      if (status === GameStatus.DYING) {
          SoundManager.playSadMelody();
          const timer = setTimeout(() => {
              setStatus(GameStatus.DEAD);
          }, 4000); 
          return () => clearTimeout(timer);
      }
  }, [status]);

  const prevGiftDayRef = useRef(stats.lastGiftDay);
  const prevCoinsRef = useRef(stats.coins);

  useEffect(() => {
      if (stats.lastGiftDay > prevGiftDayRef.current) {
           const coinDiff = stats.coins - prevCoinsRef.current;
           if (coinDiff > 0) {
               SoundManager.playEvent();
               vibrate(200);
               showToast(`🎁 Thú cưng tặng bạn ${coinDiff} xu!`);
           }
      }
      prevGiftDayRef.current = stats.lastGiftDay;
      prevCoinsRef.current = stats.coins;
  }, [stats.lastGiftDay, stats.coins]);

  useEffect(() => {
    if (status === GameStatus.EGG) {
      const timer = setTimeout(() => {
        setStatus(GameStatus.IDLE);
        SoundManager.playEvent();
        const personalities = [PetPersonality.ENERGETIC, PetPersonality.SHY, PetPersonality.GLUTTON, PetPersonality.CALM];
        const randomPersonality = personalities[Math.floor(Math.random() * personalities.length)];

        setStats(prev => ({ 
            ...prev,
            hunger: 100, happiness: 100, energy: 100, mood: 100, hygiene: 100,
            personality: randomPersonality,
            birthTime: Date.now(), lastGiftDay: 1, lastSaveTime: Date.now(),
            isCalling: false, poopCount: 0, pauseStartTime: 0, isImmortal: false
        })); 
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [status]);

  const handleMouseMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!screenRef.current) return;
    const rect = screenRef.current.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    setCursorPos({ x: clientX - rect.left, y: clientY - rect.top });
  };

  const handlePetInteract = () => {
    if (status === GameStatus.IDLE || status === GameStatus.PLAYING || status === GameStatus.GARDEN) {
        SoundManager.playConfirm();
        vibrate(10);
        setStats(prev => ({ 
            ...prev, 
            mood: Math.min(MAX_STAT, prev.mood + 10),
            happiness: Math.min(MAX_STAT, prev.happiness + 2) 
        }));
    }
  };

  const craftItem = (recipe: CraftingRecipe) => {
      const canCraft = recipe.ingredients.every(ing => stats.materials[ing.material] >= ing.count);
      if (!canCraft) { showToast("Thiếu nguyên liệu!"); return; }
      vibrate(100); SoundManager.playEvent();
      setStats(prev => {
          const newMats = { ...prev.materials };
          recipe.ingredients.forEach(ing => newMats[ing.material] -= ing.count);
          let newThemes = prev.unlockedThemes;
          if (recipe.type === 'THEME' && !prev.unlockedThemes.includes(recipe.resultId as ThemeType)) {
              newThemes = [...prev.unlockedThemes, recipe.resultId as ThemeType];
          }
          return { ...prev, materials: newMats, unlockedThemes: newThemes };
      });
      if (recipe.type === 'ACCESSORY') {
          const accId = recipe.resultId as AccessoryType;
          if (!inventory.includes(accId)) { setInventory(prev => [...prev, accId]); }
          setAccessory(accId); showToast(`Chế tạo thành công: ${recipe.name}!`);
      } else { showToast(`Mở khóa chủ đề: ${recipe.name}!`); }
  };

  const switchTheme = (theme: ThemeType) => {
      vibrate(20); setStats(prev => ({ ...prev, currentTheme: theme })); setShowDecorMenu(false);
  };

  const handleRename = () => {
      if (tempName.trim().length > 0) {
          setStats(prev => ({ ...prev, name: tempName.trim().substring(0, 10) }));
          setIsRenaming(false); setTempName(""); SoundManager.playConfirm();
      } else { setIsRenaming(false); }
  };

  const toggleNanny = () => {
      if (status === GameStatus.IDLE) {
          SoundManager.playConfirm(); setStatus(GameStatus.NANNY);
          setStats(prev => ({ ...prev, pauseStartTime: Date.now() }));
          showToast("Đã gọi bảo mẫu trông coi!");
      } else if (status === GameStatus.NANNY) {
          SoundManager.playCancel();
          const now = Date.now();
          const pausedDuration = stats.pauseStartTime > 0 ? (now - stats.pauseStartTime) : 0;
          setStatus(GameStatus.IDLE);
          setStats(prev => ({ ...prev, pauseStartTime: 0, birthTime: prev.birthTime + pausedDuration, lastSaveTime: now }));
          showToast("Bảo mẫu đã về!");
      }
  };

  const handleAction = (action: ActionType) => {
    if (status === GameStatus.DEAD || status === GameStatus.EGG || status === GameStatus.DYING || status === GameStatus.AMBULANCE) return;
    vibrate(50);

    if (action === 'SHOP') { setStatus(GameStatus.SHOP); return; }
    if (action === 'WORKSHOP') { setStatus(GameStatus.WORKSHOP); return; }
    if (action === 'DECOR') { setShowDecorMenu(true); return; }
    if (action === 'STATS') { setActiveMenuType('STATS'); return; }
    if (action === 'NANNY') { toggleNanny(); return; }

    if (status === GameStatus.NANNY) { showToast("Đang có bảo mẫu, không thể làm gì khác!"); return; }

    const isRealAlert = stats.hunger < 20 || stats.happiness < 20 || stats.hygiene <= 0 || stats.poopCount > 0 || status === GameStatus.GRIM || status === GameStatus.SICK;
    
    if (stats.isCalling && isRealAlert) {
        if (action === 'PLAY' || action === 'GARDEN') {
            SoundManager.playRefusal(); setStatus(GameStatus.REFUSAL);
            setTimeout(() => setStatus(status === GameStatus.GRIM ? GameStatus.GRIM : GameStatus.IDLE), 2000);
            showToast("Bé không chịu chơi! (Cần chăm sóc)"); return;
        }
    }

    if (action === 'DISCIPLINE') {
        SoundManager.playWhistle(); setStatus(GameStatus.DISCIPLINING);
        setTimeout(() => {
             setStatus(status === GameStatus.GRIM ? GameStatus.GRIM : GameStatus.IDLE);
             if (stats.isCalling && !isRealAlert) {
                 setStats(prev => ({ ...prev, isCalling: false, mood: MAX_STAT }));
                 showToast("Ngoan lắm! Đừng nhõng nhẽo nữa."); SoundManager.playConfirm();
             } else {
                 setStats(prev => ({ ...prev, happiness: Math.max(0, prev.happiness - 20), mood: 0 }));
                 SoundManager.playSadMelody(); showToast("Bạn mắng oan bé rồi! 😢");
             }
        }, 2000);
        return;
    }

    if (action === 'HEAL') {
        if (status === GameStatus.SICK || status === GameStatus.GRIM) {
            setStatus(GameStatus.AMBULANCE); SoundManager.playSiren();
            setTimeout(() => {
                setStatus(GameStatus.IDLE);
                setStats(prev => ({ ...prev, energy: Math.min(MAX_STAT, prev.energy + 20), happiness: Math.min(MAX_STAT, prev.happiness + 10), poopCount: 0 }));
            }, 4000);
        } else { showToast("Bé vẫn khỏe mạnh!"); }
        return;
    }

    if (action === 'CLEAN') {
        setStatus(GameStatus.CLEANING); SoundManager.playConfirm();
        setTimeout(() => {
             setStats(prev => {
                 const newHygiene = 100;
                 const remainingIssues = prev.hunger < 20 || prev.happiness < 20;
                 return { ...prev, hygiene: newHygiene, poopCount: 0, happiness: Math.min(MAX_STAT, prev.happiness + 5), isCalling: remainingIssues ? prev.isCalling : false };
             });
             setStatus(status === GameStatus.GRIM ? GameStatus.GRIM : GameStatus.IDLE);
             showToast("Đã dọn dẹp sạch sẽ! ✨");
        }, 3000);
        return;
    }

    if (status === GameStatus.SICK || status === GameStatus.GRIM) { showToast("Bé đang rất yếu, cần bác sĩ!"); return; }

    if (action === 'FEED') {
      setStatus(GameStatus.EATING); SoundManager.playConfirm();
      setTimeout(() => {
        setStats(prev => {
             const newHunger = Math.min(MAX_STAT, prev.hunger + 30);
             const remainingIssues = newHunger < 20 || prev.happiness < 20 || prev.hygiene <= 0 || prev.poopCount > 0;
             return { ...prev, hunger: newHunger, happiness: Math.min(MAX_STAT, prev.happiness + 5), isCalling: remainingIssues ? prev.isCalling : false };
        });
        setStatus(GameStatus.IDLE);
      }, 3000);
    } 
    else if (action === 'PLAY') {
      SoundManager.playConfirm();
      setStatus(prev => prev === GameStatus.PLAYING ? GameStatus.IDLE : GameStatus.PLAYING);
      if (stats.happiness < 20) {
           setStats(prev => {
               const newHappy = Math.min(MAX_STAT, prev.happiness + 10);
               const remainingIssues = prev.hunger < 20 || newHappy < 20 || prev.hygiene <= 0 || prev.poopCount > 0;
               return { ...prev, happiness: newHappy, isCalling: remainingIssues ? prev.isCalling : false };
           });
      }
    }
    else if (action === 'SLEEP') {
      setStatus(prev => prev === GameStatus.SLEEPING ? GameStatus.IDLE : GameStatus.SLEEPING);
    }
  };

  const buyItem = (item: InventoryItem) => {
    vibrate(20);
    if (stats.coins >= item.price && !inventory.includes(item.id)) {
        SoundManager.playConfirm();
        setStats(prev => ({ ...prev, coins: prev.coins - item.price }));
        setInventory(prev => [...prev, item.id]); setAccessory(item.id);
    } else if (inventory.includes(item.id)) { setAccessory(item.id); }
  };

  const selectEgg = (type: PetType) => {
    vibrate(50); SoundManager.playEvent();
    setPetType(type); setStatus(GameStatus.EGG);
    setStats(prev => ({ 
        name: 'Tama', generation: prev.generation + 1,
        hunger: 100, happiness: 100, energy: 100, mood: 100, hygiene: 100,
        personality: PetPersonality.ENERGETIC,
        birthTime: 0, lastGiftDay: 0, lastSaveTime: Date.now(),
        coins: prev.coins, materials: prev.materials, unlockedThemes: prev.unlockedThemes, currentTheme: prev.currentTheme,
        isCalling: false, poopCount: 0, pauseStartTime: 0, isImmortal: false
    }));
    setAccessory(AccessoryType.NONE); 
  };

  const handleBtnA = useCallback(() => {
    SoundManager.playSelect();
    if (showClock) { setShowClock(false); return; }
    if (isRenaming) return; 
    if (showDevMenu) return;
    if (status === GameStatus.DEAD || status === GameStatus.SHOP || status === GameStatus.WORKSHOP || showDecorMenu) return;

    if (activeMenuType !== 'NONE') {
        if (activeMenuType === 'EAT') setSubMenuIdx(prev => (prev + 1) % SUBMENU_EAT.length);
        else if (activeMenuType === 'CABINET') setSubMenuIdx(prev => (prev + 1) % SUBMENU_CABINET.length);
    } else {
        if (menuIdx === null) setMenuIdx(0);
        else setMenuIdx((prev) => (prev! + 1) % MENU_ICONS.length);
    }
  }, [status, showDecorMenu, activeMenuType, menuIdx, showClock, isRenaming, showDevMenu]);

  const handleBtnB = useCallback(() => {
    SoundManager.playConfirm();
    if (showClock) { setShowClock(false); return; }
    if (isRenaming) { handleRename(); return; }
    if (showDevMenu) return;

    if (status === GameStatus.DEAD) { setStatus(GameStatus.SELECT_EGG); setAccessory(AccessoryType.NONE); return; }
    if (status === GameStatus.SHOP || status === GameStatus.WORKSHOP) { setStatus(GameStatus.IDLE); return; }
    if (showDecorMenu) { setShowDecorMenu(false); return; }

    if (activeMenuType !== 'NONE') {
        if (activeMenuType === 'EAT') {
            const item = SUBMENU_EAT[subMenuIdx];
            if (item.id === 'MEAL') handleAction('FEED');
            if (item.id === 'SNACK') {
                setStatus(GameStatus.EATING); SoundManager.playConfirm();
                setTimeout(() => {
                    setStats(prev => ({ ...prev, hunger: Math.min(MAX_STAT, prev.hunger + 10), happiness: Math.min(MAX_STAT, prev.happiness + 20) }));
                    setStatus(GameStatus.IDLE);
                }, 2000);
            }
            setActiveMenuType('NONE'); setMenuIdx(null);
        } else if (activeMenuType === 'CABINET') {
            const item = SUBMENU_CABINET[subMenuIdx];
            if (item.id === 'SHOP') handleAction('SHOP');
            if (item.id === 'CRAFT') handleAction('WORKSHOP');
            if (item.id === 'DECOR') handleAction('DECOR');
            setActiveMenuType('NONE'); setMenuIdx(null);
        } else if (activeMenuType === 'STATS') {
            setActiveMenuType('NONE'); setMenuIdx(null);
        }
        return;
    }

    if (menuIdx !== null) {
        const selectedId = MENU_ICONS[menuIdx].id;
        switch (selectedId) {
            case 'FEED': setActiveMenuType('EAT'); setSubMenuIdx(0); break;
            case 'CABINET': setActiveMenuType('CABINET'); setSubMenuIdx(0); break;
            case 'STATS': setActiveMenuType('STATS'); break;
            case 'DISCIPLINE': handleAction('DISCIPLINE'); setMenuIdx(null); break;
            case 'LIGHTS': handleAction('SLEEP'); setMenuIdx(null); break;
            case 'PHONE': handleAction('NANNY'); setMenuIdx(null); break;
            default:
                if (selectedId === 'PLAY') handleAction('PLAY');
                else if (selectedId === 'CLEAN') handleAction('CLEAN');
                else if (selectedId === 'HEAL') handleAction('HEAL');
                setMenuIdx(null); break;
        }
    } else {
        if (status === GameStatus.IDLE) setShowClock(true);
    }
  }, [status, showDecorMenu, activeMenuType, subMenuIdx, menuIdx, showClock, isRenaming, tempName, stats.pauseStartTime, showDevMenu]);

  const handleBtnC = useCallback(() => {
    SoundManager.playCancel();
    if (showClock) { setShowClock(false); return; }
    if (isRenaming) { setIsRenaming(false); setTempName(""); return; }
    if (showDevMenu) { setShowDevMenu(false); return; }
    if (status === GameStatus.DEAD) return;
    if (status === GameStatus.NANNY) { toggleNanny(); return; }
    if (status === GameStatus.SHOP || status === GameStatus.WORKSHOP || status === GameStatus.GARDEN) { setStatus(GameStatus.IDLE); return; }
    if (showDecorMenu) { setShowDecorMenu(false); return; }
    if (activeMenuType !== 'NONE') { setActiveMenuType('NONE'); return; }
    if (menuIdx !== null) { setMenuIdx(null); return; }
  }, [status, showDecorMenu, activeMenuType, menuIdx, showClock, isRenaming, stats.pauseStartTime, showDevMenu]);

  const StatusBar = ({ icon: Icon, value, colorClass }: { icon: any, value: number, colorClass: string }) => (
    <div className="flex items-center gap-1.5 bg-white/40 backdrop-blur-md rounded-full px-2 py-1 shadow-sm border border-white/40">
      <div className={`p-1 rounded-full ${colorClass} text-white`}>
        <Icon size={10} fill="currentColor" />
      </div>
      <div className="w-8 md:w-12 h-1.5 bg-gray-200/50 rounded-full overflow-hidden">
        <div 
          className={`h-full rounded-full transition-all duration-1000 ${value > 50 ? 'bg-green-400' : value > 20 ? 'bg-yellow-400' : 'bg-red-500'}`} 
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );

  const PersonalityIcon = stats.personality ? PERSONALITY_LABELS[stats.personality].icon : Sparkles;

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center">
        {/* FULLSCREEN BUTTON */}
        <button 
            onClick={toggleFullscreen}
            className="fixed top-4 right-4 z-50 p-3 bg-white/80 backdrop-blur-md rounded-full shadow-lg border-2 border-slate-200 text-slate-600 hover:bg-white hover:scale-110 active:scale-95 transition-all"
        >
            {isFullscreen ? <Minimize size={24}/> : <Maximize size={24}/>}
        </button>

        {/* DEVICE SHELL */}
        <div 
            className="
                relative 
                w-[95vw] h-[90vh] 
                md:w-auto md:h-[92vh] md:aspect-[3/4]
                max-w-[600px]
                bg-gradient-to-br from-pink-300 via-purple-300 to-indigo-400
                rounded-[3rem] md:rounded-[4rem]
                shadow-[0_25px_50px_-12px_rgba(0,0,0,0.4),inset_0_-6px_8px_rgba(0,0,0,0.1),inset_0_4px_8px_rgba(255,255,255,0.4)]
                flex flex-col
                p-6 gap-6
                ring-8 ring-white/20
                border-b-8 border-r-8 border-black/10
            "
        >
            {/* BRANDING (HIDDEN CHEAT TRIGGER) */}
            <div 
                className="absolute top-6 left-1/2 -translate-x-1/2 opacity-70 z-50 cursor-pointer active:scale-95 transition-transform p-4 select-none"
                onClick={handleLogoTap}
            >
                 <span className="font-extrabold text-white tracking-[0.3em] text-sm drop-shadow-md select-none">TAMAGOTCHI</span>
            </div>

            {/* SCREEN BEZEL */}
            <div className="flex-1 bg-white rounded-[2.5rem] border-4 border-slate-50 shadow-[inset_0_4px_12px_rgba(0,0,0,0.1)] overflow-hidden relative isolate ring-4 ring-black/5 flex flex-col mt-6">
                
                <div 
                    ref={screenRef}
                    className="relative w-full h-full bg-slate-50 flex flex-col"
                    onMouseMove={handleMouseMove}
                    onTouchMove={handleMouseMove}
                >
                    {/* ICON MENU BAR */}
                    {status !== GameStatus.DEAD && status !== GameStatus.SELECT_EGG && (
                        <div className="relative z-40 bg-white/80 backdrop-blur-sm border-b border-slate-200 p-2 shadow-sm h-auto shrink-0">
                            <div className="flex flex-wrap justify-between items-center gap-2">
                                {MENU_ICONS.map((item, idx) => {
                                    const Icon = item.icon;
                                    const isSelected = menuIdx === idx;
                                    return (
                                        <div 
                                            key={item.id}
                                            className={`
                                                relative w-9 h-9 flex items-center justify-center rounded-xl transition-all duration-200
                                                ${isSelected ? 'bg-indigo-100 text-indigo-600 scale-110 shadow-md ring-2 ring-indigo-300' : 'text-slate-400 scale-90'}
                                            `}
                                        >
                                            <Icon size={18} strokeWidth={isSelected ? 3 : 2} />
                                            {isSelected && <div className="absolute -bottom-1 w-1 h-1 bg-indigo-500 rounded-full animate-ping" />}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* MAIN GAME AREA */}
                    <div className="flex-1 relative overflow-hidden">
                        {/* IMMORTAL INDICATOR */}
                        {stats.isImmortal && (
                            <div className="absolute top-2 left-2 z-40 animate-pulse text-yellow-500 bg-black/20 p-1 rounded-full backdrop-blur-sm">
                                <Shield size={16} fill="currentColor" />
                            </div>
                        )}

                        {notification && (
                            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[60] animate-in slide-in-from-top-4 fade-in duration-300 w-max max-w-[90%] pointer-events-none">
                                <div className="bg-yellow-100 border-2 border-yellow-400 text-yellow-800 px-4 py-2 rounded-full shadow-lg flex items-center gap-2 font-bold text-sm md:text-base">
                                    <Gift size={20} className="text-yellow-600"/>
                                    {notification}
                                </div>
                            </div>
                        )}

                        {/* CLOCK OVERLAY */}
                        {showClock && (
                            <div className="absolute inset-0 bg-slate-900/90 z-[70] flex flex-col items-center justify-center animate-in fade-in backdrop-blur-sm">
                                <Clock size={48} className="text-white mb-6 opacity-80" />
                                <div className="text-white text-6xl font-black tracking-widest drop-shadow-[0_4px_0_rgba(0,0,0,0.5)] font-mono">
                                    {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
                                </div>
                                <div className="text-indigo-200 text-xl font-bold mt-4 tracking-wider uppercase">
                                    {currentTime.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
                                </div>
                                <div className="mt-12 text-white/50 text-sm animate-pulse">Press B to Close</div>
                            </div>
                        )}

                        {/* DEV MODE OVERLAY */}
                        {showDevMenu && (
                            <div className="absolute inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in p-6">
                                <div className="bg-slate-800 border-2 border-slate-600 rounded-2xl p-6 w-full max-w-xs shadow-2xl relative overflow-hidden">
                                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-green-400 via-emerald-500 to-teal-600"></div>
                                    <h2 className="text-emerald-400 font-mono font-bold text-xl mb-6 text-center border-b border-slate-700 pb-2 flex items-center justify-center gap-2">
                                        <Terminal size={20}/> DEV_MODE
                                    </h2>
                                    <div className="space-y-3 font-mono">
                                        <button onClick={devMaxStats} className="w-full py-3 bg-slate-700 hover:bg-slate-600 active:translate-y-1 text-emerald-200 font-bold rounded-lg border border-slate-600 transition-all text-sm flex items-center justify-center gap-2">
                                            <Heart size={16}/> MAX STATS
                                        </button>
                                        <button onClick={devAgeUp} className="w-full py-3 bg-slate-700 hover:bg-slate-600 active:translate-y-1 text-blue-200 font-bold rounded-lg border border-slate-600 transition-all text-sm flex items-center justify-center gap-2">
                                            <Calendar size={16}/> AGE UP (+1 DAY)
                                        </button>
                                        <button onClick={devAddMoney} className="w-full py-3 bg-slate-700 hover:bg-slate-600 active:translate-y-1 text-yellow-200 font-bold rounded-lg border border-slate-600 transition-all text-sm flex items-center justify-center gap-2">
                                            <Coins size={16}/> +1000 COINS
                                        </button>
                                        <button onClick={devToggleImmortal} className="w-full py-3 bg-slate-700 hover:bg-slate-600 active:translate-y-1 text-purple-200 font-bold rounded-lg border border-slate-600 transition-all text-sm flex items-center justify-center gap-2">
                                            <Shield size={16}/> {stats.isImmortal ? 'MORTAL' : 'IMMORTAL'}
                                        </button>
                                        <button onClick={devReset} className="w-full py-3 bg-slate-700 hover:bg-slate-600 active:translate-y-1 text-orange-200 font-bold rounded-lg border border-slate-600 transition-all text-sm flex items-center justify-center gap-2">
                                            <RotateCcw size={16}/> RESET DATA
                                        </button>
                                        <button onClick={devKill} className="w-full py-3 bg-red-900/40 hover:bg-red-900/60 active:translate-y-1 text-red-400 font-bold rounded-lg border border-red-900/50 transition-all text-sm mt-4 flex items-center justify-center gap-2">
                                            <X size={16}/> KILL PET
                                        </button>
                                    </div>
                                    <div className="mt-6 text-center text-slate-500 text-[10px] font-mono uppercase tracking-widest">
                                        Press 'D' or 'C' to Close
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* RENAME MODAL */}
                        {isRenaming && (
                            <div className="absolute inset-0 bg-black/60 z-[80] flex items-center justify-center p-6 animate-in fade-in">
                                <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl border-4 border-indigo-100">
                                    <h3 className="text-center font-bold text-slate-700 text-xl mb-4">Rename Pet</h3>
                                    <input 
                                        type="text" 
                                        value={tempName}
                                        onChange={(e) => setTempName(e.target.value)}
                                        placeholder="Enter new name..."
                                        className="w-full bg-slate-100 border-2 border-slate-200 rounded-xl p-3 text-center font-bold text-lg mb-6 focus:border-indigo-400 focus:outline-none"
                                        maxLength={10}
                                    />
                                    <div className="flex gap-4">
                                        <button onClick={() => setIsRenaming(false)} className="flex-1 py-3 bg-slate-200 rounded-xl font-bold text-slate-600 active:scale-95 transition-transform">Cancel</button>
                                        <button onClick={handleRename} className="flex-1 py-3 bg-indigo-500 rounded-xl font-bold text-white active:scale-95 transition-transform shadow-lg shadow-indigo-200">Save</button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ATTENTION ICON */}
                        {stats.isCalling && status !== GameStatus.DEAD && status !== GameStatus.NANNY && (
                            <div className="absolute top-12 right-4 z-[55] animate-bounce">
                                <div className="p-2 rounded-full shadow-lg border-2 border-white flex items-center justify-center bg-yellow-400 text-slate-800">
                                    <AlertTriangle size={24} fill="currentColor" />
                                </div>
                            </div>
                        )}
                        
                        {/* EGG SELECTION */}
                        {status === GameStatus.SELECT_EGG && (
                            <div className="absolute inset-0 bg-sky-50 z-50 flex flex-col items-center justify-center p-4">
                                <h2 className="text-slate-600 font-bold mb-8 text-2xl">Choose an Egg</h2>
                                <div className="flex gap-6">
                                    <button onClick={() => selectEgg(PetType.CYAN_BLOB)} className="w-20 h-28 rounded-full bg-cyan-200 border-4 border-cyan-400 hover:scale-110 active:scale-95 transition-transform shadow-lg"></button>
                                    <button onClick={() => selectEgg(PetType.PINK_FLUFF)} className="w-20 h-28 rounded-full bg-pink-200 border-4 border-pink-400 hover:scale-110 active:scale-95 transition-transform shadow-lg"></button>
                                    <button onClick={() => selectEgg(PetType.ORANGE_SPIKE)} className="w-20 h-28 rounded-full bg-orange-200 border-4 border-orange-400 hover:scale-110 active:scale-95 transition-transform shadow-lg"></button>
                                </div>
                            </div>
                        )}

                        {/* SHOP OVERLAY */}
                        {status === GameStatus.SHOP && (
                            <div className="absolute inset-0 bg-white/95 z-50 flex flex-col p-6 animate-in slide-in-from-bottom-10">
                                <div className="flex justify-between items-center mb-6">
                                    <h2 className="text-slate-600 font-bold flex items-center gap-2 text-2xl"><ShoppingBag size={28}/> Shop</h2>
                                    <span className="bg-yellow-100 text-yellow-600 px-4 py-2 rounded-full text-base font-bold flex items-center gap-2 shadow-sm">
                                        <Coins size={18} /> {stats.coins}
                                    </span>
                                </div>
                                <div className="grid grid-cols-2 gap-4 overflow-y-auto pb-20">
                                    {SHOP_ITEMS.map((item) => {
                                        const owned = inventory.includes(item.id);
                                        const equipped = accessory === item.id;
                                        return (
                                            <button 
                                                key={item.id}
                                                onClick={() => buyItem(item)}
                                                disabled={!owned && stats.coins < item.price}
                                                className={`p-4 rounded-3xl border-2 flex flex-col items-center gap-2 transition-all active:scale-95 ${equipped ? 'bg-green-50 border-green-400' : owned ? 'bg-slate-50 border-slate-200' : 'bg-white border-slate-200 hover:border-blue-300'}`}
                                            >
                                                <div className="text-4xl mb-2">{item.icon}</div>
                                                <span className="text-lg font-bold text-slate-700">{item.name}</span>
                                                {!owned ? (
                                                    <span className="text-sm text-yellow-600 font-bold bg-yellow-50 px-3 py-1 rounded-full">{item.price} G</span>
                                                ) : (
                                                    <span className={`text-xs font-bold px-3 py-1 rounded-full ${equipped ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-600'}`}>{equipped ? 'EQUIPPED' : 'OWNED'}</span>
                                                )}
                                            </button>
                                        );
                                    })}
                                    <button 
                                        onClick={() => setAccessory(AccessoryType.NONE)}
                                        className={`p-4 rounded-3xl border-2 flex flex-col items-center gap-2 active:scale-95 ${accessory === AccessoryType.NONE ? 'bg-green-50 border-green-400' : 'bg-white border-slate-200'}`}
                                    >
                                        <div className="text-4xl mb-2">🚫</div>
                                        <span className="text-lg font-bold text-slate-700">None</span>
                                    </button>
                                </div>
                            </div>
                        )}
                        
                        {/* WORKSHOP OVERLAY */}
                        {status === GameStatus.WORKSHOP && (
                            <div className="absolute inset-0 bg-stone-100 z-50 flex flex-col p-6 animate-in slide-in-from-bottom-10">
                                <div className="flex justify-between items-center mb-6">
                                    <h2 className="text-slate-700 font-bold flex items-center gap-2 text-2xl"><Hammer size={28}/> Workshop</h2>
                                    <div className="flex gap-2">
                                        {Object.entries(stats.materials).map(([key, val]) => (
                                            <div key={key} className="flex flex-col items-center bg-white p-1 rounded-lg border border-stone-200 w-10">
                                                <span className="text-lg">{MATERIAL_ICONS[key as MaterialType]}</span>
                                                <span className="text-xs font-bold text-stone-600">{val}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 gap-4 overflow-y-auto pb-20">
                                    {RECIPES.map((recipe) => {
                                        const canCraft = recipe.ingredients.every(ing => stats.materials[ing.material] >= ing.count);
                                        const alreadyOwned = recipe.type === 'ACCESSORY' ? inventory.includes(recipe.resultId as AccessoryType) : stats.unlockedThemes.includes(recipe.resultId as ThemeType);

                                        return (
                                            <div key={recipe.id} className="bg-white p-4 rounded-2xl border-2 border-stone-200 flex items-center justify-between shadow-sm">
                                                <div className="flex items-center gap-4">
                                                    <div className="w-16 h-16 bg-stone-50 rounded-xl flex items-center justify-center text-4xl border border-stone-100">
                                                        {recipe.icon}
                                                    </div>
                                                    <div>
                                                        <h3 className="font-bold text-slate-700">{recipe.name}</h3>
                                                        <div className="flex gap-2 mt-1">
                                                            {recipe.ingredients.map((ing, i) => (
                                                                <span key={i} className={`text-xs px-2 py-0.5 rounded-full font-bold border ${stats.materials[ing.material] >= ing.count ? 'bg-green-100 text-green-700 border-green-200' : 'bg-red-50 text-red-600 border-red-200'}`}>
                                                                    {MATERIAL_ICONS[ing.material]} {ing.count}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                                <button 
                                                    onClick={() => craftItem(recipe)}
                                                    disabled={!canCraft}
                                                    className={`px-4 py-2 rounded-xl font-bold text-sm transition-all active:scale-95 ${canCraft ? 'bg-stone-800 text-white shadow-lg shadow-stone-300' : 'bg-stone-200 text-stone-400'}`}
                                                >
                                                    {alreadyOwned ? (recipe.type === 'THEME' ? 'UNLOCKED' : 'CRAFT AGAIN') : 'CRAFT'}
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* DECOR OVERLAY */}
                        {showDecorMenu && (
                            <div className="absolute inset-0 bg-black/50 z-50 flex items-center justify-center p-6 animate-in fade-in">
                                <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl">
                                    <h2 className="text-xl font-bold text-center mb-6 flex items-center justify-center gap-2"><Paintbrush size={24}/> Decor Room</h2>
                                    <div className="grid grid-cols-2 gap-4">
                                        {stats.unlockedThemes.map(theme => (
                                            <button 
                                                key={theme}
                                                onClick={() => switchTheme(theme)}
                                                className={`p-4 rounded-xl border-2 font-bold text-sm flex flex-col items-center gap-2 ${stats.currentTheme === theme ? 'bg-indigo-50 border-indigo-500 text-indigo-700' : 'bg-slate-50 border-slate-200'}`}
                                            >
                                                <div className={`w-full h-12 rounded-lg mb-1 ${theme === ThemeType.DEFAULT ? 'bg-sky-200' : theme === ThemeType.SPACE ? 'bg-slate-900' : 'bg-stone-300'}`}></div>
                                                {theme}
                                            </button>
                                        ))}
                                    </div>
                                    <button onClick={() => setShowDecorMenu(false)} className="mt-6 w-full py-3 bg-slate-100 rounded-xl font-bold text-slate-500">Close</button>
                                </div>
                            </div>
                        )}

                        {/* SUBMENUS */}
                        {activeMenuType === 'EAT' && (
                             <div className="absolute inset-0 bg-black/40 z-50 flex items-end justify-center p-4 animate-in fade-in">
                                <div className="bg-white w-full rounded-2xl p-4 shadow-xl mb-12 animate-in slide-in-from-bottom-4">
                                    <h3 className="text-center font-bold text-slate-500 mb-4 uppercase text-xs tracking-widest">Select Food</h3>
                                    <div className="flex gap-4 justify-center">
                                        {SUBMENU_EAT.map((item, idx) => (
                                            <div key={item.id} className={`flex flex-col items-center gap-2 transition-all ${subMenuIdx === idx ? 'scale-110' : 'opacity-50 scale-90'}`}>
                                                <div className={`w-16 h-16 rounded-full flex items-center justify-center text-3xl shadow-sm border-4 ${subMenuIdx === idx ? 'bg-orange-100 border-orange-400' : 'bg-slate-100 border-slate-200'}`}>
                                                    {item.icon}
                                                </div>
                                                <span className={`text-sm font-bold ${subMenuIdx === idx ? 'text-orange-600' : 'text-slate-400'}`}>{item.label}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                             </div>
                        )}

                         {activeMenuType === 'CABINET' && (
                             <div className="absolute inset-0 bg-black/40 z-50 flex items-end justify-center p-4 animate-in fade-in">
                                <div className="bg-white w-full rounded-2xl p-4 shadow-xl mb-12 animate-in slide-in-from-bottom-4">
                                    <h3 className="text-center font-bold text-slate-500 mb-4 uppercase text-xs tracking-widest">Cabinet</h3>
                                    <div className="flex gap-4 justify-center">
                                        {SUBMENU_CABINET.map((item, idx) => (
                                            <div key={item.id} className={`flex flex-col items-center gap-2 transition-all ${subMenuIdx === idx ? 'scale-110' : 'opacity-50 scale-90'}`}>
                                                <div className={`w-14 h-14 rounded-full flex items-center justify-center text-2xl shadow-sm border-4 ${subMenuIdx === idx ? 'bg-blue-100 border-blue-400' : 'bg-slate-100 border-slate-200'}`}>
                                                    {item.icon}
                                                </div>
                                                <span className={`text-xs font-bold ${subMenuIdx === idx ? 'text-blue-600' : 'text-slate-400'}`}>{item.label}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                             </div>
                        )}

                        {/* STATS OVERLAY */}
                        {activeMenuType === 'STATS' && (
                            <div className="absolute inset-0 bg-white/95 z-50 flex flex-col p-6 animate-in zoom-in-95 overflow-y-auto">
                                <div className="flex justify-between items-center mb-4">
                                    <h2 className="text-2xl font-bold text-slate-700 flex items-center gap-2"><BookOpen size={28}/> Pet Stats</h2>
                                    <div className="bg-purple-100 text-purple-700 font-bold px-3 py-1 rounded-full text-xs border border-purple-200">
                                        Gen {stats.generation}
                                    </div>
                                </div>
                                <div className="space-y-4 pb-20">
                                    {/* Name Card */}
                                    <div className="bg-gradient-to-r from-indigo-500 to-purple-600 p-4 rounded-2xl border-2 border-indigo-400 text-white shadow-md relative overflow-hidden">
                                        <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/3"></div>
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <div className="text-indigo-100 text-xs font-bold uppercase tracking-wider mb-1">Tên của bé</div>
                                                <div className="text-3xl font-black">{stats.name}</div>
                                            </div>
                                            <button 
                                                onClick={() => {
                                                    setTempName(stats.name);
                                                    setIsRenaming(true);
                                                }}
                                                className="p-2 bg-white/20 rounded-full hover:bg-white/30 transition-colors"
                                            >
                                                <PenLine size={18} />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="bg-slate-50 p-4 rounded-2xl border-2 border-slate-100">
                                            <div className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Tuổi</div>
                                            <div className="text-2xl font-black text-slate-700">{getDaysAlive(stats.birthTime)} <span className="text-sm text-slate-400 font-medium">Ngày</span></div>
                                        </div>
                                        <div className="bg-slate-50 p-4 rounded-2xl border-2 border-slate-100">
                                            <div className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Cân nặng</div>
                                            <div className="text-2xl font-black text-slate-700">{(stats.hunger / 2).toFixed(1)} <span className="text-sm text-slate-400 font-medium">g</span></div>
                                        </div>
                                    </div>

                                    {/* Detailed Bars */}
                                    <div className="bg-slate-50 p-4 rounded-2xl border-2 border-slate-100 space-y-4">
                                        <div>
                                            <div className="flex justify-between mb-1">
                                                <span className="text-xs font-bold text-orange-500 uppercase tracking-wider flex items-center gap-1"><Drumstick size={12}/> Đói bụng</span>
                                                <span className="text-xs font-bold text-slate-600">{Math.round(stats.hunger)}/100</span>
                                            </div>
                                            <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                                                <div className="h-full bg-orange-400 rounded-full transition-all duration-500" style={{ width: `${stats.hunger}%` }}></div>
                                            </div>
                                        </div>
                                        <div>
                                            <div className="flex justify-between mb-1">
                                                <span className="text-xs font-bold text-pink-500 uppercase tracking-wider flex items-center gap-1"><Heart size={12}/> Vui vẻ</span>
                                                <span className="text-xs font-bold text-slate-600">{Math.round(stats.happiness)}/100</span>
                                            </div>
                                            <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                                                <div className="h-full bg-pink-400 rounded-full transition-all duration-500" style={{ width: `${stats.happiness}%` }}></div>
                                            </div>
                                        </div>
                                        <div>
                                            <div className="flex justify-between mb-1">
                                                <span className="text-xs font-bold text-sky-500 uppercase tracking-wider flex items-center gap-1"><Zap size={12}/> Năng lượng</span>
                                                <span className="text-xs font-bold text-slate-600">{Math.round(stats.energy)}/100</span>
                                            </div>
                                            <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                                                <div className="h-full bg-sky-400 rounded-full transition-all duration-500" style={{ width: `${stats.energy}%` }}></div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-slate-50 p-4 rounded-2xl border-2 border-slate-100">
                                        <div className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">Tính cách</div>
                                        <div className={`text-xl font-bold flex items-center gap-2 ${PERSONALITY_LABELS[stats.personality].color}`}>
                                            <PersonalityIcon size={24}/> {PERSONALITY_LABELS[stats.personality].label}
                                        </div>
                                    </div>
                                </div>
                                <div className="mt-auto text-center text-slate-400 text-sm animate-pulse pb-4">Press C to Close</div>
                            </div>
                        )}

                        <GameScreen 
                            status={status} 
                            happiness={stats.happiness} 
                            mood={stats.mood}
                            hygiene={stats.hygiene}
                            petType={petType}
                            personality={stats.personality}
                            accessory={accessory}
                            currentTheme={stats.currentTheme}
                            cursorPos={cursorPos}
                            onInteract={handlePetInteract}
                            daysAlive={getDaysAlive(stats.birthTime)}
                            poopCount={stats.poopCount}
                        />
                    </div>

                    {/* BOTTOM STATUS BAR */}
                    <div className="bg-white/60 backdrop-blur-md h-8 border-t border-slate-200/50 flex justify-between items-center px-4 shrink-0">
                         {status !== GameStatus.SELECT_EGG && (
                            <>
                             <div className="flex gap-2">
                                <StatusBar icon={Drumstick} value={stats.hunger} colorClass="bg-orange-400" />
                                <StatusBar icon={Heart} value={stats.happiness} colorClass="bg-pink-400" />
                                <StatusBar icon={Zap} value={stats.energy} colorClass="bg-sky-500" />
                            </div>
                             <div className="flex items-center gap-1 text-slate-500 font-bold text-xs">
                                 <Coins size={10} /> {stats.coins}
                             </div>
                            </>
                         )}
                    </div>
                </div>
            </div>

            {/* BUTTONS CONTROL PANEL */}
            <div className="h-28 md:h-32 flex justify-center items-center gap-6 md:gap-12 pb-2">
                <GameButton label="A" onClick={handleBtnA} color="yellow" />
                <GameButton label="B" onClick={handleBtnB} color="blue" className="mt-6 md:mt-8 scale-110" />
                <GameButton label="C" onClick={handleBtnC} color="red" />
            </div>
        </div>

      <style>{`
        .menu-btn { @apply flex flex-col items-center justify-center gap-1 p-3 rounded-2xl hover:bg-white active:scale-95 transition-all shadow-sm border h-20; }
      `}</style>
    </div>
  );
};

export default App;