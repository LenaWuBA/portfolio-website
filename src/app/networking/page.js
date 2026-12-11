import NetworkingTracker from "@/components/networking/NetworkingTracker";

export const metadata = {
  title: "Networking",
};

export default function NetworkingPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-20">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
        Networking Tracker
      </h1>
      <p className="mt-3 max-w-2xl leading-7 text-slate-600">
        A personal CRM for your professional network, backed by PostgreSQL.
        Track organizations, the contacts you meet there, and the history of
        calls, emails, and meetings you have with each contact. Add a record
        for each new connection, update its status as you follow up, and
        review every interaction along the way. Everything is stored in the
        database through the REST API.
      </p>

      <NetworkingTracker />
    </div>
  );
}
