import React, { useRef, useEffect, useState } from 'react';
import { GameStatus, PetType, AccessoryType, PetPersonality, ThemeType } from '../types';
import { Cloud, Moon, Thermometer, Star, Pill } from 'lucide-react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  type: 'HEART' | 'STAR' | 'SPARKLE' | 'DIRT' | 'TEAR';
  size: number;
}

type RandomAction = 'NONE' | 'DREAMING' | 'MEDITATING' | 'PLAYING';
type GrowthStage = 'BABY' | 'CHILD' | 'TEEN' | 'ADULT';

// --- GROWTH LOGIC ---
const getGrowthStage = (daysAlive: number): { stage: GrowthStage, scale: number } => {
    if (daysAlive < 1) return { stage: 'BABY', scale: 0.5 };
    if (daysAlive < 3) return { stage: 'CHILD', scale: 0.8 };
    if (daysAlive < 7) return { stage: 'TEEN', scale: 1.0 };
    return { stage: 'ADULT', scale: 1.3 };
};

class Character {
  x: number = 0;
  y: number = 0;
  vx: number = 1.5;
  vy: number = 0.5;
  direction: number = 1;
  tick: number = 0;
  
  particles: Particle[] = [];
  deathTick: number = 0;
  dyingTick: number = 0;
  
  currentAction: RandomAction = 'NONE';
  actionTimer: number = 0;
  dreamIcon: 'BURGER' | 'STAR' | 'HEART' = 'STAR';

  constructor() {
    this.vx = (Math.random() * 1.5 + 0.5) * (Math.random() > 0.5 ? 1 : -1);
    this.vy = (Math.random() * 0.5 + 0.2) * (Math.random() > 0.5 ? 1 : -1);
  }

  // New method to create the final explosion
  explodeStars() {
      for (let i = 0; i < 50; i++) {
          this.particles.push({
              x: this.x + (Math.random() - 0.5) * 40,
              y: this.y + (Math.random() - 0.5) * 40,
              vx: (Math.random() - 0.5) * 5,
              vy: -Math.random() * 3 - 2, // Upward bias
              life: 200 + Math.random() * 100,
              color: Math.random() > 0.5 ? '#fef08a' : '#ffffff', // Yellow/White
              type: 'STAR',
              size: Math.random() * 6 + 3
          });
      }
  }

