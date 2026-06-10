import { useEffect, useState } from 'react';
import { API_BASE_URL } from '../config';
import StatCard from '../components/profile/StatCard';
import Avatar from '../components/ui/Avatar';
import RecentGameRow from '../components/profile/RecentGameRow';

//This component still contains dummy data -> To be replaced

export default function ProfilePage() {
    // How many games the logged-in user has played, from /api/users/me/stats.
    // Starts as null until the request comes back.
    const [gamesPlayed, setGamesPlayed] = useState(null);

    // The user's busiest day: most games played in a single day, also from
    // /api/users/me/stats. Starts as null until the request comes back.
    const [mostGamesInOneDay, setMostGamesInOneDay] = useState(null);

    // The user's global rank as a percentage ("Top X%"). This is a premium-only
    // stat, loaded from /api/users/me/premium-stats further below.
    const [globalRankPercent, setGlobalRankPercent] = useState(null);

    // The logged-in user's master data, from /api/users/me (elo, peakElo, …).
    // Starts as null until the request comes back.
    const [user, setUser] = useState(null);

    // Load the stats once when the page first renders. credentials:'include'
    // sends our login cookie, which the endpoint requires.
    useEffect(() => {
        async function loadStats() {
            try {
                const response = await fetch(`${API_BASE_URL}/api/users/me/stats`, {
                    credentials: 'include',
                });
                if (!response.ok) {
                    throw new Error('Request failed');
                }
                const data = await response.json();
                setGamesPlayed(data.gamesPlayed);
                setMostGamesInOneDay(data.mostGamesInOneDay);
            } catch {
                // Leave gamesPlayed as null; we show "—" below in that case.
            }
        }
        loadStats();
    }, []);

    // Load the user's master data once when the page first renders.
    useEffect(() => {
        async function loadUser() {
            try {
                const response = await fetch(`${API_BASE_URL}/api/users/me`, {
                    credentials: 'include',
                });
                if (!response.ok) {
                    throw new Error('Request failed');
                }
                const data = await response.json();
                setUser(data);
            } catch {
                // Leave user as null; we show "—" below in that case.
            }
        }
        loadUser();
    }, []);

    // Load premium-only stats (e.g. global rank). For now we always load them
    // so every stat shows up. Later we'll only call this when the user is premium.
    useEffect(() => {
        async function loadPremiumStats() {
            try {
                const response = await fetch(`${API_BASE_URL}/api/users/me/premium-stats`, {
                    credentials: 'include',
                });
                if (!response.ok) {
                    throw new Error('Request failed');
                }
                const data = await response.json();
                setGlobalRankPercent(data.globalRankPercent);
            } catch {
                // Leave globalRankPercent as null; we show "—" below in that case.
            }
        }
        loadPremiumStats();
    }, []);

    return (
        <main>
            <div className="h-32 bg-green-dark" />

            <div className="px-16">
                <div className="-mt-12 mb-4">
                    {/* TODO: replace hardcoded initials with real user picture if available */}
                    <Avatar initials="JW" size={96} />
                    <h1 className="text-xl font-bold text-ink mt-3">Jonas Weber</h1>
                    <p className="text-sm text-ink-muted mt-1">Munich · Member since May 2026</p>
                </div>

                <div className="grid grid-cols-4 gap-3 mt-6">
                    <StatCard value={user?.elo ?? '—'} label="ELO rating" />
                    <StatCard value={gamesPlayed ?? '—'} label="Games played" />
                    <StatCard value="XX%" label="Win rate" />
                    <StatCard value="+XX" label="ELO this month" />
                </div>

                <div className="grid grid-cols-4 gap-3 mt-6">
                    <StatCard value={user?.peakElo ?? '—'} label="Peak ELO" />
                    <StatCard value="XX" label="Win streak" />
                    <StatCard value={globalRankPercent != null ? `Top ${globalRankPercent}%` : '—'} label="Global Rank" />
                    <StatCard value={mostGamesInOneDay ?? '—'} label="Most games in one day" />
                </div>

                <h2 className="text-lg font-semibold mt-10 mb-4">Recent Games</h2>

                <div className="flex flex-col gap-3 mb-16 max-w-3xl">
                    <RecentGameRow />
                </div>
            </div>
        </main>
    );
}
