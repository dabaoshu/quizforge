import type { NextFunction, Request, Response } from 'express'
import type { AuthenticatedRequest } from '../types/auth'
import { verifyToken } from '../utils/token'

/**
 * JWT 鉴权中间件
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ message: '未登录或 token 无效' })
    return
  }

  const token = authHeader.slice(7)
  const payload = verifyToken(token)
  if (!payload) {
    res.status(401).json({ message: '登录已过期，请重新登录' })
    return
  }

  ;(req as Request & AuthenticatedRequest).user = payload
  next()
}

/**
 * 从请求中获取当前用户
 */
export function getAuthUser(req: Request): AuthenticatedRequest['user'] {
  return (req as Request & AuthenticatedRequest).user
}
