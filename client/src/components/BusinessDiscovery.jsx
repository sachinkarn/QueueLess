import { useEffect, useRef, useState } from "react";
import { Search, MapPin, Building2, Stethoscope, Scissors, ArrowRight, LoaderCircle } from "lucide-react";
import { getBusinesses, getBusinessServices } from "../services/customerService";

export default function BusinessDiscovery({ onSelectService }) {
  const [businesses, setBusinesses] = useState([]);
  const [services, setServices] = useState([]);
  const [selectedBusiness, setSelectedBusiness] = useState(null);
  const [category, setCategory] = useState("");
  const [city, setCity] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [servicesLoading, setServicesLoading] = useState(false);
  const [error, setError] = useState("");
  const servicesRequestRef = useRef(0);

  useEffect(() => {
    const loadBusinesses = async () => {
      try {
        setLoading(true);
        setError("");
        const data = await getBusinesses();
        setBusinesses(data || []);
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load businesses. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    loadBusinesses();
  }, []);

  const handleBusinessSelect = async (business) => {
    const requestId = ++servicesRequestRef.current;
    setSelectedBusiness(business);
    setServices([]);
    setError("");

    try {
      setServicesLoading(true);
      const data = await getBusinessServices(business._id || business.id);
      if (requestId === servicesRequestRef.current) {
        setServices(data || []);
      }
    } catch (err) {
      if (requestId === servicesRequestRef.current) {
        setError(err.response?.data?.message || "Unable to load services.");
      }
    } finally {
      if (requestId === servicesRequestRef.current) {
        setServicesLoading(false);
      }
    }
  };

  const filteredBusinesses = businesses.filter((business) => {
    const matchesCategory = !category || business.category === category;
    const matchesCity = !city || business.city?.toLowerCase().includes(city.toLowerCase());
    const matchesSearch =
      !search ||
      business.name?.toLowerCase().includes(search.toLowerCase()) ||
      business.address?.toLowerCase().includes(search.toLowerCase());

    return matchesCategory && matchesCity && matchesSearch;
  });

  return (
    <div className="discovery-section">
      <div className="discovery-toolbar">
        <div className="discovery-search">
          <Search size={19} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search businesses or locations..."
          />
        </div>

        <input
          className="city-filter"
          value={city}
          onChange={(event) => setCity(event.target.value)}
          placeholder="Filter by city"
        />
      </div>

      <div className="category-filters">
        {[
          { label: "All businesses", value: "" },
          { label: "Clinics", value: "clinic" },
          { label: "Salons", value: "salon" },
          { label: "Restaurants", value: "restaurant" },
        ].map((item) => (
          <button
            key={item.value || "all"}
            className={`category-filter ${category === item.value ? "selected" : ""}`}
            onClick={() => setCategory(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && <div className="discovery-error">{error}</div>}

      {loading ? (
        <div className="discovery-loading">
          <LoaderCircle className="spin" size={24} />
          <span>Finding businesses...</span>
        </div>
      ) : (
        <>
          <div className="discovery-results-heading">
            <h2>Available businesses</h2>
            <span>{filteredBusinesses.length} found</span>
          </div>

          {filteredBusinesses.length === 0 ? (
            <div className="empty-state">
              <Building2 size={35} />
              <h3>No businesses found</h3>
              <p>Try another category, search term or city.</p>
            </div>
          ) : (
            <div className="business-grid">
              {filteredBusinesses.map((business) => (
                <article className="business-card" key={business._id || business.id}>
                  <div className="business-card-icon">
                    {business.category === "clinic" ? (
                      <Stethoscope size={25} />
                    ) : business.category === "salon" ? (
                      <Scissors size={25} />
                    ) : (
                      <Building2 size={25} />
                    )}
                  </div>
                  <span className="business-category">
                    {business.category.toUpperCase()}
                  </span>
                  <h3>{business.name}</h3>
                  <p className="business-address">
                    <MapPin size={15} />
                    {business.address}, {business.city}
                  </p>
                  <button
                    className="business-select-button"
                    onClick={() => handleBusinessSelect(business)}
                  >
                    View services <ArrowRight size={16} />
                  </button>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {selectedBusiness && (
        <div className="services-panel">
          <div className="services-panel-heading">
            <div>
              <p className="eyebrow">AVAILABLE SERVICES</p>
              <h2>{selectedBusiness.name}</h2>
              <p>{selectedBusiness.address}, {selectedBusiness.city}</p>
            </div>
            <button
              className="services-close"
              onClick={() => {
                servicesRequestRef.current += 1;
                setSelectedBusiness(null);
                setServices([]);
                setServicesLoading(false);
              }}
            >
              Close
            </button>
          </div>

          {servicesLoading ? (
            <div className="discovery-loading">
              <LoaderCircle className="spin" size={24} />
              <span>Loading services...</span>
            </div>
          ) : services.length === 0 ? (
            <p className="empty-services">No active services are available right now.</p>
          ) : (
            <div className="services-grid">
              {services.map((service) => (
                <article className="service-card" key={service._id || service.id}>
                  <h3>{service.name}</h3>
                  <p>₹{service.price}</p>
                  <span>Approx. {service.duration} minutes</span>
                  <button
                    className="primary-action"
                    onClick={() => onSelectService(selectedBusiness, service)}
                  >
                    Book this service <ArrowRight size={16} />
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
