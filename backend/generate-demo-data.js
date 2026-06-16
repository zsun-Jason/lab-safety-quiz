/**
 * 生成2025级30个同学的模拟答题数据
 * 运行: node generate-demo-data.js
 */

const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'quiz.db');
const db = new Database(dbPath);

// 2025级30个同学
const students = [
  { id: '2025010101', name: '张伟' },
  { id: '2025010102', name: '王芳' },
  { id: '2025010103', name: '李强' },
  { id: '2025010104', name: '赵敏' },
  { id: '2025010105', name: '刘洋' },
  { id: '2025010106', name: '陈静' },
  { id: '2025010107', name: '杨磊' },
  { id: '2025010108', name: '黄丽' },
  { id: '2025010109', name: '周杰' },
  { id: '2025010110', name: '吴婷' },
  { id: '2025010111', name: '徐浩' },
  { id: '2025010112', name: '孙悦' },
  { id: '2025010113', name: '马超' },
  { id: '2025010114', name: '朱红' },
  { id: '2025010115', name: '胡鑫' },
  { id: '2025010116', name: '郭雪' },
  { id: '2025010117', name: '何宇' },
  { id: '2025010118', name: '林燕' },
  { id: '2025010119', name: '罗明' },
  { id: '2025010120', name: '梁琳' },
  { id: '2025010121', name: '宋涛' },
  { id: '2025010122', name: '唐颖' },
  { id: '2025010123', name: '韩飞' },
  { id: '2025010124', name: '冯雨' },
  { id: '2025010125', name: '董凯' },
  { id: '2025010126', name: '萧瑶' },
  { id: '2025010127', name: '程鹏' },
  { id: '2025010128', name: '曹莹' },
  { id: '2025010129', name: '袁博' },
  { id: '2025010130', name: '邓晓' }
];

const labRoom = '自动化基础实验室(205)';

// 生成随机分数（大部分人通过，少数不通过，符合实际情况）
function randomScore() {
  const r = Math.random();
  if (r < 0.15) return Math.floor(Math.random() * 30) + 40;   // 15% 40-69分（不及格）
  if (r < 0.30) return Math.floor(Math.random() * 10) + 70;   // 15% 70-79分（未通过）
  if (r < 0.60) return Math.floor(Math.random() * 10) + 80;   // 30% 80-89分
  return Math.floor(Math.random() * 10) + 90;                  // 40% 90-100分
}

function randomTime() {
  // 答题时间 2-8分钟
  return Math.floor(Math.random() * 360) + 120;
}

// 生成最近7天内的随机时间
function randomDate() {
  const now = new Date();
  const daysAgo = Math.floor(Math.random() * 7);
  const date = new Date(now);
  date.setDate(date.getDate() - daysAgo);
  date.setHours(Math.floor(Math.random() * 10) + 8);  // 8:00-17:59
  date.setMinutes(Math.floor(Math.random() * 60));
  date.setSeconds(Math.floor(Math.random() * 60));
  
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const h = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const sec = String(date.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d} ${h}:${min}:${sec}`;
}

const stmt = db.prepare(`
  INSERT INTO records (student_id, student_name, lab_room, score, correct_count, total_count, passed, time_spent, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertMany = db.transaction((records) => {
  for (const r of records) {
    stmt.run(r.studentId, r.studentName, r.labRoom, r.score, r.correctCount, r.totalCount, r.passed, r.timeSpent, r.createdAt);
  }
});

const records = [];

students.forEach(s => {
  const score = randomScore();
  const correctCount = Math.round(score / 10);
  const passed = score >= 80 ? 1 : 0;
  const timeSpent = randomTime();
  const createdAt = randomDate();

  records.push({
    studentId: s.id,
    studentName: s.name,
    labRoom,
    score,
    correctCount,
    totalCount: 10,
    passed,
    timeSpent,
    createdAt
  });

  // 未通过的同学有70%概率会重考一次
  if (!passed && Math.random() < 0.7) {
    const retryScore = randomScore() + 10; // 重考一般会好一些
    const finalScore = Math.min(retryScore, 100);
    const retryCorrect = Math.round(finalScore / 10);
    const retryPassed = finalScore >= 80 ? 1 : 0;
    const retryTime = randomTime();
    // 重考时间在第一次之后
    const retryDate = new Date(createdAt);
    retryDate.setMinutes(retryDate.getMinutes() + 15 + Math.floor(Math.random() * 30));
    const ry = retryDate.getFullYear();
    const rm = String(retryDate.getMonth() + 1).padStart(2, '0');
    const rd = String(retryDate.getDate()).padStart(2, '0');
    const rh = String(retryDate.getHours()).padStart(2, '0');
    const rmin = String(retryDate.getMinutes()).padStart(2, '0');
    const rsec = String(retryDate.getSeconds()).padStart(2, '0');

    records.push({
      studentId: s.id,
      studentName: s.name,
      labRoom,
      score: finalScore,
      correctCount: retryCorrect,
      totalCount: 10,
      passed: retryPassed,
      timeSpent: retryTime,
      createdAt: `${ry}-${rm}-${rd} ${rh}:${rmin}:${rsec}`
    });
  }
});

insertMany(records);

console.log(`✅ 成功插入 ${records.length} 条模拟数据`);
console.log(`   学生人数: ${students.length}`);
console.log(`   实验室: ${labRoom}`);

// 打印统计
const stats = db.prepare('SELECT COUNT(*) as total, SUM(passed) as passed, ROUND(AVG(score)) as avg FROM records').get();
console.log(`   总记录: ${stats.total}, 通过: ${stats.passed}, 平均分: ${stats.avg}`);

db.close();
