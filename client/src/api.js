import axios from 'axios'

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
export const SERVER_URL = API_URL.replace(/\/api\/?$/, '')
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
      const destination = `${window.location.pathname}${window.location.search}`
      if (window.location.pathname !== '/login') {
        sessionStorage.setItem('civictrack_return_to', destination)
        window.location.assign('/login')
      }
    }
    return Promise.reject(error)
  }
)
