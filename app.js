'use strict';

// ─── Constants ────────────────────────────────────────────────────────────────

const HABITS_KEY  = 'habits_v2';
const HISTORY_KEY = 'history_v1';

const MONTH_TH = [
  'มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน',
  'กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม',
];

const EMOJI_MAP = [
  { kw: ['ออกกำลัง','วิ่ง','ว่าย','ยิม','gym','run','exercise','workout','sport','กีฬา'], e: '🏃' },
  { kw: ['อ่าน','หนังสือ','read','book'],                                                 e: '📖' },
  { kw: ['นอน','หลับ','sleep','rest','พัก'],                                              e: '😴' },
  { kw: ['น้ำ','ดื่ม','water','drink'],                                                   e: '💧' },
  { kw: ['ทำสมาธิ','meditation','meditate','yoga','โยคะ'],                                e: '🧘' },
  { kw: ['เขียน','journal','diary','write','บันทึก'],                                     e: '✍️' },
  { kw: ['เรียน','study','learn','course','ภาษา','language'],                             e: '📚' },
  { kw: ['กิน','อาหาร','eat','food','diet','ผัก','ผลไม้','fruit'],                       e: '🥗' },
  { kw: ['เดิน','walk'],                                                                   e: '🚶' },
  { kw: ['ดนตรี','music','กีตาร์','เปียโน','guitar','piano'],                             e: '🎵' },
  { kw: ['code','โค้ด','program','dev','developer'],                                       e: '💻' },
  { kw: ['ทำงาน','work','project'],                                                        e: '💼' },
  { kw: ['ทำความสะอาด','clean','บ้าน','house','room','ห้อง'],                             e: '🧹' },
  { kw: ['ออมเงิน','save','money','เงิน','budget'],                                       e: '💰' },
  { kw: ['โทรหา','call','ครอบครัว','family','เพื่อน','friend'],                           e: '📞' },
  { kw: ['วาด','draw','art','paint','ศิลปะ'],                                              e: '🎨' },
  { kw: ['ทำอาหาร','cook','bake','ครัว'],                                                 e: '🍳' },
  { kw: ['ถ่ายรูป','photo','camera','picture'],                                            e: '📷' },
];
const FALLBACK = ['⭐','🌟','🎯','🔥','💪','🌈','🎉','✨','🚀','🌸'];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function pad(n) { return String(n).padStart(2, '0'); }

function makeDateStr(year, zeroMonth, day) {
  return `${year}-${pad(zeroMonth + 1)}-${pad(day)}`;
}

function todayStr() {
  const d = new Date();
  return makeDateStr(d.getFullYear(), d.getMonth(), d.getDate());
}

function escapeHTML(str) {
  return str.replace(/[&<>"']/g, c =>
    ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])
  );
}

function pickEmoji(name) {
  const lo = name.toLowerCase();
  for (const { kw, e } of EMOJI_MAP) {
    if (kw.some(k => lo.includes(k))) return e;
  }
  const sum = [...name].reduce((s, c) => s + c.charCodeAt(0), 0);
  return FALLBACK[sum % FALLBACK.length];
}

// ─── Storage (with v1 migration) ─────────────────────────────────────────────

function loadData() {
  try {
    const v1raw   = localStorage.getItem('habits_v1');
    const v2raw   = localStorage.getItem(HABITS_KEY);
    const histRaw = localStorage.getItem(HISTORY_KEY);
    const hist    = histRaw ? JSON.parse(histRaw) : {};

    if (v1raw && !v2raw) {
      const old  = JSON.parse(v1raw);
      const habs = old.map(h => ({ id: h.id, name: h.name, emoji: h.emoji, color: h.color }));
      const done = old.filter(h => h.done).map(h => h.id);
      if (done.length) hist[TODAY] = done;
      localStorage.setItem(HABITS_KEY,  JSON.stringify(habs));
      localStorage.setItem(HISTORY_KEY, JSON.stringify(hist));
      return { habs, hist };
    }

    return { habs: v2raw ? JSON.parse(v2raw) : [], hist };
  } catch (_) {
    return { habs: [], hist: {} };
  }
}

function saveHabits()      { localStorage.setItem(HABITS_KEY,  JSON.stringify(habits)); }
function saveCompletions() { localStorage.setItem(HISTORY_KEY, JSON.stringify(completions)); }

// ─── State ────────────────────────────────────────────────────────────────────

const TODAY = todayStr();
const { habs, hist } = loadData();
let habits      = habs;
let completions = hist;  // { "YYYY-MM-DD": ["id1","id2",...] }
let calYear  = new Date().getFullYear();
let calMonth = new Date().getMonth();

// ─── DOM refs ─────────────────────────────────────────────────────────────────

const habitInput = document.getElementById('habitInput');
const addBtn     = document.getElementById('addBtn');
const habitList  = document.getElementById('habitList');
const habitCount = document.getElementById('habitCount');
const emptyState = document.getElementById('emptyState');
const calGrid    = document.getElementById('calGrid');
const calLabel   = document.getElementById('calMonthLabel');

