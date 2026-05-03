// ═══════════════════════════════════════════════════
// STATE & CONFIG
// ═══════════════════════════════════════════════════
const STATE = {
  isMonitoring: false,
  faceVisible: false,
  phoneVisible: false,
  eyesOnScreen: false,
  faceMissingSince: null,
  headTurnedSince: null,
  
  sessionStart: null,
  focusTime: 0,
  distractionCount: 0,
  totalDuration: 0,
  focusScores: [], // Collects scores every 10s

  settings: {
    alertMessage: 'Hey! Stay focused.',
    voiceURI: '',
    pitch: 1.0,
    rate: 1.0,
    volume: 1.0,
    beepEnabled: true,
    voiceEnabled: true,
    sensitivity: 'medium', // low, medium, high
    darkMode: true,
    cameraEnabled: true,
    customAudioData: null,
    customAudioName: null
  },
  
  modelsLoaded: {
    face: false,
    coco: false
  }
};

const THRESHOLDS = {
  gracePeriodFaceMissing: { low: 10000, medium: 5000, high: 3000 },
  gracePeriodHeadTurned: { low: 12000, medium: 8000, high: 4000 }
};

let stream = null;
let detectionInterval = null;
let chartInterval = null;
let sessionTimer = null;
let alertTimeout = null;
let faceDetection = null;
let cocoSsdModel = null;
let sessionChartInstance = null;
let donutChartInstance = null;
let dailyChartInstance = null;

// Initialize lucide icons
lucide.createIcons();

