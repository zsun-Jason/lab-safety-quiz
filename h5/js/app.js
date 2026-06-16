/**
 * 自动化实验安全准入系统 - H5版
 * 大连海事大学 自动化实验教学中心
 */

// ===== 全局状态 =====
let state = {
  studentId: '',
  studentName: '',
  labRoom: '',
  questions: [],
  currentIndex: 0,
  answers: [],
  timer: 0,
  timerInterval: null,
  score: 0,
  correctCount: 0
};

// ===== 初始化 =====
document.addEventListener('DOMContentLoaded', () => {
  initFromURL();
  bindEvents();
  // 绑定所有菜单按钮
  document.querySelectorAll('.menu-icon').forEach(el => {
    el.addEventListener('click', toggleSidebar);
  });
});

function initFromURL() {
  const params = new URLSearchParams(window.location.search);
  const lab = params.get('lab');
  if (lab) {
    state.labRoom = lab;
    document.getElementById('lab-info').style.display = 'flex';
    document.getElementById('lab-name-display').textContent = lab;
    document.getElementById('lab-select-group').style.display = 'none';
  }
  // 支持简短id参数
  const id = params.get('id');
  const labMap = {
    '205': '自动化基础实验室(205)'
  };
  if (id && labMap[id]) {
    state.labRoom = labMap[id];
    document.getElementById('lab-info').style.display = 'flex';
    document.getElementById('lab-name-display').textContent = labMap[id];
    document.getElementById('lab-select-group').style.display = 'none';
  }
}

function bindEvents() {
  document.getElementById('student-id').addEventListener('input', checkCanStart);
  document.getElementById('student-name').addEventListener('input', checkCanStart);
  document.getElementById('lab-select').addEventListener('change', checkCanStart);
  document.getElementById('btn-start').addEventListener('click', startQuiz);
  document.getElementById('btn-prev').addEventListener('click', prevQuestion);
  document.getElementById('btn-next').addEventListener('click', nextQuestion);
}

// ===== 首页逻辑 =====
function checkCanStart() {
  const sid = document.getElementById('student-id').value.trim();
  const name = document.getElementById('student-name').value.trim();
  const lab = state.labRoom || document.getElementById('lab-select').value;
  const canStart = sid && name && lab;
  document.getElementById('btn-start').disabled = !canStart;
}

function startQuiz() {
  state.studentId = document.getElementById('student-id').value.trim();
  state.studentName = document.getElementById('student-name').value.trim();
  state.labRoom = state.labRoom || document.getElementById('lab-select').value;

  // 随机抽取10道题
  const shuffled = shuffleArray([...questionBank]);
  state.questions = shuffled.slice(0, 10).map(q => ({
    ...q,
    selectedOptions: q.type === 'multi' ? [] : null,
    answered: false
  }));
  state.currentIndex = 0;
  state.answers = new Array(10).fill(null);
  state.timer = 0;

  showPage('page-quiz');
  renderQuestion();
  startTimer();
}

// ===== 答题逻辑 =====
function renderQuestion() {
  const q = state.questions[state.currentIndex];
  const total = state.questions.length;
  const idx = state.currentIndex;

  // 进度
  document.getElementById('progress-fill').style.width = `${((idx + 1) / total) * 100}%`;
  document.getElementById('question-num').textContent = `第 ${idx + 1}/${total} 题`;

  // 题目类型
  const typeTag = document.getElementById('type-tag');
  if (q.type === 'single') {
    typeTag.textContent = '单选题';
    typeTag.className = 'type-tag';
  } else if (q.type === 'multi') {
    typeTag.textContent = '多选题';
    typeTag.className = 'type-tag multi';
  } else {
    typeTag.textContent = '判断题';
    typeTag.className = 'type-tag judge';
  }

  // 题目文字
  document.getElementById('question-text').textContent = q.question;

  // 选项
  const listEl = document.getElementById('options-list');
  listEl.innerHTML = '';
  q.options.forEach((opt, i) => {
    const letter = String.fromCharCode(65 + i);
    const div = document.createElement('div');
    div.className = 'option-item';
    
    // 恢复之前的选择状态
    if (q.answered) {
      const isCorrect = q.type === 'multi' ? q.answer.includes(i) : q.answer === i;
      const isSelected = q.type === 'multi' 
        ? (q.selectedOptions && q.selectedOptions.includes(i))
        : q.selectedOptions === i;
      
      if (isSelected) div.classList.add(isCorrect ? 'correct' : 'wrong');
      else if (isCorrect) div.classList.add('correct');
    } else {
      const isSelected = q.type === 'multi'
        ? (q.selectedOptions && q.selectedOptions.includes(i))
        : q.selectedOptions === i;
      if (isSelected) div.classList.add('selected');
    }

    div.innerHTML = `
      <div class="option-letter">${letter}</div>
      <div class="option-text">${opt}</div>
      ${q.answered && (q.type === 'multi' ? q.answer.includes(i) : q.answer === i) ? '<span class="option-icon correct-icon">✓</span>' : ''}
      ${q.answered && (q.type === 'multi' ? q.selectedOptions && q.selectedOptions.includes(i) && !q.answer.includes(i) : q.selectedOptions === i && q.answer !== i) ? '<span class="option-icon wrong-icon">✗</span>' : ''}
    `;

    if (!q.answered) {
      div.addEventListener('click', () => selectOption(i));
    }
    listEl.appendChild(div);
  });

  // 解析
  const explEl = document.getElementById('explanation');
  if (q.answered && q.explanation) {
    explEl.style.display = 'block';
    document.getElementById('explanation-text').textContent = q.explanation;
  } else {
    explEl.style.display = 'none';
  }

  // 按钮状态
  document.getElementById('btn-prev').disabled = idx === 0;
  const btnNext = document.getElementById('btn-next');
  if (idx === total - 1) {
    btnNext.textContent = '提交';
    btnNext.onclick = submitQuiz;
  } else {
    btnNext.textContent = q.answered ? '下一题' : '下一题';
    btnNext.onclick = nextQuestion;
  }
}

