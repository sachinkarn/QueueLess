import api from "../lib/api";

export const getBusinesses = async (filters = {}) => {
  const response = await api.get("/businesses", {
    params: filters,
  });
  return response.data.businesses;
};

export const getBusinessServices = async (businessId) => {
  const response = await api.get(`/services/${businessId}`);
  return response.data.services;
};

export const createBooking = async (businessId, serviceId) => {
  const response = await api.post("/queue/book", {
    businessId,
    serviceId,
  });
  return response.data;
};

export const checkInBooking = async (checkInToken) => {
  const response = await api.post("/queue/check-in", {
    checkInToken,
  });
  return response.data;
};

export const getBookingStatus = async (bookingId) => {
  const response = await api.get(`/queue/${bookingId}/status`);
  return response.data;
};

export const cancelBooking = async (bookingId) => {
  const response = await api.post(`/queue/${bookingId}/cancel`);
  return response.data;
};