// ═══════════════════════════════════════════════════
// DOM ELEMENTS
// ═══════════════════════════════════════════════════
const els = {
  // Navigation
  navLinks: document.querySelectorAll('.nav-link'),
  pages: document.querySelectorAll('.page'),
  hamburgerBtn: document.getElementById('hamburgerBtn'),
  navLinksContainer: document.getElementById('navLinks'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  
  // Home
  startSessionBtn: document.getElementById('startSessionBtn'),
  viewAnalyticsBtn: document.getElementById('viewAnalyticsBtn'),
  
  // Session
  camPermission: document.getElementById('camPermission'),
  sessionLayout: document.getElementById('sessionLayout'),
  grantCamBtn: document.getElementById('grantCamBtn'),
  skipCamBtn: document.getElementById('skipCamBtn'),
  stopSessionBtn: document.getElementById('stopSessionBtn'),
  video: document.getElementById('videoFeed'),
  canvas: document.getElementById('detectionCanvas'),
  countdownOverlay: document.getElementById('countdownOverlay'),
  countdownNum: document.getElementById('countdownNum'),
  
  // Status Indicators
  statusFace: document.getElementById('statusFace').querySelector('.status-indicator'),
  statusPhone: document.getElementById('statusPhone').querySelector('.status-indicator'),
  statusEyes: document.getElementById('statusEyes').querySelector('.status-indicator'),
  
  // Stats
  statDuration: document.getElementById('statDuration'),
  statFocusTime: document.getElementById('statFocusTime'),
  statDistractions: document.getElementById('statDistractions'),
  statFocusScore: document.getElementById('statFocusScore'),
  aiStatusList: document.getElementById('aiStatusList'),
  
  // Alerts
  alertOverlay: document.getElementById('alertOverlay'),
  alertTitle: document.getElementById('alertTitle'),
  alertMessage: document.getElementById('alertMessage'),
  alertEmoji: document.getElementById('alertEmoji'),
  alertProgress: document.getElementById('alertProgress'),
  dismissAlertBtn: document.getElementById('dismissAlertBtn'),
  
  // Settings Drawer
  settingsPanelBtn: document.getElementById('settingsPanelBtn'),
  settingsDrawer: document.getElementById('settingsDrawer'),
  drawerBackdrop: document.getElementById('drawerBackdrop'),
  closeDrawerBtn: document.getElementById('closeDrawerBtn'),
  saveDrawerBtn: document.getElementById('saveDrawerBtn'),
  
  // Drawer Inputs
  alertMessageInput: document.getElementById('alertMessageInput'),
  voiceSelect: document.getElementById('voiceSelect'),
  pitchSlider: document.getElementById('pitchSlider'),
  rateSlider: document.getElementById('rateSlider'),
  volumeSlider: document.getElementById('volumeSlider'),
  pitchVal: document.getElementById('pitchVal'),
  rateVal: document.getElementById('rateVal'),
  volumeVal: document.getElementById('volumeVal'),
  toggleBeep: document.getElementById('toggleBeep'),
  toggleVoice: document.getElementById('toggleVoice'),
  customAudioUpload: document.getElementById('customAudioUpload'),
  customAudioControls: document.getElementById('customAudioControls'),
  customAudioName: document.getElementById('customAudioName'),
  removeCustomAudioBtn: document.getElementById('removeCustomAudioBtn'),
  sensitivityBtns: document.querySelectorAll('.sens-btn'),
  sensHint: document.getElementById('sensHint'),
  
  // Settings Page
  toggleCamera: document.getElementById('toggleCamera'),
  toggleDarkMode: document.getElementById('toggleDarkMode'),
  clearHistorySettingsBtn: document.getElementById('clearHistorySettingsBtn'),
  historyCount: document.getElementById('historyCount'),
  
  // Dashboard
  clearHistoryBtn: document.getElementById('clearHistoryBtn'),
  historyTableBody: document.getElementById('historyTableBody'),
  prodScoreVal: document.getElementById('prodScoreVal'),
  prodRingFill: document.getElementById('prodRingFill'),
  
  // Modals
  modalBackdrop: document.getElementById('modalBackdrop'),
  modalCancelBtn: document.getElementById('modalCancelBtn'),
  modalConfirmBtn: document.getElementById('modalConfirmBtn')
};

// ═══════════════════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════════════════
function init() {
  loadSettings();
  setupEventListeners();
  initBackgroundAnimation();
  populateVoices();
  updateDashboard();
  loadAIModels();
}

// ═══════════════════════════════════════════════════
// NAVIGATION & UI
// ═══════════════════════════════════════════════════
function setupEventListeners() {
  // Navigation
  els.navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const pageId = e.target.getAttribute('data-page');
      navigateToPage(pageId);
    });
  });

  els.hamburgerBtn.addEventListener('click', () => {
    els.navLinksContainer.classList.toggle('active');
  });

  els.themeToggleBtn.addEventListener('click', toggleTheme);
  
  // Home Buttons
  els.startSessionBtn.addEventListener('click', () => navigateToPage('session'));
  els.viewAnalyticsBtn.addEventListener('click', () => navigateToPage('dashboard'));

  // Session
  els.grantCamBtn.addEventListener('click', requestCameraAccess);
  els.skipCamBtn.addEventListener('click', () => navigateToPage('home'));
  els.stopSessionBtn.addEventListener('click', stopSession);

  // Settings Drawer
  els.settingsPanelBtn.addEventListener('click', openDrawer);
  els.closeDrawerBtn.addEventListener('click', closeDrawer);
  els.drawerBackdrop.addEventListener('click', closeDrawer);
  els.saveDrawerBtn.addEventListener('click', saveDrawerSettings);
  els.customAudioUpload.addEventListener('change', handleAudioUpload);
  els.removeCustomAudioBtn.addEventListener('click', removeCustomAudio);
  
  // Drawer slider labels
  els.pitchSlider.addEventListener('input', (e) => els.pitchVal.textContent = e.target.value);
  els.rateSlider.addEventListener('input', (e) => els.rateVal.textContent = e.target.value);
  els.volumeSlider.addEventListener('input', (e) => els.volumeVal.textContent = e.target.value);
  
  // Sensitivity
  els.sensitivityBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      els.sensitivityBtns.forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      const val = e.target.getAttribute('data-value');
      let hint = '';
      if(val === 'low') hint = 'Low: 10 second grace period';
      if(val === 'medium') hint = 'Medium: 5 second grace period';
      if(val === 'high') hint = 'High: 3 second grace period';
      els.sensHint.textContent = hint;
    });
  });

  // Settings Page
  els.toggleCamera.addEventListener('change', (e) => {
    STATE.settings.cameraEnabled = e.target.checked;
    saveSettings();
  });
  
  els.toggleDarkMode.addEventListener('change', (e) => {
    STATE.settings.darkMode = e.target.checked;
    applyTheme();
    saveSettings();
  });
  
  els.clearHistorySettingsBtn.addEventListener('click', showConfirmModal);
  els.clearHistoryBtn.addEventListener('click', showConfirmModal);
  
  // Modals
  els.modalCancelBtn.addEventListener('click', hideConfirmModal);
  els.modalConfirmBtn.addEventListener('click', clearHistory);
  
  // Alert Overlay
  els.dismissAlertBtn.addEventListener('click', dismissAlert);
  
  // SpeechSynthesis Voices change event
  window.speechSynthesis.onvoiceschanged = populateVoices;
}

