import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  newGame,
  update,
  save,
  load,
  hasSave,
  wipeSave,
  logMsg,
  useInventoryItem,
  allocAttr,
  allocTalent,
  respecTalents,
  applyBuild,
  enterBossRush,
  exitBossRush,
  craftBoatAction,
  sailToNewIsland,
  getIslandDetails,
  sailToTargetIsland,
  type GameState,
} from "@/game/game";
import { render, drawPlayer } from "@/game/render";
import { craft } from "@/game/crafting";
import { makePickaxe, PICKAXE_TIERS } from "@/game/mining";
import { PROFESSION_LIST, CLASS_SKINS, BIOMES, type PlayerClass } from "@/game/engine";
import { CLASS_TALENTS, nodePrereqMet } from "@/game/talents";
import dragonBg from "@/assets/menu-bg.jpg";
import RucoySideBar from "./rucoy/RucoySideBar";
import TrophyNotification from "./rucoy/TrophyNotification";
import { setActiveGame } from "@/game/host";
import { setOverlayState, useOverlayState } from "@/rucoy/store";
import ClassSelectScreen, { CLASS_INFO } from "./ClassSelectScreen";

type Cls = PlayerClass;

function MenuBackgroundParticles() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);
    const resize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", resize);

    interface Particle {
      x: number;
      y: number;
      size: number;
      vy: number;
      vx: number;
      alpha: number;
      color: string;
    }
    const list: Particle[] = Array.from({ length: 90 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h + h,
      size: 0.6 + Math.random() * 3.2,
      vy: -0.4 - Math.random() * 1.6,
      vx: -0.4 + Math.random() * 0.8,
      alpha: 0.25 + Math.random() * 0.75,
      color: Math.random() > 0.75 ? "#fff2c0" : Math.random() > 0.4 ? "#ffb040" : "#ff6a1a",
    }));

    let anim = 0;
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (const p of list) {
        p.y += p.vy;
        p.x += p.vx + Math.sin((p.y + p.x) * 0.005) * 0.3;
        if (p.y < -10) {
          p.y = h + 10;
          p.x = Math.random() * w;
        }
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 6);
        grad.addColorStop(0, p.color);
        grad.addColorStop(0.4, p.color + "80");
        grad.addColorStop(1, "transparent");
        ctx.fillStyle = grad;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      anim = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(anim);
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none z-0" />;
}

function PlayerSelectPreview({ cls, skin }: { cls: string; skin: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frame = 0;
    let anim = 0;
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const cx = canvas.width / 2;
      const cy = canvas.height / 2 + 10;
      const time = frame / 60;

      // Draw beautiful magic circle rotating on the ground
      ctx.save();
      ctx.translate(cx, cy + 18);
      ctx.scale(2.2, 0.7);
      ctx.strokeStyle = "rgba(240, 176, 64, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(time * 0.6);
      ctx.strokeStyle = "rgba(240, 192, 64, 0.6)";
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Create mock player object
      const mockPlayer = {
        cls: cls as any,
        skin: skin,
        hitFlash: 0,
        facing: { x: 0, y: 1 },
        equipped: {
          weapon: { power: 10 },
          armor: { power: 5 },
        },
        inventory: [],
      };

      drawPlayer(ctx, mockPlayer as any, cx, cy, time);

      frame++;
      anim = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(anim);
    };
  }, [cls, skin]);

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-40 h-40 bg-neutral-950/95 border-2 border-amber-500/50 rounded-lg flex items-center justify-center overflow-hidden shadow-[0_0_20px_rgba(240,176,64,0.15)]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(240,176,64,0.08)_0%,transparent_70%)] pointer-events-none" />
        <canvas
          ref={canvasRef}
          width={128}
          height={128}
          style={{ imageRendering: "pixelated", width: 128, height: 128 }}
        />
      </div>
    </div>
  );
}

