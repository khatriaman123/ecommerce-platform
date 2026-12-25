import { Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';

function AccountPage() {
  const { user } = useAuth();

  return (
    <section className="profile-card" aria-labelledby="account-heading">
      <p className="eyebrow">Your account</p>
      <h1 id="account-heading">Welcome, {user.fullName}</h1>
      <p className="profile-intro">
        This simple profile confirms your session with the authentication API.
      </p>
      <dl className="profile-details">
        <div>
          <dt>Email address</dt>
          <dd>{user.email}</dd>
        </div>
        <div>
          <dt>Role</dt>
          <dd>{user.role}</dd>
        </div>
        <div>
          <dt>Account status</dt>
          <dd>{user.accountStatus}</dd>
        </div>
      </dl>
      <Link className="text-link" to="/">Continue shopping</Link>
    </section>
  );
}

export default AccountPage;