function navigateToPage(pageId) {
  // Update links
  els.navLinks.forEach(link => {
    if(link.getAttribute('data-page') === pageId) link.classList.add('active');
    else link.classList.remove('active');
  });

  // Update pages
  els.pages.forEach(page => {
    if(page.id === 'page' + pageId.charAt(0).toUpperCase() + pageId.slice(1)) {
      page.classList.add('active');
    } else {
      page.classList.remove('active');
    }
  });

  els.navLinksContainer.classList.remove('active'); // Close mobile menu
  
  if(pageId === 'dashboard') {
    updateDashboard();
  }
}

function toggleTheme() {
  STATE.settings.darkMode = !STATE.settings.darkMode;
  applyTheme();
  saveSettings();
  els.toggleDarkMode.checked = STATE.settings.darkMode;
}

function applyTheme() {
  if(STATE.settings.darkMode) {
    document.documentElement.setAttribute('data-theme', 'dark');
    els.themeToggleBtn.innerHTML = '<i data-lucide="moon"></i>';
  } else {
    document.documentElement.setAttribute('data-theme', 'light');
    els.themeToggleBtn.innerHTML = '<i data-lucide="sun"></i>';
  }
  lucide.createIcons();
}

function openDrawer() {
  els.settingsDrawer.classList.add('active');
  els.drawerBackdrop.classList.add('active');
}

function closeDrawer() {
  els.settingsDrawer.classList.remove('active');
  els.drawerBackdrop.classList.remove('active');
}

function showConfirmModal() {
  els.modalBackdrop.style.display = 'flex';
}

function hideConfirmModal() {
  els.modalBackdrop.style.display = 'none';
}

// ═══════════════════════════════════════════════════
// SETTINGS & STORAGE
// ═══════════════════════════════════════════════════
function loadSettings() {
  const stored = localStorage.getItem('focusguard_settings');
  if(stored) {
    STATE.settings = { ...STATE.settings, ...JSON.parse(stored) };
  }
  
  // Apply to UI
  applyTheme();
  els.toggleDarkMode.checked = STATE.settings.darkMode;
  els.toggleCamera.checked = STATE.settings.cameraEnabled;
  
  // Drawer UI
  els.alertMessageInput.value = STATE.settings.alertMessage;
  els.pitchSlider.value = STATE.settings.pitch;
  els.pitchVal.textContent = STATE.settings.pitch;
  els.rateSlider.value = STATE.settings.rate;
  els.rateVal.textContent = STATE.settings.rate;
  els.volumeSlider.value = STATE.settings.volume;
  els.volumeVal.textContent = STATE.settings.volume;
  els.toggleBeep.checked = STATE.settings.beepEnabled;
  els.toggleVoice.checked = STATE.settings.voiceEnabled;
  updateCustomAudioUI();
  
  els.sensitivityBtns.forEach(b => {
    if(b.getAttribute('data-value') === STATE.settings.sensitivity) {
      b.click(); // Trigger active state
    }
  });
}

function saveSettings() {
  localStorage.setItem('focusguard_settings', JSON.stringify(STATE.settings));
}

function saveDrawerSettings() {
  STATE.settings.alertMessage = els.alertMessageInput.value;
  STATE.settings.voiceURI = els.voiceSelect.value;
  STATE.settings.pitch = parseFloat(els.pitchSlider.value);
  STATE.settings.rate = parseFloat(els.rateSlider.value);
  STATE.settings.volume = parseFloat(els.volumeSlider.value);
  STATE.settings.beepEnabled = els.toggleBeep.checked;
  STATE.settings.voiceEnabled = els.toggleVoice.checked;
  
  const activeSens = document.querySelector('.sens-btn.active');
  if(activeSens) STATE.settings.sensitivity = activeSens.getAttribute('data-value');
  
  saveSettings();
  closeDrawer();
  
  // Test alert
  playAlertSound();
  speakAlert("Settings saved.");
}