export default function EternalRealms() {
  const state = useOverlayState();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<GameState | null>(null);
  const inputRef = useRef({
    keys: new Set<string>(),
    mouse: { x: 0, y: 0, down: false, downOnce: false },
  });
  // Mobile joystick state
  const moveJoyRef = useRef<{ active: boolean; cx: number; cy: number; dx: number; dy: number }>({
    active: false,
    cx: 0,
    cy: 0,
    dx: 0,
    dy: 0,
  });
  const aimJoyRef = useRef<{ active: boolean; cx: number; cy: number; dx: number; dy: number }>({
    active: false,
    cx: 0,
    cy: 0,
    dx: 0,
    dy: 0,
  });
  const [menu, setMenu] = useState<"main" | "class" | "playing">("main");
  const [selectedSubClass, setSelectedSubClass] = useState<string>("");
  const [ascensionLvl, setAscensionLvl] = useState<number>(1);
  const [isWorldLoading, setIsWorldLoading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [selectedClass, setSelectedClass] = useState<Cls>("melee");
  const [selectedSkin, setSelectedSkin] = useState<number>(0);
  const [savedExists, setSavedExists] = useState(false);
  const [activeBiomeId, setActiveBiomeId] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(1.0);
  const [activeBiomeName, setActiveBiomeName] = useState<string>("Planícies de Aurora");
  const [isMobile, setIsMobile] = useState(false);
  const [autoFireUi, setAutoFireUi] = useState(true);
  const [showTalents, setShowTalents] = useState(false);
  // Force re-render tick to update HUD values (arena wave, talent points, etc.)
  const [, forceHudTick] = useState(0);
  useEffect(() => {
    if (menu !== "playing") return;
    const id = window.setInterval(() => forceHudTick((n) => (n + 1) & 0xffff), 300);
    return () => window.clearInterval(id);
  }, [menu]);

  useEffect(() => {
    setSavedExists(hasSave());
  }, [menu]);

  useEffect(() => {
    if (!state.isSailingLoading || state.sailingTargetIsland === undefined || state.sailingTargetIsland === null) return;

    let progress = 0;
    const interval = setInterval(() => {
      progress += 4; // Reaches 100% in 2.5 seconds
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        
        // Execute actual teleport
        const targetId = state.sailingTargetIsland!;
        const gInstance = stateRef.current;
        if (gInstance) {
          sailToTargetIsland(gInstance, targetId);
        }
        
        // Clear loading state after a slight delay for a smooth transition
        setTimeout(() => {
          setOverlayState({
            isSailingLoading: false,
            sailingLoadingProgress: 0,
            sailingTargetIsland: null,
          });
        }, 500);
      }
      
      setOverlayState({
        sailingLoadingProgress: progress
      });
    }, 100);

    return () => clearInterval(interval);
  }, [state.isSailingLoading, state.sailingTargetIsland]);
  useEffect(() => {
    setIsMobile(
      typeof window !== "undefined" &&
        (window.matchMedia?.("(pointer: coarse)").matches || window.innerWidth < 900),
    );
  }, [menu]);

  useEffect(() => {
    if (menu !== "playing") return;
    // Expose the running GameState to React modals (Runes / Attributes /
    // Talents) that live outside the canvas RAF loop.
    setActiveGame(stateRef.current);
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const openPanel = (which: GameState["panel"]) => {
      const g = stateRef.current!;
      g.panel = g.panel === which ? "none" : which;
    };

    const kd = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      inputRef.current.keys.add(k);
      const g = stateRef.current!;
      if (k === "i") {
        openPanel("inventory");
        e.preventDefault();
      } else if (k === "c") {
        openPanel("stats");
        e.preventDefault();
      } else if (k === "v") {
        openPanel("achievements");
        e.preventDefault();
      } else if (k === "h") {
        openPanel("help");
        e.preventDefault();
      } else if (k === "m") {
        openPanel("map");
        e.preventDefault();
      } else if (k === "b") {
        openPanel("crafting");
        e.preventDefault();
      } else if (k === "n") {
        openPanel("mining");
        e.preventDefault();
      } else if (k === "j") {
        openPanel("ferreiro");
        e.preventDefault();
      } else if (k === "g") {
        openPanel("bestiario");
        e.preventDefault();
      } else if (k === "e" || k === "f") {
        // E ou F — interação com NPCs / Mercador. game.ts consome esta flag no tick.
        (g as unknown as { _ePressed?: boolean })._ePressed = true;
        e.preventDefault();
      } else if (k === "p") {
        g.paused = !g.paused;
        e.preventDefault();
      } else if (k === "t") {
        setShowTalents((v) => !v);
        e.preventDefault();
      } else if (k === "[" || k === "-") {
        const oldZoom = g.zoom || 1.0;
        const newZoom = Math.max(0.6, oldZoom - 0.1);
        g.zoom = Number(newZoom.toFixed(2));
        setZoom(g.zoom);
        e.preventDefault();
      } else if (k === "]" || k === "=" || k === "+") {
        const oldZoom = g.zoom || 1.0;
        const newZoom = Math.min(2.5, oldZoom + 0.1);
        g.zoom = Number(newZoom.toFixed(2));
        setZoom(g.zoom);
        e.preventDefault();
      } else if (k === "escape") {
        g.panel = "none";
        setShowTalents(false);
      } else if (e.key === "F5") {
        save(g);
        logMsg(g, "Jogo salvo.", "#5ea8ff");
        e.preventDefault();
      } else if (e.key === "F9") {
        const ng = load();
        if (ng) {
          stateRef.current = ng;
          logMsg(ng, "Jogo carregado.", "#5ea8ff");
        }
        e.preventDefault();
      } else if (e.key === "F10") {
        wipeSave();
        logMsg(g, "Save apagado.", "#ff8060");
        e.preventDefault();
      } else if (e.key === "F6") {
        craftBoatAction(g);
        e.preventDefault();
      } else if (e.key === "F7") {
        sailToNewIsland(g);
        e.preventDefault();
      }
    };
    const ku = (e: KeyboardEvent) => inputRef.current.keys.delete(e.key.toLowerCase());
    const mm = (e: MouseEvent) => {
      inputRef.current.mouse.x = e.clientX;
      inputRef.current.mouse.y = e.clientY;

      const g = stateRef.current!;
      if (g && g.panel === "map" && (g as any)._mapDragging) {
        const rect = canvas.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;

        const lastX = (g as any)._mapDragLastX;
        const lastY = (g as any)._mapDragLastY;
        if (lastX !== undefined && lastY !== undefined) {
          const dx = cx - lastX;
          const dy = cy - lastY;
          const mapRect = (g as any)._mapRect;
          const zoom = (g as any).mapZoom || 1.0;
          if (mapRect && zoom > 1.0) {
            const sz = g.world.size;
            const deltaTilesX = dx / ((mapRect.size / sz) * zoom);
            const deltaTilesY = dy / ((mapRect.size / sz) * zoom);
            (g as any).mapCenterX = ((g as any).mapCenterX ?? g.player.pos.x / 32) - deltaTilesX;
            (g as any).mapCenterY = ((g as any).mapCenterY ?? g.player.pos.y / 32) - deltaTilesY;
          }
        }
        (g as any)._mapDragLastX = cx;
        (g as any)._mapDragLastY = cy;
      }
    };

    const hitRect = (cx: number, cy: number, r: [number, number, number, number]) =>
      cx >= r[0] && cx <= r[0] + r[2] && cy >= r[1] && cy <= r[1] + r[3];

    const handleClick = (cx: number, cy: number): boolean => {
      const g = stateRef.current!;
      if (g.panel === "none") return false;
      // Tab bar (present on every open panel)
      const tabs = (
        g as unknown as {
          _tabs?: Array<{ id: GameState["panel"]; rect: [number, number, number, number] }>;
        }
      )._tabs;
      if (tabs)
        for (const t of tabs)
          if (hitRect(cx, cy, t.rect)) {
            g.panel = t.id;
            return true;
          }
      if (g.panel === "inventory") {
        const grid = (
          g as unknown as { _invGrid?: { x: number; y: number; cellW: number; cellH: number } }
        )._invGrid;
        if (grid) {
          const col = Math.floor((cx - grid.x) / grid.cellW);
          const row = Math.floor((cy - grid.y) / grid.cellH);
          if (col >= 0 && col < 8 && row >= 0 && row < 4) {
            useInventoryItem(g, row * 8 + col);
            return true;
          }
        }
      } else if (g.panel === "stats") {
        const grid = (
          g as unknown as {
            _statsGrid?: {
              rows: Array<{
                k: "str" | "agi" | "int" | "vit";
                rect: [number, number, number, number];
              }>;
            };
          }
        )._statsGrid;
        if (grid)
          for (const r of grid.rows)
            if (hitRect(cx, cy, r.rect)) {
              allocAttr(g, r.k);
              return true;
            }
        const skinGrid = (
          g as unknown as {
            _skinGrid?: {
              prev: [number, number, number, number];
              next: [number, number, number, number];
            };
          }
        )._skinGrid;
        if (skinGrid) {
          if (hitRect(cx, cy, skinGrid.prev)) {
            g.player.skin = (g.player.skin + 4) % 5;
            return true;
          }
          if (hitRect(cx, cy, skinGrid.next)) {
            g.player.skin = (g.player.skin + 1) % 5;
            return true;
          }
        }
      } else if (g.panel === "mining") {
        const grid = (
          g as unknown as {
            _mineGrid?: Array<{ tier: number; rect: [number, number, number, number] }>;
          }
        )._mineGrid;
        if (grid)
          for (const r of grid)
            if (hitRect(cx, cy, r.rect)) {
              const cur = g.player.equipped.pickaxe;
              g.player.equipped.pickaxe = makePickaxe(r.tier);
              if (cur) g.player.inventory.push(cur);
              const t = PICKAXE_TIERS.find((p) => p.tier === r.tier);
              if (t) logMsg(g, `Equipou ${t.name}.`, "#8fcfff");
              return true;
            }
      } else if (g.panel === "crafting") {
        const profs = (
          g as unknown as {
            _craftProfs?: Array<{ id: string; rect: [number, number, number, number] }>;
          }
        )._craftProfs;
        if (profs)
          for (const r of profs)
            if (hitRect(cx, cy, r.rect)) {
              g.craftingTab = r.id;
              return true;
            }
        const recs = (
          g as unknown as {
            _craftHits?: Array<{ id: string; rect: [number, number, number, number] }>;
          }
        )._craftHits;
        if (recs)
          for (const r of recs)
            if (hitRect(cx, cy, r.rect)) {
              craft(g, r.id, (m, c) => logMsg(g, m, c ?? "#fff"));
              return true;
            }
      } else if (g.panel === "ferreiro") {
        const fh = (
          g as unknown as {
            _ferreiroHits?: Array<{ slot: string; rect: [number, number, number, number] }>;
          }
        )._ferreiroHits;
        if (fh)
          for (const r of fh)
            if (hitRect(cx, cy, r.rect)) {
              if (r.slot === "weapon" || r.slot === "armor") {
                import("@/game/orbs").then((m) => {
                  const res = m.upgradeItemQuality(g, r.slot as "weapon" | "armor");
                  logMsg(g, res.msg, res.color);
                });
              } else if (r.slot === "boat") {
                import("@/game/game").then((m) => m.craftBoatAction(g));
              } else if (r.slot === "up_oxygen") {
                const cost = g.player.divingGearLevel.oxygen * 10;
                if ((g.player.ancientRelics || 0) >= cost) {
                  g.player.ancientRelics -= cost;
                  g.player.divingGearLevel.oxygen++;
                  g.player.maxOxygen = 100 + (g.player.divingGearLevel.oxygen - 1) * 50;
                  g.player.oxygen = g.player.maxOxygen;
                  logMsg(
                    g,
                    `💥 Tanque de Oxigênio aprimorado para Nível ${g.player.divingGearLevel.oxygen}!`,
                    "#60a5fa",
                  );
                  g.floaters.push({
                    x: g.player.pos.x,
                    y: g.player.pos.y - 20,
                    text: "🫧 O2 TANK UP!",
                    color: "#60a5fa",
                    life: 1.5,
                    vy: -30,
                  });
                } else {
                  logMsg(
                    g,
                    `Relíquias insuficientes. Custo: ${cost} (você tem ${g.player.ancientRelics || 0}).`,
                    "#ff8060",
                  );
                }
              } else if (r.slot === "up_pressure") {
                const cost = g.player.divingGearLevel.pressure * 10;
                if ((g.player.ancientRelics || 0) >= cost) {
                  g.player.ancientRelics -= cost;
                  g.player.divingGearLevel.pressure++;
                  logMsg(
                    g,
                    `💥 Regulador de Pressão aprimorado para Nível ${g.player.divingGearLevel.pressure}!`,
                    "#c060ff",
                  );
                  g.floaters.push({
                    x: g.player.pos.x,
                    y: g.player.pos.y - 20,
                    text: "💥 PRESSÃO UP!",
                    color: "#c060ff",
                    life: 1.5,
                    vy: -30,
                  });
                } else {
                  logMsg(
                    g,
                    `Relíquias insuficientes. Custo: ${cost} (você tem ${g.player.ancientRelics || 0}).`,
                    "#ff8060",
                  );
                }
              } else if (r.slot === "up_fins") {
                const cost = g.player.divingGearLevel.fins * 10;
                if ((g.player.ancientRelics || 0) >= cost) {
                  g.player.ancientRelics -= cost;
                  g.player.divingGearLevel.fins++;
                  logMsg(
                    g,
                    `💥 Nadadeiras aprimoradas para Nível ${g.player.divingGearLevel.fins}!`,
                    "#ffd060",
                  );
                  g.floaters.push({
                    x: g.player.pos.x,
                    y: g.player.pos.y - 20,
                    text: "🏊 NADADEIRAS UP!",
                    color: "#ffd060",
                    life: 1.5,
                    vy: -30,
                  });
                } else {
                  logMsg(
                    g,
                    `Relíquias insuficientes. Custo: ${cost} (você tem ${g.player.ancientRelics || 0}).`,
                    "#ff8060",
                  );
                }
              }
              return true;
            }
      } else if (g.panel === "bestiario") {
        const hits = (g as any)._bestiaryHits;
        if (hits) {
          for (const h of hits) {
            if (hitRect(cx, cy, h.rect)) {
              (g as any)._selectedBestiaryMonster = h.name;
              return true;
            }
          }
        }
      } else if (g.panel === "achievements") {
        const hits = g._achPageHits;
        if (hits) {
          if (hitRect(cx, cy, hits.prev)) {
            g._achPage = Math.max(1, (g._achPage || 1) - 1);
            return true;
          }
          if (hitRect(cx, cy, hits.next)) {
            g._achPage = Math.min(5, (g._achPage || 1) + 1);
            return true;
          }
        }
      } else if (g.panel === "map") {
        const hits = (g as any)._mapZoomHits;
        if (hits) {
          if (hitRect(cx, cy, hits.zoomIn)) {
            const oldZoom = (g as any).mapZoom || 1.0;
            const newZoom = Math.min(5.0, oldZoom + 0.5);
            (g as any).mapZoom = newZoom;
            if (newZoom === 1.0) {
              (g as any).mapCenterX = g.player.pos.x / 32;
              (g as any).mapCenterY = g.player.pos.y / 32;
            }
            return true;
          }
          if (hitRect(cx, cy, hits.zoomOut)) {
            const oldZoom = (g as any).mapZoom || 1.0;
            const newZoom = Math.max(1.0, oldZoom - 0.5);
            (g as any).mapZoom = newZoom;
            if (newZoom === 1.0) {
              (g as any).mapCenterX = g.player.pos.x / 32;
              (g as any).mapCenterY = g.player.pos.y / 32;
            }
            return true;
          }
        }
      }
      return false;
    };

    const md = (e: MouseEvent) => {
      inputRef.current.mouse.down = true;
      inputRef.current.mouse.downOnce = true;

      const g = stateRef.current!;
      if (g && g.panel === "map") {
        const rect = canvas.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;

        // Check if we hit zoom buttons first
        const hits = (g as any)._mapZoomHits;
        let hitButton = false;
        if (hits) {
          if (hitRect(cx, cy, hits.zoomIn) || hitRect(cx, cy, hits.zoomOut)) {
            hitButton = true;
          }
        }

        if (!hitButton) {
          const mapRect = (g as any)._mapRect;
          if (
            mapRect &&
            cx >= mapRect.x &&
            cx <= mapRect.x + mapRect.size &&
            cy >= mapRect.y &&
            cy <= mapRect.y + mapRect.size
          ) {
            (g as any)._mapDragging = true;
            (g as any)._mapDragLastX = cx;
            (g as any)._mapDragLastY = cy;
          }
        }
      }

      handleClick(e.clientX, e.clientY);
    };
    const mu = () => {
      inputRef.current.mouse.down = false;
      const g = stateRef.current!;
      if (g) {
        (g as any)._mapDragging = false;
      }
    };
    const handleWheel = (e: WheelEvent) => {
      const g = stateRef.current!;
      if (!g) return;
      if (g.panel === "map") {
        const mapRect = (g as any)._mapRect;
        if (mapRect) {
          const rect = canvas.getBoundingClientRect();
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          if (
            mx >= mapRect.x &&
            mx <= mapRect.x + mapRect.size &&
            my >= mapRect.y &&
            my <= mapRect.y + mapRect.size
          ) {
            const sz = g.world.size;
            const zoomVal = (g as any).mapZoom || 1.0;
            const centerX = (g as any).mapCenterX ?? g.player.pos.x / 32;
            const centerY = (g as any).mapCenterY ?? g.player.pos.y / 32;

            const toWorldX = (sx: number) => {
              return (
                centerX + (sx - mapRect.x - mapRect.size / 2) / ((mapRect.size / sz) * zoomVal)
              );
            };
            const toWorldY = (sy: number) => {
              return (
                centerY + (sy - mapRect.y - mapRect.size / 2) / ((mapRect.size / sz) * zoomVal)
              );
            };

            const mouseWorldX = toWorldX(mx);
            const mouseWorldY = toWorldY(my);

            const oldZoom = zoomVal;
            let newZoom = oldZoom;
            if (e.deltaY < 0) {
              newZoom = Math.min(5.0, oldZoom + 0.5);
            } else {
              newZoom = Math.max(1.0, oldZoom - 0.5);
            }

            if (newZoom !== oldZoom) {
              (g as any).mapZoom = newZoom;
              if (newZoom > 1.0) {
                (g as any).mapCenterX =
                  mouseWorldX -
                  (mx - mapRect.x - mapRect.size / 2) / ((mapRect.size / sz) * newZoom);
                (g as any).mapCenterY =
                  mouseWorldY -
                  (my - mapRect.y - mapRect.size / 2) / ((mapRect.size / sz) * newZoom);
              } else {
                (g as any).mapCenterX = g.player.pos.x / 32;
                (g as any).mapCenterY = g.player.pos.y / 32;
              }
            }
            e.preventDefault();
          }
        }
      } else {
        // Main game world zoom
        e.preventDefault();
        const oldZoom = g.zoom || 1.0;
        let newZoom = oldZoom;
        if (e.deltaY < 0) {
          newZoom = Math.min(2.5, oldZoom + 0.1);
        } else {
          newZoom = Math.max(0.6, oldZoom - 0.1);
        }
        newZoom = Number(newZoom.toFixed(2));
        if (newZoom !== oldZoom) {
          g.zoom = newZoom;
          setZoom(newZoom);
        }
      }
    };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    canvas.addEventListener("mousemove", mm);
    canvas.addEventListener("mousedown", md);
    canvas.addEventListener("mouseup", mu);
    canvas.addEventListener("wheel", handleWheel, { passive: false });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    // Touch handling: 2 joysticks on left/right halves
    const activeTouch = { move: -1, aim: -1 };
    const onTouchStart = (e: TouchEvent) => {
      const g = stateRef.current!;
      for (const t of Array.from(e.changedTouches)) {
        if (g && g.panel === "map") {
          const rect = canvas.getBoundingClientRect();
          const cx = t.clientX - rect.left;
          const cy = t.clientY - rect.top;
          const mapRect = (g as any)._mapRect;
          if (
            mapRect &&
            cx >= mapRect.x &&
            cx <= mapRect.x + mapRect.size &&
            cy >= mapRect.y &&
            cy <= mapRect.y + mapRect.size
          ) {
            // Check buttons
            const hits = (g as any)._mapZoomHits;
            let hitButton = false;
            if (hits) {
              if (hitRect(cx, cy, hits.zoomIn) || hitRect(cx, cy, hits.zoomOut)) {
                hitButton = true;
              }
            }
            if (!hitButton) {
              (g as any)._mapDragging = true;
              (g as any)._mapDragLastX = cx;
              (g as any)._mapDragLastY = cy;
              (g as any)._mapTouchId = t.identifier;
              continue;
            }
          }
        }
        if (t.clientX < window.innerWidth / 2 && !moveJoyRef.current.active) {
          moveJoyRef.current = { active: true, cx: t.clientX, cy: t.clientY, dx: 0, dy: 0 };
          activeTouch.move = t.identifier;
        } else if (!aimJoyRef.current.active) {
          aimJoyRef.current = { active: true, cx: t.clientX, cy: t.clientY, dx: 0, dy: 0 };
          activeTouch.aim = t.identifier;
          // If panel is open, treat as click
          if (stateRef.current?.panel !== "none") handleClick(t.clientX, t.clientY);
        }
      }
      e.preventDefault();
    };
    const onTouchMove = (e: TouchEvent) => {
      const g = stateRef.current!;
      if (g && g.panel === "map" && (g as any)._mapDragging) {
        for (const t of Array.from(e.changedTouches)) {
          if (t.identifier === (g as any)._mapTouchId) {
            const rect = canvas.getBoundingClientRect();
            const cx = t.clientX - rect.left;
            const cy = t.clientY - rect.top;
            const lastX = (g as any)._mapDragLastX;
            const lastY = (g as any)._mapDragLastY;
            if (lastX !== undefined && lastY !== undefined) {
              const dx = cx - lastX;
              const dy = cy - lastY;
              const mapRect = (g as any)._mapRect;
              const zoom = (g as any).mapZoom || 1.0;
              if (mapRect && zoom > 1.0) {
                const sz = g.world.size;
                const deltaTilesX = dx / ((mapRect.size / sz) * zoom);
                const deltaTilesY = dy / ((mapRect.size / sz) * zoom);
                (g as any).mapCenterX =
                  ((g as any).mapCenterX ?? g.player.pos.x / 32) - deltaTilesX;
                (g as any).mapCenterY =
                  ((g as any).mapCenterY ?? g.player.pos.y / 32) - deltaTilesY;
              }
            }
            (g as any)._mapDragLastX = cx;
            (g as any)._mapDragLastY = cy;
          }
        }
      }
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === activeTouch.move) {
          const dx = t.clientX - moveJoyRef.current.cx;
          const dy = t.clientY - moveJoyRef.current.cy;
          const m = Math.min(50, Math.hypot(dx, dy));
          const nrm = Math.hypot(dx, dy) || 1;
          moveJoyRef.current.dx = (dx / nrm) * m;
          moveJoyRef.current.dy = (dy / nrm) * m;
        } else if (t.identifier === activeTouch.aim) {
          const dx = t.clientX - aimJoyRef.current.cx;
          const dy = t.clientY - aimJoyRef.current.cy;
          aimJoyRef.current.dx = dx;
          aimJoyRef.current.dy = dy;
        }
      }
      e.preventDefault();
    };
    const onTouchEnd = (e: TouchEvent) => {
      const g = stateRef.current!;
      for (const t of Array.from(e.changedTouches)) {
        if (g && (g as any)._mapTouchId === t.identifier) {
          (g as any)._mapDragging = false;
          (g as any)._mapTouchId = undefined;
        }
        if (t.identifier === activeTouch.move) {
          moveJoyRef.current.active = false;
          moveJoyRef.current.dx = 0;
          moveJoyRef.current.dy = 0;
          activeTouch.move = -1;
        }
        if (t.identifier === activeTouch.aim) {
          aimJoyRef.current.active = false;
          aimJoyRef.current.dx = 0;
          aimJoyRef.current.dy = 0;
          activeTouch.aim = -1;
        }
      }
      e.preventDefault();
    };
    canvas.addEventListener("touchstart", onTouchStart, { passive: false });
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });
    canvas.addEventListener("touchend", onTouchEnd, { passive: false });
    canvas.addEventListener("touchcancel", onTouchEnd, { passive: false });

    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const g = stateRef.current!;
      // Inject virtual keys/mouse from joysticks
      const mj = moveJoyRef.current;
      const inp = inputRef.current;
      // Clear directional keys first
      inp.keys.delete("w");
      inp.keys.delete("a");
      inp.keys.delete("s");
      inp.keys.delete("d");
      if (mj.active) {
        if (mj.dy < -12) inp.keys.add("w");
        if (mj.dy > 12) inp.keys.add("s");
        if (mj.dx < -12) inp.keys.add("a");
        if (mj.dx > 12) inp.keys.add("d");
      }
      const aj = aimJoyRef.current;
      if (aj.active) {
        // Point mouse in aim-joystick direction relative to player center on screen
        inp.mouse.x = canvas.width / 2 + aj.dx;
        inp.mouse.y = canvas.height / 2 + aj.dy;
        if (Math.hypot(aj.dx, aj.dy) > 20) inp.mouse.down = true;
      } else if (autoFireUi) {
        inp.mouse.down = true;
      } else if (g.panel !== "none") {
        // don't auto-attack while panel open
        inp.mouse.down = false;
      }
      update(g, dt, inp, canvas.width, canvas.height);

      // Detect current biome ID
      let biomeId = 1;
      let bName = "Planícies de Aurora";
      if (g.activeGrandFloor && g.activeGrandFloor > 0) {
        biomeId = 100; // Grand Dungeon special virtual biome
        bName = `Masmorra de Asterion (${g.activeGrandFloor}º andar)`;
      } else {
        biomeId =
          g.activeCaveBiome ||
          g.activeMap.get?.(Math.floor(g.player.pos.x / 32), Math.floor(g.player.pos.y / 32))
            ?.biome ||
          1;
        const b = BIOMES.find((bb) => bb.id === biomeId) || BIOMES[0];
        bName = g.activeCaveBiome ? b.caveTheme.label : b.name;
      }

      // Check if biome changed to trigger music change and React re-render
      const stateObj = g as any;
      if (stateObj._lastBiomeId !== biomeId) {
        stateObj._lastBiomeId = biomeId;
        setActiveBiomeId(biomeId);
        setActiveBiomeName(bName);
      }

      render(ctx, g, canvas.width, canvas.height);
      inp.mouse.downOnce = false;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // Aggressive autosave: every 3s + on tab hide + before unload.
    const autosave = window.setInterval(() => {
      if (stateRef.current) save(stateRef.current);
    }, 3000);
    const onVis = () => {
      if (document.visibilityState === "hidden" && stateRef.current) save(stateRef.current);
    };
    const onBeforeUnload = () => {
      if (stateRef.current) save(stateRef.current);
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("pagehide", onBeforeUnload);

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(autosave);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("pagehide", onBeforeUnload);
      if (stateRef.current) save(stateRef.current);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      if (canvas) {
        canvas.removeEventListener("mousemove", mm);
        canvas.removeEventListener("mousedown", md);
        canvas.removeEventListener("mouseup", mu);
        canvas.removeEventListener("wheel", handleWheel);
        canvas.removeEventListener("touchstart", onTouchStart);
        canvas.removeEventListener("touchmove", onTouchMove);
        canvas.removeEventListener("touchend", onTouchEnd);
        canvas.removeEventListener("touchcancel", onTouchEnd);
      }
    };
  }, [menu, autoFireUi]);

  if (isWorldLoading) {
    const classDetails = CLASS_INFO.find((c) => c.id === selectedClass) ?? CLASS_INFO[0];
    const portraitUrl = `${import.meta.env.BASE_URL || "/"}sprites/skin-${selectedClass}-${selectedSkin}.png`;

    // A list of funny, energetic Brawl Stars-themed gameplay tips
    const tipsList = [
      "DESTRUA AS CAIXAS DE MINÉRIO PARA COLETAR CRISTAIS DE PODER!",
      "CUIDADO COM OS MONSTROS DE ELITE! ELES BRILHAM EM ROXO E TÊM 2X MAIS PODER!",
      "USE SEUS PONTOS DE ATRIBUTO NA ABA DE PERSONAGEM PARA SE TORNAR IMBATÍVEL!",
      "SEJA RÁPIDO! INIMIGOS PODEM SE AGRUPAR SE VOCÊ NÃO TOMAR CUIDADO!",
      "RECOLHA AS GEMAS DE PORTAL PARA ENCONTRAR OS BOSSES DE CADA BIOMA!",
      "PREPARE-SE PARA ENFRENTAR DESAFIOS EXTREMOS NAS ARENAS TEMPORAIS!",
      "NÃO SE ESQUEÇA DE CRAFTAR EQUIPAMENTOS MELHORES COM O FERREIRO!",
      "QUANTO MAIOR O NÍVEL DE ASCENSÃO, MAIS ÉPICAS SERÃO AS RECOMPENSAS!",
      "DICA PRO: VOCÊ PODE CORRER PARA FUGIR DE SITUAÇÕES PERIGOSAS!"
    ];

    // Cycle hint index based on progress or time
    const hintIndex = Math.min(tipsList.length - 1, Math.floor(loadingProgress / 12));
    const activeTip = tipsList[hintIndex];

    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-indigo-950 via-blue-900 to-slate-950 select-none overflow-hidden font-sans text-white">
        {/* Animated Background Rays (Brawl Stars Style) */}
        <div className="absolute inset-0 pointer-events-none mix-blend-color-dodge opacity-20">
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-full w-full rotate-45 scale-200 bg-[repeating-linear-gradient(45deg,transparent,transparent_40px,#f59e0b_40px,#f59e0b_80px)]" />
        </div>

        {/* Diagonal Light Burst lines */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center">
          <div className="w-[150%] h-[150%] animate-spin bg-[radial-gradient(ellipse_at_center,rgba(59,130,246,0.2)_0%,transparent_60%)]" style={{ animationDuration: "35s" }} />
          <div className="absolute w-full h-[300px] bg-gradient-to-r from-transparent via-cyan-500/10 to-transparent -skew-y-12 animate-pulse" />
        </div>

        <div className="relative flex flex-col items-center justify-between h-full w-full max-w-4xl px-6 py-12 z-20">
          
          {/* Header Block with Skewed Logo */}
          <div className="text-center mt-4">
            <motion.h1 
              initial={{ scale: 0.5, y: -50, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 180, damping: 12 }}
              className="text-5xl md:text-7xl font-black italic tracking-wider uppercase text-yellow-400 drop-shadow-[0_6px_0_#1e1b4b]"
              style={{
                transform: "skewX(-10deg) rotate(-3deg)",
                WebkitTextStroke: "2.5px #000000"
              }}
            >
              ETERNAL REALMS
            </motion.h1>
            <p className="text-[10px] md:text-xs font-bold tracking-[0.4em] uppercase text-cyan-300 font-mono mt-2" style={{ transform: "skewX(-10deg)" }}>
              PREPARANDO MUNDO DE PIXEL TÁTICO
            </p>
          </div>

          {/* Central Hero Showdown / Showcase Card */}
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.15, duration: 0.4 }}
            className="flex flex-col items-center justify-center my-auto relative"
          >
            {/* Glowing Aura Behind */}
            <div className="absolute w-48 h-48 rounded-full bg-yellow-400/10 blur-xl animate-ping" style={{ animationDuration: "3s" }} />
            <div className="absolute w-64 h-64 rounded-full bg-blue-500/10 blur-2xl animate-pulse" />

            {/* Custom Brawl Card Framer */}
            <div 
              className="relative p-6 rounded-3xl border-[6px] border-black bg-gradient-to-b from-blue-500 via-indigo-600 to-indigo-950 shadow-[0_15px_40px_rgba(0,0,0,0.8)] flex flex-col items-center min-w-[280px] md:min-w-[340px]"
              style={{ transform: "rotate(2deg)" }}
            >
              {/* Top banner */}
              <div className="absolute -top-4 bg-yellow-400 border-4 border-black px-4 py-1 rounded-full text-black font-black text-xs uppercase tracking-wider font-mono">
                {classDetails.role.split(" ")[0]}
              </div>

              {/* Big Skin Sprite */}
              <div className="w-32 h-32 md:w-40 md:h-40 flex items-center justify-center drop-shadow-[0_10px_10px_rgba(0,0,0,0.6)] my-3 bg-neutral-950/60 rounded-2xl border-2 border-black/40 overflow-hidden">
                <img
                  src={portraitUrl}
                  alt={classDetails.name}
                  style={{ 
                    imageRendering: selectedSkin === 5 || selectedSkin === 6 || selectedSkin === 7 ? "auto" : "pixelated",
                    animationDuration: "2s"
                  }}
                  className="w-24 h-24 md:w-32 md:h-32 object-contain animate-bounce"
                  onError={(e) => {
                    e.currentTarget.style.opacity = "0";
                  }}
                />
              </div>

              {/* Class Info text */}
              <h3 className="text-xl md:text-2xl font-black text-white tracking-wide uppercase drop-shadow-[0_2px_0_#000000] font-mono">
                {classDetails.name}
              </h3>
              <p className="text-[10px] md:text-xs text-yellow-300 font-bold uppercase tracking-wider mt-1 text-center max-w-[240px]">
                {classDetails.tagline}
              </p>
            </div>
          </motion.div>

          {/* Brawl Stars Footer Block (Loading Bar + Hint) */}
          <div className="w-full max-w-2xl flex flex-col items-center mt-auto">
            
            {/* Smooth Loading Hint text */}
            <div className="text-center mb-3 h-10 flex items-center justify-center">
              <AnimatePresence mode="wait">
                <motion.p 
                  key={hintIndex}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="text-xs md:text-sm font-black text-white tracking-wide uppercase drop-shadow-[0_2px_0_#000000] text-center"
                  style={{ WebkitTextStroke: "0.5px #000000" }}
                >
                  💡 {activeTip}
                </motion.p>
              </AnimatePresence>
            </div>

            {/* Brawl Style Loading Bar container */}
            <div 
              className="w-full h-8 md:h-10 bg-neutral-950 rounded-full border-4 md:border-[5px] border-black overflow-hidden relative shadow-[0_5px_0_rgba(0,0,0,0.3)] flex items-center"
              style={{ transform: "skewX(-8deg)" }}
            >
              {/* Progress fill */}
              <div 
                className="h-full bg-gradient-to-r from-yellow-500 via-yellow-400 to-amber-500 rounded-full relative transition-all duration-150"
                style={{ width: `${loadingProgress}%` }}
              >
                {/* Shiny diagonal glaze */}
                <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(255,255,255,0.4)_0%,rgba(255,255,255,0.1)_50%,transparent_50%,transparent_100%)]" />
                <div className="absolute right-2 top-1 bottom-1 w-2 bg-white/40 rounded-full animate-pulse" />
              </div>

              {/* Bold centered percentage text */}
              <div 
                className="absolute inset-0 flex items-center justify-center text-white font-black text-sm md:text-lg tracking-widest"
                style={{
                  fontFamily: "monospace",
                  textShadow: "2px 2px 0px #000, -1px -1px 0px #000, 1px -1px 0px #000, -1px 1px 0px #000",
                  transform: "skewX(8deg)" // unskew text so it stays highly readable
                }}
              >
                CARREGANDO {loadingProgress}%
              </div>
            </div>

            {/* Animated Game State logs below the bar */}
            <div className="text-[10px] text-cyan-300/80 uppercase tracking-widest mt-2 font-mono flex items-center gap-1.5 opacity-80">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
              <span>Invocando servidores táticos tesseractais...</span>
            </div>
          </div>

        </div>
      </div>
    );
  }

  if (menu === "main") {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.6 }}
        className="min-h-screen w-full flex items-center justify-center bg-black text-white relative overflow-hidden"
      >
        <div
          className="absolute inset-0 er-hero-bg"
          style={{ backgroundImage: `url(${dragonBg})` }}
        />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(0,0,0,0.55)_55%,rgba(0,0,0,0.97)_100%)] z-0" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/90 z-0" />
        <div className="er-lightning" />
        <MenuBackgroundParticles />

        <div className="absolute top-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-4 opacity-80">
          <span className="h-px w-24 bg-gradient-to-r from-transparent to-amber-500/60" />
          <span className="er-subtitle text-[10px] tracking-[0.6em]">ASTERION · MMXXVI</span>
          <span className="h-px w-24 bg-gradient-to-l from-transparent to-amber-500/60" />
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.5, ease: "easeOut" }}
          className="relative z-10 text-center px-10 py-16 max-w-xl w-full mx-4 er-panel rounded-md"
        >
          <div className="er-corner-tr" />
          <div className="er-corner-bl" />

          <div className="relative mx-auto mb-5 flex items-center justify-center w-28 h-28 bg-zinc-950/80 border border-amber-500/30 rounded-full shadow-[0_0_20px_rgba(240,192,64,0.25)] overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(240,192,64,0.15)_0%,transparent_70%)] animate-pulse" />
            <img
              src={`${import.meta.env.BASE_URL || "/"}sprites/o-absoluto.png`}
              alt="Crest"
              style={{ imageRendering: "pixelated" }}
              className="w-20 h-20 object-contain filter drop-shadow-[0_0_12px_rgba(240,192,64,0.45)] relative z-10"
              onError={(e) => {
                const target = e.currentTarget as HTMLImageElement;
                target.src = `${import.meta.env.BASE_URL || "/"}sprites/deus-das-fusoes.png`;
              }}
            />
          </div>

          <h1 className="er-title text-5xl md:text-7xl mb-3 relative leading-none">
            ETERNAL
            <br />
            REALMS
          </h1>
          <div className="flex items-center justify-center gap-3 mb-10">
            <span className="h-px w-20 bg-gradient-to-r from-transparent to-amber-500/70" />
            <p className="er-subtitle text-[10px] md:text-xs">Crônicas de Asterion</p>
            <span className="h-px w-20 bg-gradient-to-l from-transparent to-amber-500/70" />
          </div>

          <div className="flex flex-col gap-4 items-center relative z-10">
            <button onClick={() => setMenu("class")} className="er-btn w-72">
              NOVO JOGO
            </button>
            <button
              disabled={!savedExists}
              onClick={() => {
                const g = load();
                if (g) {
                  if (g.player) {
                    setSelectedClass(g.player.cls);
                    setSelectedSkin(g.player.skin || 0);
                  }
                  setIsWorldLoading(true);
                  setLoadingProgress(0);
                  let pVal = 0;
                  const interval = setInterval(() => {
                    pVal += 5;
                    setLoadingProgress(pVal);
                    if (pVal >= 100) {
                      clearInterval(interval);
                      stateRef.current = g;
                      setMenu("playing");
                      setIsWorldLoading(false);
                    }
                  }, 80);
                }
              }}
              className="er-btn-ghost w-72"
            >
              CONTINUAR
            </button>
          </div>

          <div className="mt-10 flex items-center justify-center gap-2 text-[10px] tracking-[0.35em] text-emerald-300/80 uppercase">
            <span className="er-pulse-dot" />
            Salvamento automático ativo
          </div>

          {savedExists && (
            <button
              onClick={() => {
                if (confirm("Apagar permanentemente o save? Esta ação não pode ser desfeita.")) {
                  wipeSave();
                  setSavedExists(false);
                }
              }}
              className="mt-4 text-[9px] tracking-[0.4em] text-amber-100/25 hover:text-red-400/80 transition-colors uppercase"
            >
              Apagar save
            </button>
          )}

          <div
            className="mt-10 text-[10px] text-amber-100/50 max-w-sm mx-auto leading-relaxed border-t border-amber-500/20 pt-6 font-mono tracking-wider"
            style={{ textShadow: "0 1px 0 #000" }}
          >
            WASD mover · mouse ataca (ou minera) · 1-4 skills · I inv · C atrib · B craft · N miner.
            · M mapa
          </div>
        </motion.div>

        <div className="absolute bottom-4 right-6 z-20 er-subtitle text-[9px] opacity-40">
          v · ETERNAL
        </div>
      </motion.div>
    );
  }

  if (menu === "class") {
    return (
      <ClassSelectScreen
        selectedClass={selectedClass}
        selectedSkin={selectedSkin}
        onSelectClass={(c) => {
          setSelectedClass(c);
          setSelectedSkin(0);
        }}
        onSelectSkin={(i) => setSelectedSkin(i)}
        onBack={() => setMenu("main")}
        onStart={(sub, asc) => {
          setSelectedSubClass(sub);
          setAscensionLvl(asc);
          setIsWorldLoading(true);
          setLoadingProgress(0);
          
          let pVal = 0;
          const interval = setInterval(() => {
            pVal += 4;
            setLoadingProgress(pVal);
            if (pVal >= 100) {
              clearInterval(interval);
              const g = newGame(undefined, selectedClass);
              g.player.skin = selectedSkin;
              g.player.subClass = sub;
              g.player.ascensionLvl = asc;
              stateRef.current = g;
              setMenu("playing");
              setIsWorldLoading(false);
            }
          }, 100);
        }}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6 }}
      className="w-screen h-screen overflow-hidden bg-black relative"
    >
      <canvas ref={canvasRef} className="block cursor-crosshair" />
      <button
        onClick={() => {
          if (stateRef.current) save(stateRef.current);
          setMenu("main");
        }}
        className="fixed top-2 left-2 z-10 opacity-40 hover:opacity-100 text-xs bg-black/70 text-white px-2 py-1"
      >
        menu
      </button>

      {/* Zoom Controller */}
      <div
        className="fixed z-10 flex items-center gap-1.5 select-none"
        style={{
          left: "max(0.5rem, env(safe-area-inset-left))",
          top: "2.5rem",
          transform: "scale(0.55)",
          transformOrigin: "top left",
        }}
      >
        <button
          onClick={() => {
            const g = stateRef.current;
            if (!g) return;
            const oldZoom = g.zoom || 1.0;
            const newZoom = Math.max(0.6, oldZoom - 0.1);
            g.zoom = Number(newZoom.toFixed(2));
            setZoom(g.zoom);
          }}
          className="w-8 h-8 rounded border border-zinc-800 bg-zinc-950/80 hover:bg-zinc-900 text-white font-extrabold flex items-center justify-center text-sm shadow-md active:scale-95 transition-transform cursor-pointer"
          title="Diminuir Zoom ([ / -)"
        >
          -
        </button>
        <div className="px-2 py-1.5 rounded border border-zinc-800 bg-zinc-950/90 text-zinc-300 font-mono text-[10px] min-w-[50px] text-center shadow-md">
          {Math.round(zoom * 100)}%
        </div>
        <button
          onClick={() => {
            const g = stateRef.current;
            if (!g) return;
            const oldZoom = g.zoom || 1.0;
            const newZoom = Math.min(2.5, oldZoom + 0.1);
            g.zoom = Number(newZoom.toFixed(2));
            setZoom(g.zoom);
          }}
          className="w-8 h-8 rounded border border-zinc-800 bg-zinc-950/80 hover:bg-zinc-900 text-white font-extrabold flex items-center justify-center text-sm shadow-md active:scale-95 transition-transform cursor-pointer"
          title="Aumentar Zoom (] / +)"
        >
          +
        </button>
        <button
          onClick={() => {
            const g = stateRef.current;
            if (!g) return;
            g.zoom = 1.0;
            setZoom(1.0);
          }}
          className="px-1.5 h-8 rounded border border-zinc-800 bg-zinc-950/80 hover:bg-zinc-900 text-zinc-400 hover:text-white font-mono text-[9px] flex items-center justify-center shadow-md active:scale-95 transition-transform cursor-pointer"
          title="Resetar Zoom"
        >
          Reset
        </button>
      </div>

      {/* Extras: Talent tree button + Boss Rush entry + Boss Rush HUD */}
      <ExtrasOverlay
        stateRef={stateRef}
        showTalents={showTalents}
        setShowTalents={setShowTalents}
      />

      {/* Mobile HUD: panel buttons + skill abilities + fire */}
      {isMobile && (
        <MobileHud
          stateRef={stateRef}
          inputRef={inputRef}
          autoFireUi={autoFireUi}
          setAutoFireUi={setAutoFireUi}
          moveJoyRef={moveJoyRef}
          aimJoyRef={aimJoyRef}
        />
      )}
      <RucoySideBar playerLevel={stateRef.current?.player?.level ?? 1} />
      <TrophyNotification />
    </motion.div>
  );
}

