import { useCallback, useEffect, useRef, useState } from "react";
import {
  LogOut, ScanLine, Building2, CheckCircle, AlertCircle,
  Keyboard, RefreshCw, Users, Clock, Play, Check, PhoneCall
} from "lucide-react";
import { io } from "socket.io-client";
import { useAuth } from "../context/authContextValue";
import api from "../lib/api";
import BusinessManagement from "../components/BusinessManagement";
import { lazy, Suspense } from "react";

const QRScanner = lazy(() => import("../components/QRScanner"));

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
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [queueActionLoading, setQueueActionLoading] = useState(false);
  const [dashboardView, setDashboardView] = useState("queue");
  const desiredQueueIdsRef = useRef(new Set());
  const syncQueueRoomsRef = useRef(null);

  const isOwner = user?.role === "business_owner";
  const canManageQueue = ["business_owner", "staff"].includes(user?.role);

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

  const fetchOverview = useCallback(async () => {
    if (!selectedBusiness) return;

    const response = await api.get(
      `/queue/business-overview/${selectedBusiness}`
    );
    return response.data;
  }, [selectedBusiness]);

  const loadOverview = useCallback(async () => {
    try {
      const data = await fetchOverview();
      if (data) setOverview(data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load queue information."
      );
    } finally {
      setOverviewLoading(false);
    }
  }, [fetchOverview]);

  const loadOverviewRef = useRef(loadOverview);

  useEffect(() => {
    loadOverviewRef.current = loadOverview;
  }, [loadOverview]);

  useEffect(() => {
    const token = sessionStorage.getItem("queueless_token");
    if (!token) return undefined;

    const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";
    const socket = io(new URL(apiUrl, window.location.origin).origin, {
      auth: { token }
    });
    const joinedQueueIds = new Set();
    const joiningQueueIds = new Set();

    const syncQueueRooms = () => {
      for (const queueId of joinedQueueIds) {
        if (!desiredQueueIdsRef.current.has(queueId)) {
          socket.emit("queue:leave", queueId);
          joinedQueueIds.delete(queueId);
        }
      }

      for (const queueId of desiredQueueIdsRef.current) {
        if (
          joinedQueueIds.has(queueId) ||
          joiningQueueIds.has(queueId)
        ) {
          continue;
        }

        joiningQueueIds.add(queueId);
        socket.emit("queue:join", queueId, (response) => {
          joiningQueueIds.delete(queueId);

          if (response?.success && desiredQueueIdsRef.current.has(queueId)) {
            joinedQueueIds.add(queueId);
          } else if (response?.success) {
            socket.emit("queue:leave", queueId);
          } else {
            console.error(
              "Unable to join queue updates:",
              response?.message || "Unknown Socket.IO error"
            );
          }
        });
      }
    };

    const handleDisconnect = () => {
      joinedQueueIds.clear();
      joiningQueueIds.clear();
    };

    const handleQueueUpdated = (event) => {
      if (desiredQueueIdsRef.current.has(String(event?.queueId))) {
        loadOverviewRef.current();
      }
    };

    syncQueueRoomsRef.current = syncQueueRooms;
    socket.on("connect", syncQueueRooms);
    socket.on("disconnect", handleDisconnect);
    socket.on("queue:updated", handleQueueUpdated);

    return () => {
      socket.off("connect", syncQueueRooms);
      socket.off("disconnect", handleDisconnect);
      socket.off("queue:updated", handleQueueUpdated);
      socket.disconnect();
      syncQueueRoomsRef.current = null;
    };
  }, [user?.id]);

  useEffect(() => {
    const queueIds = overview?.business?._id === selectedBusiness
      ? overview.queues.map((queue) => String(queue.id))
      : [];

    desiredQueueIdsRef.current = new Set(queueIds);
    syncQueueRoomsRef.current?.();
  }, [overview, selectedBusiness]);

  useEffect(() => {
    if (!selectedBusiness) return;

    const refreshOverview = () => {
      fetchOverview()
        .then((data) => {
          if (data) setOverview(data);
        })
        .catch((err) => {
          setError(
            err.response?.data?.message ||
            "Unable to load queue information."
          );
        })
        .finally(() => setOverviewLoading(false));
    };

    refreshOverview();

    const interval = setInterval(refreshOverview, 15000);

    return () => clearInterval(interval);
  }, [selectedBusiness, fetchOverview]);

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
      await loadOverview();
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

  const handleBusinessCreated = (business) => {
    setBusinesses((current) => [
      business,
      ...current.filter((item) => item._id !== business._id)
    ]);
    setSelectedBusiness(business._id);
    setOverview(null);
    setOverviewLoading(true);
    setResult(null);
    setError("");
  };

  const handleQueueAction = async (queueId, action) => {
    if (!canManageQueue || queueActionLoading) return;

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
      await loadOverview();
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
            <h2>{dashboardView === "management" ? "Business onboarding & services" : "Queue Management"}</h2>
            <p>
              {dashboardView === "management"
                ? "Manage your business profile and service catalog."
                : "Monitor waiting customers and manage customer arrivals."}
            </p>
          </div>
          <div className="business-welcome-actions">
            {isOwner && (
              <nav className="business-dashboard-tabs" aria-label="Business workspace">
                <button
                  type="button"
                  className={dashboardView === "queue" ? "selected" : ""}
                  onClick={() => setDashboardView("queue")}
                >
                  Queue management
                </button>
                <button
                  type="button"
                  className={dashboardView === "management" ? "selected" : ""}
                  onClick={() => setDashboardView("management")}
                >
                  Business & services
                </button>
              </nav>
            )}
            <div className="business-role">
              {isOwner ? "Owner Workspace" : "Staff Workspace"}
            </div>
          </div>
        </section>

        {error && (
          <div className="business-alert business-alert-error">
            <AlertCircle size={19} />
            {error}
          </div>
        )}

        {isOwner && dashboardView === "management" ? (
          <BusinessManagement
            businesses={businesses}
            selectedBusiness={selectedBusiness}
            onBusinessSelect={setSelectedBusiness}
            onBusinessCreated={handleBusinessCreated}
          />
        ) : businesses.length === 0 ? (
          <section className="business-panel">
            <Building2 size={35} />
            <h3>No business assigned</h3>
            <p>
              {user?.role === "staff"
                ? "Ask your business owner to assign you to a business."
                : "Create a business before managing its queue."}
            </p>
            {isOwner && (
              <button
                className="business-primary-button"
                type="button"
                onClick={() => setDashboardView("management")}
              >
                <Building2 size={17} /> Create business
              </button>
            )}
          </section>
        ) : (
          <>
            <section className="business-panel">
              <label htmlFor="business-select">Select business</label>
              <select
                id="business-select"
                value={selectedBusiness}
                onChange={(event) => {
                  setOverviewLoading(true);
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
                  onClick={() => {
                    setOverviewLoading(true);
                    loadOverview();
                  }}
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
                              <strong className="queue-token">
                                Token #{queue.activeBooking.tokenNumber}
                              </strong>
                              <span className="queue-customer-name">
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
                                <strong className="queue-token">
                                  Token #{booking.tokenNumber}
                                </strong>
                                <span className="queue-customer-name">
                                  {booking.customer?.name || "Customer"}
                                </span>
                                <span className="queue-status">
                                  {booking.status}
                                </span>
                              </div>
                            ))
                          )}
                        </div>

                        {canManageQueue && (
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

            <section className="business-panel checkin-panel scanner-panel">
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
                  <Suspense fallback={<p className="business-processing">Loading QR scanner...</p>}>
                    <QRScanner
                      onScan={handleCheckIn}
                      disabled={checkingIn || !selectedBusiness}
                    />
                  </Suspense>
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

            <section className="business-panel checkin-panel">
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