function getHistory() {
  const stored = localStorage.getItem('focusguard_history');
  return stored ? JSON.parse(stored) : [];
}

function saveSessionData() {
  const history = getHistory();
  const score = calculateCurrentScore();
  
  const sessionData = {
    id: Date.now(),
    date: new Date().toLocaleDateString(),
    duration: STATE.totalDuration,
    focusTime: STATE.focusTime,
    distractions: STATE.distractionCount,
    score: score
  };
  
  history.unshift(sessionData); // Add to beginning
  localStorage.setItem('focusguard_history', JSON.stringify(history));
}

function clearHistory() {
  localStorage.removeItem('focusguard_history');
  hideConfirmModal();
  updateDashboard();
}

// ═══════════════════════════════════════════════════
// AI MODELS SETUP
// ═══════════════════════════════════════════════════
async function loadAIModels() {
  updateAIStatus('Loading MediaPipe Face Detection...', 'loading');
  
  try {
    // 1. MediaPipe
    faceDetection = new FaceDetection({locateFile: (file) => {
      return `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection@0.4/${file}`;
    }});
    
    faceDetection.setOptions({
      model: 'short',
      minDetectionConfidence: 0.5
    });
    
    faceDetection.onResults(onFaceResults);
    STATE.modelsLoaded.face = true;
    
    updateAIStatus('Face model loaded', 'success');
  } catch (err) {
    console.error(err);
    updateAIStatus('Failed to load Face model', 'error');
  }

  try {
    // 2. TensorFlow COCO-SSD
    updateAIStatus('Loading COCO-SSD...', 'loading');
    await tf.setBackend('webgl'); // Ensure WebGL is used
    cocoSsdModel = await cocoSsd.load();
    STATE.modelsLoaded.coco = true;
    updateAIStatus('All models ready', 'success');
  } catch (err) {
    console.error(err);
    updateAIStatus('Failed to load Object Detection', 'error');
  }
}

function updateAIStatus(message, state) {
  let icon = '<div class="ai-status-spinner"></div>';
  let color = '';
  
  if(state === 'success') {
    icon = '<i data-lucide="check-circle" class="success"></i>';
    color = 'color: var(--success-green);';
  } else if (state === 'error') {
    icon = '<i data-lucide="x-circle" class="warn"></i>';
    color = 'color: var(--alert-red);';
  }
  
  els.aiStatusList.innerHTML = `
    <div class="ai-status-item" style="${color}">
      ${icon}
      <span>${message}</span>
    </div>
  `;
  lucide.createIcons();
}

// ═══════════════════════════════════════════════════
// CAMERA & SESSION MGMT
// ═══════════════════════════════════════════════════
async function requestCameraAccess() {
  if(!STATE.settings.cameraEnabled) {
    alert("Camera is disabled in settings.");
    return;
  }

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, facingMode: "user" },
      audio: false
    });
    
    els.video.srcObject = stream;
    
    els.video.onloadedmetadata = () => {
      els.canvas.width = els.video.videoWidth;
      els.canvas.height = els.video.videoHeight;
      els.camPermission.style.display = 'none';
      startCountdown();
    };

  } catch (err) {
    console.error("Camera access denied", err);
    alert("Could not access camera. Please check permissions.");
  }
}

function startCountdown() {
  els.countdownOverlay.style.display = 'flex';
  let count = 3;
  els.countdownNum.textContent = count;
  
  const intv = setInterval(() => {
    count--;
    if(count > 0) {
      els.countdownNum.style.animation = 'none';
      void els.countdownNum.offsetWidth; // trigger reflow
      els.countdownNum.style.animation = 'popIn 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
      els.countdownNum.textContent = count;
    } else if (count === 0) {
      els.countdownNum.textContent = 'GO!';
    } else {
      clearInterval(intv);
      els.countdownOverlay.style.display = 'none';
      beginSession();
    }
  }, 1000);
}

function beginSession() {
  els.sessionLayout.style.display = 'block';
  STATE.isMonitoring = true;
  STATE.sessionStart = Date.now();
  STATE.totalDuration = 0;
  STATE.focusTime = 0;
  STATE.distractionCount = 0;
  STATE.focusScores = [];
  STATE.faceMissingSince = null;
  STATE.headTurnedSince = null;
  
  // Init charts
  initSessionChart();
  
  // Start Timers
  sessionTimer = setInterval(updateSessionStats, 1000);
  chartInterval = setInterval(recordFocusScore, 10000);
  
  // Start Detection Loop
  detectLoop();
}

