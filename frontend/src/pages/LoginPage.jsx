import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthPageLayout from '../components/AuthPageLayout.jsx';
import PasswordField from '../components/PasswordField.jsx';
import TextField from '../components/TextField.jsx';
import { isValidEmail } from '../utils/authValidation.js';

function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};

    if (!email.trim()) {
      nextErrors.email = 'Enter your email address.';
    } else if (!isValidEmail(email)) {
      nextErrors.email = 'Enter a valid email address, such as name@example.com.';
    }

    if (!password) {
      nextErrors.password = 'Enter your password.';
    }

    setErrors(nextErrors);
    setMessage(
      Object.keys(nextErrors).length === 0
        ? 'This is a demo. You are not signed in and no account data was sent.'
        : '',
    );
  }

  return (
    <AuthPageLayout
      eyebrow="Welcome back"
      title="Sign in"
      titleId="login-heading"
      description="Sign in to pick up where you left off."
    >
      <form className="auth-form" noValidate onSubmit={handleSubmit}>
        <TextField
          id="login-email"
          name="email"
          label="Email address"
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setErrors((current) => ({ ...current, email: '' }));
            setMessage('');
          }}
          placeholder="you@example.com"
          autoComplete="email"
          error={errors.email}
        />
        <PasswordField
          id="login-password"
          name="password"
          label="Password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setErrors((current) => ({ ...current, password: '' }));
            setMessage('');
          }}
          placeholder="Enter your password"
          autoComplete="current-password"
          error={errors.password}
        />
        <div className="auth-form-options">
          <Link className="auth-inline-link" to="/forgot-password">
            Forgot password?
          </Link>
        </div>
        <button className="button-link auth-submit" type="submit">Sign in</button>
        {message && <p className="form-message" role="status">{message}</p>}
        <p className="auth-switch">
          New to the platform? <Link to="/register">Create an account</Link>
        </p>
      </form>
    </AuthPageLayout>
  );
}

export default LoginPage;
