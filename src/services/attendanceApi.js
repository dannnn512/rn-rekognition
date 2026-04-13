import axios from 'axios';

import config from '../../config';

const api = axios.create({
  baseURL: config.BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const getErrorMessage = error => {
  if (error?.response?.data?.error) {
    return error.response.data.error;
  }

  if (error?.response?.data?.message) {
    return error.response.data.message;
  }

  if (error?.message) {
    return error.message;
  }

  return 'Request failed.';
};

export async function registerEmployee(payload) {
  try {
    const response = await api.post('/register', payload);
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function createLivenessSession() {
  try {
    const response = await api.post('/liveness/start');
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function clockInEmployee(payload) {
  try {
    const response = await api.post('/clock-in', payload);

    if (response?.data?.error) {
      throw new Error(response.data.error);
    }

    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function verifyLiveness(sessionId) {
  try {
    const response = await api.post('/liveness/verify', { sessionId });
    if (response?.data?.error) {
      throw new Error(response.data.error);
    }
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}
