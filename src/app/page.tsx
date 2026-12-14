import Link from "next/link";

const GOALS = [1, 2, 3];

function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Raíz Dóna, inicio">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 48 48" width="34" height="34" fill="none">
          <path d="M24 38V19" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M24 26C13 26 10 19 11 12c8 0 14 4 13 14Z" fill="#9cab43" />
          <path d="M24 22c0-9 6-14 14-14 1 8-3 15-14 17Z" fill="#6f985a" />
          <path d="M24 38c-4-5-9-6-14-6m14 6c4-5 9-6 14-6" stroke="#9a7540" strokeWidth="2" strokeLinecap="round" />
          <path d="M8 40h32" stroke="#9a7540" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </span>
      <span>
        <span className="brand-title block">Raíz Dóna</span>
        <span className="brand-subtitle block">Fundación Semillas de Amor</span>
      </span>
    </Link>
  );
}

export default function Home() {
  return (
    <main className="site-shell">
      <header className="site-header">
        <Brand />
        <span className="internal-label">
          <span className="internal-dot" />
          Espacio de gestión interna
        </span>
      </header>

      <section className="hero">
        <div className="hero-copy-column">
          <div className="eyebrow">Gestión transparente · La Calera</div>
          <h1>
            Cada aporte ayuda a <span>hacer florecer</span> nuevas oportunidades.
          </h1>
          <p className="hero-copy">
            Un espacio para consultar el avance de las metas, acompañar cada donación
            y dar seguimiento a los recursos destinados a la fundación.
          </p>
          <span className="network-pill">
            <span className="network-dot" />
            Stellar Testnet · Entorno de pruebas sin dinero real
          </span>
        </div>

        <aside className="hero-note">
          <span className="note-icon" aria-hidden="true">✿</span>
          <h2>Sembramos amor, cultivamos oportunidades y acompañamos cada paso.</h2>
          <p>
            Una herramienta de apoyo para una gestión clara y responsable de los aportes.
          </p>
        </aside>
      </section>

      <section className="goals-section" aria-labelledby="goals-heading">
        <div className="section-heading">
          <div className="eyebrow">Seguimiento de aportes</div>
          <h2 id="goals-heading">Metas de donación</h2>
          <p>Selecciona una meta para consultar su avance y estado en la red.</p>
        </div>

        <div className="goal-grid">
          {GOALS.map((id) => (
            <Link className="goal-tile" href={`/goals/${id}`} key={id}>
              <div className="tile-top">
                <span className="tile-number">{String(id).padStart(2, "0")}</span>
                <span className="tile-type">Meta de apoyo</span>
              </div>
              <h3>Meta #{id}</h3>
              <span className="tile-link">
                Consultar avance <span className="tile-arrow" aria-hidden="true">→</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <footer className="site-footer">
        <span>Raíz Dóna · Fundación Semillas de Amor</span>
        <span>La Calera · Gestión interna de aportes</span>
      </footer>
    </main>
  );
}