function stopSession() {
  STATE.isMonitoring = false;
  
  if(stream) {
    stream.getTracks().forEach(track => track.stop());
    stream = null;
  }
  
  clearInterval(sessionTimer);
  clearInterval(chartInterval);
  cancelAnimationFrame(detectionInterval);
  
  saveSessionData();
  
  els.sessionLayout.style.display = 'none';
  els.camPermission.style.display = 'flex'; // Reset view
  
  navigateToPage('dashboard');
}

// ═══════════════════════════════════════════════════
// DETECTION LOGIC
// ═══════════════════════════════════════════════════
async function detectLoop() {
  if (!STATE.isMonitoring) return;

  const video = els.video;
  const ctx = els.canvas.getContext('2d');
  ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);

  if (video.readyState === 4) {
    try {
      // Run Face Detection
      if(STATE.modelsLoaded.face) {
        await faceDetection.send({image: video});
      }
      
      // Run Object Detection periodically (throttled for performance)
      if(STATE.modelsLoaded.coco && Date.now() % 500 < 100) {
        const predictions = await cocoSsdModel.detect(video);
        processObjectResults(predictions, ctx);
      }
      
      evaluateState();
      updateStatusIndicators();

    } catch (e) {
      console.warn("Detection error", e);
    }
  }

  // Request next frame
  if (STATE.isMonitoring) {
    detectionInterval = requestAnimationFrame(detectLoop);
  }
}

function onFaceResults(results) {
  const ctx = els.canvas.getContext('2d');
  
  if (results.detections.length > 0) {
    STATE.faceVisible = true;
    STATE.faceMissingSince = null;
    
    // Draw bounding box
    const detection = results.detections[0];
    const bbox = detection.boundingBox;
    
    // Convert normalized coordinates to canvas coordinates
    const x = bbox.xCenter * els.canvas.width - (bbox.width * els.canvas.width / 2);
    const y = bbox.yCenter * els.canvas.height - (bbox.height * els.canvas.height / 2);
    const w = bbox.width * els.canvas.width;
    const h = bbox.height * els.canvas.height;
    
    ctx.strokeStyle = 'rgba(0, 255, 136, 0.8)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    
    // Crude pose estimation: check if nose is centered relative to bounding box
    // A proper mesh is better, but MediaPipe FaceDetection gives keypoints.
    // 0: Right Eye, 1: Left Eye, 2: Nose Tip, 3: Mouth Center, 4: Right Ear Tragus, 5: Left Ear Tragus
    if(detection.landmarks && detection.landmarks.length > 2) {
      const nose = detection.landmarks[2];
      const noseX = nose.x; // normalized
      const bboxCenterX = bbox.xCenter;
      
      // If nose is far from center of bounding box relative to its width, head is turned
      const diffRatio = Math.abs(noseX - bboxCenterX) / bbox.width;
      if(diffRatio > 0.15) { // Threshold
        STATE.eyesOnScreen = false;
        if(!STATE.headTurnedSince) STATE.headTurnedSince = Date.now();
      } else {
        STATE.eyesOnScreen = true;
        STATE.headTurnedSince = null;
      }
    } else {
      STATE.eyesOnScreen = true;
      STATE.headTurnedSince = null;
    }
    
  } else {
    STATE.faceVisible = false;
    STATE.eyesOnScreen = false;
    if(!STATE.faceMissingSince) STATE.faceMissingSince = Date.now();
  }
}

function processObjectResults(predictions, ctx) {
  STATE.phoneVisible = false;
  
  predictions.forEach(pred => {
    if(pred.class === 'cell phone') {
      STATE.phoneVisible = true;
      
      // Draw phone box
      ctx.strokeStyle = 'rgba(255, 59, 59, 0.8)';
      ctx.lineWidth = 3;
      ctx.strokeRect(pred.bbox[0], pred.bbox[1], pred.bbox[2], pred.bbox[3]);
      ctx.fillStyle = 'rgba(255, 59, 59, 0.8)';
      ctx.font = '14px sans-serif';
      ctx.fillText('Phone Detected', pred.bbox[0], pred.bbox[1] > 10 ? pred.bbox[1] - 5 : 10);
    }
  });
}

