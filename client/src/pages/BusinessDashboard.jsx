import { useCallback, useEffect, useState } from "react";
import {
  LogOut, ScanLine, Building2, CheckCircle, AlertCircle,
  Keyboard, RefreshCw, Users, Clock, Play, Check, PhoneCall
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../lib/api";
import QRScanner from "../components/QRScanner";

export default function BusinessDashboard() {
  const { user, logout } = useAuth();

  const [businesses, setBusinesses] = useState([]);
  const [selectedBusiness, setSelectedBusiness] = useState("");
  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState(false);
  const [manualToken, setManualToken] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [scannerEnabled, setScannerEnabled] = useState(false);

  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [queueActionLoading, setQueueActionLoading] = useState(false);

  const isOwner = user?.role === "business_owner";

  useEffect(() => {
    const loadBusinesses = async () => {
      try {
        const endpoint = user?.role === "staff"
          ? "/businesses/my/assigned"
          : "/businesses/my";

        const response = await api.get(endpoint);
        const items = response.data.businesses || [];

        setBusinesses(items);

        if (items.length > 0) {
          setSelectedBusiness(items[0]._id);
        }
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load your businesses.");
      } finally {
        setLoading(false);
      }
    };

    loadBusinesses();
  }, [user]);

  const loadOverview = useCallback(async (showLoader = false) => {
    if (!selectedBusiness) return;

    if (showLoader) setOverviewLoading(true);

    try {
      const response = await api.get(
        `/queue/business-overview/${selectedBusiness}`
      );
      setOverview(response.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load queue information."
      );
    } finally {
      if (showLoader) setOverviewLoading(false);
    }
  }, [selectedBusiness]);

  useEffect(() => {
    if (!selectedBusiness) return;

    loadOverview(true);

    const interval = setInterval(() => {
      loadOverview(false);
    }, 15000);

    return () => clearInterval(interval);
  }, [selectedBusiness, loadOverview]);

  const handleCheckIn = useCallback(async (token) => {
    if (!selectedBusiness || checkingIn) return;

    setCheckingIn(true);
    setError("");
    setResult(null);
    setScannerEnabled(false);

    try {
      const response = await api.post(
        `/queue/staff-check-in/${selectedBusiness}`,
        { checkInToken: token }
      );

      setResult(response.data.booking);
      setManualToken("");
      await loadOverview(false);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "QR check-in failed. Please try again."
      );
    } finally {
      setCheckingIn(false);
    }
  }, [selectedBusiness, checkingIn, loadOverview]);

  const handleManualCheckIn = async (event) => {
    event.preventDefault();

    if (!manualToken.trim()) {
      setError("Please enter a QR token.");
      return;
    }

    await handleCheckIn(manualToken.trim());
  };

  const handleQueueAction = async (queueId, action) => {
    if (!isOwner || queueActionLoading) return;

    const messages = {
      "call-next": "Call next customer",
      start: "Start serving this customer",
      complete: "Complete this service"
    };

    if (!window.confirm(`${messages[action]}?`)) return;

    setQueueActionLoading(true);
    setError("");

    try {
      await api.post(`/queue/${queueId}/${action}`);
      await loadOverview(false);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        `Unable to perform: ${messages[action]}.`
      );
    } finally {
      setQueueActionLoading(false);
    }
  };

  if (loading) {
    return <div className="business-loading">Loading business dashboard...</div>;
  }

  return (
    <div className="business-dashboard">
      <header className="business-header">
        <div className="business-brand">
          <Building2 size={25} />
          <div>
            <h1>QueueLess</h1>
            <span>Business Management</span>
          </div>
        </div>

        <div className="business-user">
          <div>
            <strong>{user?.name}</strong>
            <span>{user?.role?.replace("_", " ")}</span>
          </div>
          <button className="business-logout" onClick={logout}>
            <LogOut size={17} /> Logout
          </button>
        </div>
      </header>

      <main className="business-main">
        <section className="business-welcome">
          <div>
            <span className="business-eyebrow">BUSINESS WORKSPACE</span>
            <h2>Queue Management</h2>
            <p>Monitor waiting customers and manage customer arrivals.</p>
          </div>
          <div className="business-role">
            {isOwner ? "Owner Workspace" : "Staff Workspace"}
          </div>
        </section>

        {error && (
          <div className="business-alert business-alert-error">
            <AlertCircle size={19} />
            {error}
          </div>
        )}

        {businesses.length === 0 ? (
          <section className="business-panel">
            <Building2 size={35} />
            <h3>No business assigned</h3>
            <p>
              {user?.role === "staff"
                ? "Ask your business owner to assign you to a business."
                : "Create a business before managing its queue."}
            </p>
          </section>
        ) : (
          <>
            <section className="business-panel">
              <label htmlFor="business-select">Select business</label>
              <select
                id="business-select"
                value={selectedBusiness}
                onChange={(event) => {
                  setSelectedBusiness(event.target.value);
                  setResult(null);
                  setOverview(null);
                  setError("");
                  setScannerEnabled(false);
                }}
              >
                {businesses.map((business) => (
                  <option key={business._id} value={business._id}>
                    {business.name} — {business.city}
                  </option>
                ))}
              </select>

              {businesses
                .filter((business) => business._id === selectedBusiness)
                .map((business) => (
                  <p className="business-address" key={business._id}>
                    {business.category} · {business.address}, {business.city}
                  </p>
                ))}
            </section>

            <section className="business-panel queue-overview-panel">
              <div className="queue-section-heading">
                <div>
                  <span className="business-eyebrow">LIVE QUEUE</span>
                  <h3>Today's Queue Overview</h3>
                </div>
                <button
                  className="business-secondary-button"
                  onClick={() => loadOverview(true)}
                  disabled={overviewLoading}
                >
                  <RefreshCw size={16} />
                  {overviewLoading ? "Refreshing..." : "Refresh"}
                </button>
              </div>

              {!overview && overviewLoading ? (
                <p>Loading queue information...</p>
              ) : !overview ? (
                <p>No queue information available.</p>
              ) : (
                <>
                  <div className="queue-summary-grid">
                    <div className="queue-summary-card">
                      <Users size={21} />
                      <span>Active queues</span>
                      <strong>{overview.queueCount}</strong>
                    </div>
                    <div className="queue-summary-card">
                      <Clock size={21} />
                      <span>Waiting customers</span>
                      <strong>
                        {overview.queues.reduce(
                          (total, queue) => total + queue.totalWaiting, 0
                        )}
                      </strong>
                    </div>
                  </div>

                  {overview.queues.length === 0 ? (
                    <p>No queues have been created for today yet.</p>
                  ) : (
                    overview.queues.map((queue) => (
                      <div className="queue-service-card" key={queue.id}>
                        <div className="queue-service-heading">
                          <div>
                            <h4>{queue.service?.name || "Service"}</h4>
                            <p>
                              Average service time: {queue.averageServiceDuration} minutes
                            </p>
                          </div>
                          <span className="queue-waiting-badge">
                            {queue.totalWaiting} waiting
                          </span>
                        </div>

                        <div className="queue-active-customer">
                          <h4>Currently Active</h4>
                          {queue.activeBooking ? (
                            <div className="queue-customer-row">
                              <strong>Token #{queue.activeBooking.tokenNumber}</strong>
                              <span>
                                {queue.activeBooking.customer?.name || "Customer"}
                              </span>
                              <span className="queue-status">
                                {queue.activeBooking.status}
                              </span>
                            </div>
                          ) : (
                            <p>No customer is currently being served.</p>
                          )}
                        </div>

                        <div className="queue-waiting-list">
                          <h4>Waiting Customers</h4>
                          {queue.waitingBookings.length === 0 ? (
                            <p>No checked-in customers are waiting.</p>
                          ) : (
                            queue.waitingBookings.map((booking) => (
                              <div className="queue-customer-row" key={booking._id}>
                                <strong>Token #{booking.tokenNumber}</strong>
                                <span>
                                  {booking.customer?.name || "Customer"}
                                </span>
                                <span className="queue-status">
                                  {booking.status}
                                </span>
                              </div>
                            ))
                          )}
                        </div>

                        {isOwner && (
                          <div className="queue-actions">
                            {!queue.activeBooking ? (
                              <button
                                className="business-primary-button"
                                disabled={queueActionLoading || queue.totalWaiting === 0}
                                onClick={() => handleQueueAction(queue.id, "call-next")}
                              >
                                <PhoneCall size={16} /> Call Next
                              </button>
                            ) : queue.activeBooking.status === "CALLED" ? (
                              <button
                                className="business-primary-button"
                                disabled={queueActionLoading}
                                onClick={() => handleQueueAction(queue.id, "start")}
                              >
                                <Play size={16} /> Start Serving
                              </button>
                            ) : queue.activeBooking.status === "SERVING" ? (
                              <button
                                className="business-primary-button"
                                disabled={queueActionLoading}
                                onClick={() => handleQueueAction(queue.id, "complete")}
                              >
                                <Check size={16} /> Complete Service
                              </button>
                            ) : null}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                  <p className="queue-auto-refresh-note">
                    Automatically refreshes every 15 seconds.
                  </p>
                </>
              )}
            </section>

            <section className="business-panel scanner-panel">
              <div className="scanner-heading">
                <div className="scanner-icon"><ScanLine size={23} /></div>
                <div>
                  <h3>Customer QR Check-in</h3>
                  <p>Scan the QR code displayed on the customer's ticket.</p>
                </div>
              </div>

              {!scannerEnabled ? (
                <button
                  className="business-primary-button"
                  onClick={() => {
                    setError("");
                    setResult(null);
                    setScannerEnabled(true);
                  }}
                  disabled={!selectedBusiness || checkingIn}
                >
                  <ScanLine size={18} /> Start QR Scanner
                </button>
              ) : (
                <>
                  <QRScanner
                    onScan={handleCheckIn}
                    disabled={checkingIn || !selectedBusiness}
                  />
                  <button
                    className="business-secondary-button"
                    onClick={() => setScannerEnabled(false)}
                  >
                    Stop Scanner
                  </button>
                </>
              )}

              {checkingIn && (
                <p className="business-processing">Verifying customer ticket...</p>
              )}
            </section>

            <section className="business-panel">
              <div className="scanner-heading">
                <Keyboard size={23} />
                <div>
                  <h3>Manual Check-in</h3>
                  <p>Use this if the camera cannot scan the QR code.</p>
                </div>
              </div>

              <form className="manual-checkin-form" onSubmit={handleManualCheckIn}>
                <input
                  type="text"
                  value={manualToken}
                  onChange={(event) => setManualToken(event.target.value)}
                  placeholder="Enter QR token"
                  autoComplete="off"
                />
                <button
                  type="submit"
                  className="business-primary-button"
                  disabled={checkingIn || !selectedBusiness}
                >
                  Verify Ticket
                </button>
              </form>
            </section>

            {result && (
              <section className="business-result">
                <CheckCircle size={28} />
                <div>
                  <h3>Customer checked in successfully!</h3>
                  <p>Token #{result.tokenNumber}</p>
                  <span>Status: {result.status}</span>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
