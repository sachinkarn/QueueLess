import { useMemo, useState } from "react";
import { Building2, Plus, RefreshCw, Store } from "lucide-react";
import api from "../lib/api";

const emptyBusinessForm = {
  name: "",
  category: "clinic",
  address: "",
  city: "",
  phone: "",
  description: ""
};

const emptyServiceForm = {
  name: "",
  description: "",
  price: "",
  duration: ""
};

const getBusinessId = (business) =>
  String(business?._id || business?.id || business || "");

export default function BusinessManagement({
  businesses,
  selectedBusiness,
  onBusinessSelect,
  onBusinessCreated
}) {
  const [activeSection, setActiveSection] = useState("profile");
  const [businessForm, setBusinessForm] = useState(emptyBusinessForm);
  const [serviceForm, setServiceForm] = useState(emptyServiceForm);
  const [services, setServices] = useState([]);
  const [servicesLoading, setServicesLoading] = useState(false);
  const [businessSubmitting, setBusinessSubmitting] = useState(false);
  const [serviceSubmitting, setServiceSubmitting] = useState(false);
  const [updatingServiceId, setUpdatingServiceId] = useState("");
  const [businessError, setBusinessError] = useState("");
  const [serviceError, setServiceError] = useState("");
  const [serviceNotice, setServiceNotice] = useState("");

  const selectedBusinessDetails = businesses.find(
    (business) => getBusinessId(business) === String(selectedBusiness)
  );

  const selectedServices = useMemo(
    () => services.filter(
      (service) => getBusinessId(service.business) === String(selectedBusiness)
    ),
    [services, selectedBusiness]
  );

  const loadServices = async () => {
    setServicesLoading(true);
    setServiceError("");

    try {
      const response = await api.get("/services/my");
      setServices(response.data.services || []);
    } catch (error) {
      setServiceError(
        error.response?.data?.message || "Unable to load your services."
      );
    } finally {
      setServicesLoading(false);
    }
  };

  const handleBusinessChange = (event) => {
    setBusinessForm({
      ...businessForm,
      [event.target.name]: event.target.value
    });
  };

  const handleServiceChange = (event) => {
    setServiceForm({
      ...serviceForm,
      [event.target.name]: event.target.value
    });
  };

  const handleCreateBusiness = async (event) => {
    event.preventDefault();
    setBusinessSubmitting(true);
    setBusinessError("");

    try {
      const response = await api.post("/businesses", {
        ...businessForm,
        name: businessForm.name.trim(),
        address: businessForm.address.trim(),
        city: businessForm.city.trim(),
        phone: businessForm.phone.trim(),
        description: businessForm.description.trim()
      });

      onBusinessCreated(response.data.business);
      setBusinessForm(emptyBusinessForm);
    } catch (error) {
      setBusinessError(
        error.response?.data?.message || "Unable to create this business."
      );
    } finally {
      setBusinessSubmitting(false);
    }
  };

  const handleCreateService = async (event) => {
    event.preventDefault();
    if (!selectedBusiness) return;

    setServiceSubmitting(true);
    setServiceError("");
    setServiceNotice("");

    try {
      const response = await api.post("/services", {
        businessId: selectedBusiness,
        name: serviceForm.name.trim(),
        description: serviceForm.description.trim(),
        price: Number(serviceForm.price),
        duration: Number(serviceForm.duration)
      });

      setServices((current) => [response.data.service, ...current]);
      setServiceForm(emptyServiceForm);
      setServiceNotice("Service added successfully.");
    } catch (error) {
      setServiceError(
        error.response?.data?.message || "Unable to add this service."
      );
    } finally {
      setServiceSubmitting(false);
    }
  };

  const handleServiceStatus = async (service) => {
    const serviceId = getBusinessId(service._id || service.id);
    setUpdatingServiceId(serviceId);
    setServiceError("");
    setServiceNotice("");

    try {
      const response = await api.patch(`/services/${serviceId}/active`, {
        isActive: !service.isActive
      });
      setServices((current) => current.map((item) =>
        getBusinessId(item._id || item.id) === serviceId
          ? response.data.service
          : item
      ));
      setServiceNotice(
        `Service ${response.data.service.isActive ? "activated" : "deactivated"}.`
      );
    } catch (error) {
      setServiceError(
        error.response?.data?.message || "Unable to update service status."
      );
    } finally {
      setUpdatingServiceId("");
    }
  };

  return (
    <section className="business-management">
      <nav className="business-management-tabs" aria-label="Business management">
        <button
          type="button"
          className={activeSection === "profile" ? "selected" : ""}
          onClick={() => setActiveSection("profile")}
        >
          <Building2 size={17} /> Business profile
        </button>
        <button
          type="button"
          className={activeSection === "services" ? "selected" : ""}
          onClick={() => {
            setActiveSection("services");
            loadServices();
          }}
          disabled={businesses.length === 0}
        >
          <Store size={17} /> Service management
        </button>
      </nav>

      {activeSection === "profile" ? (
        <div className="business-management-grid">
          <section className="business-panel business-profile-panel">
            <div className="management-section-heading">
              <div>
                <span className="business-eyebrow">YOUR BUSINESS</span>
                <h3>Business profile</h3>
              </div>
              {businesses.length > 0 && (
                <select
                  aria-label="Select business profile"
                  value={selectedBusiness}
                  onChange={(event) => onBusinessSelect(event.target.value)}
                >
                  {businesses.map((business) => (
                    <option key={getBusinessId(business)} value={getBusinessId(business)}>
                      {business.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {selectedBusinessDetails ? (
              <dl className="business-profile-details">
                <div><dt>Name</dt><dd>{selectedBusinessDetails.name}</dd></div>
                <div><dt>Category</dt><dd>{selectedBusinessDetails.category}</dd></div>
                <div><dt>Address</dt><dd>{selectedBusinessDetails.address}, {selectedBusinessDetails.city}</dd></div>
                <div><dt>Phone</dt><dd>{selectedBusinessDetails.phone}</dd></div>
                <div className="business-profile-description">
                  <dt>Description</dt>
                  <dd>{selectedBusinessDetails.description || "No description added."}</dd>
                </div>
              </dl>
            ) : (
              <p className="business-management-hint">
                Create your business profile to start offering services.
              </p>
            )}
          </section>

          <section className="business-panel">
            <div className="management-section-heading">
              <div>
                <span className="business-eyebrow">ONBOARDING</span>
                <h3>{businesses.length ? "Add another business" : "Create your business"}</h3>
              </div>
            </div>
            {businessError && <div className="business-alert business-alert-error" role="alert">{businessError}</div>}
            <form className="business-management-form" onSubmit={handleCreateBusiness}>
              <label>
                Business name
                <input name="name" value={businessForm.name} onChange={handleBusinessChange} minLength={2} maxLength={100} required />
              </label>
              <label>
                Category
                <select name="category" value={businessForm.category} onChange={handleBusinessChange} required>
                  <option value="clinic">Clinic</option>
                  <option value="salon">Salon</option>
                  <option value="restaurant">Restaurant</option>
                </select>
              </label>
              <label className="form-field-wide">
                Address
                <input name="address" value={businessForm.address} onChange={handleBusinessChange} minLength={5} maxLength={200} required />
              </label>
              <label>
                City
                <input name="city" value={businessForm.city} onChange={handleBusinessChange} minLength={2} maxLength={100} required />
              </label>
              <label>
                Phone number
                <input name="phone" type="tel" value={businessForm.phone} onChange={handleBusinessChange} minLength={7} maxLength={24} required />
              </label>
              <label className="form-field-wide">
                Description
                <textarea name="description" value={businessForm.description} onChange={handleBusinessChange} rows={3} maxLength={500} />
              </label>
              <button className="business-primary-button form-field-wide" type="submit" disabled={businessSubmitting}>
                <Plus size={17} /> {businessSubmitting ? "Creating business..." : "Create business"}
              </button>
            </form>
          </section>
        </div>
      ) : (
        <div className="business-management-grid">
          <section className="business-panel">
            <div className="management-section-heading">
              <div>
                <span className="business-eyebrow">SERVICE CATALOG</span>
                <h3>Services for your business</h3>
              </div>
              {businesses.length > 1 && (
                <select
                  aria-label="Select business services"
                  value={selectedBusiness}
                  onChange={(event) => onBusinessSelect(event.target.value)}
                >
                  {businesses.map((business) => (
                    <option key={getBusinessId(business)} value={getBusinessId(business)}>
                      {business.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {serviceError && <div className="business-alert business-alert-error" role="alert">{serviceError}</div>}
            {serviceNotice && <p className="business-management-notice" role="status">{serviceNotice}</p>}

            {servicesLoading ? (
              <p className="business-management-hint">Loading services...</p>
            ) : selectedServices.length === 0 ? (
              <p className="business-management-hint">No services have been added to this business yet.</p>
            ) : (
              <div className="managed-service-list">
                {selectedServices.map((service) => {
                  const serviceId = getBusinessId(service._id || service.id);
                  return (
                    <article className="managed-service-card" key={serviceId}>
                      <div className="managed-service-details">
                        <div className="managed-service-title">
                          <h4>{service.name}</h4>
                          <span className={service.isActive ? "service-status active" : "service-status inactive"}>
                            {service.isActive ? "Active" : "Inactive"}
                          </span>
                        </div>
                        {service.description && <p>{service.description}</p>}
                        <span>₹{service.price} · {service.duration} minutes</span>
                      </div>
                      <button
                        type="button"
                        className="business-secondary-button"
                        onClick={() => handleServiceStatus(service)}
                        disabled={updatingServiceId === serviceId}
                      >
                        {updatingServiceId === serviceId
                          ? "Updating..."
                          : service.isActive ? "Deactivate" : "Activate"}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
            <button type="button" className="business-secondary-button reload-services-button" onClick={loadServices} disabled={servicesLoading}>
              <RefreshCw size={16} /> Refresh services
            </button>
          </section>

          <section className="business-panel">
            <div className="management-section-heading">
              <div>
                <span className="business-eyebrow">NEW OFFERING</span>
                <h3>Add a service</h3>
              </div>
            </div>
            <form className="business-management-form single-column-form" onSubmit={handleCreateService}>
              <label>
                Service name
                <input name="name" value={serviceForm.name} onChange={handleServiceChange} minLength={2} maxLength={100} required disabled={!selectedBusiness} />
              </label>
              <label>
                Description
                <textarea name="description" value={serviceForm.description} onChange={handleServiceChange} rows={3} maxLength={500} disabled={!selectedBusiness} />
              </label>
              <label>
                Price (₹)
                <input name="price" type="number" value={serviceForm.price} onChange={handleServiceChange} min="0" step="0.01" required disabled={!selectedBusiness} />
              </label>
              <label>
                Estimated duration (minutes)
                <input name="duration" type="number" value={serviceForm.duration} onChange={handleServiceChange} min="1" step="1" required disabled={!selectedBusiness} />
              </label>
              <button className="business-primary-button" type="submit" disabled={!selectedBusiness || serviceSubmitting}>
                <Plus size={17} /> {serviceSubmitting ? "Adding service..." : "Add service"}
              </button>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