function evaluateState() {
  if(document.getElementById('alertOverlay').style.display === 'flex') return; // Don't trigger if already alerting

  const now = Date.now();
  const sens = STATE.settings.sensitivity;
  
  // 1. Immediate trigger: Phone detected
  if (STATE.phoneVisible) {
    triggerAlert("📵 Phone Detected!", "Put your phone away and focus.");
    return;
  }
  
  // 2. Delayed trigger: Face missing
  if (!STATE.faceVisible && STATE.faceMissingSince) {
    if (now - STATE.faceMissingSince > THRESHOLDS.gracePeriodFaceMissing[sens]) {
      triggerAlert("👤 Where did you go?", "Face not detected. Return to your screen.");
    }
  }
  
  // 3. Delayed trigger: Looking away
  if (STATE.faceVisible && !STATE.eyesOnScreen && STATE.headTurnedSince) {
    if (now - STATE.headTurnedSince > THRESHOLDS.gracePeriodHeadTurned[sens]) {
      triggerAlert("👀 Look here!", "You seem to be looking away from the screen.");
    }
  }
}

function updateStatusIndicators() {
  els.statusFace.className = `status-indicator ${STATE.faceVisible ? 'success' : 'danger'}`;
  els.statusPhone.className = `status-indicator ${STATE.phoneVisible ? 'danger' : 'success'}`;
  els.statusEyes.className = `status-indicator ${STATE.eyesOnScreen ? 'success' : 'danger'}`;
}

// ═══════════════════════════════════════════════════
// ALERTS & AUDIO
// ═══════════════════════════════════════════════════
function triggerAlert(title, defaultMessage) {
  STATE.distractionCount++;
  els.statDistractions.textContent = STATE.distractionCount;
  
  // Show UI
  els.alertTitle.textContent = title;
  const msg = STATE.settings.alertMessage || defaultMessage;
  els.alertMessage.textContent = msg;
  els.alertOverlay.style.display = 'flex';
  
  // Auto dismiss bar
  els.alertProgress.style.width = '100%';
  setTimeout(() => { els.alertProgress.style.transition = 'width 4s linear'; els.alertProgress.style.width = '0%'; }, 50);
  
  // Audio
  if(STATE.settings.beepEnabled) playAlertSound();
  if(STATE.settings.voiceEnabled) speakAlert(msg);
  
  // Auto dismiss
  alertTimeout = setTimeout(dismissAlert, 4000);
}

function dismissAlert() {
  els.alertOverlay.style.display = 'none';
  els.alertProgress.style.transition = 'none';
  clearTimeout(alertTimeout);
  
  // Reset timers to avoid instant re-trigger
  STATE.faceMissingSince = Date.now();
  STATE.headTurnedSince = Date.now();
}

function handleAudioUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  if (file.size > 2 * 1024 * 1024) { // 2MB limit for localStorage
     alert("File too large. Please upload an audio file under 2MB.");
     e.target.value = '';
     return;
  }
  
  const reader = new FileReader();
  reader.onload = function(evt) {
    STATE.settings.customAudioData = evt.target.result;
    STATE.settings.customAudioName = file.name;
    updateCustomAudioUI();
    saveSettings();
  };
  reader.readAsDataURL(file);
}

function removeCustomAudio() {
  STATE.settings.customAudioData = null;
  STATE.settings.customAudioName = null;
  els.customAudioUpload.value = '';
  updateCustomAudioUI();
  saveSettings();
}

function updateCustomAudioUI() {
  if (STATE.settings.customAudioData) {
    els.customAudioControls.style.display = 'flex';
    els.customAudioName.textContent = STATE.settings.customAudioName || 'Custom Audio';
  } else {
    els.customAudioControls.style.display = 'none';
  }
}

function playAlertSound() {
  if (STATE.settings.customAudioData) {
    const audio = new Audio(STATE.settings.customAudioData);
    audio.volume = STATE.settings.volume;
    audio.play().catch(e => {
       console.error("Audio play failed:", e);
       playFallbackBeep();
    });
  } else {
    playFallbackBeep();
  }
}

function playFallbackBeep() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.type = 'square';
  osc.frequency.setValueAtTime(440, ctx.currentTime); // A4
  osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.1);
  
  gain.gain.setValueAtTime(STATE.settings.volume * 0.5, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
  
  osc.connect(gain);
  gain.connect(ctx.destination);
  
  osc.start();
  osc.stop(ctx.currentTime + 0.3);
}

