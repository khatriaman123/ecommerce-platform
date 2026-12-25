import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthPageLayout from '../components/AuthPageLayout.jsx';
import TextField from '../components/TextField.jsx';
import { isValidEmail } from '../utils/authValidation.js';

function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    setMessage('');

    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Enter a valid email address, such as name@example.com.');
      return;
    }

    setError('');
    setMessage('This is a demo. No password reset email was sent.');
  }

  return (
    <AuthPageLayout
      eyebrow="Account help"
      title="Forgot your password?"
      titleId="forgot-password-heading"
      description="Enter the email address associated with your account."
    >
      <form className="auth-form" noValidate onSubmit={handleSubmit}>
        <TextField
          id="forgot-email"
          name="email"
          label="Email address"
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setError('');
            setMessage('');
          }}
          placeholder="you@example.com"
          autoComplete="email"
          error={error}
        />
        <button className="button-link auth-submit" type="submit">
          Continue
        </button>
        {message && <p className="form-message" role="status">{message}</p>}
        <p className="auth-switch">
          Remembered it? <Link to="/login">Back to sign in</Link>
        </p>
      </form>
    </AuthPageLayout>
  );
}

export default ForgotPasswordPage;
