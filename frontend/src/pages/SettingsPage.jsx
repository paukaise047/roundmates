import { useEffect, useState } from "react";
import { BACKEND_URL } from "../config";

export default function SettingsPage() {
  const [firstName, setFirstName] = useState();
  const [lastName, setLastName] = useState();
  const [email, setEmail] = useState();
  const [phone, setPhone] = useState();

  useEffect(() => {
    const loadProfile = async () => {
      const res = await fetch(`${BACKEND_URL}/users/me`, {
        method: "GET",
        credentials: "include",
      });

      if (!res.ok) {
        const body = await res.json();
        console.log({ message: body });
        return;
      }

      const profile = await res.json();
      console.log(profile);
      setFirstName(profile.firstName);
      setLastName(profile.lastName);
      setEmail(profile.email);
      setPhone(profile.phoneNr);
    };
    loadProfile();
  }, []);
  return (
    <div className="flex justify-center">
      <div className="flex flex-col items-start max-w-100">
        <h1 className="text-2xl font-bold mt-8">Account Settings</h1>
        <p className="text-sm text-ink-muted mt-4">
          Manage your personal info and how others see you.
        </p>
        <div className="flex text-sm mt-8 w-full">
          <p className="flex-1 text-ink-muted">First Name</p>
          <p className="flex-[1.5]">{firstName}</p>
        </div>
        <div className="flex text-sm mt-4 w-full">
          <p className="flex-1 text-ink-muted">Last Name</p>
          <p className="flex-[1.5]">{lastName}</p>
        </div>
        <div className="flex text-sm mt-4 w-full">
          <p className="flex-1 text-ink-muted">Email</p>
          <p className="flex-[1.5]">{email}</p>
        </div>
        <div className="flex text-sm mt-4 w-full">
          <p className="flex-1 text-ink-muted">Phone</p>
          <p className="flex-[1.5]">{phone}</p>
        </div>
      </div>
    </div>
  );
}
