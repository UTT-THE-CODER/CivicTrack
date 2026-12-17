import axios from 'axios'

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
export const SERVER_URL = API_URL.replace(/\/api\/?$/, '')
export const api = axios.create({ baseURL: API_URL, timeout: 15000 })
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('civictrack_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})
