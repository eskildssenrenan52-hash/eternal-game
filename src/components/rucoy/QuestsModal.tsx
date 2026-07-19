import * as React from "react";
import { useHostedGame } from "@/game/host";
import { PixelPanel, PixelTitle, PixelButton, PIXEL_FONT } from "./ui/pixel";
import { Check, Star, Trophy } from "lucide-react";
import { logMsg } from "@/game/game";

export default function QuestsModal() {
  const g = useHostedGame();
  const [, forceUpdate] = React.useState({});

  if (!g) {
    return (
      <div className="p-4 text-center text-neutral-400 font-mono text-xs">
        Jogo não carregado.
      </div>
    );
  }

  const quests = g.dailyQuests || [];

  const handleClaim = (questId: string) => {
    const q = quests.find((x) => x.id === questId);
    if (!q || !q.completed || q.claimed) return;

    q.claimed = true;
    g.player.gold += q.rewardGold;
    g.player.gainXp(q.rewardXp, (m, c) => logMsg(g, m, c));

    // Also trigger sound/floaters
    g.floaters.push({
      x: g.player.pos.x,
      y: g.player.pos.y - 45,
      text: `+${q.rewardGold}💰 +${q.rewardXp}⭐`,
      color: "#f5c04a",
      life: 2.0,
      vy: -15,
    });

    logMsg(g, `🎁 Recompensa resgatada: +${q.rewardGold}g, +${q.rewardXp} XP!`, "#4ade80");
    forceUpdate({});
  };

  return (
    <div style={{ fontFamily: PIXEL_FONT, color: "#fff2c8" }} className="flex flex-col gap-4">
      <div className="text-center border-b border-neutral-800 pb-2.5 mb-1">
        <PixelTitle size={10} color="#ffd43b" style={{ textAlign: "center" }}>
          MISSÕES DIÁRIAS
        </PixelTitle>
        <p className="text-[8px] text-neutral-400 font-sans mt-1.5 leading-relaxed">
          Complete objetivos diários para ganhar bônus de Ouro e XP para acelerar sua jornada!
        </p>
      </div>

      {quests.length === 0 ? (
        <div className="p-6 text-center text-neutral-500 text-[9px]">
          Nenhuma missão disponível para hoje.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {quests.map((q) => {
            const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
            return (
              <PixelPanel key={q.id} tone="parchment" padded={true} style={{ border: "1.5px solid #4a3319" }}>
                <div className="flex flex-col gap-2.5">
                  {/* Title & Desc */}
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[9px] font-bold text-amber-200 uppercase tracking-wide leading-normal">
                      {q.description}
                    </span>
                    {q.claimed && (
                      <span className="flex items-center gap-0.5 text-[7px] text-green-400 font-bold bg-green-950/40 px-1 py-0.5 rounded border border-green-900/50">
                        <Check size={8} /> CLAIMED
                      </span>
                    )}
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full">
                    <div className="flex items-center justify-between text-[7px] text-neutral-400 font-mono mb-1">
                      <span>PROGRESSO</span>
                      <span className="text-amber-400">
                        {q.progress} / {q.target} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-black/60 rounded border border-neutral-800 overflow-hidden p-[1px]">
                      <div
                        className="h-full rounded transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          background: q.completed
                            ? "linear-gradient(90deg, #10b981, #34d399)"
                            : "linear-gradient(90deg, #eab308, #facc15)",
                          boxShadow: "0 0 4px rgba(234, 179, 8, 0.4)",
                        }}
                      />
                    </div>
                  </div>

                  {/* Rewards & CTA */}
                  <div className="flex items-center justify-between border-t border-neutral-900/50 pt-2 mt-1.5">
                    <div className="flex items-center gap-2.5">
                      {/* Gold Reward */}
                      <div className="flex items-center gap-1 bg-black/30 px-1.5 py-0.5 rounded border border-neutral-900">
                        <span className="text-[7px] text-amber-400">💰</span>
                        <span className="text-[7px] text-neutral-300 font-mono">{q.rewardGold}</span>
                      </div>
                      {/* XP Reward */}
                      <div className="flex items-center gap-1 bg-black/30 px-1.5 py-0.5 rounded border border-neutral-900">
                        <Star size={7} color="#3b82f6" fill="#3b82f6" />
                        <span className="text-[7px] text-neutral-300 font-mono">{q.rewardXp} XP</span>
                      </div>
                    </div>

                    <div className="w-28 shrink-0">
                      {!q.completed ? (
                        <button
                          disabled
                          className="w-full py-1 rounded text-[7px] font-bold text-center border bg-neutral-950/40 border-neutral-900 text-neutral-500 font-mono"
                        >
                          EM ANDAMENTO
                        </button>
                      ) : q.claimed ? (
                        <button
                          disabled
                          className="w-full py-1 rounded text-[7px] font-bold text-center border bg-green-950/20 border-green-900/40 text-green-500/60 font-mono flex items-center justify-center gap-1"
                        >
                          <Check size={8} /> RESGATADO
                        </button>
                      ) : (
                        <PixelButton
                          onClick={() => handleClaim(q.id)}
                          variant="green"
                          style={{
                            width: "100%",
                            padding: "3px 0",
                            fontSize: "7px",
                            fontFamily: PIXEL_FONT,
                          }}
                        >
                          RESGATAR
                        </PixelButton>
                      )}
                    </div>
                  </div>
                </div>
              </PixelPanel>
            );
          })}
        </div>
      )}
    </div>
  );
}
