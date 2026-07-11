import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
// react-map-gl v8 splits its engines: the Mapbox map lives under /mapbox.
// NavigationControl is the small +/− zoom button box.
import Map, { NavigationControl } from "react-map-gl/mapbox";
// The map's own stylesheet — without it the tiles render broken.
import "mapbox-gl/dist/mapbox-gl.css";
import { Calendar, Clock, MapPin, ExternalLink } from "lucide-react";
import { BACKEND_URL, MAPBOX_TOKEN } from "../../config";
import { googleMapsUrl } from "../../lib/location";
import { initials, avatarColor } from "../../lib/games";
import { useToast } from "../../hooks/useToast";
import { useUser } from "../../hooks/userHooks";
import { setPendingAction } from "../../lib/pendingAction";
import Modal from "../ui/Modal";
import Avatar from "../ui/Avatar";
import Toggle from "../ui/Toggle";

// Roundnet is played 2 vs 2, so a game holds 4 players. Same constant the cards use.
const MAX_PLAYERS = 4;

// A small read-only field that LOOKS like the inputs in "Host a game" (icon on
// the left, bordered box), but is just text — there is nothing to type here.
// `icon: Icon` renames the prop so we can render it as a component <Icon />.
// Used three times below (date, time, location), so it's worth this tiny helper.
function InfoField({ icon: Icon, children }) {
  return (
    <div className="relative">
      <Icon
        className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
        size={20}
      />
      <div className="w-full rounded-lg border border-border py-3 pl-12 pr-4 text-ink">
        {children}
      </div>
    </div>
  );
}

