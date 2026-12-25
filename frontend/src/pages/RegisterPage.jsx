import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthPageLayout from '../components/AuthPageLayout.jsx';
import PasswordField from '../components/PasswordField.jsx';
import PasswordStrength from '../components/PasswordStrength.jsx';
import TextField from '../components/TextField.jsx';
import useAuth from '../hooks/useAuth.js';
import { getPasswordStrength, isValidEmail } from '../utils/authValidation.js';

function RegisterPage() {
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const passwordStrength = getPasswordStrength(password);

  function handlePasswordChange(event) {
    setPassword(event.target.value);
    setErrors((current) => ({
      ...current,
      password: '',
      confirmPassword: '',
    }));
    setMessage('');
    setApiError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};

    if (!fullName.trim()) {
      nextErrors.fullName = 'Enter your full name.';
    }
    if (!email.trim()) {
      nextErrors.email = 'Enter your email address.';
    } else if (!isValidEmail(email)) {
      nextErrors.email = 'Enter a valid email address, such as name@example.com.';
    }
    if (!password) {
      nextErrors.password = 'Create a password.';
    } else if (password.length < 8) {
      nextErrors.password = 'Your password must be at least 8 characters.';
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Enter your password again to confirm it.';
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Those passwords do not match. Try again.';
    }
    if (!acceptedTerms) {
      nextErrors.terms = 'Please agree to the Terms and Conditions to continue.';
    }

    setErrors(nextErrors);
    setMessage('');
    setApiError('');

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });
      setMessage('Your account has been created. You can now sign in.');
      setPassword('');
      setConfirmPassword('');
    } catch (error) {
      setApiError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthPageLayout
      eyebrow="A good place to start"
      title="Create your account"
      titleId="register-heading"
      description="A few details and you're ready to explore."
    >
      <form className="auth-form" noValidate onSubmit={handleSubmit}>
        <TextField
          id="register-name"
          name="fullName"
          label="Full name"
          value={fullName}
          onChange={(event) => {
            setFullName(event.target.value);
            setErrors((current) => ({ ...current, fullName: '' }));
            setMessage('');
            setApiError('');
          }}
          placeholder="Your full name"
          autoComplete="name"
          error={errors.fullName}
        />
        <TextField
          id="register-email"
          name="email"
          label="Email address"
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setErrors((current) => ({ ...current, email: '' }));
            setMessage('');
            setApiError('');
          }}
          placeholder="you@example.com"
          autoComplete="email"
          error={errors.email}
        />
        <PasswordField
          id="register-password"
          name="password"
          label="Password"
          value={password}
          onChange={handlePasswordChange}
          placeholder="At least 8 characters"
          autoComplete="new-password"
          minLength={8}
          error={errors.password}
        />
        <PasswordStrength password={password} strength={passwordStrength} />
        <PasswordField
          id="register-confirm-password"
          name="confirmPassword"
          label="Confirm password"
          value={confirmPassword}
          onChange={(event) => {
            setConfirmPassword(event.target.value);
            setErrors((current) => ({ ...current, confirmPassword: '' }));
            setMessage('');
            setApiError('');
          }}
          placeholder="Enter your password again"
          autoComplete="new-password"
          error={errors.confirmPassword}
        />
        <div className="terms-field">
          <label className="terms-label" htmlFor="register-terms">
            <input
              id="register-terms"
              name="terms"
              type="checkbox"
              required
              checked={acceptedTerms}
              onChange={(event) => {
                setAcceptedTerms(event.target.checked);
                setErrors((current) => ({ ...current, terms: '' }));
                setMessage('');
                setApiError('');
              }}
              aria-invalid={Boolean(errors.terms)}
              aria-describedby={errors.terms ? 'register-terms-error' : undefined}
            />
            <span>I agree to the Terms and Conditions.</span>
          </label>
          {errors.terms && (
            <p className="field-error" id="register-terms-error">{errors.terms}</p>
          )}
        </div>
        <button className="button-link auth-submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </button>
        {apiError && <p className="auth-api-error" role="alert">{apiError}</p>}
        {message && <p className="form-message" role="status">{message}</p>}
        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </AuthPageLayout>
  );
}

export default RegisterPage;
