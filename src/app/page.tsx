const GOALS = [1, 2, 3, 4];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-xl px-6 py-16 space-y-6">
      <h1 className="text-3xl font-semibold">Raíz Dóna</h1>
      <p>Donaciones en custodia en Stellar Testnet (sin dinero real).</p>
      <ul className="space-y-2">
        {GOALS.map((id) => (
          <li key={id}>
            <a className="underline" href={`/goals/${id}`}>Meta #{id}</a>
          </li>
        ))}
      </ul>
    </main>
  );
}