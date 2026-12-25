import { Link } from 'react-router-dom';

function AuthPageLayout({ eyebrow, title, titleId, description, children }) {
  return (
    <section className="auth-page" aria-labelledby={titleId}>
      <aside className="auth-story">
        <Link className="auth-brand" to="/" aria-label="E-Commerce Platform home">
          <span className="brand-mark" aria-hidden="true">E</span>
          <span className="brand-name">E-Commerce<span>Platform</span></span>
        </Link>
        <div className="auth-story-message">
          <p className="auth-story-kicker">Thoughtful shopping, made simple</p>
          <p className="auth-story-headline">A good find feels like it was meant for you.</p>
          <p className="auth-story-description">
            Discover useful, well-chosen things for your home, wardrobe, and
            everyday.
          </p>
        </div>
        <p className="auth-story-footer">Curated for everyday.</p>
      </aside>
      <div className="auth-panel">
        <header className="auth-panel-header">
          <p className="eyebrow">{eyebrow}</p>
          <h1 id={titleId}>{title}</h1>
          <p>{description}</p>
        </header>
        {children}
      </div>
    </section>
  );
}

export default AuthPageLayout;
