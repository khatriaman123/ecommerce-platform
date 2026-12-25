function PasswordStrength({ password, strength }) {
  return (
    <div className={`password-strength strength-${strength.level}`}>
      <div className="strength-bars" aria-hidden="true">
        {[1, 2, 3, 4].map((level) => (
          <span
            className={level <= strength.level ? 'is-filled' : ''}
            key={level}
          />
        ))}
      </div>
      <p role="status" aria-live="polite">
        Password strength: <strong>{password ? strength.label : 'Not entered'}</strong>
      </p>
    </div>
  );
}

export default PasswordStrength;
