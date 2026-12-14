
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Clock, User, Store } from "lucide-react";
import { useAuth } from "../context/authContextValue";

export default function Register() {
  const { register, user, loading } = useAuth();
  const navigate = useNavigate();

  const [accountType, setAccountType] = useState("customer");
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return (
      <Navigate
        to={["business_owner", "staff"].includes(user.role) ? "/business" : "/dashboard"}
        replace
      />
    );
  }

  const updateField = (event) => {
    setForm({
      ...form,
      [event.target.name]: event.target.value,
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const newUser = await register(form, accountType);

      navigate(
        ["business_owner", "staff"].includes(newUser.role) ? "/business" : "/dashboard",
        { replace: true }
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to create your account. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-brand-panel">
        <Link to="/" className="brand-logo">
          <span className="brand-icon">
            <Clock size={23} />
          </span>
          QueueLess
        </Link>

        <div className="brand-content">
          <span className="eyebrow">JOIN QUEUELESS</span>
          <h1>
            Your time
            <br />
            matters.
          </h1>
          <p>
            Create an account to book services or manage
            customer queues for your business.
          </p>

          <div className="brand-points">
            <span>Simple appointment booking</span>
            <span>QR-based check-in</span>
            <span>Real-time queue management</span>
          </div>
        </div>

        <p className="brand-footer">Spend less time waiting.</p>
      </section>

      <section className="auth-form-panel">
        <div className="auth-form-wrap">
          <div className="mobile-brand">
            <span className="brand-icon">
              <Clock size={22} />
            </span>
            QueueLess
          </div>

          <div className="auth-heading">
            <span className="eyebrow">GET STARTED</span>
            <h2>Create your account</h2>
            <p>Choose how you want to use QueueLess.</p>
          </div>

          <div className="account-type-selector">
            <button
              type="button"
              className={
                accountType === "customer"
                  ? "account-option active"
                  : "account-option"
              }
              onClick={() => setAccountType("customer")}
              aria-pressed={accountType === "customer"}
            >
              <User size={20} />
              <span>
                <strong>Customer</strong>
                <small>Book and track queues</small>
              </span>
            </button>

            <button
              type="button"
              className={
                accountType === "business_owner"
                  ? "account-option active"
                  : "account-option"
              }
              onClick={() => setAccountType("business_owner")}
              aria-pressed={accountType === "business_owner"}
            >
              <Store size={20} />
              <span>
                <strong>Business owner</strong>
                <small>Manage your business</small>
              </span>
            </button>
          </div>

          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form">
            <label htmlFor="name">Full name</label>
            <input
              id="name"
              name="name"
              type="text"
              placeholder="Enter your full name"
              value={form.name}
              onChange={updateField}
              autoComplete="name"
              required
            />

            <label htmlFor="email">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={updateField}
              autoComplete="email"
              required
            />

            <label htmlFor="password">Password</label>
            <div className="password-field">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="At least 8 characters"
                value={form.password}
                onChange={updateField}
                autoComplete="new-password"
                minLength={8}
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff size={19} />
                ) : (
                  <Eye size={19} />
                )}
              </button>
            </div>

            <button
              type="submit"
              className="auth-submit"
              disabled={submitting || loading}
            >
              {submitting ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>

          <p className="auth-legal">
            By creating an account, you agree to use QueueLess responsibly.
          </p>
        </div>
      </section>
    </main>
  );
}
