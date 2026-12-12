import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { getGoal } from "@/lib/stellar";
import DonateButton from "@/components/DonateButton";
import GoalActions from "@/components/GoalActions";

const CONTRACT_ID = "CB5CBQXM6UZBN2RIAHVQJTIB2QBQOR5MPUZTUMRGWIHGMPXLNZ2TV2IA";
const toXlm = (stroops: bigint) => Number(stroops) / 10_000_000;

async function GoalCard({ params }: { params: Promise<{ id: string }> }) {
  await connection(); // read the chain on each visit, not at build time
  const { id } = await params;

  console.log("GOAL PARAM:", JSON.stringify(id));
console.log("GOAL PARAM TYPE:", typeof id);
console.log("GOAL PARAM MATCH:", /^\d+$/.test(id));

if (!/^\d+$/.test(id)) {
  return <p>Meta no válida: {JSON.stringify(id)}</p>;
}
  const goalId = Number(id);

  let goal;
  try {
    goal = await getGoal(goalId);
  } catch (error) {
    console.error(error);
    return <p>No se pudo leer la meta #{goalId}. Puede que no exista todavía.</p>;
  }

  const raised = toXlm(goal.total_raised);
  const target = toXlm(goal.target_amount);
  const percent = Math.round((raised / target) * 100);
  const canDonate = !goal.verified && !goal.released && raised < target;
  const canVerify = !goal.verified && !goal.released && raised >= target;
  const canRelease = goal.verified && !goal.released;
  const status = goal.released
    ? "Fondos entregados a la fundación"
    : goal.verified
      ? "Meta verificada"
      : raised >= target
        ? "Esperando verificación"
        : "Recaudando";

  return (
    <section className="rounded-2xl border p-6 space-y-4">
      <h2 className="text-xl font-semibold">Meta #{goalId}</h2>
      <p>{raised} XLM recaudados de {target} XLM ({percent}%)</p>
      <progress className="w-full" value={Math.min(raised, target)} max={target} />
      <p className="font-medium">{status}</p>
      {canDonate && <DonateButton goalId={goalId} />}
      <GoalActions goalId={goalId} canVerify={canVerify} canRelease={canRelease} />
      <a className="underline" href={`https://stellar.expert/explorer/testnet/contract/${CONTRACT_ID}`} target="_blank" rel="noopener noreferrer">
        Ver contrato en Stellar Expert
      </a>
    </section>
  );
}

export default function GoalPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto w-full max-w-xl px-6 py-16 space-y-6">
      <h1 className="text-3xl font-semibold">Raíz Dóna</h1>
      <p>Donaciones en custodia en Stellar Testnet (sin dinero real).</p>
      <Suspense fallback={<p>Leyendo la blockchain...</p>}>
        <GoalCard params={params} />
      </Suspense>
      <Link className="underline" href="/">← Todas las metas</Link>
    </main>
  );
}