function selectOption(optionIndex) {
  const q = state.questions[state.currentIndex];
  
  if (q.type === 'multi') {
    // 多选：切换选中
    if (!q.selectedOptions) q.selectedOptions = [];
    const idx = q.selectedOptions.indexOf(optionIndex);
    if (idx >= 0) {
      q.selectedOptions.splice(idx, 1);
    } else {
      q.selectedOptions.push(optionIndex);
    }
    renderQuestion();
  } else {
    // 单选/判断：直接确认答案
    q.selectedOptions = optionIndex;
    q.answered = true;
    state.answers[state.currentIndex] = optionIndex;
    renderQuestion();
    
    // 单选1.5秒后自动跳转下一题
    if (state.currentIndex < state.questions.length - 1) {
      setTimeout(() => {
        if (state.currentIndex < state.questions.length - 1) {
          nextQuestion();
        }
      }, 1500);
    }
  }
}

function prevQuestion() {
  if (state.currentIndex > 0) {
    state.currentIndex--;
    renderQuestion();
  }
}

function nextQuestion() {
  const q = state.questions[state.currentIndex];
  
  // 如果是多选题且有选择但未确认
  if (q.type === 'multi' && !q.answered && q.selectedOptions && q.selectedOptions.length > 0) {
    q.answered = true;
    state.answers[state.currentIndex] = [...q.selectedOptions];
  }

  if (state.currentIndex < state.questions.length - 1) {
    state.currentIndex++;
    renderQuestion();
  }
}

