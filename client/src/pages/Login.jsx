import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Clock, ArrowRight } from "lucide-react";
import { useAuth } from "../context/authContextValue";

export default function Login() {
  const { login, user, loading } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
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

  const handleChange = (event) => {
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
      const loggedInUser = await login(form);

      navigate(
        ["business_owner", "staff"].includes(loggedInUser.role)
          ? "/business"
          : "/dashboard",
        { replace: true }
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to login. Please try again."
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
          <span className="eyebrow">SMARTER WAITING STARTS HERE</span>
          <h1>
            Less waiting.
            <br />
            More living.
          </h1>
          <p>
            Book your place in line, check in with a QR code,
            and stay updated while you wait.
          </p>

          <div className="brand-points">
            <span>Virtual queue booking</span>
            <span>QR-based check-in</span>
            <span>Live queue updates</span>
          </div>
        </div>

        <p className="brand-footer">
          A smarter way to manage your time.
        </p>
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
            <span className="eyebrow">WELCOME BACK</span>
            <h2>Sign in to your account</h2>
            <p>Enter your details to continue to QueueLess.</p>
          </div>

          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={handleChange}
              autoComplete="email"
              required
            />

            <label htmlFor="password">Password</label>

            <div className="password-field">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={form.password}
                onChange={handleChange}
                autoComplete="current-password"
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
              {submitting ? "Signing in..." : "Sign in"}
              {!submitting && <ArrowRight size={18} />}
            </button>
          </form>

          <p className="auth-switch">
            Don't have an account? <Link to="/register">Create account</Link>
          </p>

          <p className="auth-legal">
            By continuing, you agree to use QueueLess responsibly.
          </p>
        </div>
      </section>
    </main>
  );
}
