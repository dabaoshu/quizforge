import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import type { ProgressRecord, UserRecord, ExamHistoryCloudRecord } from '../types/auth'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(__dirname, '..', 'data', 'runtime')
const USERS_FILE = path.join(DATA_DIR, 'users.json')
const PROGRESS_DIR = path.join(DATA_DIR, 'progress')
const EXAM_HISTORY_DIR = path.join(DATA_DIR, 'exam-history')

interface UsersFile {
  users: UserRecord[]
}

/**
 * 确保数据目录存在
 */
function ensureDataDirs(): void {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
  if (!existsSync(PROGRESS_DIR)) mkdirSync(PROGRESS_DIR, { recursive: true })
  if (!existsSync(EXAM_HISTORY_DIR)) mkdirSync(EXAM_HISTORY_DIR, { recursive: true })
  if (!existsSync(USERS_FILE)) {
    writeFileSync(USERS_FILE, JSON.stringify({ users: [] satisfies UserRecord[] }, null, 2), 'utf-8')
  }
}

ensureDataDirs()

/**
 * 读取全部用户
 */
export function readUsers(): UserRecord[] {
  ensureDataDirs()
  const raw = JSON.parse(readFileSync(USERS_FILE, 'utf-8')) as UsersFile
  return raw.users
}

/**
 * 写入全部用户
 */
export function writeUsers(users: UserRecord[]): void {
  ensureDataDirs()
  writeFileSync(USERS_FILE, JSON.stringify({ users }, null, 2), 'utf-8')
}

/**
 * 根据用户名查找用户
 */
export function findUserByUsername(username: string): UserRecord | undefined {
  return readUsers().find((user) => user.username === username)
}

/**
 * 根据 ID 查找用户
 */
export function findUserById(userId: string): UserRecord | undefined {
  return readUsers().find((user) => user.id === userId)
}

/**
 * 创建用户
 */
export function createUser(username: string, passwordHash: string): UserRecord {
  const users = readUsers()
  const user: UserRecord = {
    id: crypto.randomUUID(),
    username,
    passwordHash,
    createdAt: new Date().toISOString(),
  }
  users.push(user)
  writeUsers(users)
  return user
}

/**
 * 获取进度文件路径
 */
function getProgressFilePath(userId: string, examId: string): string {
  const safeExamId = encodeURIComponent(examId)
  return path.join(PROGRESS_DIR, `${userId}__${safeExamId}.json`)
}

/**
 * 读取用户刷题进度
 */
export function readProgress(userId: string, examId: string): ProgressRecord | null {
  ensureDataDirs()
  const filePath = getProgressFilePath(userId, examId)
  if (!existsSync(filePath)) return null
  return JSON.parse(readFileSync(filePath, 'utf-8')) as ProgressRecord
}

/**
 * 保存用户刷题进度
 */
export function saveProgress(record: ProgressRecord): ProgressRecord {
  ensureDataDirs()
  const filePath = getProgressFilePath(record.userId, record.examId)
  writeFileSync(filePath, JSON.stringify(record, null, 2), 'utf-8')
  return record
}

/**
 * 获取考试历史文件路径
 */
function getExamHistoryFilePath(userId: string, examId: string): string {
  const safeExamId = encodeURIComponent(examId)
  return path.join(EXAM_HISTORY_DIR, `${userId}__${safeExamId}.json`)
}

/**
 * 读取用户模拟考试历史
 */
export function readExamHistory(userId: string, examId: string): ExamHistoryCloudRecord | null {
  ensureDataDirs()
  const filePath = getExamHistoryFilePath(userId, examId)
  if (!existsSync(filePath)) return null
  return JSON.parse(readFileSync(filePath, 'utf-8')) as ExamHistoryCloudRecord
}

/**
 * 保存用户模拟考试历史
 */
export function saveExamHistory(record: ExamHistoryCloudRecord): ExamHistoryCloudRecord {
  ensureDataDirs()
  const filePath = getExamHistoryFilePath(record.userId, record.examId)
  writeFileSync(filePath, JSON.stringify(record, null, 2), 'utf-8')
  return record
}
