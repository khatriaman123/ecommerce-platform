import { Link } from 'react-router-dom';

function RegisterPage() {
  return (
    <section className="placeholder-card" aria-labelledby="register-heading">
      <p className="eyebrow">Get started</p>
      <h1 id="register-heading">Register</h1>
      <p>
        Account creation will be connected in a later milestone. This page is
        currently a layout placeholder.
      </p>
      <Link className="text-link" to="/login">
        Already have an account? Visit the login page
      </Link>
    </section>
  );
}

export default RegisterPage;