// tiny overlay that shows the joysticks where the user is touching
function JoystickHUD({
  moveRef,
  aimRef,
}: {
  moveRef: React.MutableRefObject<{
    active: boolean;
    cx: number;
    cy: number;
    dx: number;
    dy: number;
  }>;
  aimRef: React.MutableRefObject<{
    active: boolean;
    cx: number;
    cy: number;
    dx: number;
    dy: number;
  }>;
}) {
  const [, force] = useState(0);
  useEffect(() => {
    let r = 0;
    const tick = () => {
      force((x) => (x + 1) & 0xff);
      r = requestAnimationFrame(tick);
    };
    r = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(r);
  }, []);
  const dot = (cx: number, cy: number, dx: number, dy: number, key: string) => (
    <div
      key={key}
      className="pointer-events-none fixed z-10"
      style={{ left: cx - 60, top: cy - 60, width: 120, height: 120 }}
    >
      <div className="w-full h-full rounded-full border-2 border-amber-300/60 bg-black/30" />
      <div
        className="absolute rounded-full bg-amber-300/70 border-2 border-amber-100"
        style={{
          width: 44,
          height: 44,
          left: 60 - 22 + Math.max(-40, Math.min(40, dx)),
          top: 60 - 22 + Math.max(-40, Math.min(40, dy)),
        }}
      />
    </div>
  );
  return (
    <>
      {moveRef.current.active &&
        dot(moveRef.current.cx, moveRef.current.cy, moveRef.current.dx, moveRef.current.dy, "m")}
      {aimRef.current.active &&
        dot(
          aimRef.current.cx,
          aimRef.current.cy,
          Math.max(-40, Math.min(40, aimRef.current.dx * 0.4)),
          Math.max(-40, Math.min(40, aimRef.current.dy * 0.4)),
          "a",
        )}
    </>
  );
}

