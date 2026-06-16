const express = require('express');
const Database = require('better-sqlite3');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3100;

// Middleware
app.use(cors());
app.use(express.json());

// ===== Database Setup =====
const dbPath = path.join(__dirname, 'data', 'quiz.db');
const fs = require('fs');
if (!fs.existsSync(path.join(__dirname, 'data'))) {
  fs.mkdirSync(path.join(__dirname, 'data'), { recursive: true });
}

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id TEXT NOT NULL,
    student_name TEXT NOT NULL,
    lab_room TEXT NOT NULL,
    score INTEGER NOT NULL,
    correct_count INTEGER NOT NULL,
    total_count INTEGER NOT NULL,
    passed INTEGER NOT NULL DEFAULT 0,
    time_spent INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE INDEX IF NOT EXISTS idx_student_id ON records(student_id);
  CREATE INDEX IF NOT EXISTS idx_lab_room ON records(lab_room);
  CREATE INDEX IF NOT EXISTS idx_created_at ON records(created_at);
`);

// ===== API Routes =====

// 提交答题记录
app.post('/api/submit', (req, res) => {
  const { studentId, studentName, labRoom, score, correctCount, totalCount, passed, timeSpent } = req.body;

  if (!studentId || !studentName || !labRoom || score === undefined) {
    return res.status(400).json({ error: '缺少必填字段' });
  }

  // 输入验证
  const cleanStudentId = String(studentId).trim().slice(0, 20);
  const cleanStudentName = String(studentName).trim().slice(0, 50);
  const cleanLabRoom = String(labRoom).trim().slice(0, 100);
  const cleanScore = Math.max(0, Math.min(100, parseInt(score) || 0));
  const cleanCorrect = Math.max(0, parseInt(correctCount) || 0);
  const cleanTotal = Math.max(1, parseInt(totalCount) || 10);
  const cleanPassed = passed ? 1 : 0;
  const cleanTime = Math.max(0, parseInt(timeSpent) || 0);

  try {
    const stmt = db.prepare(`
      INSERT INTO records (student_id, student_name, lab_room, score, correct_count, total_count, passed, time_spent)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(cleanStudentId, cleanStudentName, cleanLabRoom, cleanScore, cleanCorrect, cleanTotal, cleanPassed, cleanTime);

    res.json({ success: true, id: result.lastInsertRowid });
  } catch (err) {
    console.error('Submit error:', err);
    res.status(500).json({ error: '保存失败' });
  }
});

// 查询记录列表（管理后台用）
app.get('/api/records', (req, res) => {
  const { page = 1, pageSize = 20, lab, studentId, passed, startDate, endDate } = req.query;
  const offset = (Math.max(1, parseInt(page)) - 1) * parseInt(pageSize);
  const limit = Math.min(100, Math.max(1, parseInt(pageSize)));

  let where = '1=1';
  const params = [];

  if (lab) {
    where += ' AND lab_room = ?';
    params.push(lab);
  }
  if (studentId) {
    where += ' AND student_id LIKE ?';
    params.push(`%${studentId}%`);
  }
  if (passed !== undefined && passed !== '') {
    where += ' AND passed = ?';
    params.push(parseInt(passed));
  }
  if (startDate) {
    where += ' AND created_at >= ?';
    params.push(startDate);
  }
  if (endDate) {
    where += ' AND created_at <= ?';
    params.push(endDate + ' 23:59:59');
  }

  try {
    const countStmt = db.prepare(`SELECT COUNT(*) as total FROM records WHERE ${where}`);
    const { total } = countStmt.get(...params);

    const dataStmt = db.prepare(`
      SELECT * FROM records WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?
    `);
    const records = dataStmt.all(...params, limit, offset);

    res.json({ total, page: parseInt(page), pageSize: limit, records });
  } catch (err) {
    console.error('Query error:', err);
    res.status(500).json({ error: '查询失败' });
  }
});

// 统计概览（管理后台用）
app.get('/api/stats', (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];

    const totalRecords = db.prepare('SELECT COUNT(*) as count FROM records').get().count;
    const totalPassed = db.prepare('SELECT COUNT(*) as count FROM records WHERE passed = 1').get().count;
    const todayRecords = db.prepare("SELECT COUNT(*) as count FROM records WHERE created_at >= ?").get(today).count;
    const todayPassed = db.prepare("SELECT COUNT(*) as count FROM records WHERE passed = 1 AND created_at >= ?").get(today).count;
    const avgScore = db.prepare('SELECT AVG(score) as avg FROM records').get().avg || 0;

    // 各实验室统计
    const labStats = db.prepare(`
      SELECT lab_room, COUNT(*) as total, SUM(passed) as passed, AVG(score) as avg_score
      FROM records GROUP BY lab_room ORDER BY total DESC
    `).all();

    res.json({
      total: totalRecords,
      totalPassed,
      todayTotal: todayRecords,
      todayPassed,
      avgScore: Math.round(avgScore),
      passRate: totalRecords > 0 ? Math.round(totalPassed / totalRecords * 100) : 0,
      labStats
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: '统计失败' });
  }
});

// 导出CSV
app.get('/api/export', (req, res) => {
  const { lab, startDate, endDate } = req.query;

  let where = '1=1';
  const params = [];

  if (lab) {
    where += ' AND lab_room = ?';
    params.push(lab);
  }
  if (startDate) {
    where += ' AND created_at >= ?';
    params.push(startDate);
  }
  if (endDate) {
    where += ' AND created_at <= ?';
    params.push(endDate + ' 23:59:59');
  }

  try {
    const records = db.prepare(`SELECT * FROM records WHERE ${where} ORDER BY created_at DESC`).all(...params);

    let csv = '\uFEFF学号,姓名,实验室,分数,正确数,总题数,是否通过,用时(秒),答题时间\n';
    records.forEach(r => {
      csv += `${r.student_id},${r.student_name},${r.lab_room},${r.score},${r.correct_count},${r.total_count},${r.passed ? '通过' : '未通过'},${r.time_spent},${r.created_at}\n`;
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename=quiz-records-${new Date().toISOString().split('T')[0]}.csv`);
    res.send(csv);
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ error: '导出失败' });
  }
});

// ===== Start Server =====
app.listen(PORT, '127.0.0.1', () => {
  console.log(`Safety quiz backend running on http://127.0.0.1:${PORT}`);
});
