import * as React from "react";
import { useOverlayState, setOverlayState } from "@/rucoy/store";
import { useHostedGame } from "@/game/host";
import { PixelPanel, PixelTitle, PixelButton, PIXEL_FONT } from "./ui/pixel";
import { Check, Star, Trophy, Gift, Sparkles, Lock } from "lucide-react";
import { logMsg } from "@/game/game";

interface Reward {
  day: number;
  label: string;
  icon: string;
  description: string;
  action: (g: any, setOverlay: any) => void;
}

const REWARDS: Reward[] = [
  {
    day: 1,
    label: "1.500 Gold",
    icon: "💰",
    description: "Moedas de ouro para itens e forja.",
    action: (g) => {
      g.player.gold += 1500;
    },
  },
  {
    day: 2,
    label: "5 Gemas",
    icon: "💎",
    description: "Usadas na loja premium.",
    action: (g, setOverlay) => {
      setOverlay((s: any) => ({ ...s, gems: (s.gems || 0) + 5 }));
    },
  },
  {
    day: 3,
    label: "2 Orbes Raros",
    icon: "🔮",
    description: "Aumente o poder dos seus equipamentos.",
    action: (g) => {
      if (!g.player.orbs) g.player.orbs = { comum: 0, raro: 0, epico: 0, mitico: 0, lendario: 0, divino: 0 };
      g.player.orbs.raro = (g.player.orbs.raro || 0) + 2;
    },
  },
  {
    day: 4,
    label: "3.000 Gold",
    icon: "💰",
    description: "Fortuna em moedas.",
    action: (g) => {
      g.player.gold += 3000;
    },
  },
  {
    day: 5,
    label: "1 Orbe Épico",
    icon: "🟣",
    description: "Poderosa essência de aprimoramento.",
    action: (g) => {
      if (!g.player.orbs) g.player.orbs = { comum: 0, raro: 0, epico: 0, mitico: 0, lendario: 0, divino: 0 };
      g.player.orbs.epico = (g.player.orbs.epico || 0) + 1;
    },
  },
  {
    day: 6,
    label: "15 Gemas",
    icon: "💎",
    description: "Uma grande sacola de gemas mágicas.",
    action: (g, setOverlay) => {
      setOverlay((s: any) => ({ ...s, gems: (s.gems || 0) + 15 }));
    },
  },
  {
    day: 7,
    label: "Super Prêmio",
    icon: "👑",
    description: "1 Orbe Lendário 🟡 + 10.000 Gold 💰!",
    action: (g, setOverlay) => {
      g.player.gold += 10000;
      if (!g.player.orbs) g.player.orbs = { comum: 0, raro: 0, epico: 0, mitico: 0, lendario: 0, divino: 0 };
      g.player.orbs.lendario = (g.player.orbs.lendario || 0) + 1;
    },
  },
];

