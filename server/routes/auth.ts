import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { createUser, findUserById, findUserByUsername } from '../db/store'
import { authMiddleware, getAuthUser } from '../middleware/auth'
import { signToken } from '../utils/token'

const router = Router()

/**
 * 用户注册
 */
router.post('/register', async (req, res) => {
  const username = String(req.body?.username ?? '').trim()
  const password = String(req.body?.password ?? '')

  if (username.length < 3 || username.length > 32) {
    res.status(400).json({ message: '用户名长度需在 3-32 个字符之间' })
    return
  }

  if (password.length < 6) {
    res.status(400).json({ message: '密码长度不能少于 6 位' })
    return
  }

  if (findUserByUsername(username)) {
    res.status(409).json({ message: '用户名已存在' })
    return
  }

  const passwordHash = await bcrypt.hash(password, 10)
  const user = createUser(username, passwordHash)
  const token = signToken({ userId: user.id, username: user.username })

  res.status(201).json({
    token,
    user: { id: user.id, username: user.username },
  })
})

/**
 * 用户登录
 */
router.post('/login', async (req, res) => {
  const username = String(req.body?.username ?? '').trim()
  const password = String(req.body?.password ?? '')

  const user = findUserByUsername(username)
  if (!user) {
    res.status(401).json({ message: '用户名或密码错误' })
    return
  }

  const matched = await bcrypt.compare(password, user.passwordHash)
  if (!matched) {
    res.status(401).json({ message: '用户名或密码错误' })
    return
  }

  const token = signToken({ userId: user.id, username: user.username })
  res.json({
    token,
    user: { id: user.id, username: user.username },
  })
})

/**
 * 获取当前登录用户
 */
router.get('/me', authMiddleware, (req, res) => {
  const authUser = getAuthUser(req)
  if (!authUser) {
    res.status(401).json({ message: '未登录' })
    return
  }

  const user = findUserById(authUser.userId)
  if (!user) {
    res.status(404).json({ message: '用户不存在' })
    return
  }

  res.json({ id: user.id, username: user.username })
})

export default router
