import Modal from "../ui/Modal";

// The "How ELO Works" popup, opened from the ⓘ icon on the ELO rating stat
// card on the Profile page.
// Props:
//   open    — whether the modal is shown (owned by the parent page)
//   onClose — called when the modal should close

// Same K-factor as the backend (Backend/src/services/eloService.js): the
// most a single round can move your rating.
const K_FACTOR = 32;

// Mirrors the backend's expected-score formula exactly, just with one rating
// gap instead of two separate team ratings. "10 ** x" is the same as
// Math.pow(10, x). A gap of 0 always gives exactly 0.5 (a coin flip).
function expectedScore(ratingGap) {
  return 1 / (1 + 10 ** (-ratingGap / 400));
}

// A few example rating gaps, from "big underdog" to "big favorite", used to
// draw the chart below. gap = your rating minus your opponent's. The range is
// capped at ±200 because ELO games only match players within ±100 of the host
// (see gameController), so the two teams' average ratings can differ by 200 at
// most — a bigger gap can never happen in a real game.
const exampleGaps = [-200, -100, 0, 100, 200];

export default function EloInfoModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} category="Learn" title="How ELO Works">
      <div className="flex flex-col gap-5 text-sm text-ink">
        <p>
          Your ELO rating estimates your skill level. Everyone starts at 1,000.
          Only games marked "ELO" change it — casual games never do. After each
          ELO game, your rating moves up if your team wins and down if it loses.
        </p>

        <div>
          <p className="font-semibold text-ink mb-1">
            The bigger the rating gap, the bigger the swing
          </p>
          <p className="text-ink-muted text-xs mb-3">
            Beating a favorite gains you a lot; losing to an underdog costs you
            a lot. Here's what that looks like for a few rating gaps:
          </p>

          <div className="flex flex-col gap-2.5">
            {exampleGaps.map((gap) => {
              const winChance = expectedScore(gap);
              const winPoints = Math.round(K_FACTOR * (1 - winChance));
              const losePoints = Math.round(K_FACTOR * (0 - winChance));

              return (
                <div key={gap} className="flex items-center gap-3">
                  {/* Rating gap label, e.g. "+200" or "0" */}
                  <span className="w-12 shrink-0 text-xs font-semibold text-ink-muted text-right">
                    {gap > 0 ? `+${gap}` : gap}
                  </span>

                  {/* Win-chance bar: track + filled portion sized to winChance */}
                  <div className="flex-1 h-2.5 rounded-full bg-border overflow-hidden">
                    <div
                      className="h-full bg-green-dark rounded-full"
                      style={{ width: `${winChance * 100}%` }}
                    />
                  </div>
                  <span className="w-10 shrink-0 text-xs text-ink-muted">
                    {Math.round(winChance * 100)}%
                  </span>

                  {/* Points gained on a win / lost on a loss */}
                  <span className="w-10 shrink-0 text-xs font-bold text-green-dark text-right">
                    +{winPoints}
                  </span>
                  <span className="w-10 shrink-0 text-xs font-bold text-loss text-right">
                    {losePoints}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-3 mt-2 text-[10px] text-ink-muted uppercase tracking-wide">
            <span className="w-12 shrink-0 text-right">Gap</span>
            <span className="flex-1">Win chance</span>
            <span className="w-10 shrink-0" />
            <span className="w-10 shrink-0 text-right">Win</span>
            <span className="w-10 shrink-0 text-right">Lose</span>
          </div>
        </div>

        <div className="bg-[#f8faf9] border border-border rounded-xl px-4 py-3">
          <p className="font-semibold text-ink mb-2">The math behind it</p>
          <p className="font-mono text-xs text-ink-muted leading-relaxed">
            expected = 1 / (1 + 10^(-ratingGap / 400))
            <br />
            change = round(32 × (result − expected))
          </p>
          <p className="text-xs text-ink-muted mt-2">
            <code className="font-mono">ratingGap</code> is your rating minus
            your opponent's, <code className="font-mono">result</code> is 1 for
            a win or 0 for a loss, and 32 is the K-factor — the same value
            chess uses.
          </p>
        </div>
      </div>
    </Modal>
  );
}
