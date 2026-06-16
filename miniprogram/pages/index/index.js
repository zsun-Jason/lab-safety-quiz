const app = getApp()

Page({
  data: {
    showLogin: false,
    studentId: '',
    studentName: '',
    labRoom: '',
    selectedLab: '',
    canStart: false,
    labList: [
      '自动化基础实验室(A101)',
      '过程控制实验室(A102)',
      '运动控制实验室(A201)',
      'PLC实验室(A202)',
      '传感器实验室(A301)',
      '机器人实验室(A302)',
      '嵌入式系统实验室(B101)',
      '智能控制实验室(B201)'
    ]
  },

  onLoad(options) {
    // 如果从二维码扫描进入，options中可能携带实验室信息
    if (options && options.lab) {
      this.setData({
        labRoom: decodeURIComponent(options.lab),
        showLogin: true
      })
    }
    if (options && options.scene) {
      // 从小程序码进入
      const scene = decodeURIComponent(options.scene)
      this.setData({
        labRoom: scene,
        showLogin: true
      })
    }
  },

  // 扫描二维码
  scanQRCode() {
    wx.scanCode({
      onlyFromCamera: false,
      scanType: ['qrCode'],
      success: (res) => {
        // 解析二维码内容，获取实验室信息
        const labInfo = this.parseQRCode(res.result)
        this.setData({
          labRoom: labInfo,
          showLogin: true
        })
      },
      fail: () => {
        wx.showToast({
          title: '扫码取消',
          icon: 'none'
        })
      }
    })
  },

  // 解析二维码内容
  parseQRCode(content) {
    // 二维码内容格式: lab=实验室名称 或直接是实验室名称
    if (content.includes('lab=')) {
      const params = new URLSearchParams(content.split('?')[1])
      return params.get('lab') || content
    }
    return content
  },

  // 手动登录
  showManualLogin() {
    this.setData({ showLogin: true })
  },

  backToScan() {
    this.setData({ 
      showLogin: false,
      labRoom: ''
    })
  },

  onStudentIdInput(e) {
    this.setData({ studentId: e.detail.value })
    this.checkCanStart()
  },

  onStudentNameInput(e) {
    this.setData({ studentName: e.detail.value })
    this.checkCanStart()
  },

  onLabChange(e) {
    this.setData({ selectedLab: this.data.labList[e.detail.value] })
    this.checkCanStart()
  },

  checkCanStart() {
    const { studentId, studentName, labRoom, selectedLab } = this.data
    const hasLab = labRoom || selectedLab
    const canStart = studentId.length > 0 && studentName.length > 0 && hasLab
    this.setData({ canStart })
  },

  // 开始答题
  startQuiz() {
    if (!this.data.canStart) return

    const lab = this.data.labRoom || this.data.selectedLab
    
    // 保存到全局数据
    app.globalData.studentId = this.data.studentId
    app.globalData.studentName = this.data.studentName
    app.globalData.labRoom = lab

    wx.navigateTo({
      url: `/pages/quiz/quiz?lab=${encodeURIComponent(lab)}`
    })
  }
})
