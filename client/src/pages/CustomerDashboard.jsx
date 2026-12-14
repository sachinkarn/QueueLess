import {
  LayoutDashboard, Search, Ticket, Clock, Settings,
  LogOut, Menu, X
} from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "../context/authContextValue";
import BusinessDiscovery from "../components/BusinessDiscovery";
import { createBooking, getBookingStatus } from "../services/customerService";

const navigation = [
  { label: "Overview", icon: LayoutDashboard, id: "overview" },
  { label: "Find Businesses", icon: Search, id: "businesses" },
  { label: "My Bookings", icon: Ticket, id: "bookings" },
];

export default function CustomerDashboard() {
  const { user, logout } = useAuth();
  const [bookingResult, setBookingResult] = useState(() => {
    try {
      const savedUser = JSON.parse(
        sessionStorage.getItem("queueless_user") || "null"
      );
      const customerId = savedUser?.id || savedUser?._id;

      if (!customerId) return null;

      const savedBooking = sessionStorage.getItem(
        `queueless_booking_${customerId}`
      );

      return savedBooking ? JSON.parse(savedBooking) : null;
    } catch {
      return null;
    }
  });
  const [activeTab, setActiveTab] = useState(
    () => bookingResult ? "bookings" : "overview"
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingStatus, setBookingStatus] = useState(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState("");


  useEffect(() => {
    const customerId = user?.id || user?._id;
    if (!customerId || !bookingResult) return;

    const storageKey = `queueless_booking_${customerId}`;
    sessionStorage.setItem(storageKey, JSON.stringify(bookingResult));
  }, [user, bookingResult]);

  const handleBookService = async (business, service) => {
    if (bookingLoading) return;

    try {
      setBookingLoading(true);
      setBookingError("");

      const customerId = user?.id || user?._id;
      if (customerId) {
        sessionStorage.removeItem(`queueless_booking_${customerId}`);
      }

      setBookingResult(null);
      setBookingStatus(null);
      setStatusError("");

      const result = await createBooking(
        business._id || business.id,
        service._id || service.id
      );

      if (customerId) {
        sessionStorage.setItem(
          `queueless_booking_${customerId}`,
          JSON.stringify(result)
        );
      }

      setBookingResult(result);
      setActiveTab("bookings");
    } catch (error) {
      setBookingError(
        error.response?.data?.message || "Booking failed. Please try again."
      );
    } finally {
      setBookingLoading(false);
    }
  };

  const refreshBookingStatus = async () => {
    const bookingId = bookingResult?.booking?.id || bookingResult?.booking?._id;

    if (!bookingId || statusLoading) return;

    try {
      setStatusLoading(true);
      setStatusError("");

      const result = await getBookingStatus(bookingId);
      setBookingStatus(result);
    } catch (error) {
      setStatusError(
        error.response?.data?.message || "Unable to refresh booking status."
      );
    } finally {
      setStatusLoading(false);
    }
  };

  return (
    <div className="dashboard-layout">
      <aside className={`dashboard-sidebar ${mobileMenuOpen ? "open" : ""}`}>
        <div className="dashboard-brand">
          <span className="brand-icon"><Clock size={22} /></span>
          <span>QueueLess</span>
          <button
            className="mobile-close"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <p className="sidebar-label">WORKSPACE</p>

        <nav className="sidebar-navigation">
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`sidebar-link ${activeTab === item.id ? "active" : ""}`}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <button className="sidebar-link">
            <Settings size={19} />
            <span>Settings</span>
          </button>

          <div className="sidebar-user">
            <div className="user-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>
            <div className="user-details">
              <strong>{user?.name || "Customer"}</strong>
              <small>Customer account</small>
            </div>
            <button
              className="logout-button"
              onClick={logout}
              title="Logout"
              aria-label="Logout"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      {mobileMenuOpen && (
        <button
          className="sidebar-overlay"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <button
            className="mobile-menu-button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={22} />
          </button>

          <div className="topbar-breadcrumb">
            Workspace <span>/</span>
            {navigation.find((item) => item.id === activeTab)?.label}
          </div>

          <div className="topbar-profile">
            <span>{user?.name || "Customer"}</span>
            <div className="user-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>
          </div>
        </header>

        <section className="dashboard-content">
          {activeTab === "overview" && (
            <>
              <div className="dashboard-heading">
                <div>
                  <p className="eyebrow">CUSTOMER WORKSPACE</p>
                  <h1>Welcome back, {user?.name?.split(" ")[0] || "there"}!</h1>
                  <p>Manage your bookings and spend less time waiting.</p>
                </div>
                <button
                  className="primary-action"
                  onClick={() => setActiveTab("businesses")}
                >
                  <Search size={17} /> Find a business
                </button>
              </div>

              <div className="dashboard-stats">
                <article className="stat-card">
                  <div className="stat-icon purple"><Ticket size={21} /></div>
                  <span>Active bookings</span>
                  <strong>{bookingResult ? 1 : 0}</strong>
                  <small>{bookingResult ? "Booking created" : "No active bookings yet"}</small>
                </article>

                <article className="stat-card">
                  <div className="stat-icon blue"><Clock size={21} /></div>
                  <span>Estimated waiting</span>
                  <strong>--</strong>
                  <small>Updates after check-in</small>
                </article>

                <article className="stat-card">
                  <div className="stat-icon green"><Search size={21} /></div>
                  <span>Available services</span>
                  <strong>Explore</strong>
                  <small>Find clinics and salons</small>
                </article>
              </div>

              <div className="dashboard-panel">
                <div className="panel-heading">
                  <h2>Get started with QueueLess</h2>
                  <p>Book a service without standing in a physical queue.</p>
                </div>
                <div className="getting-started">
                  <div className="getting-started-icon"><Search size={25} /></div>
                  <div>
                    <h3>Find a participating business</h3>
                    <p>Explore clinics and salons, compare services and book your queue token.</p>
                    <button
                      className="text-action"
                      onClick={() => setActiveTab("businesses")}
                    >
                      Explore businesses ?
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === "businesses" && (
            <>
              <div className="dashboard-heading">
                <div>
                  <p className="eyebrow">DISCOVER</p>
                  <h1>Find Businesses</h1>
                  <p>Explore participating clinics and salons.</p>
                </div>
              </div>

              {bookingError && (
                <div className="discovery-error">{bookingError}</div>
              )}

              {bookingLoading && (
                <div className="discovery-loading">
                  Creating your booking. Please wait...
                </div>
              )}

              <BusinessDiscovery onSelectService={handleBookService} />
            </>
          )}

          {activeTab === "bookings" && (
            <>
              <div className="dashboard-heading">
                <div>
                  <p className="eyebrow">YOUR ACTIVITY</p>
                  <h1>My Bookings</h1>
                  <p>Your booking confirmation and queue ticket.</p>
                </div>
              </div>

              {bookingError && (
                <div className="discovery-error">{bookingError}</div>
              )}

              {bookingLoading && <p>Creating your booking...</p>}

              {bookingResult && (
                <div className="dashboard-panel booking-confirmation">
                  <p className="eyebrow">BOOKING CONFIRMED</p>
                  <h2>Your queue ticket is ready!</h2>
                  <p>
                    Booking ID: {bookingResult.booking?.id || bookingResult.booking?._id}
                  </p>
                  <p>
                    Token Number: <strong>#{bookingResult.booking?.tokenNumber}</strong>
                  </p>
                  <p>
                    Status: <strong>{bookingStatus?.booking?.status || bookingResult.booking?.status || "BOOKED"}</strong>
                  </p>

                  {bookingStatus && (
                    <div className="queue-status-details">
                      <p>Business: {bookingStatus.booking?.business}</p>
                      <p>Service: {bookingStatus.booking?.service}</p>
                      <p>Customers ahead: {bookingStatus.queue?.customersAhead ?? "--"}</p>
                      <p>
                        Estimated wait: {
                          bookingStatus.queue?.estimatedWaitMinutes == null
                            ? "Available after check-in"
                            : `${bookingStatus.queue.estimatedWaitMinutes} minutes`
                        }
                      </p>
                    </div>
                  )}

                  {statusError && (
                    <div className="discovery-error">{statusError}</div>
                  )}

                  <button
                    className="primary-action"
                    onClick={refreshBookingStatus}
                    disabled={statusLoading}
                  >
                    {statusLoading ? "Refreshing..." : "Refresh Status"}
                  </button>

                  {bookingResult.qrCode && (
                    <div className="booking-qr">
                      <p>Present this QR code at the business counter for physical check-in.</p>
                      <img
                        src={bookingResult.qrCode}
                        alt="Booking check-in QR code"
                        width="220"
                        height="220"
                      />
                    </div>
                  )}

                  <button
                    className="primary-action"
                    onClick={() => setActiveTab("businesses")}
                  >
                    Find another business
                  </button>
                </div>
              )}

              {!bookingResult && !bookingLoading && !bookingError && (
                <div className="dashboard-panel">
                  <p>No booking has been created in this session yet.</p>
                  <button
                    className="primary-action"
                    onClick={() => setActiveTab("businesses")}
                  >
                    Find a business
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
