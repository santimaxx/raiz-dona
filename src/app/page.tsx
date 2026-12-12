import Image from "next/image";
import Link from "next/link";

const GOALS = [1, 2, 3];
const FOUNDATION_LOGO =
  "https://semillasdeamor.com.co/wp-content/uploads/2026/09/cropped-Enhance_the_quality_and_resolution_2K_202609031553-removebg-preview-1.png";

function BrandHeader() {
  return (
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
  );
}

export default function Home() {
  return (
    <main className="app-shell">
      <BrandHeader />

      <section className="hero">
        <div>
          <span className="eyebrow">Gestión transparente · La Calera</span>
          <h1>
            Cada aporte ayuda a <span>hacer florecer</span> nuevas oportunidades.
          </h1>
          <p className="hero-copy">
            Un espacio para consultar el avance de las metas, acompañar cada
            donación y dar seguimiento a los recursos destinados a la fundación.
          </p>
          <span className="hero-note">
            <span aria-hidden="true">✦</span>
            Stellar Testnet · Entorno de pruebas sin dinero real
          </span>
        </div>
        <aside className="hero-aside">
          <div className="hero-aside-mark" aria-hidden="true">✿</div>
          <p>Sembramos amor, cultivamos oportunidades y acompañamos cada paso.</p>
          <small>Una herramienta de apoyo para una gestión clara y responsable de los aportes.</small>
        </aside>
      </section>

      <section aria-labelledby="goals-title">
        <div className="section-head">
          <div>
            <p className="section-kicker">Seguimiento de aportes</p>
            <h2 id="goals-title">Metas de donación</h2>
            <p className="section-description">
              Selecciona una meta para consultar su avance y estado en la red.
            </p>
          </div>
        </div>

        <div className="goal-grid">
          {GOALS.map((id) => (
            <Link className="goal-link" href={`/goals/${id}`} key={id}>
              <div>
                <div className="goal-link-top">
                  <span className="goal-number">{String(id).padStart(2, "0")}</span>
                  <span className="goal-link-label">Meta de apoyo</span>
                </div>
                <h3>Meta #{id}</h3>
              </div>
              <div className="goal-link-bottom">
                <span>Consultar avance</span>
                <span className="arrow-circle" aria-hidden="true">→</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <footer className="site-footer">
        Fundación Semillas de Amor La Calera · Cada semilla cuenta.
      </footer>
    </main>
  );
}
