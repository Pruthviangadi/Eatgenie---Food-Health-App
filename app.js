'use strict';

const escapeHTML = (str) => {
  if (!str) return '';
  return str.toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const state = {
  user: JSON.parse(localStorage.getItem('eg_user')) || null,
  meals: JSON.parse(localStorage.getItem('eg_meals')) || [],
  habits: JSON.parse(localStorage.getItem('eg_habits')) || [],
  streak: parseInt(localStorage.getItem('eg_streak')) || 0,
  water: JSON.parse(localStorage.getItem('eg_water')) || {}
};

const foodDB = [
  { name: 'Apple', cals: 95, p: 0.5, c: 25, f: 0.3 },
  { name: 'Banana', cals: 105, p: 1.3, c: 27, f: 0.3 },
  { name: 'Chicken Breast', cals: 165, p: 31, c: 0, f: 3.6 },
  { name: 'Brown Rice', cals: 216, p: 5, c: 45, f: 1.8 },
  { name: 'Egg', cals: 78, p: 6, c: 0.6, f: 5 },
  { name: 'Avocado', cals: 234, p: 2.9, c: 12, f: 21 }
];

let currentModalFood = [];
let currentMealType = 'breakfast';

document.addEventListener('DOMContentLoaded', () => {
  if (!state.user) {
    document.getElementById('onboarding').classList.remove('hidden');
  } else {
    initApp();
  }
  
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  document.getElementById('topbar-date').textContent = today;
});

function initApp() {
  updateDashboard();
  updateProfileDisplays();
  renderHabits();
  renderMeals();
  renderCharts();
  generateSuggestions();
  
  // Welcome confetti
  setTimeout(() => {
    if(window.confetti) confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
  }, 300);
}

function navigate(pageId, el) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + pageId).classList.add('active');
  
  if(el) {
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    el.classList.add('active');
    document.getElementById('topbar-title').textContent = el.querySelector('span').textContent;
  }
  
  if(pageId === 'nutrition') {
    renderCharts();
  }
  
  if (window.innerWidth <= 900) toggleSidebar();
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// Onboarding
function nextStep(step) {
  document.querySelectorAll('.ob-step').forEach(s => s.classList.add('hidden'));
  document.getElementById('step-' + step).classList.remove('hidden');
}

function selectGoal(el) {
  document.querySelectorAll('.goal-opt').forEach(g => g.classList.remove('selected'));
  el.classList.add('selected');
}

function completeOnboarding() {
  const selectedGoal = document.querySelector('.goal-opt.selected');
  if(!selectedGoal) return alert("Please select a goal");
  
  state.user = {
    name: document.getElementById('ob-name').value || 'User',
    age: document.getElementById('ob-age').value || 25,
    gender: document.getElementById('ob-gender').value,
    weight: document.getElementById('ob-weight').value || 70,
    height: document.getElementById('ob-height').value || 175,
    goal: selectedGoal.dataset.goal,
    activity: document.getElementById('ob-activity').value,
    waterGoal: 2500,
    dailyCals: 2000
  };
  
  // Basic TDEE calc
  let bmr = 10 * state.user.weight + 6.25 * state.user.height - 5 * state.user.age;
  bmr += state.user.gender === 'male' ? 5 : -161;
  const multipliers = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };
  let tdee = bmr * multipliers[state.user.activity];
  
  if(state.user.goal === 'lose') tdee -= 500;
  if(state.user.goal === 'gain') tdee += 300;
  state.user.dailyCals = Math.round(tdee);
  
  localStorage.setItem('eg_user', JSON.stringify(state.user));
  document.getElementById('onboarding').classList.add('hidden');
  initApp();
}

// Modals
function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
function closeModal(id) { 
  document.getElementById(id).classList.add('hidden');
  if(id === 'modal-log-meal') {
    currentModalFood = [];
    document.getElementById('food-search').value = '';
    document.getElementById('food-results').classList.add('hidden');
    renderSelectedFoods();
  }
}

