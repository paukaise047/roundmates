import StatCard from '../components/profile/StatCard';
import Avatar from '../components/ui/Avatar';
import RecentGameRow from '../components/profile/RecentGameRow';

//This component still contains dummy data -> To be replaced

export default function ProfilePage() {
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
                    <StatCard value="1050" label="ELO rating" />
                    <StatCard value="12" label="Games played" />
                    <StatCard value="58%" label="Win rate" />
                    <StatCard value="+32" label="ELO this month" />
                </div>

                <div className="grid grid-cols-4 gap-3 mt-6">
                    <StatCard value="1091" label="Peak ELO" />
                    <StatCard value="4" label="Win streak" />
                    <StatCard value="Top 16%" label="Global Rank" />
                    <StatCard value="6" label="Most games in one day" />
                </div>

                <h2 className="text-lg font-semibold mt-10 mb-4">Recent Games</h2>

                <div className="flex flex-col gap-3 mb-16 max-w-3xl">
                    <RecentGameRow />
                </div>
            </div>
        </main>
    );
}