// --------------------- Mobile HUD (skills next to health + panel buttons + fire) ---------------------
type JoyRef = React.MutableRefObject<{
  active: boolean;
  cx: number;
  cy: number;
  dx: number;
  dy: number;
}>;

function MobileHud({
  stateRef,
  inputRef,
  autoFireUi,
  setAutoFireUi,
  moveJoyRef,
  aimJoyRef,
}: {
  stateRef: React.MutableRefObject<GameState | null>;
  inputRef: React.MutableRefObject<{
    keys: Set<string>;
    mouse: { x: number; y: number; down: boolean; downOnce: boolean };
  }>;
  autoFireUi: boolean;
  setAutoFireUi: (fn: (v: boolean) => boolean) => void;
  moveJoyRef: JoyRef;
  aimJoyRef: JoyRef;
}) {
  const state = useOverlayState();
  const [, force] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => force((x) => (x + 1) & 0xffff), 200);
    return () => window.clearInterval(id);
  }, []);

  const g = stateRef.current;
  const skills = g?.player?.skills ?? [];

  const skillHold = (key: string) => ({
    onTouchStart: (e: React.TouchEvent) => {
      e.preventDefault();
      inputRef.current.keys.add(key);
    },
    onTouchEnd: (e: React.TouchEvent) => {
      e.preventDefault();
      inputRef.current.keys.delete(key);
    },
    onMouseDown: () => inputRef.current.keys.add(key),
    onMouseUp: () => inputRef.current.keys.delete(key),
    onMouseLeave: () => inputRef.current.keys.delete(key),
  });

  return (
    <>
      {/* Skill hotkeys 1..4 — placed next to the health HUD on canvas (top-left, right of HP panel ~x=300) */}
      <div
        className="fixed z-30 flex gap-1.5 pointer-events-auto"
        style={{
          top: "calc(11px + env(safe-area-inset-top, 0px))",
          left: 160, // since HP panel is scaled to 50%, we can position hotkeys closer to top-left! This is awesome!
          maxWidth: "calc(100vw - 180px)",
          flexWrap: "wrap",
          alignItems: "center",
          transform: "scale(0.55)",
          transformOrigin: "top left",
        }}
      >
        {/* Unified Profile Button */}
        <button
          onClick={() => setOverlayState({ activeModal: "profile" })}
          aria-label="Perfil"
          className="relative flex flex-col items-center justify-center rounded-lg overflow-hidden select-none active:scale-95 transition-transform cursor-pointer"
          style={{
            width: 42,
            height: 42,
            background: "linear-gradient(180deg, #e64980 0%, #b82250 100%)",
            border: "1.5px solid #f5c04a",
            boxShadow:
              "0 0 10px rgba(245,192,74,0.35), inset 0 1px 0 rgba(255,255,255,0.3), 0 1.5px 4px rgba(0,0,0,0.5)",
          }}
        >
          <span
            style={{
              fontFamily: '"Press Start 2P", ui-monospace, monospace',
              fontSize: 6.5,
              color: "#fff",
              textShadow: "1px 1px 0 #000",
              fontWeight: "bold",
              letterSpacing: 0.2,
              textAlign: "center",
              lineHeight: 1.1,
            }}
          >
            PERFIL
          </span>
        </button>

        {["1", "2", "3", "4"].map((n, i) => {
          const sk = skills[i];
          const cdReady = !sk || sk.cur <= 0.05;
          const pct = sk ? Math.max(0, Math.min(1, 1 - sk.cur / (sk.cd || 1))) : 1;
          const notEnoughMp = !!(
            sk &&
            g &&
            g.player.mp < ((sk as unknown as { cost?: number }).cost ?? 0)
          );
          const label = sk?.name?.slice(0, 6) ?? `Skill ${n}`;
          return (
            <button
              key={n}
              {...skillHold(n)}
              aria-label={label}
              className="relative flex flex-col items-center justify-center rounded-lg overflow-hidden select-none active:scale-95 transition-transform"
              style={{
                width: 42,
                height: 42,
                background: cdReady
                  ? "linear-gradient(180deg, rgba(64,32,16,0.9), rgba(24,12,6,0.9))"
                  : "linear-gradient(180deg, rgba(20,20,20,0.9), rgba(6,6,6,0.9))",
                border: `1.5px solid ${cdReady ? "#f5c04a" : "#3a2418"}`,
                boxShadow: cdReady
                  ? "0 0 10px rgba(245,192,74,0.35), inset 0 1px 0 rgba(255,220,140,0.35)"
                  : "0 1.5px 4px rgba(0,0,0,0.5)",
                opacity: sk ? 1 : 0.55,
              }}
            >
              {!cdReady && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: `conic-gradient(rgba(0,0,0,0.75) ${pct * 360}deg, transparent 0deg)`,
                  }}
                />
              )}
              <span
                style={{
                  fontFamily: '"Press Start 2P", ui-monospace, monospace',
                  fontSize: 11,
                  color: cdReady ? "#ffe089" : "#8a6a3a",
                  textShadow: "1px 1px 0 #000",
                }}
              >
                {n}
              </span>
              <span
                style={{
                  fontSize: 5.5,
                  letterSpacing: 0.2,
                  color: notEnoughMp ? "#ff8a6a" : cdReady ? "#f5c04a" : "#7a5a30",
                  fontFamily: "ui-monospace, monospace",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  marginTop: 0.5,
                  maxWidth: 36,
                  overflow: "hidden",
                  whiteSpace: "nowrap",
                  textOverflow: "ellipsis",
                }}
              >
                {label}
              </span>
              {sk && !cdReady && (
                <span
                  style={{
                    position: "absolute",
                    bottom: 1,
                    right: 2,
                    fontSize: 7,
                    color: "#fff",
                    fontFamily: "ui-monospace, monospace",
                    fontWeight: 800,
                    textShadow: "1px 1px 0 #000",
                  }}
                >
                  {sk.cur.toFixed(1)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Removed FIRE / AUTO button to simplify UI */}

      {/* Botão INTERAGIR (F/E) — ativa NPCs e Mercador */}
      <button
        onTouchStart={(ev) => {
          ev.preventDefault();
          const g = stateRef.current;
          if (g) (g as unknown as { _ePressed?: boolean })._ePressed = true;
        }}
        onMouseDown={() => {
          const g = stateRef.current;
          if (g) (g as unknown as { _ePressed?: boolean })._ePressed = true;
        }}
        className="fixed z-30 pointer-events-auto select-none active:scale-90 transition-transform"
        style={{
          bottom: 110,
          right: 22,
          width: 38,
          height: 38,
          borderRadius: "50%",
          background: "linear-gradient(180deg, #d97706 0%, #78350f 100%)",
          border: "2px solid #fbbf24",
          boxShadow:
            "0 0 10px rgba(251,191,36,0.45), inset 0 1px 0 rgba(255,255,255,0.25), 0 2px 5px rgba(0,0,0,0.6)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 1,
          cursor: "pointer",
          transform: "scale(0.55)",
          transformOrigin: "bottom right",
        }}
        aria-label="Interagir [F]"
      >
        <span style={{ fontSize: 14, lineHeight: 1 }}>💬</span>
        <span
          style={{
            fontFamily: '"Press Start 2P", ui-monospace, monospace',
            fontSize: 3.5,
            color: "#fff",
            textShadow: "1px 1px 0 #000",
            letterSpacing: 0.2,
            lineHeight: 1,
          }}
        >
          INT
        </span>
      </button>

      {/* Botão NAVEGAR (F7) — ativado se tiver barco e no overworld */}
      {state.hasBoat && stateRef.current && stateRef.current.activeMap === stateRef.current.world && (
        <button
          onClick={() => {
            const g = stateRef.current;
            if (g) sailToNewIsland(g);
          }}
          className="fixed z-30 pointer-events-auto select-none active:scale-90 transition-transform"
          style={{
            bottom: 80,
            right: 22,
            width: 38,
            height: 38,
            borderRadius: "50%",
            background: "linear-gradient(180deg, #2563eb 0%, #1e3a8a 100%)",
            border: "2px solid #60a5fa",
            boxShadow:
              "0 0 10px rgba(96,165,250,0.45), inset 0 1px 0 rgba(255,255,255,0.25), 0 2px 5px rgba(0,0,0,0.6)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 1,
            cursor: "pointer",
            transform: "scale(0.55)",
            transformOrigin: "bottom right",
          }}
          aria-label="Navegar [F7]"
        >
          <span style={{ fontSize: 14, lineHeight: 1 }}>⛵</span>
          <span
            style={{
              fontFamily: '"Press Start 2P", ui-monospace, monospace',
              fontSize: 3.2,
              color: "#fff",
              textShadow: "1px 1px 0 #000",
              letterSpacing: 0.1,
              lineHeight: 1,
            }}
          >
            NAV
          </span>
        </button>
      )}

      {/* Joystick indicators */}
      <JoystickHUD moveRef={moveJoyRef} aimRef={aimJoyRef} />

      {/* EXTREMELY BEAUTIFUL SAILING LOADING SCREEN */}
      {state.isSailingLoading && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6"
          style={{
            background: "radial-gradient(circle at center, #0f172a 0%, #020617 100%)",
            transition: "opacity 0.3s ease-out",
          }}
        >
          {/* Ambient space dust backdrops */}
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />
          <div className="absolute bottom-0 inset-x-0 h-48 bg-gradient-to-t from-blue-950/50 to-transparent pointer-events-none" />

          {/* Golden Floating Compass Frame */}
          <div className="relative mb-8 p-1 select-none animate-bounce" style={{ animationDuration: "3s" }}>
            <div
              className="flex items-center justify-center rounded-full"
              style={{
                width: 90,
                height: 90,
                background: "linear-gradient(135deg, #241612 0%, #120a08 100%)",
                border: "4px double #f5c04a",
                boxShadow: "0 0 35px rgba(245, 192, 74, 0.4), inset 0 0 15px rgba(0,0,0,0.85)",
              }}
            >
              {/* Pulsing Ship Icon */}
              <span className="text-4xl animate-pulse">⛵</span>
            </div>
            
            {/* Pulsing compass letters */}
            <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 text-[8px] font-mono text-[#f5c04a] font-bold">N</div>
            <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 text-[8px] font-mono text-[#f5c04a] font-bold">S</div>
            <div className="absolute top-1/2 -right-2 -translate-y-1/2 text-[8px] font-mono text-[#f5c04a] font-bold">L</div>
            <div className="absolute top-1/2 -left-2 -translate-y-1/2 text-[8px] font-mono text-[#f5c04a] font-bold">O</div>
          </div>

          {/* Heading */}
          <div className="text-center max-w-md select-none">
            <h3
              style={{
                fontFamily: '"Press Start 2P", ui-monospace, monospace',
                fontSize: 10,
                color: "#f5c04a",
                textShadow: "2px 2px 0 #000, 0 0 10px rgba(245,192,74,0.45)",
                letterSpacing: 1.2,
                lineHeight: 1.5,
              }}
              className="animate-pulse"
            >
              CORTANDO AS ONDAS...
            </h3>
            
            <p
              style={{
                fontFamily: '"Press Start 2P", ui-monospace, monospace',
                fontSize: 6,
                color: "#9ca3af",
                marginTop: 10,
                letterSpacing: 0.5,
              }}
            >
              Velejando para: {stateRef.current && getIslandDetails(state.sailingTargetIsland || 1, stateRef.current.world.size).name.toUpperCase()}
            </p>
          </div>

          {/* Progress Bar Frame */}
          <div
            className="w-full max-w-xs mt-8 p-1"
            style={{
              background: "#120a08",
              border: "2px solid #6b4a2b",
              borderRadius: 6,
              boxShadow: "0 4px 10px rgba(0,0,0,0.85)",
            }}
          >
            {/* The actual progress fill */}
            <div
              className="h-3 rounded transition-all duration-100 ease-out flex items-center justify-end pr-1.5 overflow-hidden"
              style={{
                width: `${state.sailingLoadingProgress || 0}%`,
                background: "linear-gradient(90deg, #2563eb 0%, #60a5fa 50%, #38bdf8 100%)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.25), 0 0 10px rgba(56,189,248,0.6)",
              }}
            >
              {/* Percentage label */}
              <span className="text-[7px] text-white font-bold select-none font-mono">
                {Math.round(state.sailingLoadingProgress || 0)}%
              </span>
            </div>
          </div>

          {/* Beautiful Tips Box */}
          <div
            className="mt-10 w-full max-w-md p-4 text-center"
            style={{
              background: "linear-gradient(180deg, #241612 0%, #120a08 100%)",
              border: "1.5px dashed #f5c04a",
              borderRadius: 8,
              boxShadow: "inset 0 0 10px rgba(0,0,0,0.65), 0 4px 12px rgba(0,0,0,0.6)",
            }}
          >
            <span
              style={{
                fontFamily: '"Press Start 2P", ui-monospace, monospace',
                fontSize: 6.5,
                color: "#f5c04a",
                textShadow: "1px 1px 0 #000",
                display: "block",
                marginBottom: 8,
                letterSpacing: 0.8,
              }}
            >
              💡 CONSELHO DE MARUJO
            </span>
            <p
              className="text-[#e8d5a8] leading-relaxed select-text"
              style={{
                fontSize: 10,
                fontFamily: "monospace",
                lineHeight: 1.45,
              }}
            >
              "{state.sailingLoadingTip}"
            </p>
          </div>
        </div>
      )}
    </>
  );
}

// re-export types to silence unused import warnings in prod bundles
export type { GameState };
// suppress unused import lint
void PROFESSION_LIST;

// --------------------- Extras: Talents + Boss Rush ---------------------

function ExtrasOverlay({
  stateRef,
  showTalents,
  setShowTalents,
}: {
  stateRef: React.MutableRefObject<GameState | null>;
  showTalents: boolean;
  setShowTalents: (v: boolean | ((v: boolean) => boolean)) => void;
}) {
  const [activeBuildSlot, setActiveBuildSlot] = useState<number>(1);
  const [localBuilds, setLocalBuilds] = useState<Record<number, any>>({});
  const [, forceHudTick] = useState(0);

  useEffect(() => {
    if (showTalents && stateRef.current) {
      const cls = stateRef.current.player.cls;
      const key = `rucoy_builds_${cls}`;
      try {
        const val = localStorage.getItem(key);
        if (val) {
          setLocalBuilds(JSON.parse(val));
        } else {
          setLocalBuilds({});
        }
      } catch {
        setLocalBuilds({});
      }
    }
  }, [showTalents, stateRef]);

  // Re-render on tick — parent already forces a tick every 300ms.
  const g = stateRef.current;
  if (!g) return null;

  const p = g.player;
  const inArena = g.activeArena;
  const inCity = !g.activeCaveBiome && g.activeGrandFloor === 0 && !inArena;
  const tree = CLASS_TALENTS[p.cls];

  return (
    <>
      {/* Stack extras buttons on the LEFT side, below the game HUD panel */}
      <div className="fixed z-20 flex flex-col gap-2" style={{ top: 220, left: 8 }}>
        {!showTalents && (
          <button
            onClick={() => setShowTalents(true)}
            className="text-[11px] font-mono font-bold tracking-widest px-3 py-1.5 border border-amber-500/60 bg-black/80 text-amber-200 hover:bg-amber-900/40 text-left"
            title="Árvore de Talentos (T)"
          >
            [T] TALENTOS
            {p.talentPoints > 0 && (
              <span className="ml-2 inline-block bg-amber-500 text-black text-[10px] px-1.5 py-[1px] rounded">
                +{p.talentPoints}
              </span>
            )}
          </button>
        )}
        <button
          onClick={() => {
            const g = stateRef.current;
            if (g) g.panel = g.panel === "bestiario" ? "none" : "bestiario";
          }}
          className="text-[11px] font-mono font-bold tracking-widest px-3 py-1.5 border border-cyan-600/60 bg-black/80 text-cyan-200 hover:bg-cyan-900/30 text-left"
          title="Bestiário — enciclopédia de inimigos (G)"
        >
          [G] BESTIÁRIO
        </button>
        {inCity && (
          <button
            onClick={() => stateRef.current && enterBossRush(stateRef.current)}
            className="text-[11px] font-mono font-bold tracking-widest px-3 py-1.5 border border-red-500/70 bg-black/80 text-red-200 hover:bg-red-900/50 text-left"
            title="Arena da Sobrevivência (Boss Rush)"
          >
            ⚔ ARENA
            <div className="text-[9px] tracking-normal text-red-300/80 mt-0.5 font-normal">
              recorde: onda {g.arenaBest}
            </div>
          </button>
        )}
      </div>

      {/* Boss Rush HUD (100x mais refinado) — visible only inside the arena */}
      {inArena && (
        <div
          className="fixed z-20 pointer-events-none text-center flex flex-col items-center gap-2"
          style={{ top: 12, left: "50%", transform: "translateX(-50%)" }}
        >
          <div
            className="inline-block px-5 py-3 border-2 border-red-600 bg-neutral-950/95 text-red-200 font-mono rounded"
            style={{ 
              boxShadow: "0 0 30px rgba(220,38,38,0.4), inset 0 0 10px rgba(0,0,0,0.8)",
              minWidth: "260px"
            }}
          >
            <div className="text-[10px] tracking-[0.5em] text-red-400 font-black">
              ⚔️ COLISEU DA SOBREVIVÊNCIA ⚔️
            </div>
            
            <div className="text-3xl font-black text-amber-400 mt-1 tracking-widest drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
              ONDA {g.arenaWave || 0}
            </div>

            {/* Barra de Progresso de Sobreviventes */}
            {g.arenaWaveActive && g.enemies.length > 0 && (
              <div className="mt-2">
                <div className="flex justify-between text-[8px] text-zinc-400 mb-0.5 font-bold tracking-wider">
                  <span>GLADIADORES RESTANTES</span>
                  <span className="text-red-400 font-black">{g.enemies.length}</span>
                </div>
                <div className="w-full h-1.5 bg-neutral-900 border border-neutral-800 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-red-600 transition-all duration-300"
                    style={{ width: `${Math.min(100, (g.enemies.length / 14) * 100)}%`, boxShadow: "0 0 8px #ef4444" }}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-between items-center text-[8px] tracking-widest text-zinc-400 mt-2 border-t border-neutral-800 pt-1.5 font-bold">
              <span>RECORDE: ONDA {g.arenaBest}</span>
              <span className="text-zinc-500">·</span>
              <span>ESTADO: {g.arenaWaveActive ? "COMBATE" : "PREPARAÇÃO"}</span>
            </div>

            {!g.arenaWaveActive && g.arenaWave > 0 && (
              <div className="text-[9px] tracking-widest text-emerald-400 font-bold mt-1.5 animate-pulse">
                PRÓXIMA ONDA EM {Math.max(0, g.arenaNextWaveIn).toFixed(1)}s
              </div>
            )}
          </div>

          {/* BADGE DO MODIFICADOR ATIVO */}
          {g.arenaModifier && g.arenaWaveActive && (
            <div 
              className="px-4 py-2 border-2 bg-black/95 rounded shadow-lg pointer-events-auto flex flex-col items-center gap-0.5 animate-fade-in"
              style={{ 
                borderColor: g.arenaModifierColor || "#e4e4e7",
                boxShadow: `0 0 16px ${(g.arenaModifierColor || "#e4e4e7")}44`
              }}
            >
              <span 
                className="text-[11px] font-black tracking-widest"
                style={{ color: g.arenaModifierColor }}
              >
                ◈ EFEITO: {g.arenaModifier} ◈
              </span>
              <span className="text-[8px] text-zinc-300 font-mono text-center max-w-[280px] leading-relaxed">
                {g.arenaModifierDesc}
              </span>
            </div>
          )}

          <div className="mt-1 pointer-events-auto">
            <button
              onClick={() => stateRef.current && exitBossRush(stateRef.current)}
              className="text-[9px] font-mono font-bold tracking-wider px-3 py-1 border border-amber-600/60 bg-black/80 text-amber-200 hover:bg-amber-900/40 rounded transition-transform active:scale-95 cursor-pointer"
            >
              🚪 RETIRAR-SE DA ARENA
            </button>
          </div>
        </div>
      )}

      {/* Talent panel modal (100x mais refinado - Árvore Visual Sombria) */}
      {showTalents && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/85 backdrop-blur-md"
          onClick={() => setShowTalents(false)}
        >
          <div
            className="relative max-w-6xl w-[min(95vw,1180px)] bg-neutral-950 border-2 border-amber-600/60 p-6 font-mono text-amber-100 rounded-lg flex flex-col lg:flex-row gap-5 max-h-[92vh] overflow-hidden"
            style={{ 
              boxShadow: "0 0 50px rgba(180,83,9,0.35), inset 0 0 20px rgba(0,0,0,0.9)",
              backgroundImage: "radial-gradient(circle at center, #1c0f05 0%, #0a0502 100%)"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* CORPO DA ÁRVORE ESQUERDA (ÁREA VISUAL) */}
            <div className="flex-1 flex flex-col min-h-[460px] md:min-h-[540px] relative overflow-hidden bg-black/60 border border-amber-900/30 rounded p-4 select-none">
              
              {/* CABEÇALHO DA ÁRVORE */}
              <div className="flex justify-between items-start mb-2 z-10">
                <div>
                  <div className="text-[10px] tracking-[0.4em] text-amber-400/80 font-bold">
                    HERANÇA DE PODER
                  </div>
                  <div className="text-lg font-bold tracking-widest text-white">
                    {p.cls.toUpperCase()} — Nível {p.level}
                  </div>
                </div>
                <div className="text-right bg-amber-950/40 border border-amber-500/20 px-3 py-1 rounded">
                  <div className="text-[9px] tracking-widest text-amber-400/70 font-semibold">
                    PONTOS ATIVOS
                  </div>
                  <div className="text-2xl font-bold text-amber-300">{p.talentPoints}</div>
                </div>
              </div>

              {/* RENDERIZADOR DA ÁRVORE DE TALENTOS VISUAL EM SVG */}
              <div className="flex-1 relative min-h-[380px] w-full flex items-center justify-center">
                
                {/* SVG PARA LINHAS DE CONEXÃO / GALHOS DA ÁRVORE */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
                  <defs>
                    <linearGradient id="trunkGrad" x1="0%" y1="100%" x2="0%" y2="0%">
                      <stop offset="0%" stopColor="#1e0f08" stopOpacity="0.8" />
                      <stop offset="50%" stopColor="#45220f" stopOpacity="0.9" />
                      <stop offset="100%" stopColor="#7c3f12" stopOpacity="0.7" />
                    </linearGradient>
                    <filter id="glow">
                      <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                      <feMerge>
                        <feMergeNode in="coloredBlur"/>
                        <feMergeNode in="SourceGraphic"/>
                      </feMerge>
                    </filter>
                  </defs>

                  {/* 1. Raízes da Árvore no Fundo */}
                  <path d="M 50% 100% C 45% 95%, 40% 95%, 35% 100% M 50% 100% C 50% 94%, 48% 92%, 45% 96% M 50% 100% C 55% 95%, 60% 95%, 65% 100%" stroke="#45220f" strokeWidth="4" fill="none" opacity="0.6"/>

                  {/* 2. Tronco Central Principal */}
                  <line x1="50%" y1="100%" x2="50%" y2="80%" stroke="url(#trunkGrad)" strokeWidth="12" strokeLinecap="round" />
                  <line x1="50%" y1="80%" x2="50%" y2="50%" stroke="url(#trunkGrad)" strokeWidth="8" strokeLinecap="round" />

                  {/* 3. Conexões dos Galhos (Esquerda vs Direita) */}
                  {/* Esquerda: offBranch (#ff6040) */}
                  {tree.branches[0].nodes[0] && (
                    <path d="M 50% 80% Q 30% 75%, 25% 72%" stroke={(p.talents?.[tree.branches[0].nodes[0].id] ?? 0) > 0 ? "#ff6040" : "#4b2210"} strokeWidth="3" fill="none" filter={(p.talents?.[tree.branches[0].nodes[0].id] ?? 0) > 0 ? "url(#glow)" : ""} />
                  )}
                  {tree.branches[0].nodes[0] && tree.branches[0].nodes[1] && (
                    <path d="M 25% 72% C 25% 62%, 25% 58%, 25% 52%" stroke={(p.talents?.[tree.branches[0].nodes[1].id] ?? 0) > 0 ? "#ff6040" : "#2a221a"} strokeWidth="2.5" fill="none" filter={(p.talents?.[tree.branches[0].nodes[1].id] ?? 0) > 0 ? "url(#glow)" : ""} />
                  )}
                  {tree.branches[0].nodes[1] && tree.branches[0].nodes[2] && (
                    <path d="M 25% 52% C 25% 42%, 25% 38%, 25% 32%" stroke={(p.talents?.[tree.branches[0].nodes[2].id] ?? 0) > 0 ? "#ff6040" : "#2a221a"} strokeWidth="2.5" fill="none" filter={(p.talents?.[tree.branches[0].nodes[2].id] ?? 0) > 0 ? "url(#glow)" : ""} />
                  )}
                  {tree.branches[0].nodes[2] && tree.branches[0].nodes[3] && (
                    <path d="M 25% 32% C 25% 22%, 35% 18%, 38% 12%" stroke={(p.talents?.[tree.branches[0].nodes[3].id] ?? 0) > 0 ? "#ff6040" : "#2a221a"} strokeWidth="2.5" strokeDasharray="3,3" fill="none" filter={(p.talents?.[tree.branches[0].nodes[3].id] ?? 0) > 0 ? "url(#glow)" : ""} />
                  )}

                  {/* Direita: utilBranch (#38bdf8) */}
                  {tree.branches[1].nodes[0] && (
                    <path d="M 50% 80% Q 70% 75%, 75% 72%" stroke={(p.talents?.[tree.branches[1].nodes[0].id] ?? 0) > 0 ? "#38bdf8" : "#1a3a4b"} strokeWidth="3" fill="none" filter={(p.talents?.[tree.branches[1].nodes[0].id] ?? 0) > 0 ? "url(#glow)" : ""} />
                  )}
                  {tree.branches[1].nodes[0] && tree.branches[1].nodes[1] && (
                    <path d="M 75% 72% C 75% 62%, 75% 58%, 75% 52%" stroke={(p.talents?.[tree.branches[1].nodes[1].id] ?? 0) > 0 ? "#38bdf8" : "#2a221a"} strokeWidth="2.5" fill="none" filter={(p.talents?.[tree.branches[1].nodes[1].id] ?? 0) > 0 ? "url(#glow)" : ""} />
                  )}
                  {tree.branches[1].nodes[1] && tree.branches[1].nodes[2] && (
                    <path d="M 75% 52% C 75% 42%, 75% 38%, 75% 32%" stroke={(p.talents?.[tree.branches[1].nodes[2].id] ?? 0) > 0 ? "#38bdf8" : "#2a221a"} strokeWidth="2.5" fill="none" filter={(p.talents?.[tree.branches[1].nodes[2].id] ?? 0) > 0 ? "url(#glow)" : ""} />
                  )}
                  {tree.branches[1].nodes[2] && tree.branches[1].nodes[3] && (
                    <path d="M 75% 32% C 75% 22%, 65% 18%, 62% 12%" stroke={(p.talents?.[tree.branches[1].nodes[3].id] ?? 0) > 0 ? "#38bdf8" : "#2a221a"} strokeWidth="2.5" strokeDasharray="3,3" fill="none" filter={(p.talents?.[tree.branches[1].nodes[3].id] ?? 0) > 0 ? "url(#glow)" : ""} />
                  )}
                </svg>

                {/* NOMES DAS RAMIFICAÇÕES */}
                <div className="absolute left-[12%] bottom-[25%] text-[9px] font-bold text-amber-500/70 uppercase select-none tracking-widest text-center">
                  🍂 {tree.branches[0].name}<br/>(ATAQUE)
                </div>
                <div className="absolute right-[12%] bottom-[25%] text-[9px] font-bold text-sky-400/70 uppercase select-none tracking-widest text-center">
                  🛡️ {tree.branches[1].name}<br/>(UTILIDADE)
                </div>

                {/* 4. RENDERIZANDO OS BOTÕES DE NODE FISICAMENTE COMO FRUTOS OU FOLHAS DA ÁRVORE */}
                <div className="absolute inset-0 z-10">
                  {/* RAMO ESQUERDO */}
                  {tree.branches[0].nodes.map((n, idx) => {
                    const rank = p.talents?.[n.id] ?? 0;
                    const locked = !nodePrereqMet(p.cls, n.id, p.talents || {});
                    const maxed = rank >= n.maxRank;
                    const canAlloc = p.talentPoints > 0 && !locked && !maxed;

                    // Mapeamento de posições verticais (idx 0..3)
                    const leftCoords = [
                      { left: "25%", top: "72%" },
                      { left: "25%", top: "52%" },
                      { left: "25%", top: "32%" },
                      { left: "38%", top: "12%" }, // Capstone convergente
                    ];
                    const pos = leftCoords[idx];

                    return (
                      <div
                        key={n.id}
                        className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                        style={{ left: pos.left, top: pos.top }}
                      >
                        <button
                          disabled={!canAlloc}
                          onClick={() => {
                            if (stateRef.current && allocTalent(stateRef.current, n.id)) {
                              if (stateRef.current) save(stateRef.current);
                            }
                          }}
                          className={`w-12 h-12 rounded-full border-2 font-bold flex flex-col items-center justify-center transition-all ${
                            maxed
                              ? "border-emerald-400 bg-emerald-950 text-emerald-200 shadow-md shadow-emerald-500/30"
                              : canAlloc
                                ? "border-amber-400 bg-amber-950/80 text-amber-100 hover:scale-110 cursor-pointer shadow-lg shadow-amber-500/40"
                                : locked
                                  ? "border-neutral-800 bg-neutral-900/90 text-neutral-600 cursor-not-allowed opacity-50"
                                  : "border-amber-900/60 bg-amber-950/20 text-amber-600/70 hover:scale-105 cursor-pointer"
                          }`}
                          style={{
                            boxShadow: canAlloc ? "0 0 14px #ff6040" : (rank > 0 ? "0 0 8px #ff604088" : "")
                          }}
                        >
                          <span className="text-sm font-black mt-0.5">{rank}</span>
                          <span className="text-[7px] font-normal opacity-60">/{n.maxRank}</span>
                        </button>
                        <div className="text-[8px] max-w-[85px] text-center mt-1 text-amber-200/90 font-bold truncate">
                          {n.name}
                        </div>
                      </div>
                    );
                  })}

                  {/* RAMO DIREITO */}
                  {tree.branches[1].nodes.map((n, idx) => {
                    const rank = p.talents?.[n.id] ?? 0;
                    const locked = !nodePrereqMet(p.cls, n.id, p.talents || {});
                    const maxed = rank >= n.maxRank;
                    const canAlloc = p.talentPoints > 0 && !locked && !maxed;

                    const rightCoords = [
                      { left: "75%", top: "72%" },
                      { left: "75%", top: "52%" },
                      { left: "75%", top: "32%" },
                      { left: "62%", top: "12%" }, // Capstone convergente direito
                    ];
                    const pos = rightCoords[idx];

                    return (
                      <div
                        key={n.id}
                        className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                        style={{ left: pos.left, top: pos.top }}
                      >
                        <button
                          disabled={!canAlloc}
                          onClick={() => {
                            if (stateRef.current && allocTalent(stateRef.current, n.id)) {
                              if (stateRef.current) save(stateRef.current);
                            }
                          }}
                          className={`w-12 h-12 rounded-full border-2 font-bold flex flex-col items-center justify-center transition-all ${
                            maxed
                              ? "border-emerald-400 bg-emerald-950 text-emerald-200 shadow-md shadow-emerald-500/30"
                              : canAlloc
                                ? "border-sky-400 bg-sky-950/80 text-sky-100 hover:scale-110 cursor-pointer shadow-lg shadow-sky-500/40"
                                : locked
                                  ? "border-neutral-800 bg-neutral-900/90 text-neutral-600 cursor-not-allowed opacity-50"
                                  : "border-sky-950/60 bg-sky-950/20 text-sky-600/70 hover:scale-105 cursor-pointer"
                          }`}
                          style={{
                            boxShadow: canAlloc ? "0 0 14px #38bdf8" : (rank > 0 ? "0 0 8px #38bdf888" : "")
                          }}
                        >
                          <span className="text-sm font-black mt-0.5">{rank}</span>
                          <span className="text-[7px] font-normal opacity-60">/{n.maxRank}</span>
                        </button>
                        <div className="text-[8px] max-w-[85px] text-center mt-1 text-sky-200/90 font-bold truncate">
                          {n.name}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* RAÍZ DA ESSÊNCIA (PAINEL DE ATRIBUTOS BASE NA BASE DA ÁRVORE) */}
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 bg-neutral-900/95 border border-amber-800/40 px-3 py-1.5 rounded flex gap-4 text-[9px] text-center shadow-lg">
                  <div>
                    <div className="text-red-400 font-bold">❤️ HP BASE</div>
                    <div className="text-white font-mono">{p.maxHp}</div>
                  </div>
                  <div className="border-r border-amber-900/30"></div>
                  <div>
                    <div className="text-blue-400 font-bold">✨ MP BASE</div>
                    <div className="text-white font-mono">{p.maxMp}</div>
                  </div>
                  <div className="border-r border-amber-900/30"></div>
                  <div>
                    <div className="text-amber-400 font-bold">⚔️ ATK</div>
                    <div className="text-white font-mono">+{p.atk()}</div>
                  </div>
                </div>

              </div>
            </div>

            {/* PAINEL DIREITO: LIVRO DETALHADO DO TALENTO E REQUISITOS (NOVO) */}
            <div className="w-full lg:w-[270px] bg-neutral-900/95 border border-amber-700/40 p-4 rounded flex flex-col justify-between max-h-[540px] overflow-auto">
              <div>
                <div className="text-[10px] tracking-[0.2em] text-amber-500/80 font-bold border-b border-amber-700/30 pb-1 mb-3 text-center">
                  🔍 CODEX DO DESTINO
                </div>

                {/* EXIBIÇÃO DE DETALHES DE UM TALENTO */}
                <div className="flex flex-col gap-3">
                  <div className="text-xs text-amber-200/60 text-center italic">
                    Escolha um fruto ativo acima para investir seus pontos.
                  </div>

                  {/* LISTA RÁPIDA DE TALENTOS COMPACTA PARA SELEÇÃO / INSPEÇÃO */}
                  <div className="flex flex-col gap-2 mt-2">
                    {tree.branches.flatMap(b => b.nodes).map(n => {
                      const rank = p.talents?.[n.id] ?? 0;
                      const locked = !nodePrereqMet(p.cls, n.id, p.talents || {});
                      return (
                        <div 
                          key={n.id}
                          className={`p-2 border border-amber-900/20 rounded ${locked ? "bg-black/25 opacity-45" : "bg-black/50 hover:border-amber-500/50 transition-colors"}`}
                        >
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-amber-200">{n.name}</span>
                            <span className="text-[10px] font-bold text-amber-400">{rank}/{n.maxRank}</span>
                          </div>
                          <p className="text-[10px] text-amber-100/70 mt-1 leading-snug">{n.desc}</p>
                          {n.requires && (
                            <span className="text-[8px] text-amber-400/50 block mt-1">
                              Requer: {tree.branches.flatMap(b => b.nodes).find(x => x.id === n.requires)?.name} (Nvl 1)
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* BOTÕES DE SUPORTE E RESET */}
              <div className="mt-4 pt-3 border-t border-amber-700/30 flex flex-col gap-2">
                <button
                  onClick={() => {
                    if (!stateRef.current) return;
                    if (
                      confirm("Redistribuir todos os talentos? Você receberá seus pontos de volta.")
                    ) {
                      respecTalents(stateRef.current);
                      if (stateRef.current) save(stateRef.current);
                    }
                  }}
                  className="w-full text-[10px] py-2 border border-red-600/50 bg-red-950/30 text-red-200 hover:bg-red-900/60 tracking-widest text-center font-bold"
                >
                  🔄 REINICIAR ARVORE (RESPEC)
                </button>
                <button
                  onClick={() => setShowTalents(false)}
                  className="w-full text-[10px] py-2 border border-amber-600/50 bg-amber-950/60 text-amber-200 hover:bg-amber-800/60 tracking-widest text-center font-bold"
                >
                  FECHAR CODEX
                </button>
              </div>
            </div>

            {/* PAINEL DE ESPECIALIZAÇÕES E BUILDS (10x COMPLEXIDADE) */}
            <div className="w-full lg:w-[320px] bg-neutral-900/95 border border-amber-700/40 p-4 rounded flex flex-col justify-between max-h-[540px] overflow-auto">
              <div className="flex flex-col gap-3.5">
                <div className="text-[10px] tracking-[0.2em] text-amber-500/80 font-bold border-b border-amber-700/30 pb-1 mb-2 text-center uppercase">
                  ⚙️ ESPECIALIZAÇÃO & BUILDS
                </div>

                {/* Seletor de Subclasse */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[8px] text-amber-400 font-bold uppercase tracking-wider">
                    Especialização Ativa:
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {(p.cls === "melee"
                      ? ["Carrasco Sangrento", "Muralha de Ferro", "Mestre do Punho"]
                      : p.cls === "magic"
                        ? ["Mago do Caos", "Guardião da Luz", "Teclador Temporal"]
                        : ["Franco-Atirador", "Estrategista Elemental", "Pistoleiro Errante"]
                    ).map((sub) => {
                      const isActive = p.subClass === sub;
                      return (
                        <button
                          key={sub}
                          onClick={() => {
                            if (!stateRef.current) return;
                            stateRef.current.player.subClass = sub;
                            // Recompute immediately
                            import("@/game/game").then(m => {
                              m.recomputeTalentBonuses(stateRef.current!);
                              m.recalculateStats(stateRef.current!);
                              if (stateRef.current) save(stateRef.current);
                              forceHudTick((n) => (n + 1) & 0xffff);
                            });
                          }}
                          className={`text-[8px] py-1.5 px-0.5 border font-bold rounded transition-colors ${
                            isActive
                              ? "bg-amber-500 text-black border-amber-400"
                              : "bg-black/40 text-amber-400/70 border-amber-900/40 hover:bg-black/60 hover:text-amber-300"
                          }`}
                        >
                          {sub.split(" ")[0]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Vantagens / Perks da Especialização Ativa */}
                <div className="bg-[#241612]/70 border border-[#4a3319] rounded p-2.5 flex flex-col gap-1.5">
                  <div className="text-[7.5px] text-amber-200 font-bold uppercase tracking-widest border-b border-[#4a3319] pb-0.5">
                    ✨ ATRIBUTOS DA ESPECIALIZAÇÃO
                  </div>
                  {p.subClass ? (
                    <div className="flex flex-col gap-1">
                      {[
                        p.subClass === "Carrasco Sangrento" && { t: "Ira Ativa", d: "+30% de dano físico global." },
                        p.subClass === "Carrasco Sangrento" && { t: "Golpe Sifão", d: "Regenera 5% do dano físico como HP." },
                        p.subClass === "Carrasco Sangrento" && { t: "Execução Brutal", d: "+25% dano em alvos com <30% HP." },
                        
                        p.subClass === "Muralha de Ferro" && { t: "Casca de Aço", d: "+30% de defesa global." },
                        p.subClass === "Muralha de Ferro" && { t: "Retaliação", d: "Retorna 15% do dano recebido." },
                        p.subClass === "Muralha de Ferro" && { t: "Muralha Móvel", d: "+10% de resistência a lentidão." },
                        
                        p.subClass === "Mestre do Punho" && { t: "Foco de Ki", d: "+15% chance crítica de ataque." },
                        p.subClass === "Mestre do Punho" && { t: "Impacto Rápido", d: "Ataques têm 10% chance de atordoar por 1s." },
                        p.subClass === "Mestre do Punho" && { t: "Vigor Marcial", d: "+15% velocidade de movimento." },
                        
                        p.subClass === "Mago do Caos" && { t: "Erupção Caótica", d: "+30% dano mágico global." },
                        p.subClass === "Mago do Caos" && { t: "Queima de Mana", d: "Habilidades queimam 5% do MP inimigo." },
                        p.subClass === "Mago do Caos" && { t: "Instabilidade", d: "10% chance de resetar cooldowns." },
                        
                        p.subClass === "Guardião da Luz" && { t: "Aura Protetora", d: "+30% defesa mágica global." },
                        p.subClass === "Guardião da Luz" && { t: "Cura Ampliada", d: "+25% de eficácia em curas." },
                        p.subClass === "Guardião da Luz" && { t: "Retribuição", d: "Cura aliada gera 50% como dano em área." },
                        
                        p.subClass === "Teclador Temporal" && { t: "Dobra do Tempo", d: "-20% cooldowns de habilidades." },
                        p.subClass === "Teclador Temporal" && { t: "Aceleração", d: "+20% velocidade de movimento." },
                        p.subClass === "Teclador Temporal" && { t: "Distorção", d: "Ataques deixam inimigos 30% lentos por 2s." },
                        
                        p.subClass === "Franco-Atirador" && { t: "Foco Extremo", d: "+30% dano à distância global." },
                        p.subClass === "Franco-Atirador" && { t: "Morte Silenciosa", d: "+15% chance crítica de disparo." },
                        p.subClass === "Franco-Atirador" && { t: "Ponto Fraco", d: "Ignora 20% da armadura do alvo." },
                        
                        p.subClass === "Estrategista Elemental" && { t: "Setas Infundidas", d: "+15% dano elemental." },
                        p.subClass === "Estrategista Elemental" && { t: "Flecha Gélida", d: "Ataques têm 15% chance de congelar." },
                        p.subClass === "Estrategista Elemental" && { t: "Incinerar", d: "Críticos aplicam queimadura de 3s." },
                        
                        p.subClass === "Pistoleiro Errante" && { t: "Gatilho Veloz", d: "+20% velocidade de ataque." },
                        p.subClass === "Pistoleiro Errante" && { t: "Reflexos", d: "+15% de chance de esquiva." },
                        p.subClass === "Pistoleiro Errante" && { t: "Regeneração", d: "+25% regeneração de MP passiva." }
                      ]
                        .filter(Boolean)
                        .map((pk: any, idx) => (
                          <div key={idx} className="flex flex-col border-b border-amber-900/10 pb-1 last:border-0">
                            <span className="text-[8px] font-bold text-amber-400">⚡ {pk.t}</span>
                            <p className="text-[7.5px] text-neutral-300 leading-snug">{pk.d}</p>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <span className="text-[7.5px] text-neutral-500 italic">Especialização não escolhida.</span>
                  )}
                </div>

                {/* Slots de Build */}
                <div className="flex flex-col gap-1.5 border-t border-amber-900/20 pt-2.5">
                  <span className="text-[8px] text-amber-400 font-bold uppercase tracking-wider">
                    Builds Salvas (Slots):
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {[1, 2, 3].map((slot) => {
                      const isActive = activeBuildSlot === slot;
                      const hasData = !!localBuilds[slot];
                      return (
                        <button
                          key={slot}
                          onClick={() => setActiveBuildSlot(slot)}
                          className={`text-[8.5px] py-1.5 border font-bold rounded transition-all ${
                            isActive
                              ? "bg-amber-600 border-amber-400 text-white shadow-sm"
                              : "bg-black/50 border-amber-900/30 text-amber-400/50 hover:bg-black/70"
                          }`}
                        >
                          Slot {slot}
                          <span className={`block text-[6px] font-normal ${hasData ? "text-green-400" : "text-neutral-500"}`}>
                            {hasData ? "SALVO" : "VAZIO"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Detalhes da Build selecionada */}
                <div className="bg-[#241612]/40 border border-[#4a3319] rounded p-2 text-[7.5px] flex flex-col gap-1 font-mono">
                  <div className="font-bold text-amber-400 uppercase tracking-widest border-b border-[#4a3319]/50 pb-0.5">
                    Detalhes da Build {activeBuildSlot}
                  </div>
                  {localBuilds[activeBuildSlot] ? (
                    <div className="flex flex-col gap-0.5 text-neutral-300 font-mono">
                      <div>Classe: <span className="text-amber-200">{localBuilds[activeBuildSlot].subClass}</span></div>
                      <div>Atributos: <span className="text-amber-200">
                        STR:{localBuilds[activeBuildSlot].attr?.str} AGI:{localBuilds[activeBuildSlot].attr?.agi} INT:{localBuilds[activeBuildSlot].attr?.int} VIT:{localBuilds[activeBuildSlot].attr?.vit}
                      </span></div>
                      <div>Pontos de Atributos: <span className="text-amber-200">{localBuilds[activeBuildSlot].attrPoints}</span></div>
                      <div>Pontos de Talentos: <span className="text-amber-200">{localBuilds[activeBuildSlot].talentPoints}</span></div>
                    </div>
                  ) : (
                    <span className="text-neutral-500 italic">Slot vazio. Use o botão abaixo para salvar sua build atual aqui.</span>
                  )}
                </div>

              </div>

              {/* Botões de Ação para Builds */}
              <div className="mt-3 pt-3 border-t border-amber-700/30 flex flex-col gap-1.5 font-mono">
                <button
                  onClick={() => {
                    if (!stateRef.current) return;
                    const game = stateRef.current;
                    const playerObj = game.player;
                    const newBuildObj = {
                      subClass: playerObj.subClass || "Nenhum",
                      attr: { ...playerObj.attr },
                      attrPoints: playerObj.attrPoints,
                      talents: { ...playerObj.talents },
                      talentPoints: playerObj.talentPoints,
                    };
                    const updated = { ...localBuilds, [activeBuildSlot]: newBuildObj };
                    setLocalBuilds(updated);
                    localStorage.setItem(`rucoy_builds_${p.cls}`, JSON.stringify(updated));
                    logMsg(game, `💾 Build salva no Slot ${activeBuildSlot}!`, "#ffd43b");
                    forceHudTick((n) => (n + 1) & 0xffff);
                  }}
                  className="w-full text-[8.5px] py-1.5 border border-emerald-600/50 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/60 font-bold tracking-wider cursor-pointer"
                >
                  💾 SALVAR BUILD ATUAL
                </button>
                <button
                  disabled={!localBuilds[activeBuildSlot]}
                  onClick={() => {
                    if (!stateRef.current || !localBuilds[activeBuildSlot]) return;
                    const saved = localBuilds[activeBuildSlot];
                    applyBuild(stateRef.current, saved);
                    if (stateRef.current) save(stateRef.current);
                    forceHudTick((n) => (n + 1) & 0xffff);
                  }}
                  className={`w-full text-[8.5px] py-1.5 border font-bold tracking-wider transition-colors ${
                    localBuilds[activeBuildSlot]
                      ? "border-blue-600/50 bg-blue-950/40 text-blue-300 hover:bg-blue-900/60 cursor-pointer"
                      : "border-neutral-800 bg-neutral-900/30 text-neutral-600 cursor-not-allowed opacity-50"
                  }`}
                >
                  🔮 CARREGAR BUILD {activeBuildSlot}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}
    </>
  );
}
