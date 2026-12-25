import { useState } from 'react';

function NewsletterSection() {
  const [message, setMessage] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    setMessage('Thanks for your interest. Newsletter sign-up is a demo and no email was sent.');
    event.currentTarget.reset();
  }

  return (
    <section className="newsletter-section" id="newsletter" aria-labelledby="newsletter-heading">
      <div className="newsletter-copy">
        <p className="eyebrow">A note from us</p>
        <h2 id="newsletter-heading">Good things, occasionally.</h2>
        <p>Get thoughtful finds and a little inspiration delivered to your inbox.</p>
      </div>
      <form className="newsletter-form" onSubmit={handleSubmit}>
        <label className="visually-hidden" htmlFor="newsletter-email">
          Email address
        </label>
        <div className="newsletter-form-row">
          <input
            id="newsletter-email"
            name="email"
            type="email"
            placeholder="Your email address"
            autoComplete="email"
            required
          />
          <button className="button-link" type="submit">Subscribe</button>
        </div>
        <p className="newsletter-note">No spam, just the occasional good thing.</p>
        <p className="newsletter-status" role="status" aria-live="polite">{message}</p>
      </form>
    </section>
  );
}

export default NewsletterSection;
