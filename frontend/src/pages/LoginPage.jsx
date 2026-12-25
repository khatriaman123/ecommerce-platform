import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthPageLayout from '../components/AuthPageLayout.jsx';
import PasswordField from '../components/PasswordField.jsx';
import TextField from '../components/TextField.jsx';
import useAuth from '../hooks/useAuth.js';
import { isValidEmail } from '../utils/authValidation.js';

function getSafeReturnPath(path) {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//')
    ? path
    : '/account';
}

function LoginPage() {
  const { authError, clearAuthError, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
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
    setApiError('');
    clearAuthError();

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(getSafeReturnPath(location.state?.from), { replace: true });
    } catch (error) {
      setApiError(error.message);
    } finally {
      setIsSubmitting(false);
    }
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
            setApiError('');
            clearAuthError();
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
            setApiError('');
            clearAuthError();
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
        <button className="button-link auth-submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </button>
        {(apiError || authError) && (
          <p className="auth-api-error" role="alert">{apiError || authError}</p>
        )}
        <p className="auth-switch">
          New to the platform? <Link to="/register">Create an account</Link>
        </p>
      </form>
    </AuthPageLayout>
  );
}

export default LoginPage;
