import Image from "next/image";
import Link from "next/link";

const GOALS = [1, 2, 3];
const FOUNDATION_LOGO =
  "https://semillasdeamor.com.co/wp-content/uploads/2026/09/cropped-Enhance_the_quality_and_resolution_2K_202609031553-removebg-preview-1.png";

function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Raíz Dóna, inicio">
      <Image
        src={FOUNDATION_LOGO}
        alt="Fundación Semillas de Amor La Calera"
        width={72}
        height={72}
        unoptimized
        className="brand-logo"
        priority
      />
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
        <span className="internal-label"><span className="internal-dot" />Espacio de gestión interna</span>
      </header>

      <section className="hero">
        <div>
          <div className="eyebrow">Gestión transparente · La Calera</div>
          <h1>Cada aporte ayuda a <span>hacer florecer</span> nuevas oportunidades.</h1>
          <p className="hero-copy">
            Un espacio para consultar el avance de las metas, acompañar cada donación
            y dar seguimiento a los recursos destinados a la fundación.
          </p>
          <span className="network-pill">Stellar Testnet · Entorno de pruebas sin dinero real</span>
        </div>
        <aside className="hero-note">
          <span className="note-icon" aria-hidden="true">✿</span>
          <h2>Sembramos amor, cultivamos oportunidades y acompañamos cada paso.</h2>
          <p>Una herramienta de apoyo para una gestión clara y responsable de los aportes.</p>
        </aside>
      </section>

      <section aria-labelledby="goals-heading">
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
              <span className="tile-link">Consultar avance <span className="tile-arrow" aria-hidden="true">→</span></span>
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
