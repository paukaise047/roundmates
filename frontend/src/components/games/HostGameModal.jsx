import { useState } from "react";
// useNavigate gives us the function that changes the route (e.g. to the
// subscription page when a free user clicks the PRO badge to upgrade).
import { useNavigate } from "react-router-dom";
// react-datepicker draws its own calendar/time popup, so it looks and behaves
// the same in every browser (Chrome, Safari, Firefox) — unlike the native
// <input type="date/time">, whose popup Safari wouldn't reliably open.
import DatePicker from "react-datepicker";
// The picker's own stylesheet — without it the calendar renders unstyled.
import "react-datepicker/dist/react-datepicker.css";
import { BACKEND_URL } from "../../config";
import { useUser } from "../../hooks/userHooks";
import { useToast } from "../../hooks/useToast";
import Modal from "../ui/Modal";
import LocationPicker from "./LocationPicker";
import Toggle from "../ui/Toggle";
import { Calendar, Clock } from "lucide-react";

// The "Host a game" popup, shared by the Games page and the Discover page so
// both open the exact same form. The parent only controls whether it's shown:
//   open            — true to display the modal
//   onClose         — called when the user cancels, closes, or submits
//   onCreated       — optional; called after a game is successfully created, so
//                     the page can refetch its list and show the new game
//   defaultLocation — optional { latitude, longitude }; where the map starts
//                     (the user's own location). Falls back to Munich if absent.
export default function HostGameModal({
  open,
  onClose,
  onCreated,
  defaultLocation,
}) {
  // The logged-in user from the shared context (null until /me resolves).
  // We only read their ELO to show the automatic range for ELO games.
  const user = useUser();
  const isPro = user?.isPremium;
  // Lets us send a free user to the subscription page when they click ★ PRO.
  const navigate = useNavigate();
  // The shared toast popup, so we can confirm success or show an error.
  const showToast = useToast();

  // Form state for the fields in the popup.
  // "When" is two pickers but one moment in time, so we keep the date and the
  // time as separate Date objects (null until picked) and combine them only
  // when we submit. react-datepicker hands us a Date from each picker.
  const [date, setDate] = useState(null);
  const [time, setTime] = useState(null);
  const [spot, setSpot] = useState(null);
  const [gameType, setGameType] = useState("Casual");
  const [bringingSet, setBringingSet] = useState(false);
  const [premiumOnly, setPremiumOnly] = useState(false);
  const [shareNumber, setShareNumber] = useState(true);
  // True while a create request is in flight. We use it to ignore extra clicks
  // (e.g. a fast double-click) so we never send the POST twice and create two
  // games. Starts false; flipped in handleSubmit and cleared when it finishes.
  const [submitting, setSubmitting] = useState(false);

  // Reset fields of inputs to default
  function resetForm() {
    setDate(null);
    setTime(null);
    setSpot(null);
    setGameType("Casual");
    setBringingSet(false);
    setPremiumOnly(false);
    setShareNumber(true);
  }

  // First reset the the inputs to default and afterwards close the modal.
  // Enusres that after creating a game the modal doesn't show the same data agin
  function handleClose() {
    resetForm();
    onClose();
  }

  // The three required fields. Game type, the toggles, and share-number all have
  // sensible defaults, so only these gate submission. We use this one flag for
  // BOTH the disabled Create button and the Enter-key guard below, so the two
  // paths can never disagree. Boolean(...) collapses null to true/false.
  const canSubmit = Boolean(date && time && spot);

  // Handles the form submission. async so we can await the network request.
  async function handleSubmit(e) {
    e.preventDefault(); // stop the browser's default page reload

    // Block the Enter-key submit path when the form isn't ready — same condition
    // as the disabled button. This also guarantees `date` and `time` are real
    // Dates below, so reading .getHours() on them can't blow up on null.
    if (!canSubmit) return;

    // Guard against a second submit while the first is still running. Without
    // this, a quick double-click fires handleSubmit twice and creates two games.
    if (submitting) return;

    // `date` holds the chosen day (its clock time is midnight); `time` holds the
    // chosen hour/minute (we ignore its day part). Start from the day, then
    // stamp the hour/minute onto it — setHours(h, m, s, ms) — so we end up with
    // one Date at the right day AND time, with seconds/ms zeroed.
    const when = new Date(date);
    when.setHours(time.getHours(), time.getMinutes(), 0, 0);

    // Safety net for an odd click order: the date and time pickers are
    // independent, so picking a time first (all slots open) and only then
    // picking today can leave a now-past moment selected. The pickers can't
    // catch that across each other, so we reject it here before any request.
    if (when < new Date()) {
      showToast("Please pick a time in the future.", false);
      return;
    }

    // That moment is LOCAL (Munich) time; toISOString() converts it to the UTC
    // string the backend stores.
    const scheduledAt = when.toISOString();

    // Map our form state to the field names the endpoint expects. `spot`
    // already carries { name, address, latitude, longitude } from LocationPicker.
    const body = {
      scheduledAt,
      gameType,
      bringsSet: bringingSet,
      proOnly: premiumOnly,
      sharesPhoneNumber: shareNumber,
      spot,
    };

    // From here we're actually sending the request, so block further submits.
    setSubmitting(true);

    try {
      const res = await fetch(`${BACKEND_URL}/games`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include", // send the session cookie so the backend knows the host
        body: JSON.stringify(body),
      });
      // The backend replies with a JSON body that carries a `message` in both
      // the success and the error case, so we read it once here.
      const data = await res.json();
      // res.ok is true for any 2xx (e.g. 201 Created): green toast on success,
      // red toast otherwise. ?? gives a fallback if no message came back.
      showToast(
        data.message ?? (res.ok ? "Game created." : "Something went wrong."),
        res.ok,
      );
      if (res.ok) {
        handleClose(); // game created — reset the fields and close the modal
        onCreated?.(); // tell the page to refetch so the new game shows up at once
      }
    } catch {
      // Network error, or a response that wasn't JSON — show a red fallback.
      showToast("Could not create the game. Please try again.", false);
    } finally {
      // Runs whether we succeeded or failed: allow submitting again. On success
      // the modal is already closing, but clearing it keeps the flag honest for
      // the next time the modal opens.
      setSubmitting(false);
    }
  }

  // Shared class strings so the inputs stay visually consistent.
  const inputClasses =
    "w-full rounded-lg border border-border py-3 pl-12 pr-4 text-ink placeholder:text-ink-muted focus:outline-none focus:border-green";
  // pointer-events-none so a click on the icon passes through to the picker
  // input behind it and still opens the calendar/time popup.
  const iconClasses =
    "absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none z-10";

  // ELO band shown for ELO games: the user's rating ± 100. (Assumption — swap
  // in the real range once the backend defines it.)
  const userElo = user?.elo;
  const eloBand = userElo ? `${userElo - 100}–${userElo + 100}` : "—";

  // "Now", read fresh on each render so the checks below stay current.
  const now = new Date();

  // The latest day a game may be scheduled: one month from today. setMonth
  // handles the year rollover on its own (e.g. December + 1 → next January).
  const maxDate = new Date(now);
  maxDate.setMonth(now.getMonth() + 1);

  // Is the chosen day today? toDateString() drops the clock part, so this is a
  // simple same-calendar-day check (date is null until the user picks one). We
  // use it to block past TIMES only when the game is today — on a future day
  // every time of day is still valid.
  const isToday = date && date.toDateString() === now.toDateString();

  // Store a picked time only if it isn't in the past. `filterTime` below greys
  // out past slots in the dropdown, but a time TYPED into the field skips that
  // filter, so we re-check here — the one place every time value flows through.
  // Same rule as filterTime: only block past times when the game is today; on a
  // future day every time is valid. A rejected time is simply not stored, so the
  // field keeps the last valid value.
  function handleTimeChange(picked) {
    if (picked && isToday && picked < now) {
      return;
    }
    setTime(picked);
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      category="New session"
      title="Host a game"
      footer={
        <div className="flex items-center justify-between">
          {/* Left: summary text about the game being created. */}
          <p className="text-sm text-ink-muted">4 players · 1 slot is yours</p>
          {/* Right: cancel (ghost) + create (dark green pill) buttons. shrink-0
              keeps them at full size so the summary text on the left wraps first. */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={handleClose}
              className="text-sm font-semibold py-2.5 px-4 sm:px-6 rounded-full border border-border text-ink hover:bg-surface cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            {/* A disabled button fires no hover events, so its own title never
                shows. We put the title (and the not-allowed cursor) on the
                wrapping span and give the button `pointer-events-none` while
                disabled, so the hover passes through to the span. */}
            <span
              title={
                canSubmit ? undefined : "Add a date, time, and location first"
              }
              className={canSubmit ? undefined : "cursor-not-allowed"}
            >
              <button
                onClick={handleSubmit}
                disabled={!canSubmit || submitting}
                className={`text-sm font-semibold py-2.5 px-4 sm:px-6 rounded-full whitespace-nowrap ${
                  canSubmit && !submitting
                    ? "bg-green-dark text-white hover:opacity-90 cursor-pointer"
                    : "bg-border text-ink-muted pointer-events-none"
                }`}
              >
                {/* While the request is in flight show "Creating…"; otherwise
                    "Create" on phones, "Create game" from sm up — keeps the pill
                    on one line at narrow widths. */}
                {submitting ? (
                  "Creating…"
                ) : (
                  <>
                    Create<span className="hidden sm:inline"> game</span> →
                  </>
                )}
              </button>
            </span>
          </div>
        </div>
      }
    >
      <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
        <div>
          <label className="block text-sm font-bold mb-2">When</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="relative">
              <Calendar className={iconClasses} size={20} />
              {/* Date-only picker. selected/onChange bind it to our `date` state;
                  dateFormat is how the chosen day shows in the field (DD/MM/YYYY,
                  matching the rest of the app). popperProps strategy:"fixed" lets
                  the calendar pop out over the modal's scrollable body instead of
                  being clipped by it. */}
              <DatePicker
                selected={date}
                onChange={setDate}
                minDate={now}
                maxDate={maxDate}
                dateFormat="dd/MM/yyyy"
                placeholderText="Select date"
                wrapperClassName="block w-full"
                className={`${inputClasses} cursor-pointer`}
                popperProps={{ strategy: "fixed" }}
              />
            </div>
            <div className="relative">
              <Clock className={iconClasses} size={20} />
              {/* Time-only picker: showTimeSelect turns the time list on,
                  showTimeSelectOnly hides the calendar so it's a pure time field.
                  Times are offered in 15-minute steps (timeIntervals), shown and
                  formatted as 24-hour HH:mm to match the app. */}
              <DatePicker
                selected={time}
                onChange={handleTimeChange}
                showTimeSelect
                showTimeSelectOnly
                timeIntervals={15}
                timeCaption="Time"
                // Grey out past slots, but only when the game is today; on a
                // future day keep every slot. t is each 15-min option as a Date.
                filterTime={(t) => !isToday || t >= now}
                dateFormat="HH:mm"
                timeFormat="HH:mm"
                placeholderText="Select time"
                wrapperClassName="block w-full"
                className={`${inputClasses} cursor-pointer`}
                popperProps={{ strategy: "fixed" }}
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold mb-2">Location</label>
          <LocationPicker onChange={setSpot} center={defaultLocation} />
        </div>

        <div>
          {/* Label on the left, a short hint on the right. */}
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-bold">Game Type</label>
            <p className="text-sm text-ink-muted">
              Casual games don’t impact your ELO
            </p>
          </div>

          {/* Segmented control: two halves, the active one highlighted.
              type="button" stops these from submitting the form. */}
          <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-border">
            <button
              type="button"
              onClick={() => setGameType("Casual")}
              className={`py-3 font-semibold text-ink ${gameType === "Casual" ? "bg-green-soft" : "bg-white"}`}
            >
              Casual
            </button>
            <button
              type="button"
              onClick={() => setGameType("Elo")}
              className={`border-l border-border py-3 font-semibold text-ink ${gameType === "Elo" ? "bg-green-soft" : "bg-white"}`}
            >
              ELO
            </button>
          </div>

          {/* Range line only matters for ELO games. */}
          {gameType === "Elo" && (
            <div className="flex items-center justify-between mt-2">
              <p className="text-sm font-bold text-ink">ELO: {eloBand}</p>
              <p className="text-sm text-ink-muted">
                Automatic range based on your ELO
              </p>
            </div>
          )}
        </div>

        {/* Two on/off options, each a bordered row with a switch on the right. */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3.5">
            <span className="font-semibold text-ink">
              I’m bringing a roundnet set
            </span>
            <Toggle checked={bringingSet} onChange={setBringingSet} />
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3.5">
            {/* Label dims for free users so the row reads as locked; the ★ PRO
                badge stays bright because it's the upgrade call-to-action. */}
            <span
              className={`flex items-center gap-2 font-semibold ${isPro ? "text-ink" : "text-ink-muted"}`}
            >
              Premium profiles only
              {/* Pro users see a plain badge; free users get a clickable badge
                  that takes them to the subscription page to upgrade.
                  type="button" so it doesn't submit the surrounding form. */}
              {isPro ? (
                <span className="rounded-full bg-yellow px-2 py-0.5 text-xs font-bold text-gold">
                  ★ PRO
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate("/choose-subscription")}
                  className="rounded-full bg-yellow px-2 py-0.5 text-xs font-bold text-gold cursor-pointer hover:opacity-90"
                >
                  ★ PRO
                </button>
              )}
            </span>
            {/* Disabled for free users, so only Pro users can switch it on. */}
            <Toggle
              checked={premiumOnly}
              onChange={setPremiumOnly}
              disabled={!isPro}
            />
          </div>
        </div>

        {/* Share phone number — a plain checkbox. Wrapping it in the <label>
            makes the text clickable too. accent-green-dark colors the tick. */}
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={shareNumber}
            onChange={(e) => setShareNumber(e.target.checked)}
            className="h-5 w-5 rounded accent-green-dark cursor-pointer"
          />
          <span className="text-ink">
            Share my phone number with other players in the same game
          </span>
        </label>
      </form>
    </Modal>
  );
}
