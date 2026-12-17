import axios from 'axios'

export const API_URL = import.meta.env.VITE_API_URL || '/api'
export const SERVER_URL = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
  : ''
export const api = axios.create({ baseURL: API_URL, timeout: 15000 })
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