  update(width: number, height: number, status: GameStatus, targetPos: {x: number, y: number}, personality: PetPersonality, mood: number, hygiene: number, growthScale: number, growthStage: GrowthStage) {
    this.tick++;

    if (status === GameStatus.DYING) {
        this.dyingTick++;
        this.y -= 0.5;
        const centerX = width / 2;
        this.x += (centerX - this.x) * 0.05;
        return;
    } else {
        this.dyingTick = 0;
    }

    if (status === GameStatus.DEAD) {
        this.deathTick++;
        // No movement logic here besides particles
    } else {
        this.deathTick = 0;
    }
    
    // CINEMATIC FORCE POSITION
    if (status === GameStatus.EATING || status === GameStatus.CLEANING || status === GameStatus.DISCIPLINING || status === GameStatus.AMBULANCE) {
        this.x = width / 2;
        this.y = height / 2 + 50; 
        return;
    }

    if (status === GameStatus.IDLE && this.currentAction === 'NONE' && this.actionTimer === 0) {
        if (Math.random() < 0.005) {
            const actions: RandomAction[] = ['DREAMING', 'MEDITATING', 'PLAYING'];
            this.currentAction = actions[Math.floor(Math.random() * actions.length)];
            this.actionTimer = 200; 
            
            if (this.currentAction === 'DREAMING') {
                const icons: ('BURGER' | 'STAR' | 'HEART')[] = ['BURGER', 'STAR', 'HEART'];
                this.dreamIcon = icons[Math.floor(Math.random() * icons.length)];
            }
        }
    }

    if (this.currentAction !== 'NONE') {
        this.actionTimer--;
        if (this.actionTimer <= 0 || status !== GameStatus.IDLE) {
            this.currentAction = 'NONE';
        }
    }
    
    // Hygiene Particles (Flies/Dirt)
    if (hygiene < 40 && this.tick % 20 === 0 && status !== GameStatus.DEAD && status !== GameStatus.NANNY) {
         this.particles.push({
            x: this.x + (Math.random() - 0.5) * 60 * growthScale,
            y: this.y + (Math.random() - 0.5) * 60 * growthScale,
            vx: (Math.random() - 0.5),
            vy: (Math.random() - 0.5),
            life: 60,
            color: '#78350f', // Brown
            type: 'DIRT',
            size: 2
        });
    }

    if (status === GameStatus.HEALING && this.tick % 5 === 0) {
        this.particles.push({
            x: this.x + (Math.random() - 0.5) * 60 * growthScale,
            y: this.y + (Math.random() - 0.5) * 60 * growthScale,
            vx: 0,
            vy: -1 - Math.random(),
            life: 40,
            color: '#34d399', 
            type: 'SPARKLE',
            size: Math.random() * 4 + 2
        });
    }
    
    if ((status === GameStatus.REFUSAL || mood < 20 || status === GameStatus.GRIM) && this.tick % 10 === 0) {
        // Crying tears
         this.particles.push({
            x: this.x + (this.direction * 10 * growthScale),
            y: this.y - (10 * growthScale),
            vx: this.direction * 2,
            vy: 2,
            life: 30,
            color: '#60a5fa', 
            type: 'TEAR',
            size: 3
        });
    }

    this.particles = this.particles.filter(p => p.life > 0);
    this.particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        // Floating effect for stars
        if (p.type === 'STAR') {
            p.vy *= 0.98; // Drag
            p.vy -= 0.05; // Gravity up (Float)
            p.x += Math.sin(this.tick * 0.1 + p.life) * 0.5; // Sway
        } else if (p.type === 'DIRT') {
             // Flies buzzing
             p.x += Math.sin(this.tick * 0.5) * 2;
             p.y += Math.cos(this.tick * 0.5) * 2;
        }
    });

    const centerX = width / 2;
    const centerY = height / 2 + (height * 0.1);

    if (this.x === 0 && this.y === 0) {
      this.x = centerX;
      this.y = centerY;
    }

    if (status === GameStatus.DEAD) {
        return;
    }
    
    // Stop movement during special states
    const isStaticState = status === GameStatus.SLEEPING || status === GameStatus.EGG || status === GameStatus.SICK || status === GameStatus.HEALING || status === GameStatus.REFUSAL || status === GameStatus.GRIM || status === GameStatus.NANNY;

    if (status === GameStatus.PLAYING) {
        const dx = targetPos.x - this.x;
        const dy = targetPos.y - this.y;
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
            this.x += dx * 0.05;
            this.y += dy * 0.05;
            this.direction = dx > 0 ? 1 : -1;
        }
        return;
    }
    
    if (isStaticState || (this.currentAction !== 'NONE' && this.currentAction !== 'PLAYING')) {
      const dx = centerX - this.x;
      const dy = centerY - this.y;
      
      if (this.currentAction === 'MEDITATING') {
           this.y = centerY - 10 + Math.sin(this.tick * 0.05) * 5;
           const dXCenter = centerX - this.x;
           if (Math.abs(dXCenter) > 2) this.x += dXCenter * 0.05;
           return;
      }

      if (status === GameStatus.NANNY) {
          // Sit in corner during nanny mode
          const destX = width * 0.7;
          const destY = height - 40;
          this.x += (destX - this.x) * 0.05;
          this.y += (destY - this.y) * 0.05;
          this.direction = -1; // Face nanny
          return;
      }

      const speed = 0.05;
      if (Math.abs(dx) > 1) this.x += dx * speed;
      if (Math.abs(dy) > 1) this.y += dy * speed;
      this.direction = 1; // Default face right/center when static
      return;
    }

    let speedMult = 1;
    if (personality === PetPersonality.ENERGETIC) speedMult = 2;
    if (personality === PetPersonality.CALM) speedMult = 0.5;
    if (this.currentAction === 'PLAYING') speedMult = 2.5; 
    
    // BABY moves slower
    if (growthStage === 'BABY') speedMult *= 0.5;

    this.x += this.vx * speedMult;
    this.y += this.vy * speedMult;

    // DYNAMIC HITBOX CALCULATIONS
    const baseRadius = 35;
    const radius = baseRadius * growthScale; 
    const padding = 10;
    
    let minX = radius + padding;
    let maxX = width - radius - padding;
    
    // Ceiling is standard, floor accounts for size
    let minY = height * 0.3; 
    let maxY = height - (20 + (radius * 0.5)); // Lift slightly so feet don't clip bottom

    if (personality === PetPersonality.SHY) {
        const distToCenter = Math.abs(this.x - centerX);
        if (distToCenter < 100 && Math.random() < 0.05) {
            this.vx = (Math.random() > 0.5 ? 2 : -2);
            this.direction = this.vx > 0 ? 1 : -1;
        }
    }

    if (this.x < minX) { this.x = minX; this.vx *= -1; this.direction = 1; } 
    else if (this.x > maxX) { this.x = maxX; this.vx *= -1; this.direction = -1; }

    if (this.y < minY) { this.y = minY; this.vy *= -1; } 
    else if (this.y > maxY) { this.y = maxY; this.vy *= -1; }

    let changeChance = 0.01;
    if (personality === PetPersonality.ENERGETIC) changeChance = 0.03;
    if (this.currentAction === 'PLAYING') changeChance = 0.1;

    if (Math.random() < changeChance) {
      this.vx = (Math.random() * 1.5 + 0.5) * (Math.random() > 0.5 ? 1 : -1);
      this.vy = (Math.random() * 0.5 + 0.2) * (Math.random() > 0.5 ? 1 : -1);
      this.direction = this.vx > 0 ? 1 : -1;
    }
  }

  addHeart() {
      for(let i=0; i<3; i++) {
        this.particles.push({
            x: this.x,
            y: this.y - 30,
            vx: (Math.random() - 0.5) * 2,
            vy: -Math.random() * 2 - 1,
            life: 60,
            color: '#f472b6',
            type: 'HEART',
            size: 0.5
        });
      }
  }

  draw(ctx: CanvasRenderingContext2D, status: GameStatus, happiness: number, mood: number, petType: PetType, accessory: AccessoryType, poopCount: number, scale: number) {
    this.particles.forEach(p => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / 60);
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        
        if (p.type === 'HEART') {
            ctx.beginPath();
            const s = p.size;
            ctx.moveTo(0,0);
            ctx.bezierCurveTo(-5*s, -5*s, -10*s, 0, 0, 10*s);
            ctx.bezierCurveTo(10*s, 0, 5*s, -5*s, 0, 0);
            ctx.fill();
        } else if (p.type === 'STAR' || p.type === 'SPARKLE') {
            const lifeMax = p.type === 'SPARKLE' ? 40 : 200;
            ctx.globalAlpha = Math.max(0, p.life / lifeMax);
            // Twinkle effect
            const scale = p.size * (0.8 + Math.sin(p.life * 0.2) * 0.2);
            this.drawStarShape(ctx, 0, 0, p.type === 'SPARKLE' ? 4 : 5, scale, scale/2);
            ctx.fillStyle = p.color;
            ctx.fill();
        } else if (p.type === 'DIRT') {
            // Draw a small fly
            ctx.fillStyle = 'black';
            ctx.beginPath(); ctx.arc(0,0, 1.5, 0, Math.PI*2); ctx.fill();
            ctx.fillStyle = 'white';
            ctx.globalAlpha = 0.5;
            ctx.beginPath(); ctx.ellipse(-2, -2, 3, 1.5, 0.5, 0, Math.PI*2); ctx.fill();
        } else if (p.type === 'TEAR') {
            ctx.fillStyle = '#60a5fa';
            ctx.beginPath(); ctx.arc(0,0, p.size, 0, Math.PI*2); ctx.fill();
        }
        ctx.restore();
    });

    if (status === GameStatus.EGG) {
      this.drawEgg(ctx, this.x, this.y, this.tick, petType);
      return;
    }

    if (status === GameStatus.DEAD) {
        return;
    }

    // DRAW POOPS (Independent of scale, they are on the floor)
    for (let i = 0; i < poopCount; i++) {
        // Position poops evenly
        const offsetX = (i % 2 === 0 ? -1 : 1) * (50 + (i * 10));
        const offsetY = 50 + (i * 5);
        this.drawPoop(ctx, this.x + offsetX, this.y + offsetY);
    }
    
    // DRAW GRIM REAPER (Independent of pet scale)
    if (status === GameStatus.GRIM) {
        const hoverY = Math.sin(this.tick * 0.05) * 10;
        this.drawGrimReaper(ctx, this.x + 40, this.y - 80 + hoverY);
    }

    // DRAW NANNY (Independent of pet scale)
    if (status === GameStatus.NANNY) {
        this.drawNanny(ctx, 80, 200 + Math.sin(this.tick * 0.05) * 5);
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    
    // --- APPLY VISUAL SCALING HERE ---
    // This scales everything drawn for the character (Body, Face, Accessories, Shadow)
    ctx.scale(scale, scale);

    // DYING ANIMATION: Spin & Float
    if (status === GameStatus.DYING) {
        ctx.rotate(this.dyingTick * 0.05);
        ctx.shadowBlur = 20 + Math.sin(this.dyingTick * 0.2) * 10;
        ctx.shadowColor = 'white';
        ctx.globalAlpha = Math.max(0, 1 - (this.dyingTick / 240)); 
    }
    
    // DISCIPLINING SHOCK
    if (status === GameStatus.DISCIPLINING) {
        if (this.tick % 4 < 2) ctx.translate(-2, 0); else ctx.translate(2, 0);
    }

    if (mood > 80 && status !== GameStatus.DYING && status !== GameStatus.EATING && status !== GameStatus.CLEANING && status !== GameStatus.REFUSAL && status !== GameStatus.GRIM && status !== GameStatus.AMBULANCE && status !== GameStatus.NANNY) {
        ctx.save();
        ctx.translate(0, -65);
        ctx.scale(1, 0.3);
        ctx.beginPath();
        ctx.arc(0, 0, 25, 0, Math.PI * 2);
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#facc15'; 
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#fef08a';
        ctx.stroke();
        ctx.restore();
    }

    if (status !== GameStatus.DYING && status !== GameStatus.EATING && status !== GameStatus.CLEANING) this.drawShadow(ctx);

    if (this.currentAction === 'MEDITATING') {
        
    } else {
        const breathe = Math.sin(this.tick * 0.1) * 0.03;
        let scaleX = 1 + breathe;
        let scaleY = 1 - breathe;

        if (status === GameStatus.PLAYING || status === GameStatus.EATING || this.currentAction === 'PLAYING') {
           const bounceSpeed = status === GameStatus.EATING ? 0.4 : 0.2;
           const bounceHeight = status === GameStatus.EATING ? -5 : -15;
           let bounceY = Math.abs(Math.sin(this.tick * bounceSpeed)) * bounceHeight;
           ctx.translate(0, bounceY);
           if (bounceY > -2) { scaleX = 1.15; scaleY = 0.85; }
        } else if (status === GameStatus.SICK || status === GameStatus.REFUSAL) {
            const shiver = Math.sin(this.tick * 0.8) * 2;
            ctx.translate(shiver, 0);
        } else if (status === GameStatus.HEALING) {
            const float = Math.sin(this.tick * 0.1) * 5;
            ctx.translate(0, float);
        } else if (status === GameStatus.GRIM || status === GameStatus.AMBULANCE) {
            // Squashed flat / heavy breathing
            scaleY = 0.6 + breathe * 2;
            scaleX = 1.3 - breathe;
            ctx.translate(0, 20); // Move down since squashed
        } else if (status === GameStatus.NANNY) {
            // Sleeping/Sitting animation
            scaleY = 0.9;
            scaleX = 1.1;
            ctx.translate(0, 5);
        }
        ctx.scale(this.direction * scaleX, scaleY);
    }

    this.drawBody(ctx, status, petType);
    
    if (status === GameStatus.REFUSAL) {
        // Draw back of head (just basic details, no face)
        this.drawBackOfHead(ctx, petType);
    } else {
        this.drawFace(ctx, status, happiness, this.currentAction);
    }
    
    this.drawAccessory(ctx, accessory);
    
    // Draw Blanket for Sleeping
    if (status === GameStatus.SLEEPING) {
        ctx.save();
        ctx.fillStyle = '#a5b4fc'; 
        ctx.strokeStyle = '#4338ca';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-45, 10);
        ctx.quadraticCurveTo(0, -20, 45, 10);
        ctx.lineTo(45, 50);
        ctx.lineTo(-45, 50);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
    
    // Draw Suds
    if (status === GameStatus.CLEANING) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        for(let i = 0; i < 5; i++) {
             const offset = Math.sin(this.tick * 0.1 + i) * 5;
             ctx.beginPath();
             ctx.arc(-30 + i * 15, 30 + offset, 10 + i%2 * 5, 0, Math.PI * 2);
             ctx.fill();
        }
        ctx.restore();
    }

    ctx.restore();

    if (this.currentAction === 'DREAMING' && status !== GameStatus.DYING && status !== GameStatus.NANNY) {
        // Draw bubble above scaled character
        const bubbleYOffset = -50 * scale; 
        this.drawDreamBubble(ctx, this.x + (30 * scale), this.y + bubbleYOffset);
    }
  }

  drawNanny(ctx: CanvasRenderingContext2D, x: number, y: number) {
      ctx.save();
      ctx.translate(x, y);
      
      // Bun hair
      ctx.fillStyle = '#e5e7eb'; // Grey hair
      ctx.beginPath(); ctx.arc(0, -45, 12, 0, Math.PI*2); ctx.fill();
      
      // Head
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath(); ctx.arc(0, -30, 20, 0, Math.PI*2); ctx.fill();
      
      // Glasses
      ctx.strokeStyle = '#374151'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-8, -30, 6, 0, Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.arc(8, -30, 6, 0, Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2, -30); ctx.lineTo(2, -30); ctx.stroke();
      
      // Body (Dress)
      ctx.fillStyle = '#fce7f3'; // Pink dress
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.bezierCurveTo(25, -5, 35, 40, 40, 50);
      ctx.lineTo(-40, 50);
      ctx.bezierCurveTo(-35, 40, -25, -5, 0, -10);
      ctx.fill();
      
      // Apron
      ctx.fillStyle = 'white';
      ctx.fillRect(-20, 10, 40, 40);
      ctx.strokeStyle = '#e5e7eb'; ctx.strokeRect(-20, 10, 40, 40);
      
      // Arms
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath(); ctx.ellipse(-25, 10, 8, 20, -0.5, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(25, 10, 8, 20, 0.5, 0, Math.PI*2); ctx.fill();

      ctx.restore();
  }

  drawPoop(ctx: CanvasRenderingContext2D, x: number, y: number) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#78350f'; // Brown
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      
      // Draw Swirl
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.bezierCurveTo(-15, -20, 15, -20, 10, 0); // Bottom layer
      ctx.bezierCurveTo(12, -15, -5, -25, -5, -10); // Middle
      ctx.bezierCurveTo(-5, -20, 5, -20, 0, -25); // Top tip
      ctx.fill();
      ctx.stroke();

      // Flies if dirty
      if (Math.random() > 0.5) {
          ctx.fillStyle = 'black';
          ctx.beginPath(); ctx.arc(Math.random()*20 - 10, Math.random()*20 - 30, 1, 0, Math.PI*2); ctx.fill();
      }
      ctx.restore();
  }

  drawGrimReaper(ctx: CanvasRenderingContext2D, x: number, y: number) {
      ctx.save();
      ctx.translate(x, y);
      
      // Hood
      ctx.fillStyle = '#4c1d95'; // Violet
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.quadraticCurveTo(20, -20, 20, 10);
      ctx.lineTo(20, 30);
      ctx.quadraticCurveTo(0, 40, -20, 30);
      ctx.lineTo(-20, 10);
      ctx.quadraticCurveTo(-20, -20, 0, -20);
      ctx.fill();

      // Skull
      ctx.fillStyle = '#e9d5ff'; // Light purple/white
      ctx.beginPath();
      ctx.arc(0, 5, 12, 0, Math.PI*2);
      ctx.fill();
      
      // Eyes
      ctx.fillStyle = '#4c1d95';
      ctx.beginPath(); ctx.arc(-5, 5, 3, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(5, 5, 3, 0, Math.PI*2); ctx.fill();
      
      // Scythe
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(20, 20); ctx.lineTo(35, -20);
      ctx.stroke();
      ctx.strokeStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(30, -20, 15, Math.PI, 0);
      ctx.stroke();

      ctx.restore();
  }

  drawDreamBubble(ctx: CanvasRenderingContext2D, x: number, y: number) {
      ctx.save();
      ctx.translate(x, y);
      ctx.translate(0, Math.sin(this.tick * 0.05) * 5);

      ctx.fillStyle = 'white';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;

      ctx.beginPath(); ctx.arc(-15, 20, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(-8, 12, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(20, -10, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.translate(20, -10);
      if (this.dreamIcon === 'HEART') {
          ctx.fillStyle = '#f472b6';
          ctx.beginPath(); ctx.arc(-5, -5, 5, 0, Math.PI*2); ctx.arc(5, -5, 5, 0, Math.PI*2); ctx.fill();
          ctx.beginPath(); ctx.moveTo(-10,-2); ctx.lineTo(0, 10); ctx.lineTo(10,-2); ctx.fill();
      } else if (this.dreamIcon === 'STAR') {
          ctx.fillStyle = '#fbbf24';
          this.drawStarShape(ctx, 0, 0, 5, 12, 6);
          ctx.fill();
      } else if (this.dreamIcon === 'BURGER') {
          ctx.fillStyle = '#d97706';
          ctx.beginPath(); ctx.arc(0, -5, 10, Math.PI, 0); ctx.fill(); 
          ctx.fillStyle = '#16a34a'; ctx.fillRect(-10, -5, 20, 3); 
          ctx.fillStyle = '#78350f'; ctx.fillRect(-10, -2, 20, 4); 
          ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.arc(0, 2, 10, 0, Math.PI); ctx.fill(); 
      }

      ctx.restore();
  }

  drawStarShape(ctx: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outerRadius: number, innerRadius: number) {
    let rot = Math.PI / 2 * 3;
    let x = cx;
    let y = cy;
    let step = Math.PI / spikes;

    ctx.beginPath();
    ctx.moveTo(cx, cy - outerRadius);
    for (let i = 0; i < spikes; i++) {
        x = cx + Math.cos(rot) * outerRadius;
        y = cy + Math.sin(rot) * outerRadius;
        ctx.lineTo(x, y);
        rot += step;
        x = cx + Math.cos(rot) * innerRadius;
        y = cy + Math.sin(rot) * innerRadius;
        ctx.lineTo(x, y);
        rot += step;
    }
    ctx.lineTo(cx, cy - outerRadius);
    ctx.closePath();
  }

  drawShadow(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.scale(1, 0.3);
    const gradient = ctx.createRadialGradient(0, 150, 5, 0, 150, 45);
    gradient.addColorStop(0, 'rgba(0,0,0,0.2)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 150, 45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawBody(ctx: CanvasRenderingContext2D, status: GameStatus, petType: PetType) {
    ctx.beginPath();

    if (petType === PetType.PINK_FLUFF) {
        ctx.arc(0, 0, 40, 0, Math.PI * 2);
    } else if (petType === PetType.ORANGE_SPIKE) {
        ctx.moveTo(-40, 0); ctx.lineTo(-20, -50); ctx.lineTo(0, -40); ctx.lineTo(20, -50); ctx.lineTo(40, 0);
        ctx.bezierCurveTo(40, 40, -40, 40, -40, 0);
    } else {
        ctx.moveTo(0, 40); ctx.bezierCurveTo(30, 40, 45, 30, 45, 0); ctx.bezierCurveTo(45, -45, 20, -60, 0, -60);
        ctx.bezierCurveTo(-20, -60, -45, -45, -45, 0); ctx.bezierCurveTo(-45, 30, -30, 40, 0, 40);
    }
    ctx.closePath();

    const gradient = ctx.createLinearGradient(-30, -60, 30, 40);
    
    if (status === GameStatus.SICK || status === GameStatus.GRIM || status === GameStatus.AMBULANCE) {
        gradient.addColorStop(0, '#bef264'); gradient.addColorStop(1, '#65a30d'); 
    } else {
        if (petType === PetType.PINK_FLUFF) {
            gradient.addColorStop(0, '#f9a8d4'); gradient.addColorStop(1, '#db2777'); 
        } else if (petType === PetType.ORANGE_SPIKE) {
            gradient.addColorStop(0, '#fdba74'); gradient.addColorStop(1, '#ea580c'); 
        } else {
            gradient.addColorStop(0, '#67e8f9'); gradient.addColorStop(1, '#0891b2'); 
        }
    }
    
    ctx.fillStyle = gradient; ctx.fill();

    // Body Texture
    ctx.save();
    ctx.beginPath(); ctx.ellipse(-15, -30, 12, 6, Math.PI / 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'; ctx.fill();
    ctx.restore();

    ctx.lineWidth = 3; ctx.strokeStyle = '#164e63'; ctx.stroke();
  }

  drawAccessory(ctx: CanvasRenderingContext2D, type: AccessoryType) {
    if (type === AccessoryType.NONE) return;

    if (type === AccessoryType.BOW) {
        ctx.save(); ctx.translate(0, -55);
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(-15, -10); ctx.lineTo(-15, 10); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(15, -10); ctx.lineTo(15, 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#b91c1c'; ctx.beginPath(); ctx.arc(0,0, 5, 0, Math.PI*2); ctx.fill(); ctx.stroke(); ctx.restore();
    } else if (type === AccessoryType.GLASSES) {
        ctx.save(); ctx.translate(0, -5); ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
        ctx.fillRect(-22, -5, 18, 10); ctx.fillRect(4, -5, 18, 10);
        ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(4, 0); ctx.stroke(); ctx.restore();
    } else if (type === AccessoryType.HAT) {
        ctx.save(); ctx.translate(0, -60); ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.rect(-20, -25, 40, 30); ctx.rect(-30, 5, 60, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ef4444'; ctx.fillRect(-20, -5, 40, 10); ctx.restore();
    } else if (type === AccessoryType.PILOT_GOGGLES) {
        ctx.save(); ctx.translate(0, -25); 
        ctx.fillStyle = '#4b5563'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(-15, 0, 12, 0, Math.PI*2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(15, 0, 12, 0, Math.PI*2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#93c5fd'; 
        ctx.beginPath(); ctx.arc(-15, 0, 8, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(15, 0, 8, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-40, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(40, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(3, 0); ctx.stroke();
        ctx.restore();
    } else if (type === AccessoryType.FAIRY_WINGS) {
        ctx.save(); ctx.globalCompositeOperation = 'destination-over'; // Draw behind
        ctx.translate(0, -20);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'; ctx.strokeStyle = '#a5b4fc'; ctx.lineWidth = 2;
        
        ctx.beginPath(); 
        ctx.moveTo(0,0); ctx.bezierCurveTo(30, -40, 60, -10, 10, 20); // Top Right
        ctx.moveTo(0,0); ctx.bezierCurveTo(40, 20, 30, 50, 10, 30); // Bottom Right
        ctx.moveTo(0,0); ctx.bezierCurveTo(-30, -40, -60, -10, -10, 20); // Top Left
        ctx.moveTo(0,0); ctx.bezierCurveTo(-40, 20, -30, 50, -10, 30); // Bottom Left
        
        ctx.fill(); ctx.stroke();
        ctx.restore();
    }
  }

  drawBackOfHead(ctx: CanvasRenderingContext2D, petType: PetType) {
      // Just some simple lines to suggest back of head
      ctx.strokeStyle = 'rgba(0,0,0,0.1)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (petType === PetType.ORANGE_SPIKE) {
          ctx.moveTo(0, -40); ctx.lineTo(0, 30);
      } else {
           ctx.arc(0, 0, 30, Math.PI, 0); 
      }
      ctx.stroke();
  }

  drawFace(ctx: CanvasRenderingContext2D, status: GameStatus, happiness: number, currentAction: RandomAction) {
    let emotion = 'NORMAL';
    if (status === GameStatus.PLAYING || currentAction === 'PLAYING') emotion = 'HAPPY';
    else if (status === GameStatus.EATING) emotion = 'EATING';
    else if (status === GameStatus.SLEEPING || currentAction === 'DREAMING' || status === GameStatus.NANNY) emotion = 'SLEEPING'; // Sleepy in nanny mode
    else if (status === GameStatus.SICK) emotion = 'SICK';
    else if (status === GameStatus.HEALING || status === GameStatus.AMBULANCE) emotion = 'HAPPY';
    else if (status === GameStatus.CLEANING) emotion = 'ZEN';
    else if (status === GameStatus.DISCIPLINING) emotion = 'SHOCKED';
    else if (status === GameStatus.GRIM) emotion = 'SICK'; // Grim uses sick face
    else if (currentAction === 'MEDITATING') emotion = 'ZEN';
    else if (happiness < 30 || status === GameStatus.DYING) emotion = 'SAD';

    const eyeSpacing = 16;
    const eyeY = -5;

    ctx.lineWidth = 3; ctx.strokeStyle = '#164e63'; ctx.lineCap = 'round';

    if (emotion === 'SLEEPING') {
        ctx.beginPath(); ctx.arc(-eyeSpacing, eyeY, 6, 0.1, Math.PI - 0.1); ctx.stroke();
        ctx.beginPath(); ctx.arc(eyeSpacing, eyeY, 6, 0.1, Math.PI - 0.1); ctx.stroke();
    } else if (emotion === 'ZEN') {
        ctx.beginPath(); ctx.moveTo(-eyeSpacing - 5, eyeY); ctx.lineTo(-eyeSpacing + 5, eyeY - 4); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(eyeSpacing - 5, eyeY - 4); ctx.lineTo(eyeSpacing + 5, eyeY); ctx.stroke();
    } else if (emotion === 'HAPPY') {
        this.drawHappyEye(ctx, -eyeSpacing, eyeY); this.drawHappyEye(ctx, eyeSpacing, eyeY);
    } else if (emotion === 'SAD' || emotion === 'SICK') {
        ctx.beginPath(); ctx.moveTo(-eyeSpacing - 6, eyeY + 4); ctx.lineTo(-eyeSpacing + 2, eyeY - 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(eyeSpacing + 6, eyeY + 4); ctx.lineTo(eyeSpacing - 2, eyeY - 2); ctx.stroke();
    } else if (emotion === 'SHOCKED') {
        ctx.beginPath(); ctx.arc(-eyeSpacing, eyeY, 4, 0, Math.PI*2); ctx.stroke();
        ctx.beginPath(); ctx.arc(eyeSpacing, eyeY, 4, 0, Math.PI*2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 15, 6, 0, Math.PI*2); ctx.stroke(); // Open mouth
        return; // Skip normal mouth
    } else {
        this.drawEye(ctx, -eyeSpacing, eyeY); this.drawEye(ctx, eyeSpacing, eyeY);
    }

    if (emotion !== 'ZEN') {
        ctx.fillStyle = emotion === 'SICK' ? 'rgba(244, 114, 182, 0.1)' : 'rgba(244, 114, 182, 0.4)';
        ctx.beginPath(); ctx.arc(-24, 8, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(24, 8, 6, 0, Math.PI * 2); ctx.fill();
    }

    ctx.strokeStyle = '#164e63'; ctx.lineWidth = 2.5; ctx.beginPath();
    
    if (emotion === 'EATING') {
       const chewPhase = Math.sin(this.tick * 0.4);
       const height = 14 + chewPhase * 4;
       ctx.fillStyle = '#be123c'; ctx.beginPath(); ctx.ellipse(0, 12, 8, height / 2, 0, 0, Math.PI * 2); ctx.fill();
    } else if (emotion === 'HAPPY') {
       ctx.fillStyle = '#9f1239'; ctx.beginPath(); ctx.moveTo(-6, 10); ctx.quadraticCurveTo(0, 20, 6, 10); ctx.closePath(); ctx.fill();
    } else if (emotion === 'ZEN') {
       ctx.beginPath(); ctx.arc(0, 12, 3, 0, Math.PI*2); ctx.stroke();
    } else if (emotion === 'SAD' || emotion === 'SICK') {
       ctx.beginPath();
       const wave = Math.sin(this.tick * 0.2) * 2;
       ctx.moveTo(-6, 16 + wave); ctx.quadraticCurveTo(0, 12 - wave, 6, 16 + wave); ctx.stroke();
    } else {
       ctx.moveTo(-3, 12); ctx.quadraticCurveTo(0, 15, 3, 12); ctx.stroke();
    }
  }

  drawHappyEye(ctx: CanvasRenderingContext2D, x: number, y: number) {
      ctx.beginPath(); ctx.moveTo(x - 6, y + 2); ctx.lineTo(x, y - 4); ctx.lineTo(x + 6, y + 2); ctx.stroke();
  }

  drawEye(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'white'; ctx.beginPath(); ctx.arc(-2.5, -2.5, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(2, 2, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawEgg(ctx: CanvasRenderingContext2D, x: number, y: number, tick: number, petType: PetType) {
    ctx.save();
    ctx.translate(x, y);
    if (tick % 60 > 45) ctx.rotate(Math.sin(tick) * 0.1);
    ctx.beginPath(); ctx.ellipse(0, 0, 35, 45, 0, 0, Math.PI * 2);
    
    const gradient = ctx.createRadialGradient(-10, -10, 5, 0, 0, 50);
    gradient.addColorStop(0, '#fff');
    if (petType === PetType.PINK_FLUFF) gradient.addColorStop(1, '#fbcfe8');
    else if (petType === PetType.ORANGE_SPIKE) gradient.addColorStop(1, '#fed7aa');
    else gradient.addColorStop(1, '#cffafe');
    
    ctx.fillStyle = gradient; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = petType === PetType.PINK_FLUFF ? '#f472b6' : petType === PetType.ORANGE_SPIKE ? '#f97316' : '#22d3ee';
    ctx.stroke();
    
    ctx.fillStyle = ctx.strokeStyle; ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.arc(-10, -15, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(15, 5, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-5, 25, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

interface GameScreenProps {
  status: GameStatus;
  happiness: number;
  mood: number;
  hygiene: number;
  petType: PetType;
  personality: PetPersonality;
  accessory: AccessoryType;
  currentTheme: ThemeType;
  cursorPos: { x: number, y: number };
  onInteract: () => void;
  daysAlive: number;
  poopCount: number;
}

const GameScreen: React.FC<GameScreenProps> = ({ status, happiness, mood, hygiene, petType, personality, accessory, currentTheme, cursorPos, onInteract, daysAlive, poopCount }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const characterRef = useRef(new Character());
  const [showMemorial, setShowMemorial] = useState(false);
  
  const statusRef = useRef(status);
  const happinessRef = useRef(happiness);
  const moodRef = useRef(mood);
  const hygieneRef = useRef(hygiene);
  const petTypeRef = useRef(petType);
  const personalityRef = useRef(personality);
  const accessoryRef = useRef(accessory);
  const cursorRef = useRef(cursorPos);
  
  const logicalSizeRef = useRef({ width: 300, height: 200 });

  useEffect(() => { 
      // TRIGGER EXPLOSION ON STATUS CHANGE FROM NON-DEAD TO DEAD
      if (status === GameStatus.DEAD && statusRef.current !== GameStatus.DEAD) {
          characterRef.current.explodeStars();
      }

      statusRef.current = status; 
      if (status === GameStatus.DEAD) {
        const timer = setTimeout(() => setShowMemorial(true), 2000);
        return () => clearTimeout(timer);
      } else {
        setShowMemorial(false);
      }
  }, [status]);
  
  useEffect(() => { happinessRef.current = happiness; }, [happiness]);
  useEffect(() => { moodRef.current = mood; }, [mood]);
  useEffect(() => { hygieneRef.current = hygiene; }, [hygiene]);
  useEffect(() => { petTypeRef.current = petType; }, [petType]);
  useEffect(() => { personalityRef.current = personality; }, [personality]);
  useEffect(() => { accessoryRef.current = accessory; }, [accessory]);
  useEffect(() => { cursorRef.current = cursorPos; }, [cursorPos]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const resize = () => {
        const rect = canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
             canvas.width = rect.width * dpr;
             canvas.height = rect.height * dpr;
             ctx.scale(dpr, dpr);
             logicalSizeRef.current = { width: rect.width, height: rect.height };
        }
    }
    
    resize();
    const resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(canvas);

    const render = () => {
      const { width, height } = logicalSizeRef.current;
      ctx.clearRect(0, 0, width, height);
      
      const char = characterRef.current;
      const currentStatus = statusRef.current;
      const { stage, scale } = getGrowthStage(daysAlive);
      
      // BACKGROUND LOGIC FOR CINEMATIC EVENTS (Now drawn as overlay in CSS if needed, but for canvas specific overrides we keep this)
      if (currentStatus === GameStatus.EATING) {
           // Dining Background
           ctx.fillStyle = '#fef3c7'; // Light amber
           ctx.fillRect(0,0, width, height);
           // Checkered Pattern
           ctx.fillStyle = '#fde68a';
           for(let i=0; i<width; i+=40) {
               for(let j=0; j<height; j+=40) {
                   if ((i+j)%80 === 0) ctx.fillRect(i, j, 40, 40);
               }
           }
      } else if (currentStatus === GameStatus.CLEANING) {
           // Bathroom Background
           ctx.fillStyle = '#dbeafe'; // Light blue
           ctx.fillRect(0,0, width, height);
           // Tiles
           ctx.strokeStyle = '#bfdbfe';
           ctx.lineWidth = 2;
           ctx.beginPath();
           for(let i=0; i<width; i+=50) { ctx.moveTo(i, 0); ctx.lineTo(i, height); }
           for(let j=0; j<height; j+=50) { ctx.moveTo(0, j); ctx.lineTo(width, j); }
           ctx.stroke();
      }

      // CINEMATIC TRANSFORM START
      ctx.save();
      if (currentStatus === GameStatus.EATING) {
          ctx.translate(width/2, height/2);
          ctx.scale(2, 2);
          ctx.translate(-width/2, -height/2);
      } else if (currentStatus === GameStatus.CLEANING) {
          // Minimal scale or normal
      }

      // Pass growth scale and stage to update and draw
      char.update(width, height, currentStatus, cursorRef.current, personalityRef.current, moodRef.current, hygieneRef.current, scale, stage);
      char.draw(ctx, currentStatus, happinessRef.current, moodRef.current, petTypeRef.current, accessoryRef.current, poopCount, scale);
      
      // CINEMATIC PROPS (Food)
      if (currentStatus === GameStatus.EATING) {
          const progress = (char.tick % 120) / 120; // 2 sec loop
          const flyX = width/2 + 100 - progress * 100;
          const flyY = height/2 - 20 + Math.sin(progress * Math.PI * 4) * 10;
          
          if (progress < 0.8) {
              ctx.save();
              ctx.translate(flyX, flyY);
              ctx.rotate(progress * -0.5);
              ctx.font = '30px Arial';
              ctx.fillText('🍗', 0, 0);
              ctx.restore();
          }
      }

      // AMBULANCE ANIMATION
      if (currentStatus === GameStatus.AMBULANCE) {
          const pos = (char.tick % 300) * 4; 
          const ambX = width - pos + 200;
          const ambY = height - 120;
          
          ctx.save();
          ctx.translate(ambX, ambY);
          
          ctx.fillStyle = 'white'; ctx.fillRect(0, 0, 120, 60); ctx.fillRect(120, 20, 40, 40); 
          ctx.fillStyle = '#ef4444'; ctx.fillRect(0, 25, 160, 10);
          ctx.fillStyle = '#ef4444'; ctx.fillRect(40, 10, 10, 30); ctx.fillRect(30, 20, 30, 10);
          ctx.fillStyle = '#93c5fd'; ctx.fillRect(125, 5, 30, 15);
          ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(30, 60, 12, 0, Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.arc(130, 60, 12, 0, Math.PI*2); ctx.fill();
          
          if (Math.floor(char.tick / 10) % 2 === 0) {
              ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(80, -5, 8, 0, Math.PI*2); ctx.fill();
          } else {
              ctx.fillStyle = '#3b82f6'; ctx.beginPath(); ctx.arc(90, -5, 8, 0, Math.PI*2); ctx.fill();
          }
          ctx.restore();
      }
      
      ctx.restore();
      // CINEMATIC TRANSFORM END

      // SLEEPING DARKNESS OVERLAY (Must be on top of everything)
      if (currentStatus === GameStatus.SLEEPING) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'; 
          ctx.fillRect(0, 0, width, height);
          const zStep = Math.floor(char.tick / 60) % 3;
          ctx.fillStyle = 'white';
          ctx.font = 'bold 24px Arial';
          if (zStep >= 0) ctx.fillText('Z', width/2 + 40, height/2 - 60);
          if (zStep >= 1) { ctx.font = 'bold 32px Arial'; ctx.fillText('Z', width/2 + 60, height/2 - 90); }
          if (zStep >= 2) { ctx.font = 'bold 40px Arial'; ctx.fillText('Z', width/2 + 80, height/2 - 120); }
      }
      
      animationFrameId = requestAnimationFrame(render);
    };
    render();
    return () => {
        cancelAnimationFrame(animationFrameId);
        resizeObserver.disconnect();
    };
  }, [poopCount, daysAlive]);

  const handleCanvasClick = () => {
    if (status === GameStatus.IDLE || status === GameStatus.PLAYING || status === GameStatus.GARDEN) {
        characterRef.current.addHeart();
        onInteract();
    }
  };

  const isSleeping = status === GameStatus.SLEEPING;
  const isEating = status === GameStatus.EATING;
  const isSick = status === GameStatus.SICK;
  const isDead = status === GameStatus.DEAD;
  const isDying = status === GameStatus.DYING;
  const isGarden = status === GameStatus.GARDEN;
  const isHealing = status === GameStatus.HEALING;
  const isCleaning = status === GameStatus.CLEANING;
  const isGrim = status === GameStatus.GRIM;
  const isAmbulance = status === GameStatus.AMBULANCE;
  const isNanny = status === GameStatus.NANNY;
  
  let bgClass = 'bg-sky-200';
  if (isDead) bgClass = 'bg-slate-900 duration-[4000ms]';
  else if (isDying) bgClass = 'bg-indigo-900 duration-[4000ms]';
  else if (isGrim) bgClass = 'bg-purple-900'; 
  else if (isGarden) bgClass = 'bg-lime-200';
  else if (isCleaning || isEating || isAmbulance) bgClass = 'bg-white'; 
  else if (currentTheme === ThemeType.SPACE) bgClass = 'bg-slate-900';
  else if (currentTheme === ThemeType.CASTLE) bgClass = 'bg-stone-300';
  else if (isSick) bgClass = 'bg-green-100';
  else if (isHealing) bgClass = 'bg-emerald-50';
  else if (petType === PetType.PINK_FLUFF) bgClass = 'bg-pink-100';
  else if (petType === PetType.ORANGE_SPIKE) bgClass = 'bg-orange-100';

  // --- PARALLAX CALCULATION ---
  const { width, height } = logicalSizeRef.current || { width: 300, height: 400 };
  const centerX = width / 2;
  const centerY = height / 2;
  
  const parallaxX = -((cursorPos.x - centerX) / 15);
  const parallaxY = -((cursorPos.y - centerY) / 15);

  return (
    <div 
        className="relative w-full h-full overflow-hidden flex flex-col items-center justify-end transition-colors duration-1000 bg-slate-900"
        onClick={handleCanvasClick}
    >
      
      {/* --- BACKGROUND LAYER (WALLS) --- */}
      <div 
          className={`absolute w-[120%] h-[120%] -left-[10%] -top-[10%] z-0 transition-colors duration-1000 ${bgClass}`}
          style={{ 
              transform: `translate(${parallaxX}px, ${parallaxY}px)`,
              transition: 'transform 0.1s ease-out, background-color 1s ease'
          }}
      >
          {/* Background Patterns/Decor */}
          {currentTheme === ThemeType.SPACE && !isGarden && !isCleaning && !isEating && !isAmbulance && (
              <div className="absolute inset-0 opacity-50">
                   <div className="absolute top-1/4 left-1/4 text-slate-700">✨</div>
                   <div className="absolute top-1/3 right-1/4 text-slate-700">✨</div>
                   <div className="absolute bottom-1/3 left-1/3 text-slate-500 text-xs">★</div>
              </div>
          )}
          
          {isGarden && !isCleaning && !isEating && !isAmbulance ? (
              <>
                <div className="absolute bottom-0 w-full h-1/3 bg-lime-400 rounded-t-[50%] transition-transform duration-1000"></div>
                <div className="absolute top-[10%] left-[10%] text-4xl animate-bounce duration-3000">🦋</div>
                <div className="absolute top-[15%] right-[10%] text-4xl animate-pulse">☀️</div>
                <div className="absolute bottom-[20%] left-4 text-4xl">🌷</div>
                <div className="absolute bottom-[25%] right-12 text-4xl">🍄</div>
              </>
          ) : (
              !isCleaning && !isEating && !isAmbulance && (
              <>
                <div className={`absolute inset-0 transition-opacity duration-1000 ${isDead || isDying ? 'opacity-50' : 'opacity-20'}`} style={{ backgroundImage: 'radial-gradient(circle, white 2px, transparent 2px)', backgroundSize: '20px 20px' }}></div>
                <div className={`absolute bottom-0 w-full h-1/3 bg-white/30 rounded-t-[50%] transition-transform duration-1000 ${isDead || isDying ? 'translate-y-full' : 'translate-y-0'}`}></div>
              </>
              )
          )}

          {currentTheme === ThemeType.CASTLE && !isGarden && !isDead && !isDying && !isCleaning && !isEating && !isAmbulance && (
              <div className="absolute top-10 w-full flex justify-between px-16 opacity-30 pointer-events-none">
                   <div className="text-6xl">🚩</div>
                   <div className="text-6xl">🚩</div>
              </div>
          )}

          {/* Window - Parallaxed slightly more or same as wall */}
          {!isDead && !isGarden && !isDying && !isCleaning && !isEating && !isAmbulance && (
            <div className={`absolute top-[15%] left-1/2 -translate-x-1/2 w-[40%] h-[15%] bg-blue-300 rounded-xl border-4 border-white shadow-lg overflow-hidden transition-colors duration-1000 ${isSleeping ? 'bg-slate-800' : currentTheme === ThemeType.SPACE ? 'bg-indigo-900 border-slate-600' : 'bg-sky-300'}`}>
                {isSleeping ? (
                <Moon className="absolute top-2 right-3 text-yellow-200 w-4 h-4" />
                ) : (
                <div className="absolute top-2 right-3 w-6 h-6 bg-yellow-300 rounded-full shadow-[0_0_10px_rgba(253,224,71,0.8)]"></div>
                )}
                <Cloud className="absolute bottom-2 left-2 text-white/80 w-8 h-8" />
            </div>
          )}
      </div>

      {/* --- MIDGROUND LAYER (PET) --- */}
      <canvas 
        ref={canvasRef} 
        className="absolute inset-0 w-full h-full z-10 block touch-none"
        style={{ imageRendering: 'auto' }} 
      />

      {/* --- FOREGROUND LAYER (OVERLAYS) --- */}
      <div className="absolute inset-0 z-20 pointer-events-none">
          {isNanny && (
              <div className="absolute top-16 right-4 bg-white/80 backdrop-blur-md px-3 py-1 rounded-full border border-pink-200 shadow-sm animate-pulse">
                  <span className="text-xs font-bold text-pink-500 uppercase tracking-widest flex items-center gap-1">
                      <Star size={12} fill="currentColor"/> PAUSED
                  </span>
              </div>
          )}

          {showMemorial && (
             <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-2000 pointer-events-auto">
                <div className="w-20 h-20 mb-6 rounded-full bg-slate-800 border-4 border-slate-600 flex items-center justify-center shadow-[0_0_40px_rgba(255,255,255,0.3)]">
                    <Star className="text-yellow-100 w-10 h-10 animate-pulse" fill="currentColor" />
                </div>
                
                <h2 className="text-white text-2xl font-bold mb-2 drop-shadow-lg">Thú Cưng</h2>
                <p className="text-indigo-200 text-lg mb-6 font-medium tracking-wide">
                    Thọ {daysAlive} ngày tuổi
                </p>
                
                <div className="bg-white/10 backdrop-blur-sm p-4 rounded-xl border border-white/20 shadow-xl max-w-xs mb-8">
                    <p className="text-white text-sm italic leading-relaxed">
                    "Đã trở thành ngôi sao sáng nhất trên bầu trời đêm."
                    </p>
                </div>

                <p className="text-slate-400 text-xs uppercase tracking-widest animate-pulse">
                    Nhấn B để tái sinh
                </p>
             </div>
          )}

          {isHealing && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[80px] animate-bounce flex flex-col items-center">
                <Pill className="text-emerald-500 w-12 h-12 drop-shadow-sm" fill="white" />
                <div className="text-emerald-600 font-bold text-sm mt-1 bg-white/80 px-2 py-0.5 rounded-full shadow-sm">Curing...</div>
            </div>
          )}

          {(isSick || isGrim) && !isDead && !isDying && !isAmbulance && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[80px]">
                <Thermometer className="text-red-500 w-8 h-8 animate-bounce" />
            </div>
          )}
      </div>
    </div>
  );
};

export default GameScreen;