// Meals
function selectMealType(el) {
  document.querySelectorAll('.meal-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  currentMealType = el.dataset.meal;
}

function searchFood(query) {
  const resContainer = document.getElementById('food-results');
  if(query.length < 2) { resContainer.classList.add('hidden'); return; }
  
  const results = foodDB.filter(f => f.name.toLowerCase().includes(query.toLowerCase()));
  resContainer.innerHTML = '';
  
  results.forEach(f => {
    const div = document.createElement('div');
    div.className = 'food-result-item';
    div.innerHTML = `<span>${f.name}</span><span class="fri-cals">${f.cals} kcal</span>`;
    div.onclick = () => {
      currentModalFood.push({...f, id: Date.now()});
      renderSelectedFoods();
      resContainer.classList.add('hidden');
      document.getElementById('food-search').value = '';
    };
    resContainer.appendChild(div);
  });
  resContainer.classList.remove('hidden');
}

function renderSelectedFoods() {
  const container = document.getElementById('selected-foods');
  container.innerHTML = '';
  let tc = 0, tp = 0, tcar = 0, tf = 0;
  
  currentModalFood.forEach((f, idx) => {
    tc += f.cals; tp += f.p; tcar += f.c; tf += f.f;
    container.innerHTML += `
      <div class="sel-food-item">
        <div><b>${f.name}</b> <span style="color:#94a3b8;font-size:11px;margin-left:8px">${f.cals} kcal</span></div>
        <button class="sel-remove" onclick="removeSelectedFood(${idx})">×</button>
      </div>`;
  });
  
  document.getElementById('modal-calories').textContent = Math.round(tc);
  document.getElementById('modal-protein').textContent = Math.round(tp);
  document.getElementById('modal-carbs').textContent = Math.round(tcar);
  document.getElementById('modal-fat').textContent = Math.round(tf);
}

function removeSelectedFood(idx) {
  currentModalFood.splice(idx, 1);
  renderSelectedFoods();
}

function saveMeal() {
  if(!currentModalFood.length) return alert("Select at least one food item.");
  
  const mealEntry = {
    id: Date.now(),
    date: new Date().toISOString().split('T')[0],
    type: currentMealType,
    foods: currentModalFood,
    totals: currentModalFood.reduce((acc, f) => ({
      cals: acc.cals + f.cals, p: acc.p + f.p, c: acc.c + f.c, f: acc.f + f.f
    }), {cals:0, p:0, c:0, f:0})
  };
  
  state.meals.push(mealEntry);
  localStorage.setItem('eg_meals', JSON.stringify(state.meals));
  closeModal('modal-log-meal');
  updateDashboard();
  renderMeals();
}

function renderMeals() {
  const today = new Date().toISOString().split('T')[0];
  const todayMeals = state.meals.filter(m => m.date === today);
  
  ['breakfast', 'lunch', 'dinner', 'snack'].forEach(type => {
    const container = document.getElementById(`items-${type}`);
    const mealsOfType = todayMeals.filter(m => m.type === type);
    
    if(!mealsOfType.length) {
      container.innerHTML = '<div class="ms-empty">Nothing logged yet</div>';
      document.getElementById(`ms-cals-${type}`).textContent = '0 kcal';
    } else {
      let typeCals = 0;
      container.innerHTML = '';
      mealsOfType.forEach(m => {
        typeCals += m.totals.cals;
        const foodNames = m.foods.map(f => f.name).join(', ');
        container.innerHTML += `
          <div class="meal-item">
            <div>
              <div class="mi-name">${foodNames}</div>
              <div class="mi-meta">${Math.round(m.totals.p)}g P • ${Math.round(m.totals.c)}g C • ${Math.round(m.totals.f)}g F</div>
            </div>
            <div style="display:flex;align-items:center;gap:12px">
              <div class="mi-cals">${Math.round(m.totals.cals)} kcal</div>
              <button class="mi-delete" onclick="deleteMeal(${m.id})">🗑️</button>
            </div>
          </div>`;
      });
      document.getElementById(`ms-cals-${type}`).textContent = Math.round(typeCals) + ' kcal';
    }
  });
}

function deleteMeal(id) {
  state.meals = state.meals.filter(m => m.id !== id);
  localStorage.setItem('eg_meals', JSON.stringify(state.meals));
  updateDashboard();
  renderMeals();
}

// Habits
function saveHabit() {
  const name = document.getElementById('habit-name').value;
  if(!name) return;
  
  state.habits.push({
    id: Date.now(),
    name,
    category: document.getElementById('habit-category').value,
    history: {} // date -> boolean
  });
  
  localStorage.setItem('eg_habits', JSON.stringify(state.habits));
  closeModal('modal-add-habit');
  document.getElementById('habit-name').value = '';
  renderHabits();
  updateDashboard();
}

function toggleHabit(id) {
  const today = new Date().toISOString().split('T')[0];
  const habit = state.habits.find(h => h.id === id);
  if(habit) {
    habit.history[today] = !habit.history[today];
    localStorage.setItem('eg_habits', JSON.stringify(state.habits));
    renderHabits();
    updateDashboard();
  }
}

function deleteHabit(id) {
  state.habits = state.habits.filter(h => h.id !== id);
  localStorage.setItem('eg_habits', JSON.stringify(state.habits));
  renderHabits();
  updateDashboard();
}

function renderHabits() {
  const container = document.getElementById('habits-list');
  const today = new Date().toISOString().split('T')[0];
  
  if(!state.habits.length) {
    container.innerHTML = '<div class="habits-empty"><span>🧘</span>No habits yet. Start small!</div>';
    return;
  }
  
  container.innerHTML = '';
  let doneCount = 0;
  
  state.habits.forEach(h => {
    const isDone = h.history[today];
    if(isDone) doneCount++;
    
    // simple streak calc
    let streak = 0;
    let d = new Date();
    while(true) {
      let ds = d.toISOString().split('T')[0];
      if(h.history[ds]) streak++; else if(ds !== today) break;
      d.setDate(d.getDate() - 1);
    }
    
    const catIcons = { hydration:'💧', exercise:'🏃', nutrition:'🥗', sleep:'😴', mindfulness:'🧘' };
    
    container.innerHTML += `
      <div class="habit-item ${isDone ? 'done' : ''}">
        <div class="habit-check" onclick="toggleHabit(${h.id})">${isDone ? '✓' : ''}</div>
        <div class="habit-info">
          <div class="habit-name">${escapeHTML(h.name)}</div>
          <div class="habit-category">${catIcons[h.category]} ${escapeHTML(h.category)}</div>
        </div>
        <div class="habit-streak">🔥 ${streak}</div>
        <button class="habit-delete" onclick="deleteHabit(${h.id})" aria-label="Delete Habit">🗑️</button>
      </div>`;
  });
  
  const pct = state.habits.length ? Math.round((doneCount / state.habits.length) * 100) : 0;
  document.getElementById('hab-done').textContent = pct + '%';
}

// Dashboard Update
function logWater() {
  const today = new Date().toISOString().split('T')[0];
  if(!state.water[today]) state.water[today] = 0;
  state.water[today] += 250; // Add 250ml (one glass)
  localStorage.setItem('eg_water', JSON.stringify(state.water));
  updateDashboard();
  
  if (state.user && state.water[today] >= (state.user.waterGoal || 2500) && state.water[today] < (state.user.waterGoal || 2500) + 250) {
    confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
  }
}

function updateDashboard() {
  if(!state.user) return;
  
  const today = new Date().toISOString().split('T')[0];
  const todayMeals = state.meals.filter(m => m.date === today);
  
  let tc = 0, tp = 0, tcar = 0, tf = 0;
  todayMeals.forEach(m => { tc += m.totals.cals; tp += m.totals.p; tcar += m.totals.c; tf += m.totals.f; });
  
  document.getElementById('welcome-heading').textContent = `Good morning, ${state.user.name}! 👋`;
  
  // Calories
  document.getElementById('dash-goal-cals').textContent = state.user.dailyCals;
  document.getElementById('dash-cals-consumed').textContent = Math.round(tc);
  const calPct = Math.min(100, Math.round((tc / state.user.dailyCals) * 100));
  document.getElementById('cal-pct').textContent = calPct + '%';
  document.getElementById('calorie-ring-fill').style.strokeDashoffset = 314 - (314 * calPct / 100);
  
  // Macros (estimating targets based on calories: 30% P, 40% C, 30% F)
  const tgP = Math.round((state.user.dailyCals * 0.3) / 4);
  const tgC = Math.round((state.user.dailyCals * 0.4) / 4);
  const tgF = Math.round((state.user.dailyCals * 0.3) / 9);
  
  document.getElementById('dash-protein').textContent = Math.round(tp);
  document.getElementById('target-protein').textContent = `/${tgP}g`;
  document.getElementById('bar-protein').style.width = Math.min(100, (tp/tgP)*100) + '%';
  
  document.getElementById('dash-carbs').textContent = Math.round(tcar);
  document.getElementById('target-carbs').textContent = `/${tgC}g`;
  document.getElementById('bar-carbs').style.width = Math.min(100, (tcar/tgC)*100) + '%';
  
  document.getElementById('dash-fat').textContent = Math.round(tf);
  document.getElementById('target-fat').textContent = `/${tgF}g`;
  document.getElementById('bar-fat').style.width = Math.min(100, (tf/tgF)*100) + '%';
  
  // Water
  const waterToday = state.water[today] || 0;
  const tgW = state.user.waterGoal || 2500;
  document.getElementById('dash-water').textContent = waterToday;
  document.getElementById('target-water').querySelector('span').textContent = `/${tgW}ml`;
  document.getElementById('bar-water').style.width = Math.min(100, (waterToday/tgW)*100) + '%';
  
  // Daily Summary update
  document.getElementById('sum-cals').textContent = Math.round(tc);
  document.getElementById('sum-protein').textContent = Math.round(tp) + 'g';
  document.getElementById('sum-carbs').textContent = Math.round(tcar) + 'g';
  document.getElementById('sum-fat').textContent = Math.round(tf) + 'g';
  
  // Dash Habits list
  const dhList = document.getElementById('dash-habits-list');
  if(!state.habits.length) {
    dhList.innerHTML = '<div style="padding:20px;text-align:center;color:#94a3b8;font-size:13px">No habits set</div>';
  } else {
    dhList.innerHTML = '';
    state.habits.slice(0,4).forEach(h => {
      const isDone = h.history[today];
      dhList.innerHTML += `
        <div class="dash-habit-item">
          <div class="dh-check ${isDone?'done':''}" onclick="toggleHabit(${h.id})">${isDone?'✓':''}</div>
          <span style="${isDone?'text-decoration:line-through;color:#94a3b8':''}">${escapeHTML(h.name)}</span>
        </div>`;
    });
  }
  
  // Dash Meals list
  const dtmList = document.getElementById('today-meals-list');
  if(!todayMeals.length) {
    dtmList.innerHTML = '<div class="empty-sm"><span>🍽️</span><p>No meals yet. <a onclick="openModal(\'modal-log-meal\')" href="#">Add one!</a></p></div>';
  } else {
    dtmList.innerHTML = '';
    todayMeals.forEach(m => {
      const types = { breakfast:'🌅 B\'fast', lunch:'☀️ Lunch', dinner:'🌙 Dinner', snack:'🍎 Snack' };
      dtmList.innerHTML += `
        <div class="today-meal-item">
          <div style="display:flex;align-items:center">
            <span class="tmi-type">${types[m.type]}</span>
            <span>${m.foods.length} item${m.foods.length>1?'s':''}</span>
          </div>
          <strong style="color:var(--green)">${Math.round(m.totals.cals)} kcal</strong>
        </div>`;
    });
  }
}

// Profile
function updateProfileDisplays() {
  if(!state.user) return;
  document.getElementById('profile-name-display').textContent = state.user.name;
  document.getElementById('profile-meta-display').textContent = `${state.user.age} y/o • ${state.user.gender} • ${state.user.height}cm • ${state.user.weight}kg`;
  document.getElementById('topbar-avatar').textContent = state.user.name.charAt(0).toUpperCase();
  document.getElementById('profile-avatar').textContent = state.user.name.charAt(0).toUpperCase();
  
  const bmi = (state.user.weight / ((state.user.height/100)**2)).toFixed(1);
  document.getElementById('ps-bmi').textContent = bmi;
  document.getElementById('ps-goal-cals').textContent = state.user.dailyCals;
  
  // Fill form
  document.getElementById('prof-name').value = state.user.name;
  document.getElementById('prof-age').value = state.user.age;
  document.getElementById('prof-weight').value = state.user.weight;
  document.getElementById('prof-height').value = state.user.height;
  document.getElementById('prof-gender').value = state.user.gender;
  document.getElementById('prof-goal').value = state.user.goal;
  document.getElementById('prof-activity').value = state.user.activity;
  document.getElementById('prof-water').value = state.user.waterGoal || 2500;
}

function saveProfile() {
  state.user = {
    ...state.user,
    name: document.getElementById('prof-name').value,
    age: document.getElementById('prof-age').value,
    weight: document.getElementById('prof-weight').value,
    height: document.getElementById('prof-height').value,
    gender: document.getElementById('prof-gender').value,
    goal: document.getElementById('prof-goal').value,
    activity: document.getElementById('prof-activity').value,
    waterGoal: document.getElementById('prof-water').value
  };
  localStorage.setItem('eg_user', JSON.stringify(state.user));
  updateProfileDisplays();
  updateDashboard();
  alert("Profile updated successfully!");
}

// AI Tips
const tips = [
  "Eating protein with your breakfast helps maintain energy levels throughout the day.",
  "Staying hydrated boosts metabolism and can help prevent false hunger cues.",
  "Aim for at least 3 different colors of vegetables on your plate each day.",
  "Quality sleep is just as important as nutrition for achieving your health goals."
];

function refreshTip() {
  const t = tips[Math.floor(Math.random() * tips.length)];
  document.getElementById('ai-tip-text').textContent = t;
}

// Initialize tip
if(document.getElementById('ai-tip-text')) refreshTip();

function generateSuggestions() {
  if (!state.user) return;
  const isLose = state.user.goal === 'lose';
  const isGain = state.user.goal === 'gain';
  
  const container = document.getElementById('suggestions-grid');
  container.innerHTML = `
    <div class="card suggestion-card">
      <div class="sc-header" style="background:rgba(59,130,246,0.1)">🐟</div>
      <div class="sc-body">
        <div class="sc-name">${isGain ? 'Salmon Bulk Bowl' : 'Lean Grilled Salmon'}</div>
        <div class="sc-cals">${isGain ? '650 kcal' : '380 kcal'}</div>
        <div class="sc-macros"><span class="sc-macro">${isGain ? '45g P' : '35g P'}</span><span class="sc-macro">${isGain ? '60g C' : '15g C'}</span><span class="sc-macro">18g F</span></div>
        <button class="btn-ghost sc-log-btn" onclick="openModal('modal-log-meal')">Log this meal</button>
      </div>
    </div>
    <div class="card suggestion-card">
      <div class="sc-header" style="background:rgba(34,197,94,0.1)">🥗</div>
      <div class="sc-body">
        <div class="sc-name">Quinoa & Roasted Veggies</div>
        <div class="sc-cals">320 kcal</div>
        <div class="sc-macros"><span class="sc-macro">12g P</span><span class="sc-macro">45g C</span><span class="sc-macro">10g F</span></div>
        <button class="btn-ghost sc-log-btn" onclick="openModal('modal-log-meal')">Log this meal</button>
      </div>
    </div>
    <div class="card suggestion-card">
      <div class="sc-header" style="background:rgba(249,115,22,0.1)">🍳</div>
      <div class="sc-body">
        <div class="sc-name">${isLose ? 'Egg White Omelette' : 'Avocado Toast & Eggs'}</div>
        <div class="sc-cals">${isLose ? '180 kcal' : '450 kcal'}</div>
        <div class="sc-macros"><span class="sc-macro">22g P</span><span class="sc-macro">${isLose ? '5g C' : '40g C'}</span><span class="sc-macro">${isLose ? '8g F' : '22g F'}</span></div>
        <button class="btn-ghost sc-log-btn" onclick="openModal('modal-log-meal')">Log this meal</button>
      </div>
    </div>
    <div class="card suggestion-card">
      <div class="sc-header" style="background:rgba(168,85,247,0.1)">🥣</div>
      <div class="sc-body">
        <div class="sc-name">Protein Overnight Oats</div>
        <div class="sc-cals">${isGain ? '520 kcal' : '310 kcal'}</div>
        <div class="sc-macros"><span class="sc-macro">28g P</span><span class="sc-macro">${isGain ? '75g C' : '35g C'}</span><span class="sc-macro">12g F</span></div>
        <button class="btn-ghost sc-log-btn" onclick="openModal('modal-log-meal')">Log this meal</button>
      </div>
    </div>
  `;

  // Populate AI Tips List
  const tipsContainer = document.getElementById('ai-tips-list');
  const dynamicTips = [
    { icon: '🧬', text: `Since your goal is to ${state.user.goal.replace('-', ' ')}, focusing on ${isGain ? 'a caloric surplus with high protein' : 'a mild caloric deficit'} is your main priority today.` },
    { icon: '💧', text: `You've set a daily water goal of ${state.user.waterGoal}ml. Drinking a glass of water 30 minutes before a meal can improve digestion.` },
    { icon: '🥑', text: 'Healthy fats (like avocados and nuts) are crucial for hormone balance. Try adding a small portion to your next meal.' }
  ];

  tipsContainer.innerHTML = '';
  dynamicTips.forEach(tip => {
    tipsContainer.innerHTML += `
      <div class="tip-item">
        <div class="tip-icon">${tip.icon}</div>
        <div class="tip-text">${tip.text}</div>
      </div>
    `;
  });
}

// Charts
let weeklyChart, macroChart;
function renderCharts() {
  if(!window.Chart) return;
  Chart.defaults.color = '#94a3b8';
  Chart.defaults.font.family = "'Inter', sans-serif";

  const ctxWeekly = document.getElementById('weekly-chart');
  const ctxMacro = document.getElementById('macro-chart');
  if(!ctxWeekly || !ctxMacro) return;

  // Gather last 7 days data
  const labels = [];
  const calsData = [];
  const today = new Date();
  
  for(let i=6; i>=0; i--) {
    let d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    labels.push(d.toLocaleDateString('en-US', {weekday:'short'}));
    
    const dayMeals = state.meals.filter(m => m.date === dateStr);
    const dayCals = dayMeals.reduce((acc, m) => acc + m.totals.cals, 0);
    calsData.push(Math.round(dayCals));
  }

  if(weeklyChart) weeklyChart.destroy();
  weeklyChart = new Chart(ctxWeekly, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Calories',
        data: calsData,
        borderColor: '#22c55e',
        backgroundColor: 'rgba(34, 197, 94, 0.2)', // transparent green fill
        borderWidth: 3,
        tension: 0.4, // smooth curved lines
        fill: true,
        pointBackgroundColor: '#0f1117',
        pointBorderColor: '#22c55e',
        pointBorderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { 
        y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' } }, 
        x: { grid: { display: false } } 
      },
      plugins: { 
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1a2234',
          titleColor: '#94a3b8',
          bodyColor: '#fff',
          borderColor: 'rgba(255,255,255,0.08)',
          borderWidth: 1,
          padding: 10,
          displayColors: false
        }
      }
    }
  });

  // Macro pie chart based on today
  const todayStr = today.toISOString().split('T')[0];
  const todayMeals = state.meals.filter(m => m.date === todayStr);
  let tp = 0, tcar = 0, tf = 0;
  todayMeals.forEach(m => { tp += m.totals.p; tcar += m.totals.c; tf += m.totals.f; });

  if(macroChart) macroChart.destroy();
  if(tp===0 && tcar===0 && tf===0) {
    tp = 1; tcar = 1; tf = 1; // dummy data if empty to show gray ring
  }
  
  macroChart = new Chart(ctxMacro, {
    type: 'doughnut',
    data: {
      labels: ['Protein', 'Carbs', 'Fat'],
      datasets: [{
        data: [tp, tcar, tf],
        backgroundColor: ['#3b82f6', '#f97316', '#a855f7'],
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

  // Custom legend
  document.getElementById('macro-legend').innerHTML = `
    <div class="legend-item"><div class="legend-dot" style="background:#3b82f6"></div>Protein (${Math.round(tp)}g)</div>
    <div class="legend-item"><div class="legend-dot" style="background:#f97316"></div>Carbs (${Math.round(tcar)}g)</div>
    <div class="legend-item"><div class="legend-dot" style="background:#a855f7"></div>Fat (${Math.round(tf)}g)</div>
  `;
}