// ===== 计时器 =====
function startTimer() {
  state.timerInterval = setInterval(() => {
    state.timer++;
    const min = Math.floor(state.timer / 60);
    const sec = state.timer % 60;
    document.getElementById('timer').textContent = 
      `⏱ ${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }, 1000);
}

function stopTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

// ===== 提交 =====
function submitQuiz() {
  // 处理最后一题（多选未确认的情况）
  const lastQ = state.questions[state.currentIndex];
  if (lastQ.type === 'multi' && !lastQ.answered && lastQ.selectedOptions && lastQ.selectedOptions.length > 0) {
    lastQ.answered = true;
    state.answers[state.currentIndex] = [...lastQ.selectedOptions];
  }

  // 检查未答题
  const unanswered = state.questions.filter(q => !q.answered).length;
  if (unanswered > 0) {
    if (!confirm(`还有 ${unanswered} 道题未作答，确定提交吗？`)) {
      return;
    }
  }

  stopTimer();
  calculateResult();
  showResultPage();
}

function calculateResult() {
  let correct = 0;
  state.questions.forEach(q => {
    if (!q.answered) return;
    if (q.type === 'multi') {
      const selected = (q.selectedOptions || []).sort();
      const answer = [...q.answer].sort();
      if (JSON.stringify(selected) === JSON.stringify(answer)) {
        correct++;
      }
    } else {
      if (q.selectedOptions === q.answer) {
        correct++;
      }
    }
  });
  state.correctCount = correct;
  state.score = Math.round((correct / state.questions.length) * 100);
}

// ===== 结果页 =====
function showResultPage() {
  const passed = state.score >= 80;
  
  showPage('page-result');

  const card = document.getElementById('result-card');
  card.className = `result-card ${passed ? 'passed' : 'failed'}`;
  
  document.getElementById('result-icon').textContent = passed ? '✓' : '✗';
  document.getElementById('result-title').textContent = passed ? '恭喜通过！' : '未通过';
  document.getElementById('result-desc').textContent = passed ? '您已通过安全知识考核' : '请重新学习后再次答题';
  document.getElementById('score-number').textContent = state.score;
  document.getElementById('stat-correct').textContent = `${state.correctCount}/${state.questions.length}`;
  
  const min = Math.floor(state.timer / 60);
  const sec = state.timer % 60;
  document.getElementById('stat-time').textContent = `${min}分${sec}秒`;
  document.getElementById('stat-result').textContent = passed ? '合格' : '不合格';

  // 考核信息
  const now = new Date();
  const timeStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
  
  document.getElementById('info-sid').textContent = state.studentId;
  document.getElementById('info-name').textContent = state.studentName;
  document.getElementById('info-lab').textContent = state.labRoom;
  document.getElementById('info-time').textContent = timeStr;

  // 准入凭证
  if (passed) {
    document.getElementById('permit-card').style.display = 'block';
    document.getElementById('permit-info').textContent = 
      `${state.studentName}同学已通过${state.labRoom}安全知识考核`;
    const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    document.getElementById('permit-valid').textContent = `有效期：${dateStr} 当日有效`;
    document.getElementById('btn-retry').style.display = 'none';
  } else {
    document.getElementById('permit-card').style.display = 'none';
    document.getElementById('btn-retry').style.display = 'flex';
  }

  // 保存到 localStorage
  saveRecord(passed, timeStr);

  // 提交到后台
  submitToServer(passed);
}

async function submitToServer(passed) {
  try {
    await fetch('/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId: state.studentId,
        studentName: state.studentName,
        labRoom: state.labRoom,
        score: state.score,
        correctCount: state.correctCount,
        totalCount: state.questions.length,
        passed: passed,
        timeSpent: state.timer
      })
    });
  } catch (e) {
    console.log('后台提交失败，记录已保存到本地', e);
  }
}

function saveRecord(passed, timeStr) {
  const record = {
    studentId: state.studentId,
    studentName: state.studentName,
    labRoom: state.labRoom,
    score: state.score,
    passed,
    time: timeStr
  };
  let records = JSON.parse(localStorage.getItem('quiz_records') || '[]');
  records.unshift(record);
  if (records.length > 50) records = records.slice(0, 50);
  localStorage.setItem('quiz_records', JSON.stringify(records));
}

// ===== 操作 =====
function retryQuiz() {
  showPage('page-quiz');
  // 重新抽题
  const shuffled = shuffleArray([...questionBank]);
  state.questions = shuffled.slice(0, 10).map(q => ({
    ...q,
    selectedOptions: q.type === 'multi' ? [] : null,
    answered: false
  }));
  state.currentIndex = 0;
  state.answers = new Array(10).fill(null);
  state.timer = 0;
  document.getElementById('timer').textContent = '⏱ 00:00';
  renderQuestion();
  startTimer();
}

function goHome() {
  stopTimer();
  // 清除表单
  document.getElementById('student-id').value = '';
  document.getElementById('student-name').value = '';
  document.getElementById('lab-select').value = '';
  document.getElementById('btn-start').disabled = true;
  showPage('page-index');
}

// ===== 工具函数 =====
function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(pageId).classList.add('active');
  window.scrollTo(0, 0);
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ===== 侧边栏 =====
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('sidebar-overlay').classList.toggle('open');
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').classList.remove('open');
}

// ===== 我的记录 =====
async function showMyRecords() {
  const modalOverlay = document.getElementById('modal-overlay');
  const modal = document.getElementById('modal-records');
  const body = document.getElementById('modal-body');

  modalOverlay.classList.add('open');
  modal.classList.add('open');
  body.innerHTML = '<div class="record-empty">加载中...</div>';

  // 先显示本地记录
  const localRecords = JSON.parse(localStorage.getItem('quiz_records') || '[]');

  if (localRecords.length === 0) {
    body.innerHTML = '<div class="record-empty">暂无答题记录</div>';
    return;
  }

  body.innerHTML = localRecords.map(r => `
    <div class="record-item">
      <div class="record-top">
        <span class="record-lab">${r.labRoom}</span>
        <span class="record-badge ${r.passed ? 'pass' : 'fail'}">${r.passed ? '通过' : '未通过'} ${r.score}分</span>
      </div>
      <div class="record-detail">
        <span>${r.studentId} ${r.studentName}</span>
        <span>${r.time}</span>
      </div>
    </div>
  `).join('');
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  document.getElementById('modal-records').classList.remove('open');
}

// ===== 关于系统 =====
function showAbout() {
  const modalOverlay = document.getElementById('modal-overlay');
  const modal = document.getElementById('modal-records');
  const body = document.getElementById('modal-body');

  modalOverlay.classList.add('open');
  modal.classList.add('open');
  body.innerHTML = `
    <div style="text-align:center; padding:20px 0;">
      <img src="images/logo.png" style="width:60px;height:60px;border-radius:50%;margin-bottom:12px;" onerror="this.style.display='none'">
      <h3 style="margin-bottom:8px;">自动化实验室安全准入系统</h3>
      <p style="color:#666;font-size:13px;margin-bottom:16px;">大连海事大学 自动化实验教学中心</p>
      <div style="text-align:left;font-size:13px;color:#666;line-height:2;">
        <p>本系统用于实验室安全知识考核，学生进入实验室前需扫描二维码完成安全知识答题。</p>
        <p>• 每次随机抽取10道题</p>
        <p>• 80分以上为通过</p>
        <p>• 通过后获得当日准入凭证</p>
      </div>
    </div>
  `;
}
