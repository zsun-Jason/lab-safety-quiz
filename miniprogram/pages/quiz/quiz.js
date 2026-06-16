const app = getApp()
const questions = require('../../data/questions')

Page({
  data: {
    questions: [],
    currentIndex: 0,
    currentQuestion: null,
    answered: false,
    showAnswer: false,
    answers: [],
    timer: 0,
    formatTime: '00:00',
    timerInterval: null,
    labRoom: ''
  },

  onLoad(options) {
    const lab = options.lab ? decodeURIComponent(options.lab) : ''
    this.setData({ labRoom: lab })
    this.initQuiz()
    this.startTimer()
  },

  onUnload() {
    this.stopTimer()
  },

  // 初始化题目 - 随机抽取10道题
  initQuiz() {
    const allQuestions = questions.getQuestions()
    const selected = this.shuffleArray(allQuestions).slice(0, 10)
    
    // 为每道题的选项添加letter标识
    const formattedQuestions = selected.map((q, idx) => {
      const options = q.options.map((opt, i) => ({
        letter: String.fromCharCode(65 + i), // A, B, C, D
        text: opt,
        selected: false,
        correct: q.type === 'multi' 
          ? q.answer.includes(i) 
          : q.answer === i
      }))
      return { ...q, options, index: idx }
    })

    this.setData({
      questions: formattedQuestions,
      currentQuestion: formattedQuestions[0],
      answers: new Array(formattedQuestions.length).fill(null)
    })
  },

  // 洗牌算法
  shuffleArray(arr) {
    const array = [...arr]
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]]
    }
    return array
  },

  // 计时器
  startTimer() {
    const interval = setInterval(() => {
      const timer = this.data.timer + 1
      const minutes = Math.floor(timer / 60)
      const seconds = timer % 60
      const formatTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      this.setData({ timer, formatTime })
    }, 1000)
    this.setData({ timerInterval: interval })
  },

  stopTimer() {
    if (this.data.timerInterval) {
      clearInterval(this.data.timerInterval)
    }
  },

  // 选择选项
  selectOption(e) {
    if (this.data.showAnswer) return

    const optionIndex = e.currentTarget.dataset.index
    const { currentIndex, questions } = this.data
    const question = questions[currentIndex]
    
    if (question.type === 'multi') {
      // 多选题：切换选中状态
      const options = question.options.map((opt, i) => ({
        ...opt,
        selected: i === optionIndex ? !opt.selected : opt.selected
      }))
      question.options = options
    } else {
      // 单选题/判断题：单选
      const options = question.options.map((opt, i) => ({
        ...opt,
        selected: i === optionIndex
      }))
      question.options = options
    }

    questions[currentIndex] = question
    this.setData({
      questions,
      currentQuestion: question,
      answered: true,
      showAnswer: question.type !== 'multi' // 单选立即显示答案
    })

    // 记录答案
    const answers = this.data.answers
    if (question.type === 'multi') {
      answers[currentIndex] = question.options
        .map((opt, i) => opt.selected ? i : -1)
        .filter(i => i >= 0)
    } else {
      answers[currentIndex] = optionIndex
    }
    this.setData({ answers })
  },

  // 上一题
  prevQuestion() {
    const { currentIndex, questions } = this.data
    if (currentIndex > 0) {
      const newIndex = currentIndex - 1
      const question = questions[newIndex]
      const hasAnswer = question.options.some(opt => opt.selected)
      this.setData({
        currentIndex: newIndex,
        currentQuestion: question,
        answered: hasAnswer,
        showAnswer: hasAnswer
      })
    }
  },

  // 下一题
  nextQuestion() {
    const { currentIndex, questions } = this.data
    if (currentIndex < questions.length - 1) {
      const newIndex = currentIndex + 1
      const question = questions[newIndex]
      const hasAnswer = question.options.some(opt => opt.selected)
      this.setData({
        currentIndex: newIndex,
        currentQuestion: question,
        answered: hasAnswer,
        showAnswer: hasAnswer
      })
    }
  },

  // 提交答卷
  submitQuiz() {
    const { questions, answers, timer } = this.data
    
    // 检查未答题
    const unanswered = answers.filter(a => a === null).length
    if (unanswered > 0) {
      wx.showModal({
        title: '提示',
        content: `还有 ${unanswered} 道题未作答，确定提交吗？`,
        success: (res) => {
          if (res.confirm) {
            this.doSubmit()
          }
        }
      })
    } else {
      this.doSubmit()
    }
  },

  doSubmit() {
    this.stopTimer()
    const { questions, timer } = this.data

    // 计算得分
    let correctCount = 0
    questions.forEach((q) => {
      if (q.type === 'multi') {
        const selectedIndices = q.options
          .map((opt, i) => opt.selected ? i : -1)
          .filter(i => i >= 0)
        const correctIndices = q.options
          .map((opt, i) => opt.correct ? i : -1)
          .filter(i => i >= 0)
        if (JSON.stringify(selectedIndices.sort()) === JSON.stringify(correctIndices.sort())) {
          correctCount++
        }
      } else {
        const selectedIndex = q.options.findIndex(opt => opt.selected)
        const correctIndex = q.options.findIndex(opt => opt.correct)
        if (selectedIndex === correctIndex) {
          correctCount++
        }
      }
    })

    const score = Math.round((correctCount / questions.length) * 100)
    const passed = score >= 80

    wx.redirectTo({
      url: `/pages/result/result?score=${score}&correct=${correctCount}&total=${questions.length}&time=${timer}&passed=${passed}`
    })
  }
})