export default function DailyRewardsModal({ onClose }: { onClose: () => void }) {
  const g = useHostedGame();
  const state = useOverlayState();
  const [, forceUpdate] = React.useState({});

  const currentDayIndex = state.claimedRewardDay || 0; // 0 means day 1 is next
  const lastClaimDate = state.lastRewardClaimedDate || "";

  // Check if already claimed today
  const todayStr = new Date().toDateString();
  const isClaimedToday = lastClaimDate === todayStr;

  const activeDay = isClaimedToday ? currentDayIndex : currentDayIndex + 1;

  const handleClaim = () => {
    if (isClaimedToday) return;

    const rewardToClaim = REWARDS[currentDayIndex % 7];
    if (!rewardToClaim) return;

    // Apply reward
    if (g) {
      rewardToClaim.action(g, setOverlayState);
      
      // Spawn particles & log message
      g.floaters.push({
        x: g.player.pos.x,
        y: g.player.pos.y - 40,
        text: `PREMIO DIÁRIO DIA ${rewardToClaim.day}! 🎁`,
        color: "#ffd43b",
        life: 2.2,
        vy: -15,
      });
      logMsg(g, `🎁 Prêmio Diário do Dia ${rewardToClaim.day} resgatado: ${rewardToClaim.label}!`, "#ffd43b");
    }

    // Save state
    setOverlayState((s) => ({
      ...s,
      claimedRewardDay: (s.claimedRewardDay || 0) + 1,
      lastRewardClaimedDate: todayStr,
    }));

    forceUpdate({});
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 animate-in fade-in duration-300"
      style={{
        background: "radial-gradient(circle, rgba(12,6,4,0.75) 0%, rgba(0,0,0,0.92) 100%)",
        backdropFilter: "blur(6px)",
      }}
    >
      <div
        className="w-full max-w-lg flex flex-col overflow-hidden animate-in zoom-in-95 duration-300"
        style={{
          maxHeight: "92vh",
          background: "linear-gradient(180deg, #1f120e 0%, #0d0604 100%)",
          border: "3px solid #ffbe3b",
          borderRadius: 16,
          boxShadow: "0 0 35px rgba(255, 190, 59, 0.4), inset 0 2px 0 rgba(255,255,255,0.1)",
        }}
      >
        {/* Header decoration */}
        <div className="text-center py-4 px-3 border-b-2 border-[#120a08] bg-gradient-to-b from-[#ffbe3b] to-[#c98314] relative">
          <div className="absolute top-1 left-2 animate-pulse">✨</div>
          <div className="absolute top-1 right-2 animate-pulse">✨</div>
          <h2
            style={{
              fontFamily: PIXEL_FONT,
              fontSize: 13,
              color: "#fff",
              textShadow: "2px 2px 0 #3a1a00, -1px -1px 0 #3a1a00, 1px -1px 0 #3a1a00, -1px 1px 0 #3a1a00",
              letterSpacing: 2,
            }}
          >
            PRÊMIO DIÁRIO
          </h2>
          <p className="text-[8px] font-mono text-amber-100 mt-1 uppercase tracking-wider">
            Recompensas Mágicas Acumulativas!
          </p>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4 retro-scrollbar">
          {/* Main Showcase */}
          <div className="flex flex-col items-center justify-center text-center p-4 bg-black/40 rounded-lg border border-amber-500/10 gap-2">
            {!isClaimedToday ? (
              <>
                <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center border border-amber-500/30 shadow-[0_0_15px_rgba(245,192,74,0.15)] animate-bounce">
                  <span className="text-3xl">{REWARDS[currentDayIndex % 7].icon}</span>
                </div>
                <div className="text-[9px] text-amber-400 uppercase tracking-widest font-mono">
                  DIA {REWARDS[currentDayIndex % 7].day} DISPONÍVEL!
                </div>
                <h3 className="text-[12px] font-bold text-white uppercase font-mono tracking-wide">
                  {REWARDS[currentDayIndex % 7].label}
                </h3>
                <p className="text-[8px] text-neutral-400 font-sans max-w-xs leading-relaxed mt-0.5">
                  {REWARDS[currentDayIndex % 7].description}
                </p>
              </>
            ) : (
              <>
                <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center border border-green-500/30">
                  <Check size={32} className="text-green-400" />
                </div>
                <div className="text-[9px] text-green-400 uppercase tracking-widest font-mono">
                  TUDO REIVINDICADO!
                </div>
                <h3 className="text-[11px] font-bold text-neutral-300 uppercase font-mono">
                  Volte amanhã
                </h3>
                <p className="text-[8px] text-neutral-400 font-sans max-w-xs leading-relaxed mt-0.5">
                  Você já resgatou sua recompensa diária de hoje. Próximo prêmio em breve!
                </p>
              </>
            )}
          </div>

          {/* Grid of 7 Days */}
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 mt-2">
            {REWARDS.map((r) => {
              const dayNum = r.day;
              const isClaimed = dayNum <= currentDayIndex;
              const isActive = dayNum === activeDay && !isClaimedToday;
              const isLocked = dayNum > activeDay;

              return (
                <div
                  key={r.day}
                  className="relative flex flex-col items-center justify-between p-1.5 rounded-md border text-center transition-all"
                  style={{
                    height: 72,
                    background: isClaimed
                      ? "rgba(16, 185, 129, 0.05)"
                      : isActive
                        ? "rgba(245, 192, 74, 0.08)"
                        : "rgba(0,0,0,0.3)",
                    borderColor: isClaimed
                      ? "#059669"
                      : isActive
                        ? "#f5c04a"
                        : "#2a1510",
                    boxShadow: isActive ? "0 0 10px rgba(245,192,74,0.15)" : "none",
                  }}
                >
                  <span className="text-[6px] font-mono text-neutral-400 uppercase">DIA {r.day}</span>
                  <span className="text-lg my-1 block select-none">{r.icon}</span>
                  <span
                    className="text-[5px] font-mono font-bold truncate w-full"
                    style={{ color: isClaimed ? "#34d399" : isActive ? "#f5c04a" : "#999" }}
                  >
                    {r.label.split(" ")[0]}
                  </span>

                  {/* Badges / Overlays */}
                  {isClaimed && (
                    <div className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-green-500 rounded-full flex items-center justify-center border border-black shadow">
                      <Check size={8} className="text-white" />
                    </div>
                  )}
                  {isLocked && (
                    <div className="absolute inset-0 bg-black/60 rounded-md flex items-center justify-center">
                      <Lock size={10} className="text-neutral-500" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* CTA / Close */}
        <div className="p-4 border-t border-[#120a08] flex gap-2">
          {!isClaimedToday ? (
            <PixelButton
              onClick={() => {
                handleClaim();
                onClose();
              }}
              variant="gold"
              style={{
                flex: 1,
                padding: "8px 0",
                fontSize: "10px",
                fontFamily: PIXEL_FONT,
              }}
            >
              REIVINDICAR GRÁTIS 🎁
            </PixelButton>
          ) : (
            <PixelButton
              onClick={onClose}
              variant="ghost"
              style={{
                flex: 1,
                padding: "8px 0",
                fontSize: "9px",
                fontFamily: PIXEL_FONT,
              }}
            >
              FECHAR
            </PixelButton>
          )}
        </div>
      </div>
    </div>
  );
}
