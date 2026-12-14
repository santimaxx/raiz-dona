import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { getGoal } from "@/lib/stellar";
import DonateButton from "@/components/DonateButton";
import GoalActions from "@/components/GoalActions";

const CONTRACT_ID = "CB5CBQXM6UZBN2RIAHVQJTIB2QBQOR5MPUZTUMRGWIHGMPXLNZ2TV2IA";
const toXlm = (stroops: bigint) => Number(stroops) / 10_000_000;
const formatXlm = (value: number) => new Intl.NumberFormat("es-CO", {
  maximumFractionDigits: 7,
}).format(value);

async function GoalCard({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  if (!/^\d+$/.test(id)) {
    return <div className="error-card">El identificador de la meta no es válido.</div>;
  }

  const goalId = Number(id);
  let goal;

  try {
    goal = await getGoal(goalId);
  } catch (error) {
    console.error(error);
    return <div className="error-card">No fue posible consultar la meta #{goalId}. Verifica la conexión con Stellar Testnet e inténtalo de nuevo.</div>;
  }

  const raised = toXlm(goal.total_raised);
  const target = toXlm(goal.target_amount);
  const percent = target > 0 ? Math.min(100, Math.round((raised / target) * 100)) : 0;
  const canDonate = !goal.verified && !goal.released && raised < target;
  const canVerify = !goal.verified && !goal.released && raised >= target;
  const canRelease = goal.verified && !goal.released;
  const status = goal.released
    ? "Fondos entregados"
    : goal.verified
      ? "Meta verificada"
      : raised >= target
        ? "Esperando verificación"
        : "Recaudando";
  const statusClass = goal.released || goal.verified
    ? "status-pill is-complete"
    : raised >= target
      ? "status-pill is-waiting"
      : "status-pill";

  return (
    <section className="goal-detail">
      <div className="detail-top">
        <div>
          <div className="eyebrow">Seguimiento de aportes · Meta {String(goalId).padStart(2, "0")}</div>
          <h1>Meta #{goalId}</h1>
        </div>
        <span className={statusClass}>{status}</span>
      </div>

      <div className="detail-summary">
        <div className="amount-line">
          <strong>{formatXlm(raised)} XLM</strong>
          <span>de {formatXlm(target)} XLM · {percent}% alcanzado</span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-label="Avance de la meta"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <div className="progress-fill" style={{ width: `${percent}%` }} />
        </div>
        <div className="progress-caption">
          <span>Aportes recibidos</span>
          <span>Objetivo: {formatXlm(target)} XLM</span>
        </div>
      </div>

      <div className="detail-actions">
        {canDonate && (
          <div className="action-panel">
            <h3>Registrar un aporte de prueba</h3>
            <p className="action-message">Conecta tu billetera Freighter en Stellar Testnet para aportar a esta meta.</p>
            <DonateButton goalId={goalId} />
          </div>
        )}
        {(canVerify || canRelease) && (
          <div className="action-panel">
            <h3>Acciones de administración</h3>
            <p className="action-message">Estas acciones requieren la billetera autorizada y se registran en la red.</p>
            <GoalActions goalId={goalId} canVerify={canVerify} canRelease={canRelease} />
          </div>
        )}
        {!canDonate && !canVerify && !canRelease && (
          <div className="action-panel">
            <h3>Estado de la meta</h3>
            <p className="action-message">
              {goal.released
                ? "El contrato confirmó la entrega de los fondos a la fundación."
                : "La meta está verificada. La liberación de fondos está pendiente."}
            </p>
          </div>
        )}
      </div>

      {goalId === 3 && goal.verified && goal.released && (
        <section className="action-panel" aria-labelledby="transaction-evidence-heading">
          <h3 id="transaction-evidence-heading">Evidencia verificable en Stellar</h3>
          <p className="action-message">
            Estas transacciones corresponden al flujo completado de la Meta #3 en Stellar Testnet.
          </p>
          <div className="flex flex-col gap-3">
            <div>
              <strong>1. Verificación autorizada</strong>
              <p className="action-message">12 dic 2026 · 17:18:27 UTC</p>
              <a
                href="https://stellar.expert/explorer/testnet/tx/e3087a32cfdc10d6aeca22b92e4f8c82b6cf88cb57d64a99c90d7e117e26f7ab"
                target="_blank"
                rel="noopener noreferrer"
              >
                Ver transacción de verificación ↗
              </a>
            </div>
            <div>
              <strong>2. Liberación de fondos</strong>
              <p className="action-message">12 dic 2026 · 17:19:07 UTC</p>
              <a
                href="https://stellar.expert/explorer/testnet/tx/c84c9a44556a08a3aeaed432f6f8fa2ad9c8a21526b2b32ac2a5ed58f3772d6f"
                target="_blank"
                rel="noopener noreferrer"
              >
                Ver transacción de liberación ↗
              </a>
            </div>
          </div>
        </section>
      )}

      <div className="detail-links">
        <Link href="/">← Volver a todas las metas</Link>
        <a href={`https://stellar.expert/explorer/testnet/contract/${CONTRACT_ID}`} target="_blank" rel="noopener noreferrer">
          Consultar contrato en Stellar Expert ↗
        </a>
      </div>
    </section>
  );
}

export default function GoalPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="site-shell">
      <header className="site-header">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden="true">🌱</span>
          <span>
            <span className="brand-title block">Raíz Dóna</span>
            <span className="brand-subtitle block">Fundación Semillas de Amor</span>
          </span>
        </Link>
        <span className="internal-label"><span className="internal-dot" />Espacio de gestión interna</span>
      </header>
      <div className="page-main">
        <Link href="/" className="back-link">← Todas las metas</Link>
        <Suspense fallback={<div className="loading-card">Consultando el avance directamente en Stellar Testnet…</div>}>
          <GoalCard params={params} />
        </Suspense>
      </div>
      <footer className="site-footer">
        <span>Raíz Dóna · Fundación Semillas de Amor</span>
        <span>Información de prueba en Stellar Testnet</span>
      </footer>
    </main>
  );
}
