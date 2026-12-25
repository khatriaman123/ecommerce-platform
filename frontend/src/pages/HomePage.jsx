import { Link } from 'react-router-dom';

function HomePage() {
  return (
    <section className="home-hero" aria-labelledby="home-heading">
      <p className="eyebrow">A better way to shop</p>
      <h1 id="home-heading">E-Commerce Platform</h1>
      <p className="hero-copy">
        A thoughtful storefront is taking shape. This foundation is ready for
        the next steps in the shopping experience.
      </p>
      <div className="hero-actions">
        <Link className="button-link" to="/register">Create an account</Link>
        <Link className="button-link button-link-secondary" to="/login">
          Sign in
        </Link>
      </div>
    </section>
  );
}

export default HomePage;
