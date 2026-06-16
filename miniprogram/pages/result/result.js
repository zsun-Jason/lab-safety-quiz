const app = getApp()

Page({
  data: {
    score: 0,
    correct: 0,
    total: 0,
    time: 0,
    formatTime: '',
    passed: false,
    studentId: '',
    studentName: '',
    labRoom: '',
    examTime: '',
    examDate: ''
  },

  onLoad(options) {
    const score = parseInt(options.score) || 0
    const correct = parseInt(options.correct) || 0
    const total = parseInt(options.total) || 10
    const time = parseInt(options.time) || 0
    const passed = options.passed === 'true'

    const minutes = Math.floor(time / 60)
    const seconds = time % 60
    const formatTime = `${minutes}分${seconds}秒`

    const now = new Date()
    const examTime = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    const examDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

    this.setData({
      score,
      correct,
      total,
      time,
      formatTime,
      passed,
      studentId: app.globalData.studentId,
      studentName: app.globalData.studentName,
      labRoom: app.globalData.labRoom,
      examTime,
      examDate
    })

    // 保存记录到本地
    this.saveRecord()
  },

  // 保存答题记录
  saveRecord() {
    const record = {
      studentId: this.data.studentId,
      studentName: this.data.studentName,
      labRoom: this.data.labRoom,
      score: this.data.score,
      passed: this.data.passed,
      time: this.data.examTime
    }

    let records = wx.getStorageSync('quiz_records') || []
    records.unshift(record)
    // 最多保留50条记录
    if (records.length > 50) {
      records = records.slice(0, 50)
    }
    wx.setStorageSync('quiz_records', records)
  },

  // 重新答题
  retryQuiz() {
    wx.redirectTo({
      url: `/pages/quiz/quiz?lab=${encodeURIComponent(this.data.labRoom)}`
    })
  },

  // 返回首页
  goHome() {
    wx.reLaunch({
      url: '/pages/index/index'
    })
  }
})
