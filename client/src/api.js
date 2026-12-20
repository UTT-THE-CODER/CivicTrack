import axios from 'axios'

export const API_URL = import.meta.env.VITE_API_URL || '/api'
export const SERVER_URL = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
  : ''
export const api = axios.create({ baseURL: API_URL, timeout: 15000 })

export function getApiErrorMessage(error, fallback = 'Unable to continue') {
  const message = error?.response?.data?.message
  if (typeof message === 'string' && message.trim()) return message
  if (typeof error?.response?.data === 'string' && error.response.data.trim()) return error.response.data
  if (error?.code === 'ECONNABORTED') return 'The request timed out. Please check your connection and try again.'
  if (!error?.response) return 'Unable to reach the server. Check your network connection and try again.'
  return fallback
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('civictrack_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('civictrack_token')
      localStorage.removeItem('civictrack_user')
      window.dispatchEvent(new CustomEvent('civictrack:unauthorized'))
      if (window.location.pathname !== '/login') {
        const destination = `${window.location.pathname}${window.location.search}`
        sessionStorage.setItem('civictrack_return_to', destination)
      }
    }
    return Promise.reject(error)
  }
)