// ─── Tabs ─────────────────────────────────────────────────────────────────────

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.add('hidden'));
    btn.classList.add('active');
    document.getElementById(`${btn.dataset.tab}-tab`).classList.remove('hidden');
    if (btn.dataset.tab === 'calendar') renderCalendar();
  });
});

// ─── Today Tab ────────────────────────────────────────────────────────────────

function isDone(id) {
  return (completions[TODAY] || []).includes(id);
}

function createHabitEl(habit) {
  const li   = document.createElement('li');
  const done = isDone(habit.id);
  li.className  = `habit-item color-${habit.color}${done ? ' done' : ''}`;
  li.dataset.id = habit.id;
  li.innerHTML  = `
    <label class="habit-checkbox-wrapper">
      <input type="checkbox" class="habit-checkbox" ${done ? 'checked' : ''} />
    </label>
    <span class="habit-emoji">${habit.emoji}</span>
    <span class="habit-name">${escapeHTML(habit.name)}</span>
    <button class="delete-btn" title="ลบ">✕</button>
  `;
  li.querySelector('.habit-checkbox').addEventListener('change', () => toggleDone(habit.id));
  li.querySelector('.delete-btn').addEventListener('click',     () => removeHabit(habit.id));
  return li;
}

function renderToday() {
  habitList.querySelectorAll('.habit-item').forEach(el => el.remove());
  if (!habits.length) {
    emptyState.style.display = '';
    habitCount.textContent   = '0 รายการ';
    return;
  }
  emptyState.style.display = 'none';
  habitCount.textContent   = `${habits.length} รายการ`;
  habits.forEach(h => habitList.appendChild(createHabitEl(h)));
}

function addHabit() {
  const name = habitInput.value.trim();
  if (!name) { habitInput.focus(); return; }

  const habit = {
    id:    Date.now().toString(),
    name,
    emoji: pickEmoji(name),
    color: habits.length % 10,
  };
  habits.push(habit);
  saveHabits();

  emptyState.style.display = 'none';
  habitCount.textContent   = `${habits.length} รายการ`;
  habitList.appendChild(createHabitEl(habit));
  habitInput.value = '';
  habitInput.focus();
}

function toggleDone(id) {
  const list = [...(completions[TODAY] || [])];
  const idx  = list.indexOf(id);
  if (idx === -1) list.push(id); else list.splice(idx, 1);
  completions[TODAY] = list;
  saveCompletions();
  const el = habitList.querySelector(`[data-id="${id}"]`);
  if (el) el.classList.toggle('done', idx === -1);
}

function removeHabit(id) {
  const el = habitList.querySelector(`[data-id="${id}"]`);
  if (!el) return;
  el.classList.add('removing');
  el.addEventListener('animationend', () => {
    el.remove();
    habits = habits.filter(h => h.id !== id);
    saveHabits();
    habitCount.textContent = `${habits.length} รายการ`;
    if (!habits.length) emptyState.style.display = '';
  }, { once: true });
}

// ─── Calendar Tab ─────────────────────────────────────────────────────────────

function renderCalendar() {
  calLabel.textContent = `${MONTH_TH[calMonth]} ${calYear + 543}`;
  calGrid.innerHTML    = '';

  const firstDow    = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  // Leading empty cells
  for (let i = 0; i < firstDow; i++) {
    const div = document.createElement('div');
    div.className = 'cal-day empty';
    calGrid.appendChild(div);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const ds       = makeDateStr(calYear, calMonth, d);
    const isToday  = ds === TODAY;
    const isFuture = ds >  TODAY;

    const cell = document.createElement('div');
    cell.className = 'cal-day';
    if (isToday)  cell.classList.add('today');
    if (isFuture) cell.classList.add('future');

    const num = document.createElement('span');
    num.className   = 'cal-day-num';
    num.textContent = d;
    cell.appendChild(num);

    if (!isFuture && habits.length > 0) {
      const done      = completions[ds] || [];
      const doneCount = habits.filter(h => done.includes(h.id)).length;
      const dot = document.createElement('span');
      dot.className = 'cal-dot ' + (
        doneCount === habits.length ? 'dot-green'  :
        doneCount > 0               ? 'dot-yellow' : 'dot-red'
      );
      cell.appendChild(dot);
    }

    calGrid.appendChild(cell);
  }
}

document.getElementById('prevMonth').addEventListener('click', () => {
  if (--calMonth < 0) { calMonth = 11; calYear--; }
  renderCalendar();
});
document.getElementById('nextMonth').addEventListener('click', () => {
  if (++calMonth > 11) { calMonth = 0; calYear++; }
  renderCalendar();
});

// ─── Init ─────────────────────────────────────────────────────────────────────

addBtn.addEventListener('click', addHabit);
habitInput.addEventListener('keydown', e => { if (e.key === 'Enter') addHabit(); });
renderToday();