function populateVoices() {
  const voices = speechSynthesis.getVoices();
  if(voices.length === 0) return;
  
  els.voiceSelect.innerHTML = '';
  voices.forEach(voice => {
    const opt = document.createElement('option');
    opt.value = voice.voiceURI;
    opt.textContent = `${voice.name} (${voice.lang})`;
    if(voice.voiceURI === STATE.settings.voiceURI) opt.selected = true;
    els.voiceSelect.appendChild(opt);
  });
}

function speakAlert(text) {
  if('speechSynthesis' in window) {
    speechSynthesis.cancel(); // Stop current speech
    const utterance = new SpeechSynthesisUtterance(text);
    
    if(STATE.settings.voiceURI) {
      const voices = speechSynthesis.getVoices();
      utterance.voice = voices.find(v => v.voiceURI === STATE.settings.voiceURI);
    }
    
    utterance.pitch = STATE.settings.pitch;
    utterance.rate = STATE.settings.rate;
    utterance.volume = STATE.settings.volume;
    
    speechSynthesis.speak(utterance);
  }
}

// ═══════════════════════════════════════════════════
// STATS & CHARTS
// ═══════════════════════════════════════════════════
function formatTime(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function updateSessionStats() {
  STATE.totalDuration++;
  
  const isFocused = STATE.faceVisible && !STATE.phoneVisible && STATE.eyesOnScreen;
  if(isFocused) STATE.focusTime++;
  
  els.statDuration.textContent = formatTime(STATE.totalDuration);
  els.statFocusTime.textContent = formatTime(STATE.focusTime);
  
  const score = calculateCurrentScore();
  els.statFocusScore.textContent = `${score}%`;
}

function calculateCurrentScore() {
  if (STATE.totalDuration === 0) return 100;
  return Math.round((STATE.focusTime / STATE.totalDuration) * 100);
}

function recordFocusScore() {
  const score = calculateCurrentScore();
  STATE.focusScores.push(score);
  
  // Keep last 15 points (2.5 mins)
  if(STATE.focusScores.length > 15) {
    STATE.focusScores.shift();
  }
  
  updateSessionChart();
}

function initSessionChart() {
  const ctx = document.getElementById('sessionChart').getContext('2d');
  
  if(sessionChartInstance) sessionChartInstance.destroy();
  
  Chart.defaults.color = 'rgba(255, 255, 255, 0.5)';
  Chart.defaults.font.family = "'DM Sans', sans-serif";
  
  sessionChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: Array(15).fill(''),
      datasets: [{
        label: 'Focus %',
        data: [],
        borderColor: '#00d4ff',
        backgroundColor: 'rgba(0, 212, 255, 0.1)',
        borderWidth: 2,
        fill: true,
        tension: 0.4,
        pointRadius: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { min: 0, max: 100, grid: { color: 'rgba(255,255,255,0.05)' } },
        x: { grid: { display: false } }
      },
      plugins: { legend: { display: false } },
      animation: { duration: 0 }
    }
  });
}

function updateSessionChart() {
  if(!sessionChartInstance) return;
  const data = STATE.focusScores;
  
  // Pad if not full
  const paddedData = [...data];
  while(paddedData.length < 15) paddedData.unshift(null);
  
  sessionChartInstance.data.datasets[0].data = paddedData;
  sessionChartInstance.update();
}

// ═══════════════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════════════
function updateDashboard() {
  const history = getHistory();
  els.historyCount.textContent = `${history.length} sessions stored locally`;
  
  renderTable(history);
  
  if(history.length === 0) {
    els.prodScoreVal.textContent = '—';
    els.prodRingFill.style.strokeDashoffset = 314;
    if(donutChartInstance) donutChartInstance.destroy();
    if(dailyChartInstance) dailyChartInstance.destroy();
    return;
  }
  
  // Calculate aggregate stats
  let totalDur = 0, totalFocus = 0, sumScores = 0;
  history.forEach(s => {
    totalDur += s.duration;
    totalFocus += s.focusTime;
    sumScores += s.score;
  });
  
  const avgScore = Math.round(sumScores / history.length);
  els.prodScoreVal.textContent = `${avgScore}%`;
  
  // Update Ring (314 is circumference)
  const offset = 314 - (314 * avgScore) / 100;
  els.prodRingFill.style.strokeDashoffset = offset;
  
  renderDonutChart(totalFocus, totalDur - totalFocus);
  renderDailyChart(history);
}

