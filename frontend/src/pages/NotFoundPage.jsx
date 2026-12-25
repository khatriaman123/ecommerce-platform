import { Link } from 'react-router-dom';

function NotFoundPage() {
  return (
    <section className="placeholder-card" aria-labelledby="not-found-heading">
      <p className="eyebrow">404 · Page not found</p>
      <h1 id="not-found-heading">This page isn't here</h1>
      <p>The address may be incorrect, or the page may have moved.</p>
      <Link className="text-link" to="/">
        Return to home
      </Link>
    </section>
  );
}

export default NotFoundPage;
