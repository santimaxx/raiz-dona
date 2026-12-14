import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { getGoal } from "@/lib/stellar";
import DonateButton from "@/components/DonateButton";
import GoalActions from "@/components/GoalActions";

const CONTRACT_ID = "CB5CBQXM6UZBN2RIAHVQJTIB2QBQOR5MPUZTUMRGWIHGMPXLNZ2TV2IA";
const GOAL_3_VERIFICATION_TX =
  "e3087a32cfdc10d6aeca22b92e4f8c82b6cf88cb57d64a99c90d7e117e26f7ab";
const GOAL_3_RELEASE_TX =
  "c84c9a44556a08a3aeaed432f6f8fa2ad9c8a21526b2b32ac2a5ed58f3772d6f";

const toXlm = (stroops: bigint) => Number(stroops) / 10_000_000;

async function GoalCard({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  if (!/^\d+$/.test(id)) {
    return <p className="action-message">Meta no válida.</p>;
  }

  const goalId = Number(id);
  let goal;

  try {
    goal = await getGoal(goalId);
  } catch (error) {
    console.error("Could not read Stellar goal:", error);
    return (
      <section className="goal-detail">
        <h1>No se pudo consultar la meta #{goalId}</h1>
        <p className="lead">
          Comprueba que la meta exista en Stellar Testnet e inténtalo de nuevo.
        </p>
      </section>
    );
  }

  const raised = toXlm(goal.total_raised);
  const target = toXlm(goal.target_amount);
  const percent = target > 0 ? Math.round((raised / target) * 100) : 0;
  const progress = target > 0 ? Math.min(raised, target) : 0;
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

  const statusClass = goal.released
    ? "status-released"
    : goal.verified
      ? "status-verified"
      : raised >= target
        ? "status-pending"
        : "status-fundraising";

  return (
    <>
      <section className="goal-detail">
        <div className="eyebrow">Seguimiento de aportes · Stellar Testnet</div>
        <h1>Meta #{goalId}</h1>
        <p className="lead">
          Consulta el progreso de recaudación y el estado de los fondos registrados
          en el contrato inteligente.
        </p>

        <div className="goal-summary">
          <div className="goal-amount">
            {raised.toLocaleString("es-CO", { maximumFractionDigits: 7 })}{" "}
            <small>XLM recaudados</small>
            <div className="lead">
              de {target.toLocaleString("es-CO", { maximumFractionDigits: 7 })} XLM
            </div>
          </div>
          <div className="goal-percent">{percent}%</div>
        </div>

        <progress
          className="goal-progress"
          value={progress}
          max={target || 1}
          aria-label={`Progreso de la meta: ${percent}%`}
        />
        <div>
          <span className={`status-pill ${statusClass}`}>{status}</span>
        </div>

        {canDonate && (
          <div className="action-panel" style={{ marginTop: 20 }}>
            <h3>Realizar un aporte</h3>
            <p>
              Conecta Freighter en Stellar Testnet para depositar XLM en la custodia
              de esta meta.
            </p>
            <DonateButton goalId={goalId} />
          </div>
        )}

        {(canVerify || canRelease) && (
          <div className="action-panel" style={{ marginTop: 20 }}>
            <h3>Administración de la meta</h3>
            <p>
              Las acciones disponibles dependen del estado actual de la meta en el
              contrato inteligente.
            </p>
            <GoalActions
              goalId={goalId}
              canVerify={canVerify}
              canRelease={canRelease}
            />
          </div>
        )}

        {goalId === 3 && goal.verified && goal.released && (
          <section className="evidence-panel" aria-labelledby="evidence-heading">
            <h2 id="evidence-heading">Evidencia verificable en Stellar</h2>
            <p>
              Estas transacciones corresponden a la verificación y liberación
              completadas para la Meta #3 en Stellar Testnet.
            </p>
            <div className="evidence-list">
              <a
                className="evidence-link"
                href={`https://stellar.expert/explorer/testnet/tx/${GOAL_3_VERIFICATION_TX}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>
                  1. Ver transacción de verificación
                  <small>12 dic. 2026 · 17:18:27 UTC</small>
                </span>
                <span aria-hidden="true">↗</span>
              </a>
              <a
                className="evidence-link"
                href={`https://stellar.expert/explorer/testnet/tx/${GOAL_3_RELEASE_TX}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>
                  2. Ver transacción de liberación
                  <small>12 dic. 2026 · 17:19:07 UTC</small>
                </span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </section>
        )}

        <a
          className="contract-link"
          href={`https://stellar.expert/explorer/testnet/contract/${CONTRACT_ID}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Consultar contrato en Stellar Expert ↗
        </a>
      </section>
    </>
  );
}

export default function GoalPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="site-shell">
      <header className="site-header">
        <Link href="/" className="brand" aria-label="Raíz Dóna, inicio">
          <span className="brand-mark" aria-hidden="true">🌱</span>
          <span>
            <span className="brand-title block">Raíz Dóna</span>
            <span className="brand-subtitle block">Fundación Semillas de Amor</span>
          </span>
        </Link>
        <span className="internal-label">
          <span className="internal-dot" />
          Espacio de gestión interna
        </span>
      </header>

      <Suspense
        fallback={
          <section className="goal-detail">
            <p className="lead">Consultando el estado de la meta en Stellar…</p>
          </section>
        }
      >
        <GoalCard params={params} />
      </Suspense>

      <footer className="site-footer">
        <Link href="/" className="back-link">← Volver a todas las metas</Link>
        <span>Stellar Testnet · Sin dinero real</span>
      </footer>
    </main>
  );
}