function renderTable(history) {
  els.historyTableBody.innerHTML = '';
  if(history.length === 0) {
    els.historyTableBody.innerHTML = '<tr class="empty-row"><td colspan="5">No sessions recorded yet.</td></tr>';
    return;
  }
  
  history.forEach(s => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${s.date}</td>
      <td>${formatTime(s.duration)}</td>
      <td class="cyan">${formatTime(s.focusTime)}</td>
      <td class="warn">${s.distractions}</td>
      <td><strong>${s.score}%</strong></td>
    `;
    els.historyTableBody.appendChild(tr);
  });
}

function renderDonutChart(focus, distract) {
  const ctx = document.getElementById('donutChart').getContext('2d');
  if(donutChartInstance) donutChartInstance.destroy();
  
  donutChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Focused', 'Distracted'],
      datasets: [{
        data: [focus, distract],
        backgroundColor: ['#00d4ff', '#ff3b3b'],
        borderWidth: 0,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '75%',
      plugins: { legend: { display: false } }
    }
  });
}

function renderDailyChart(history) {
  const ctx = document.getElementById('dailyChart').getContext('2d');
  if(dailyChartInstance) dailyChartInstance.destroy();
  
  // Group by date (last 7 days logic simplified)
  const last7 = history.slice(0, 7).reverse();
  const labels = last7.map(h => h.date.split('/')[1] + '/' + h.date.split('/')[0]); // simplified DD/MM
  const data = last7.map(h => h.score);
  
  dailyChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Score',
        data: data,
        backgroundColor: 'rgba(124, 58, 237, 0.6)',
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { min: 0, max: 100, grid: { color: 'rgba(255,255,255,0.05)' } },
        x: { grid: { display: false } }
      },
      plugins: { legend: { display: false } }
    }
  });
}

// ═══════════════════════════════════════════════════
// BACKGROUND ANIMATION & EXTRAS
// ═══════════════════════════════════════════════════
function initBackgroundAnimation() {
  const canvas = document.getElementById('bgCanvas');
  const ctx = canvas.getContext('2d');
  let particles = [];
  
  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  
  window.addEventListener('resize', resize);
  resize();
  
  for(let i=0; i<50; i++) {
    particles.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 2 + 1,
      dx: (Math.random() - 0.5) * 0.5,
      dy: (Math.random() - 0.5) * 0.5,
      alpha: Math.random() * 0.5
    });
  }
  
  function animateBg() {
    requestAnimationFrame(animateBg);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.02)';
    ctx.lineWidth = 1;
    const gridSize = 50;
    
    for(let x=0; x<canvas.width; x+=gridSize) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
    }
    for(let y=0; y<canvas.height; y+=gridSize) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
    }
    
    // Draw Particles
    particles.forEach(p => {
      p.x += p.dx;
      p.y += p.dy;
      
      if(p.x < 0 || p.x > canvas.width) p.dx *= -1;
      if(p.y < 0 || p.y > canvas.height) p.dy *= -1;
      
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
      ctx.fillStyle = `rgba(0, 212, 255, ${p.alpha})`;
      ctx.fill();
    });
  }
  
  animateBg();
}

// Quotes Rotator
const quotes = [
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "Starve your distractions, feed your focus.", author: "Unknown" },
  { text: "What you focus on expands.", author: "T. Harv Eker" },
  { text: "Your future is created by what you do today.", author: "Robert Kiyosaki" }
];
let currentQuote = 0;

setInterval(() => {
  currentQuote = (currentQuote + 1) % quotes.length;
  document.getElementById('quoteText').style.opacity = 0;
  document.getElementById('quoteAuthor').style.opacity = 0;
  
  setTimeout(() => {
    document.getElementById('quoteText').textContent = `"${quotes[currentQuote].text}"`;
    document.getElementById('quoteAuthor').textContent = `— ${quotes[currentQuote].author}`;
    document.getElementById('quoteText').style.opacity = 1;
    document.getElementById('quoteAuthor').style.opacity = 1;
  }, 500);
}, 10000); // 10s rotation

// Run
window.addEventListener('DOMContentLoaded', init);
