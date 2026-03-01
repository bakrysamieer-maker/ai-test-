// ============================================================
// Water Fasting Tracker - Main Application
// ============================================================

(function () {
  'use strict';

  // --- State ---
  let fastStartTime = null;
  let timerInterval = null;
  let elapsedMs = 0;
  let waterIntake = 0;
  const WATER_GOAL = 3000; // ml

  // --- DOM Elements ---
  const $ = (sel) => document.querySelector(sel);
  const daysEl = $('#days');
  const hoursEl = $('#hours');
  const minutesEl = $('#minutes');
  const secondsEl = $('#seconds');
  const startBtn = $('#startBtn');
  const stopBtn = $('#stopBtn');
  const resetBtn = $('#resetBtn');
  const fastingStatus = $('#fastingStatus');
  const autophagyBar = $('#autophagyBar');
  const autophagyLevel = $('#autophagyLevel');
  const autophagyDesc = $('#autophagyDesc');
  const benefitsTimeline = $('#benefitsTimeline');
  const waterFill = $('#waterFill');
  const waterAmount = $('#waterAmount');
  const resetWater = $('#resetWater');
  const historyList = $('#historyList');
  const clearHistory = $('#clearHistory');
  const notifyBtn = $('#notifyBtn');
  const notifyStatus = $('#notifyStatus');

  // --- Health Benefits Milestones ---
  const milestones = [
    {
      hours: 0,
      title: 'Fast Begins',
      desc: 'Your body starts using the last meal for energy. Blood sugar rises from your last meal.',
    },
    {
      hours: 4,
      title: 'Blood Sugar Drops',
      desc: 'Blood glucose levels begin to fall. Insulin production slows down as your body processes the last of your food.',
    },
    {
      hours: 8,
      title: 'Glycogen Depletion Starts',
      desc: 'Liver glycogen stores begin to deplete. Your body starts to transition toward fat as a fuel source.',
    },
    {
      hours: 12,
      title: 'Ketosis Begins',
      desc: 'Glycogen stores are significantly reduced. The body starts producing ketones from fat for energy. Mild autophagy may begin.',
    },
    {
      hours: 16,
      title: 'Fat Burning Accelerates',
      desc: 'Growth hormone increases to preserve lean mass. Fat oxidation ramps up significantly. Autophagy is becoming more active.',
    },
    {
      hours: 18,
      title: 'Autophagy Ramps Up',
      desc: 'Cellular cleanup processes become significant. Damaged proteins and organelles start being recycled. Growth hormone can increase up to 5x.',
    },
    {
      hours: 24,
      title: 'Deep Ketosis & Autophagy',
      desc: 'Full ketosis achieved. Autophagy is in full effect - cells are actively recycling damaged components. Inflammation markers drop. Insulin is at its lowest.',
    },
    {
      hours: 36,
      title: 'Autophagy Peaks',
      desc: 'Autophagy reaches significant levels. Old immune cells are broken down. The body starts generating new, healthier cells. Mental clarity improves.',
    },
    {
      hours: 48,
      title: 'Growth Hormone Surge',
      desc: 'Growth hormone can increase up to 500%. Stem cell-based regeneration begins. The body is deeply repairing at the cellular level.',
    },
    {
      hours: 72,
      title: 'Immune System Reset',
      desc: 'The immune system begins regenerating from stem cells. Old damaged immune cells have been cleared. This is a significant milestone for cellular renewal.',
    },
    {
      hours: 96,
      title: 'Maximum Cellular Renewal',
      desc: 'Extended deep autophagy. Maximum stem cell activation. Significant reduction in inflammation and oxidative stress markers.',
    },
    {
      hours: 120,
      title: 'Extended Fast Benefits',
      desc: 'Deep metabolic reset. Enhanced cellular resilience. Improved insulin sensitivity. Extended autophagy benefits accumulate. Consult a doctor for fasts this long.',
    },
  ];

  // --- Chrome Notifications ---
  const NOTIFY_MILESTONES = [12, 16, 18, 24, 36, 48, 72, 96, 120];
  let notifiedMilestones = new Set();

  function updateNotifyButton() {
    if (!('Notification' in window)) {
      notifyBtn.disabled = true;
      notifyBtn.textContent = 'Notifications Not Supported';
      return;
    }
    if (Notification.permission === 'granted') {
      notifyBtn.textContent = 'Notifications Enabled';
      notifyBtn.classList.add('btn-notify-active');
      notifyStatus.textContent = '';
    } else if (Notification.permission === 'denied') {
      notifyBtn.disabled = true;
      notifyBtn.textContent = 'Notifications Blocked';
      notifyStatus.textContent = 'Allow in browser settings to enable.';
    } else {
      notifyBtn.textContent = 'Enable Milestone Notifications';
      notifyBtn.classList.remove('btn-notify-active');
    }
  }

  function requestNotifyPermission() {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'granted') return;
    Notification.requestPermission().then(updateNotifyButton);
  }

  function sendMilestoneNotification(milestone) {
    if (Notification.permission !== 'granted') return;
    const m = milestones.find((ms) => ms.hours === milestone);
    const title = m ? `Fasting Milestone: ${m.title}` : `${milestone}h Fasting Milestone`;
    const body = m ? m.desc : `You have been fasting for ${milestone} hours!`;
    const n = new Notification(title, {
      body,
      icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">⏱️</text></svg>',
      tag: `fast-milestone-${milestone}`,
    });
    // Auto-close after 8 seconds
    setTimeout(() => n.close(), 8000);
  }

  function checkMilestoneNotifications(hours) {
    if (Notification.permission !== 'granted' || !fastStartTime) return;
    for (const milestone of NOTIFY_MILESTONES) {
      if (hours >= milestone && !notifiedMilestones.has(milestone)) {
        notifiedMilestones.add(milestone);
        sendMilestoneNotification(milestone);
      }
    }
  }

  // --- Autophagy Stages ---
  function getAutophagyInfo(hours) {
    if (hours < 12) {
      return {
        level: 'Not Active',
        percent: Math.min((hours / 12) * 10, 10),
        desc: 'Autophagy has not started yet. The body is still processing food and using glycogen reserves. Continue fasting to activate cellular cleanup.',
      };
    } else if (hours < 16) {
      return {
        level: 'Initiating',
        percent: 10 + ((hours - 12) / 4) * 15,
        desc: 'Autophagy is beginning to activate. Cells are starting to identify damaged proteins and organelles for recycling. Ketone production is triggering the process.',
      };
    } else if (hours < 24) {
      return {
        level: 'Low',
        percent: 25 + ((hours - 16) / 8) * 20,
        desc: 'Autophagy is active at a low level. Cells are beginning to break down and recycle damaged components. Ketone levels support the process.',
      };
    } else if (hours < 36) {
      return {
        level: 'Moderate',
        percent: 45 + ((hours - 24) / 12) * 20,
        desc: 'Autophagy is moderately active. Significant cellular cleanup is happening. Damaged mitochondria and misfolded proteins are being recycled efficiently.',
      };
    } else if (hours < 48) {
      return {
        level: 'High',
        percent: 65 + ((hours - 36) / 12) * 15,
        desc: 'Autophagy is at high levels. Cells are aggressively recycling damaged organelles. Old immune cells are being broken down for regeneration.',
      };
    } else if (hours < 72) {
      return {
        level: 'Very High',
        percent: 80 + ((hours - 48) / 24) * 10,
        desc: 'Autophagy is at peak levels. Deep cellular renewal is underway. Stem cell regeneration has begun. The body is undergoing significant repair.',
      };
    } else {
      return {
        level: 'Peak / Maximum',
        percent: Math.min(90 + ((hours - 72) / 48) * 10, 100),
        desc: 'Autophagy is at its maximum. Immune system regeneration from stem cells is active. This represents the deepest level of cellular cleanup and renewal.',
      };
    }
  }

  // --- Body Stats ---
  function getBodyStats(hours) {
    const stats = {
      bloodSugar: 'Normal',
      ketoneLevel: 'Low',
      growthHormone: 'Baseline',
      inflammation: 'Normal',
      insulinLevel: 'Normal',
      mentalClarity: 'Normal',
    };

    if (hours >= 4) {
      stats.bloodSugar = 'Lowering';
      stats.insulinLevel = 'Decreasing';
    }
    if (hours >= 8) {
      stats.bloodSugar = 'Low-Normal';
    }
    if (hours >= 12) {
      stats.ketoneLevel = 'Rising';
      stats.insulinLevel = 'Low';
      stats.growthHormone = 'Increasing';
    }
    if (hours >= 16) {
      stats.ketoneLevel = 'Moderate';
      stats.growthHormone = '2-3x Baseline';
      stats.mentalClarity = 'Improving';
      stats.inflammation = 'Decreasing';
    }
    if (hours >= 24) {
      stats.bloodSugar = 'Stable Low';
      stats.ketoneLevel = 'High';
      stats.growthHormone = '3-5x Baseline';
      stats.mentalClarity = 'Enhanced';
      stats.inflammation = 'Low';
      stats.insulinLevel = 'Very Low';
    }
    if (hours >= 48) {
      stats.ketoneLevel = 'Very High';
      stats.growthHormone = 'Up to 500%';
      stats.mentalClarity = 'Peak Clarity';
      stats.inflammation = 'Significantly Reduced';
    }
    if (hours >= 72) {
      stats.growthHormone = '500%+';
      stats.mentalClarity = 'Peak Clarity';
      stats.inflammation = 'Minimal';
    }

    return stats;
  }

  // --- Timer Functions ---
  function padZero(n) {
    return String(Math.floor(n)).padStart(2, '0');
  }

  function updateDisplay() {
    if (fastStartTime) {
      elapsedMs = Date.now() - fastStartTime;
    }

    const totalSec = Math.floor(elapsedMs / 1000);
    const d = Math.floor(totalSec / 86400);
    const h = Math.floor((totalSec % 86400) / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;

    daysEl.textContent = padZero(d);
    hoursEl.textContent = padZero(h);
    minutesEl.textContent = padZero(m);
    secondsEl.textContent = padZero(s);

    const totalHours = elapsedMs / (1000 * 60 * 60);
    updateAutophagy(totalHours);
    updateBenefits(totalHours);
    updateBodyStats(totalHours);
    updateFastingStatus(totalHours);
    checkMilestoneNotifications(totalHours);
  }

  function updateFastingStatus(hours) {
    if (!fastStartTime && elapsedMs === 0) {
      fastingStatus.textContent = '';
      return;
    }
    if (fastStartTime) {
      const started = new Date(fastStartTime);
      fastingStatus.textContent = 'Fasting since ' + started.toLocaleString();
    } else {
      fastingStatus.textContent = 'Fast ended - ' + formatDuration(elapsedMs);
    }
  }

  function formatDuration(ms) {
    const totalSec = Math.floor(ms / 1000);
    const d = Math.floor(totalSec / 86400);
    const h = Math.floor((totalSec % 86400) / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    let str = '';
    if (d > 0) str += d + 'd ';
    if (h > 0) str += h + 'h ';
    str += m + 'm';
    return str;
  }

  function updateAutophagy(hours) {
    const info = getAutophagyInfo(hours);
    autophagyBar.style.width = info.percent + '%';
    autophagyLevel.textContent = info.level;
    autophagyDesc.textContent = info.desc;
  }

  function updateBenefits(hours) {
    let currentIndex = -1;
    for (let i = milestones.length - 1; i >= 0; i--) {
      if (hours >= milestones[i].hours) {
        currentIndex = i;
        break;
      }
    }

    const items = benefitsTimeline.querySelectorAll('.benefit-item');
    items.forEach((item, i) => {
      item.classList.remove('achieved', 'active');
      if (i < currentIndex) {
        item.classList.add('achieved');
      } else if (i === currentIndex) {
        item.classList.add('active');
      }
    });
  }

  function updateBodyStats(hours) {
    const stats = getBodyStats(hours);
    $('#bloodSugar').textContent = stats.bloodSugar;
    $('#ketoneLevel').textContent = stats.ketoneLevel;
    $('#growthHormone').textContent = stats.growthHormone;
    $('#inflammation').textContent = stats.inflammation;
    $('#insulinLevel').textContent = stats.insulinLevel;
    $('#mentalClarity').textContent = stats.mentalClarity;
  }

  // --- Render Benefits Timeline ---
  function renderBenefitsTimeline() {
    benefitsTimeline.innerHTML = '';
    milestones.forEach((m) => {
      const div = document.createElement('div');
      div.className = 'benefit-item';
      const timeStr =
        m.hours === 0
          ? '0 Hours'
          : m.hours < 24
            ? m.hours + ' Hours'
            : m.hours / 24 + ' Day' + (m.hours >= 48 ? 's' : '');
      div.innerHTML = `
        <div class="benefit-time">${timeStr}</div>
        <div class="benefit-title">${m.title}</div>
        <div class="benefit-desc">${m.desc}</div>
      `;
      benefitsTimeline.appendChild(div);
    });
  }

  // --- Fasting Controls ---
  function startFast() {
    fastStartTime = Date.now();
    elapsedMs = 0;
    timerInterval = setInterval(updateDisplay, 1000);
    startBtn.disabled = true;
    stopBtn.disabled = false;
    resetBtn.disabled = false;
    saveState();
    updateDisplay();
  }

  function stopFast() {
    if (fastStartTime) {
      elapsedMs = Date.now() - fastStartTime;
      saveFastToHistory(fastStartTime, elapsedMs);
    }
    fastStartTime = null;
    clearInterval(timerInterval);
    timerInterval = null;
    startBtn.disabled = false;
    stopBtn.disabled = true;
    resetBtn.disabled = false;
    saveState();
    updateDisplay();
  }

  function resetFast() {
    fastStartTime = null;
    elapsedMs = 0;
    clearInterval(timerInterval);
    timerInterval = null;
    notifiedMilestones = new Set();
    startBtn.disabled = false;
    stopBtn.disabled = true;
    resetBtn.disabled = true;
    saveState();
    updateDisplay();
    fastingStatus.textContent = '';
  }

  // --- Water Intake ---
  function addWater(amount) {
    waterIntake = Math.min(waterIntake + amount, WATER_GOAL * 1.5);
    updateWaterDisplay();
    localStorage.setItem('waterIntake', waterIntake);
    localStorage.setItem('waterDate', new Date().toDateString());
  }

  function updateWaterDisplay() {
    const pct = Math.min((waterIntake / WATER_GOAL) * 100, 100);
    waterFill.style.height = pct + '%';
    waterAmount.textContent = waterIntake + ' / ' + WATER_GOAL + ' ml';
  }

  function resetWaterIntake() {
    waterIntake = 0;
    updateWaterDisplay();
    localStorage.setItem('waterIntake', 0);
  }

  // --- History ---
  function saveFastToHistory(startTime, durationMs) {
    const history = JSON.parse(localStorage.getItem('fastHistory') || '[]');
    const hours = durationMs / (1000 * 60 * 60);
    history.unshift({
      start: startTime,
      duration: durationMs,
      autophagy: getAutophagyInfo(hours).level,
      date: new Date(startTime).toLocaleDateString(),
    });
    // Keep last 50 records
    if (history.length > 50) history.length = 50;
    localStorage.setItem('fastHistory', JSON.stringify(history));
    renderHistory();
  }

  function renderHistory() {
    const history = JSON.parse(localStorage.getItem('fastHistory') || '[]');
    if (history.length === 0) {
      historyList.innerHTML =
        '<p class="empty-history">No fasting records yet. Complete a fast to see your history.</p>';
      return;
    }
    historyList.innerHTML = history
      .map(
        (h) => `
      <div class="history-item">
        <div>
          <div class="history-date">${h.date}</div>
          <div class="history-autophagy">Autophagy: ${h.autophagy}</div>
        </div>
        <div class="history-duration">${formatDuration(h.duration)}</div>
      </div>
    `
      )
      .join('');
  }

  // --- Persistence ---
  function saveState() {
    const state = {
      fastStartTime,
      elapsedMs: fastStartTime ? 0 : elapsedMs,
    };
    localStorage.setItem('fastingState', JSON.stringify(state));
  }

  function loadState() {
    // Restore fasting state
    const saved = localStorage.getItem('fastingState');
    if (saved) {
      const state = JSON.parse(saved);
      if (state.fastStartTime) {
        fastStartTime = state.fastStartTime;
        timerInterval = setInterval(updateDisplay, 1000);
        startBtn.disabled = true;
        stopBtn.disabled = false;
        resetBtn.disabled = false;
      } else if (state.elapsedMs > 0) {
        elapsedMs = state.elapsedMs;
        resetBtn.disabled = false;
      }
    }

    // Restore water intake (reset daily)
    const savedDate = localStorage.getItem('waterDate');
    if (savedDate === new Date().toDateString()) {
      waterIntake = parseInt(localStorage.getItem('waterIntake') || '0', 10);
    } else {
      waterIntake = 0;
    }
    updateWaterDisplay();
  }

  // --- Event Listeners ---
  startBtn.addEventListener('click', startFast);
  stopBtn.addEventListener('click', stopFast);
  resetBtn.addEventListener('click', resetFast);
  notifyBtn.addEventListener('click', requestNotifyPermission);

  document.querySelectorAll('.btn-water').forEach((btn) => {
    btn.addEventListener('click', () => {
      addWater(parseInt(btn.dataset.amount, 10));
    });
  });

  resetWater.addEventListener('click', resetWaterIntake);

  clearHistory.addEventListener('click', () => {
    localStorage.removeItem('fastHistory');
    renderHistory();
  });

  // --- Init ---
  renderBenefitsTimeline();
  loadState();
  updateDisplay();
  renderHistory();
  updateNotifyButton();
})();
