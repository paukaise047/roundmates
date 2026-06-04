import StatCard from '../components/StatCard';
import Avatar from '../components/Avatar';
import RecentGameRow from '../components/RecentGameRow';

export default function ProfilePage() {
    return (
        <main>
            <div className="h-32 bg-green-dark" />

            <div className="px-16">
                <div className="-mt-12 mb-4">
                    {/* TODO: replace hardcoded initials with real user picture if available */}
                    <Avatar initials="JW" size={96} />
                </div>

                <div className="grid grid-cols-4 gap-3 mt-6">
                    <StatCard />
                    <StatCard />
                    <StatCard />
                    <StatCard />
                </div>

                <div className="grid grid-cols-4 gap-3 mt-6">
                    <StatCard />
                    <StatCard />
                    <StatCard />
                    <StatCard />
                </div>

                <h2 className="text-lg font-semibold mt-10 mb-4">Recent Games</h2>

                <div className="flex flex-col gap-3 mb-16 max-w-3xl">
                    <RecentGameRow />
                </div>
            </div>
        </main>
    );
}
