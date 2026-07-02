import { useEffect, useState } from "react";
import { BACKEND_URL } from "../config";
import { useToast } from "../hooks/useToast";

export default function Leaderboard() {
  const [leaders, setLeaders] = useState();
  const showToast = useToast();

  useEffect(() => {
    const getLeaders = async () => {
      const res = await fetch(`${BACKEND_URL}/leaderboard`, {
        method: "GET",
        credentials: "include",
      });

      if (!res.ok) {
        const body = await res.json();
        showToast(body.message, false);
        return;
      }

      const data = await res.json();
      setLeaders(data);
    };

    getLeaders();
    //eslint-disable-next-line
  }, []);

  return (
    <div className="max-w-content mx-auto px-6 py-8">
      <h1 className="text-[34px] font-bold tracking-[-0.5px]">Leaderboard</h1>
      <div className="flex flex-col gap-y-4 mt-8">
        {leaders?.map((user, index) => (
          <article
            key={index}
            className="bg-card border border-border rounded-card shadow-card px-5 py-4 flex items-center gap-6 font-bold text-lg"
          >
            <span>{index + 1}.</span>
            <span>
              {user.firstName} {user.lastName}
            </span>
            {user.profilePicture && (
              <img
                className="rounded-full"
                src={user.profilePicture}
                style={{ width: 32, height: 32 }}
              />
            )}
            <span className="ml-auto">{user.elo}</span>
          </article>
        ))}
      </div>
    </div>
  );
}
