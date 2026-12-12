import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { connection } from "next/server";
import { getGoal } from "@/lib/stellar";
import DonateButton from "@/components/DonateButton";
import GoalActions from "@/components/GoalActions";

const CONTRACT_ID = "CB5CBQXM6UZBN2RIAHVQJTIB2QBQOR5MPUZTUMRGWIHGMPXLNZ2TV2IA";
const FOUNDATION_LOGO =
  "https://semillasdeamor.com.co/wp-content/uploads/2026/09/cropped-Enhance_the_quality_and_resolution_2K_202609031553-removebg-preview-1.png";
const toXlm = (stroops: bigint) => Number(stroops) / 10_000_000;

async function GoalCard({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  if (!/^\d+$/.test(id)) {
    return <p className="goal-status-copy">La meta solicitada no es válida.</p>;
  }

  const goalId = Number(id);
  let goal;

  try {
    goal = await getGoal(goalId);
  } catch (error) {
    console.error("No se pudo consultar la meta en Stellar:", error);
    return (
      <section className="goal-panel">
        <p className="eyebrow">Consulta de blockchain</p>
        <h1>Meta #{goalId}</h1>
        <p className="goal-status-copy">
          No fue posible consultar esta meta en este momento. Intenta actualizar
          la página en unos instantes.
        </p>
      </section>
    );
  }

  const raised = toXlm(goal.total_raised);
  const target = toXlm(goal.target_amount);
  const percent = target > 0 ? Math.min(100, Math.round((raised / target) * 100)) : 0;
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
    <section className="goal-panel">
      <div className="goal-panel-head">
        <div>
          <p className="section-kicker">Seguimiento de aportes</p>
          <h1>Meta #{goalId}</h1>
        </div>
        <span className={`status-pill ${statusClass}`}>{status}</span>
      </div>

      <div className="amount-row">
        <span className="amount-main">{raised.toLocaleString("es-CO", { maximumFractionDigits: 7 })}</span>
        <span className="amount-unit">XLM recaudados</span>
        <span className="amount-target">Objetivo: {target.toLocaleString("es-CO", { maximumFractionDigits: 7 })} XLM</span>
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
        <span>{percent}% del objetivo alcanzado</span>
        <span>{Math.max(0, target - raised).toLocaleString("es-CO", { maximumFractionDigits: 7 })} XLM pendientes</span>
      </div>

      <p className="goal-status-copy">{status}</p>

      <div className="goal-actions-area">
        {canDonate && <DonateButton goalId={goalId} />}
        <GoalActions goalId={goalId} canVerify={canVerify} canRelease={canRelease} />
      </div>

      <div className="info-note">
        Esta vista consulta el contrato en Stellar Testnet. Los XLM mostrados
        corresponden a activos de prueba y no representan dinero real.
      </div>

      <div style={{ marginTop: 22 }}>
        <a
          className="contract-link"
          href={`https://stellar.expert/explorer/testnet/contract/${CONTRACT_ID}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Consultar contrato en Stellar Expert <span aria-hidden="true">↗</span>
        </a>
      </div>
    </section>
  );
}

export default function GoalPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="app-shell">
      <header className="topbar">
        <Link href="/" className="brand" aria-label="Raíz Dóna, inicio">
          <Image
            src={FOUNDATION_LOGO}
            alt="Fundación Semillas de Amor La Calera"
            width={54}
            height={54}
            unoptimized
            className="brand-logo"
          />
          <span>
            <span className="brand-name">Raíz Dóna</span>
            <span className="brand-caption">Fundación Semillas de Amor</span>
          </span>
        </Link>
        <div className="topbar-note">
          <span className="topbar-dot" />
          <span>Espacio de gestión interna</span>
        </div>
      </header>

      <Suspense
        fallback={
          <section className="goal-panel">
            <p className="eyebrow">Consulta de blockchain</p>
            <h1>Estamos consultando la meta…</h1>
            <p className="section-description">
              Espera un momento mientras obtenemos el estado actualizado.
            </p>
          </section>
        }
      >
        <GoalCard params={params} />
      </Suspense>

      <Link className="back-link" href="/">
        <span aria-hidden="true">←</span> Volver a todas las metas
      </Link>

      <footer className="site-footer">
        Fundación Semillas de Amor La Calera · Gestión transparente de aportes
      </footer>
    </main>
  );
}