// The "Join this game" popup. The mirror image of HostGameModal: where that one
// is all editable inputs, this one mostly SHOWS the game's details (read-only).
// The user can only change two things: whether they bring a set, and whether
// they share their phone number.
//   open        — true to display the modal
//   onClose     — called when the user cancels, closes, or joins
//   game        — one game from GET /api/games, shape:
//                 { id, scheduledAt, gameType, spot:{name,latitude,longitude},
//                   players:[{ id, firstName, lastName, isHost, bringsSet, isPro }] }
//   blurPlayers — true to blur the player photos (used by the logged-out landing page)
//   onJoined    — optional; called after a successful join so the page can refetch
//   onJoin      — optional; when given, the Join button calls THIS instead of
//                 actually joining. The public landing page passes it to send a
//                 logged-out visitor to the login page (they can't join yet).
export default function JoinGameModal({
  open,
  onClose,
  game,
  blurPlayers = false,
  onJoined,
  onJoin,
}) {
  const user = useUser();
  // The shared toast popup, so we can confirm success or show an error.
  const showToast = useToast();
  // Lets us send the user to another page in code (react-router). After a
  // successful join we redirect to "My Games" so they see the game they joined.
  const navigate = useNavigate();
  // The two interactive inputs in this modal.
  const [bringsSet, setBringsSet] = useState(false);
  const [shareNumber, setShareNumber] = useState(true);
  // True while a join request is in flight. We use it to ignore extra clicks
  // (e.g. a fast double-click) so we never send the POST twice and double-join.
  // Same pattern as HostGameModal. Starts false; flipped in handleJoin.
  const [submitting, setSubmitting] = useState(false);

  // Nothing to render without a game. We return AFTER the hooks above so they
  // run in the same order on every render (the rules-of-hooks rule).
  if (!game) return null;

  // A Pro-only game can only be joined by a Pro (active Premium) member. For
  // everyone else we replace the Join button with an upgrade link below.
  const isPro = user?.isPremium;
  const proLocked = game.proOnly && !isPro;

  // "When" — the host stores one moment; we split it back into a date + a time
  // line for display. en-GB matches the rest of the app (see lib/games
  // formatDayTime): date as DD/MM/YYYY, time as 24-hour "17:00".
  const when = new Date(game.scheduledAt);
  const dateLabel = when.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const timeLabel = when.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });

  // ELO range string for Elo games ("950–1250"), or null for Casual games —
  // same shape the game cards use.
  const eloRange =
    game.gameType === "Elo" ? `${game.minElo}–${game.maxElo}` : null;

  // Players already in the game, and how many empty seats are left.
  const joined = game.players.length;
  const openSlots = MAX_PLAYERS - joined;
  // A throwaway array [0, 1, …] so we can render one dashed "+" per open seat.
  const emptySlots = Array.from({ length: openSlots }, (_, index) => index);

  // .find returns the first matching player, or undefined if none match.
  const carrier = game.players.find((player) => player.bringsSet);
  const host = game.players.find((player) => player.isHost);

  // Does the spot carry real coordinates? GET /api/games sends them, but we guard
  // so a malformed game never centers the map on `undefined` and breaks it.
  const hasCoords =
    game.spot &&
    typeof game.spot.latitude === "number" &&
    typeof game.spot.longitude === "number";

  // Every game needs at least one set. If nobody in the game brings one yet AND
  // we'd be taking the last open slot, the game would start with no set — so we
  // block joining until the user turns "I'm bringing a set" on. With more slots
  // still open, bringing one stays optional (a later player can bring it).
  const someoneBringsSet = Boolean(carrier);
  const isLastSlot = openSlots === 1;
  const mustBringSet = isLastSlot && !someoneBringsSet;
  const canJoin = !mustBringSet || bringsSet;

  // Join the game. async so we can await the network request.
  async function handleJoin() {
    // Same guard as the disabled button below, so the two paths can't disagree.
    if (!canJoin) return;

    // Guard against a second submit while the first is still running. Without
    // this, a quick double-click fires handleJoin twice and joins the game twice.
    if (submitting) return;

    // From here we're actually sending the request, so block further submits.
    setSubmitting(true);

    try {
      const res = await fetch(`${BACKEND_URL}/games/${game.id}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include", // send the session cookie so the backend knows who joined
        body: JSON.stringify({ bringsSet, sharesPhoneNumber: shareNumber }),
      });
      // The backend replies with a JSON body that carries a `message` in both
      // the success and the error case, so we read it once here.
      const data = await res.json();
      // res.ok is true for any 2xx: green toast on success, red otherwise.
      // ?? gives a fallback if no message came back.
      showToast(
        data.message ??
          (res.ok ? "You joined the game." : "Something went wrong."),
        res.ok,
      );
      if (res.ok) {
        onClose(); // joined — close the modal
        onJoined?.(); // tell the page to refetch so the list updates at once
        navigate("/games"); // send the user to "My Games" to see the joined game
      }
    } catch {
      // Network error, or a response that wasn't JSON — show a red fallback.
      showToast("Could not join the game. Please try again.", false);
    } finally {
      // Runs whether we succeeded or failed: allow submitting again. On success
      // the modal is already closing (and we navigate away), but clearing it
      // keeps the flag honest for the next time the modal opens.
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      category="New session"
      title="Join this game"
      footer={
        <div className="flex items-center justify-between">
          {/* Left: summary about the seat you'd take. */}
          <p className="text-sm text-ink-muted">
            {MAX_PLAYERS} players · 1 slot is yours
          </p>
          {/* Right: cancel (ghost) + join (dark green pill). shrink-0 keeps the
              buttons at full size so the summary text on the left wraps first. */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={onClose}
              className="text-sm font-semibold py-2.5 px-4 sm:px-6 rounded-full border border-border text-ink hover:bg-surface cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            {/* Logged-out landing page: a visitor can't really join yet, so the
                Join button just runs the caller's onJoin (which sends them to
                log in). We check this first so it wins over every other case. */}
            {onJoin ? (
              <button
                onClick={onJoin}
                className="text-sm font-semibold py-2.5 px-4 sm:px-6 rounded-full bg-green-dark text-white hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                Join<span className="hidden sm:inline"> game</span> →
              </button>
            ) : proLocked ? (
              <Link
                to="/choose-subscription"
                onClick={() =>
                  setPendingAction({ type: "join", gameId: game.id })
                }
                className="text-sm font-semibold py-2.5 px-6 rounded-full bg-yellow text-gold hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                🔒 Pro only
              </Link>
            ) : (
              // A disabled button fires no hover events, so its own title never
              // shows. We put the title (and the not-allowed cursor) on the
              // wrapping span and give the button `pointer-events-none` while
              // disabled, so the hover passes through to the span.
              <span
                title={
                  canJoin
                    ? undefined
                    : "You’re taking the last spot — switch on “I’m bringing a set” first"
                }
                className={canJoin ? undefined : "cursor-not-allowed"}
              >
                <button
                  onClick={handleJoin}
                  disabled={!canJoin || submitting}
                  className={`text-sm font-semibold py-2.5 px-4 sm:px-6 rounded-full whitespace-nowrap ${
                    canJoin && !submitting
                      ? "bg-green-dark text-white hover:opacity-90 cursor-pointer"
                      : "bg-border text-ink-muted pointer-events-none"
                  }`}
                >
                  {/* While the request is in flight show "Joining…"; otherwise
                      "Join" on phones, "Join game" from sm up — keeps the pill on
                      one line at narrow widths. */}
                  {submitting ? (
                    "Joining…"
                  ) : (
                    <>
                      Join<span className="hidden sm:inline"> game</span> →
                    </>
                  )}
                </button>
              </span>
            )}
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <div>
          <label className="block text-sm font-bold mb-2">When</label>
          <div className="grid grid-cols-2 gap-3">
            <InfoField icon={Calendar}>{dateLabel}</InfoField>
            <InfoField icon={Clock}>{timeLabel}</InfoField>
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold mb-2">Location</label>
          {/* Location field on the left, an "Open in Google Maps" link on the
              right of the SAME row. flex-1 + min-w-0 lets the field shrink so the
              button fits; items-stretch makes the button match the field height.
              The link only shows when the spot has coordinates. */}
          <div className="flex items-stretch gap-2">
            <div className="flex-1 min-w-0">
              <InfoField icon={MapPin}>{game.spot?.name}</InfoField>
            </div>
            {hasCoords && (
              <a
                href={googleMapsUrl(game.spot)}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-border px-3.5 text-sm font-bold text-ink hover:bg-green-soft cursor-pointer"
              >
                <ExternalLink size={16} strokeWidth={2.75} />
                Maps
              </a>
            )}
          </div>
        </div>

        {/* Map centered on the spot. The user can zoom with the buttons but can't
            move it: panning, rotating, scroll-zoom and double-click-zoom are all
            off, so zooming (which keeps the centre fixed) is the only interaction.
            Zoom keeps the centre point, so the pin below stays over the spot. */}
        {hasCoords && (
          <div className="relative h-52 overflow-hidden rounded-lg border border-border">
            <Map
              mapboxAccessToken={MAPBOX_TOKEN}
              initialViewState={{
                longitude: game.spot.longitude,
                latitude: game.spot.latitude,
                zoom: 13,
              }}
              dragPan={false}
              dragRotate={false}
              scrollZoom={false}
              doubleClickZoom={false}
              touchZoomRotate={false}
              // The map can't be panned, so show the normal arrow cursor instead
              // of Mapbox's default "grab" hand. `cursor` is a react-map-gl prop
              // that sets the canvas cursor; the zoom buttons keep their own.
              cursor="default"
              mapStyle="mapbox://styles/mapbox/streets-v12"
              style={{ width: "100%", height: "100%" }}
            >
              {/* The +/− zoom buttons, top-right. showCompass={false} hides the
                  rotate compass since we don't allow rotating. */}
              <NavigationControl position="top-right" showCompass={false} />
            </Map>
            {/* Fixed centre pin marking the spot. pointer-events-none so it never
                steals clicks; -translate-y-full puts the tip on the centre point. */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full pointer-events-none">
              <MapPin
                size={40}
                fill="currentColor"
                stroke="none"
                className="text-green-dark drop-shadow-md"
              />
              <span className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full bg-white" />
            </div>
          </div>
        )}

        <div>
          <label className="block text-sm font-bold mb-2">Players</label>
          <div className="rounded-lg bg-green-soft px-4 py-4">
            {/* How full the game is. */}
            <p className="text-sm">
              <span className="font-bold text-ink">
                {joined} of {MAX_PLAYERS}
              </span>
              <span className="text-ink-muted">
                {" "}
                · {openSlots} slot{openSlots === 1 ? "" : "s"} open
              </span>
            </p>

            {/* Avatars on the left, the game-type tag on the right. */}
            <div className="flex items-center justify-between mt-3">
              {/* Stacked player avatars + one dashed "+" per open seat.
                  -space-x-2 pulls each avatar 8px over the previous one. */}
              <div className="flex items-center -space-x-2">
                {game.players.map((player) => (
                  <Avatar
                    key={player.id}
                    size={40}
                    initials={initials(player)}
                    color={avatarColor(player.id)}
                    // Public picture endpoint; Avatar blurs it on the landing page.
                    src={`${BACKEND_URL}/users/${player.id}/picture`}
                    blur={blurPlayers}
                  />
                ))}
                {emptySlots.map((index) => (
                  <span
                    key={index}
                    className="w-10 h-10 rounded-full border-2 border-dashed border-border bg-page text-ink-muted inline-flex items-center justify-center text-base"
                  >
                    +
                  </span>
                ))}
              </div>

              {/* Game-type tag: Elo games show their rating range, casual games a
                  neutral pill. h-10 matches the 40px avatars; shrink-0 +
                  inline-flex keep the pill full height and its text centered. */}
              {game.gameType === "Elo" ? (
                <span className="shrink-0 inline-flex items-center h-10 px-4 rounded-full text-sm font-semibold bg-green-dark text-white">
                  ELO {eloRange}
                </span>
              ) : (
                <span className="shrink-0 inline-flex items-center h-10 px-4 rounded-full text-sm font-semibold bg-white text-ink-muted border border-border">
                  Casual
                </span>
              )}
            </div>

            {/* "✓ … is bringing the set" — only when an existing player brings one. */}
            {carrier && (
              <div className="flex items-center gap-2.5 mt-4 rounded-lg bg-white px-4 py-3">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-green-dark text-white text-xs">
                  ✓
                </span>
                <span className="text-ink">
                  {carrier.firstName} is bringing the set
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Red warning when you'd take the last slot and nobody brings a set:
            the game can't start without one, so it falls to you. mustBringSet is
            already derived above (isLastSlot && !someoneBringsSet). */}
        {mustBringSet && (
          <div className="flex items-center gap-2.5 rounded-lg bg-red-50 px-4 py-3">
            <span className="flex items-center justify-center w-5 h-5 rounded-full bg-loss text-white text-xs shrink-0">
              !
            </span>
            <span className="font-semibold text-loss">
              Set is still missing. You’re the last to join, so you need to
              bring it.
            </span>
          </div>
        )}

        {/* "I'm bringing a set" switch. Hidden when an existing player already
            brings one (the note above covers that case). When shown and we'd take
            the last slot, this must be on to join — see `mustBringSet` above. */}
        {!someoneBringsSet && (
          <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3.5">
            <span className="font-semibold text-ink">
              I’m bringing a roundnet set
            </span>
            <Toggle checked={bringsSet} onChange={setBringsSet} />
          </div>
        )}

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

        <div>
          <label className="block text-sm font-bold mb-2">Hosted by</label>
          <div className="flex items-center gap-3 rounded-lg border border-border px-4 py-3">
            {host ? (
              <>
                <Avatar
                  size={36}
                  initials={initials(host)}
                  color={avatarColor(host.id)}
                  src={`${BACKEND_URL}/users/${host.id}/picture`}
                  blur={blurPlayers}
                />
                <span className="font-semibold text-ink">
                  {host.firstName} {host.lastName}
                </span>
                {/* Show the PRO badge only when the host is premium. NOTE: confirm
                    the real field name in the GET /api/games response — `isPro` is
                    a guess, so the badge stays hidden until the backend sends it. */}
                {host.isPro && (
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700">
                    ★ PRO
                  </span>
                )}
              </>
            ) : (
              <span className="text-ink-muted">Unknown host</span>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
