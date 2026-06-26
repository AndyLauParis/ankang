import axios from 'axios'

// 创建 axios 实例
// - 开发环境：baseURL='/api'，由 Vite proxy 转发到 localhost:3001
// - 生产环境：通过 VITE_API_BASE 指向后端域名（如 https://xxx.up.railway.app/api）
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '/api',
  timeout: 10000
})

// 请求拦截器：可在此注入 token 等
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// 响应拦截器：统一处理错误
api.interceptors.response.use(
  (res) => res.data,
  (err) => {
    console.error('[API 错误]', err?.response?.status, err?.message)
    return Promise.reject(err)
  }
)

// 导出常用请求方法
export const http = {
  get: <T = unknown>(url: string, params?: Record<string, unknown>) =>
    api.get<unknown, T>(url, { params }),
  post: <T = unknown>(url: string, data?: unknown) =>
    api.post<unknown, T>(url, data),
  put: <T = unknown>(url: string, data?: unknown) =>
    api.put<unknown, T>(url, data),
  delete: <T = unknown>(url: string) => api.delete<unknown, T>(url)
}

export default api
