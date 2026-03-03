import { supabase } from './supabase'

const API_BASE = '/api'

class ApiClient {
  constructor() {
    this.baseURL = API_BASE
  }

  async getHeaders() {
    const headers = { 'Content-Type': 'application/json' }
    const { data: { session } } = await supabase.auth.getSession()
    if (session?.access_token) {
      headers['Authorization'] = `Bearer ${session.access_token}`
    }
    return headers
  }

  async request(method, path, body = null) {
    const options = {
      method,
      headers: await this.getHeaders()
    }

    if (body && method !== 'GET') {
      options.body = JSON.stringify(body)
    }

    const response = await fetch(`${this.baseURL}${path}`, options)

    if (response.status === 401 || response.status === 403) {
      const currentPath = window.location.pathname
      if (currentPath !== '/login' && currentPath !== '/register') {
        await supabase.auth.signOut()
        window.location.href = '/login'
      }
    }

    // Handle blob responses (PDF, Word)
    const contentType = response.headers.get('content-type')
    if (contentType && (contentType.includes('pdf') || contentType.includes('wordprocessing'))) {
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'שגיאה')
      }
      return { data: await response.blob(), headers: response.headers }
    }

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'שגיאה')
    }

    return { data, status: response.status }
  }

  get(path, params = {}) {
    const query = new URLSearchParams(params).toString()
    const url = query ? `${path}?${query}` : path
    return this.request('GET', url)
  }

  post(path, body) {
    return this.request('POST', path, body)
  }

  put(path, body) {
    return this.request('PUT', path, body)
  }

  delete(path) {
    return this.request('DELETE', path)
  }

  async uploadFile(path, file, fieldName = 'file') {
    const formData = new FormData()
    formData.append(fieldName, file)

    const headers = {}
    const { data: { session } } = await supabase.auth.getSession()
    if (session?.access_token) {
      headers['Authorization'] = `Bearer ${session.access_token}`
    }

    const response = await fetch(`${this.baseURL}${path}`, {
      method: 'POST',
      headers,
      body: formData
    })

    const data = await response.json()
    if (!response.ok) {
      throw new Error(data.error || 'שגיאה')
    }
    return { data }
  }
}

const api = new ApiClient()
export default api
