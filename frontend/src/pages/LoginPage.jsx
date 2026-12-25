import { Link } from 'react-router-dom';

function LoginPage() {
  return (
    <section className="placeholder-card" aria-labelledby="login-heading">
      <p className="eyebrow">Welcome back</p>
      <h1 id="login-heading">Login</h1>
      <p>
        The sign-in interface will be added in a later milestone. This page is
        currently a layout placeholder.
      </p>
      <Link className="text-link" to="/register">
        New here? Visit the registration page
      </Link>
    </section>
  );
}

export default LoginPage;
