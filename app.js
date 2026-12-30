const STORAGE_KEY = "daywell-state-v1";
const PAYMENT_LINKS = { mpesa: "", card: "" };
const FREE_FOCUS_SECONDS = 5 * 60;
const SITE_URL = new URL("./", window.location.href).href;
const initialState = {
  tasks: [
    { id: 1, title: "Plan the week ahead", tag: "Personal", completed: true },
    { id: 2, title: "Send project update to the team", tag: "Work", completed: false },
    { id: 3, title: "Pick up groceries for dinner", tag: "Personal", completed: false },
    { id: 4, title: "Take a proper lunch break", tag: "Wellbeing", completed: false }
  ],
  habits: { water: 4, read: false, move: false },
  mood: ""
};

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || !Array.isArray(saved.tasks) || !saved.habits) return structuredClone(initialState);
    return {
      tasks: saved.tasks.filter(task => task && Number.isFinite(task.id) && typeof task.title === "string"),
      habits: {
        water: Number.isInteger(saved.habits.water) ? Math.min(8, Math.max(0, saved.habits.water)) : 0,
        read: Boolean(saved.habits.read),
        move: Boolean(saved.habits.move)
      },
      mood: typeof saved.mood === "string" ? saved.mood : ""
    };
  } catch (error) {
    console.warn("Could not restore your daywell data.", error);
    return structuredClone(initialState);
  }
}

let state = loadState();
let timerSeconds = FREE_FOCUS_SECONDS;
let timerInterval = null;
let toastTimeout = null;
let deferredInstallPrompt = null;
const taskList = document.querySelector("#task-list");

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    showToast("Your browser couldn’t save this update.");
    console.error("Could not save daywell data.", error);
  }
}

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("show"), 2500);
}

function renderTasks() {
  taskList.replaceChildren();
  for (const task of state.tasks) {
    const row = document.createElement("div");
    row.className = `task-row${task.completed ? " completed" : ""}`;
    const check = document.createElement("button");
    check.type = "button";
    check.className = "task-check";
    check.setAttribute("aria-label", `${task.completed ? "Mark incomplete" : "Complete"}: ${task.title}`);
    check.textContent = "✓";
    check.addEventListener("click", () => {
      task.completed = !task.completed;
      saveState();
      renderTasks();
    });
    const name = document.createElement("span");
    name.className = "task-name";
    name.textContent = task.title;
    const tag = document.createElement("span");
    tag.className = `task-tag${task.tag === "Work" ? " important" : task.tag === "Personal" ? " personal" : ""}`;
    tag.textContent = task.tag;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-task";
    remove.setAttribute("aria-label", `Delete task: ${task.title}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => {
      state.tasks = state.tasks.filter(item => item.id !== task.id);
      saveState();
      renderTasks();
    });
    row.append(check, name, tag, remove);
    taskList.append(row);
  }
  const completed = state.tasks.filter(task => task.completed).length;
  const total = state.tasks.length;
  document.querySelector("#task-total").textContent = total;
  document.querySelector("#nav-count").textContent = total - completed;
  document.querySelector("#task-progress-label").textContent = `${completed} of ${total} completed`;
  document.querySelector("#task-progress-fill").style.width = `${total ? (completed / total) * 100 : 0}%`;
}

function renderHabits() {
  document.querySelector("#water-label").textContent = `${state.habits.water} of 8 glasses`;
  document.querySelector("#water-check").innerHTML = `<span>${state.habits.water >= 8 ? "✓" : "+"}</span>`;
  for (const habit of ["read", "move"]) {
    document.querySelector(`[data-habit="${habit}"]`).classList.toggle("done", state.habits[habit]);
    document.querySelector(`#${habit}-check`).classList.toggle("done", state.habits[habit]);
    document.querySelector(`#${habit}-check span`).textContent = state.habits[habit] ? "✓" : "+";
  }
  const complete = state.habits.water >= 8 && state.habits.read && state.habits.move;
  document.querySelector("#habit-summary").textContent = complete
    ? "All your habits done. Beautifully done!"
    : "You’re building lovely routines.";
}

function renderMood() {
  document.querySelectorAll(".mood-option").forEach(button => {
    button.classList.toggle("selected", button.dataset.mood === state.mood);
    button.setAttribute("aria-pressed", String(button.dataset.mood === state.mood));
  });
  if (state.mood) {
    const labels = { great: "Great", good: "Good", okay: "Okay", low: "Low", tough: "Having a tough day" };
    document.querySelector("#mood-note").textContent = `Thanks for checking in. It’s okay to feel ${labels[state.mood].toLowerCase()}.`;
  } else {
    document.querySelector("#mood-note").textContent = "A moment for you. There’s no right answer.";
  }
}

function renderTimer() {
  const minutes = Math.floor(timerSeconds / 60).toString().padStart(2, "0");
  const seconds = (timerSeconds % 60).toString().padStart(2, "0");
  document.querySelector("#timer").textContent = `${minutes}:${seconds}`;
  const progress = (FREE_FOCUS_SECONDS - timerSeconds) / FREE_FOCUS_SECONDS;
  const degrees = Math.max(22, progress * 360);
  document.querySelector("#timer-ring").style.background = `conic-gradient(#78957c ${degrees}deg, #edf1eb ${degrees}deg, #edf1eb 360deg)`;
  document.querySelector("#timer-caption").textContent = timerInterval ? "YOU’RE IN YOUR FLOW" : "5 MIN FREE SESSION";
  document.querySelector("#timer-toggle").innerHTML = timerInterval ? "Pause session <span>Ⅱ</span>" : "Begin focus <span>→</span>";
}

function formatDate() {
  const now = new Date();
  document.querySelector("#today-date").textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "short", month: "short", day: "numeric"
  }).format(now);
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  document.querySelector("#greeting").innerHTML = `${greeting}, Sam <span class="wave">✳</span>`;
}

document.querySelector("#add-task-form").addEventListener("submit", event => {
  event.preventDefault();
  const input = document.querySelector("#new-task");
  const title = input.value.trim();
  if (!title) {
    input.focus();
    return;
  }
  state.tasks.push({ id: Date.now(), title, tag: "Personal", completed: false });
  saveState();
  renderTasks();
  input.value = "";
  showToast("Task added to your day.");
});

document.querySelectorAll("[data-habit]").forEach(button => {
  button.addEventListener("click", () => {
    const habit = button.dataset.habit;
    if (habit === "water") {
      state.habits.water = state.habits.water >= 8 ? 0 : state.habits.water + 1;
    } else {
      state.habits[habit] = !state.habits[habit];
    }
    saveState();
    renderHabits();
  });
});

document.querySelectorAll(".mood-option").forEach(button => {
  button.addEventListener("click", () => {
    state.mood = button.dataset.mood;
    saveState();
    renderMood();
  });
});

document.querySelector("#timer-toggle").addEventListener("click", () => {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  } else {
    timerInterval = setInterval(() => {
      timerSeconds = Math.max(0, timerSeconds - 1);
      if (timerSeconds === 0) {
        clearInterval(timerInterval);
        timerInterval = null;
        showToast("Focus session complete. Take a breath.");
      }
      renderTimer();
    }, 1000);
  }
  renderTimer();
});

document.querySelector("#timer-reset").addEventListener("click", () => {
  clearInterval(timerInterval);
  timerInterval = null;
  timerSeconds = FREE_FOCUS_SECONDS;
  renderTimer();
});

document.querySelector("#focus-cta").addEventListener("click", () => {
  document.querySelector("#focus-heading").scrollIntoView({ behavior: "smooth", block: "center" });
  if (!timerInterval) document.querySelector("#timer-toggle").click();
});

document.querySelectorAll(".nav-link").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-link").forEach(link => {
      link.classList.remove("active");
      link.removeAttribute("aria-current");
    });
    button.classList.add("active");
    button.setAttribute("aria-current", "page");
    document.querySelector("#breadcrumb-current").textContent = button.dataset.view;
    if (button.dataset.view === "My tasks") document.querySelector("#new-task").focus();
    if (button.dataset.view === "Habits") document.querySelector("#habits-heading").scrollIntoView({ behavior: "smooth", block: "center" });
    if (button.dataset.view === "My notes") showToast("Your notes space is coming soon.");
    if (button.dataset.view === "Today") window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

document.querySelector("#view-all").addEventListener("click", () => {
  document.querySelector('[data-view="My tasks"]').click();
});
document.querySelector("#week-button").addEventListener("click", () => showToast("Your week is looking good. One day at a time."));
document.querySelector(".search-button").addEventListener("click", () => {
  document.querySelector("#new-task").focus();
  showToast("Search your day by adding a task.");
});
document.querySelector(".notification-button").addEventListener("click", () => showToast("You’re all caught up."));
document.querySelector(".profile-button").addEventListener("click", () => showToast("Your personal space is looking lovely."));
const pricingDialog = document.querySelector("#pricing-dialog");
document.querySelector("#upgrade-button").addEventListener("click", () => pricingDialog.showModal());
document.querySelector("#dialog-close").addEventListener("click", () => pricingDialog.close());
pricingDialog.addEventListener("click", event => {
  if (event.target === pricingDialog) pricingDialog.close();
});
document.querySelectorAll("[data-payment]").forEach(button => {
  button.addEventListener("click", () => {
    const provider = button.dataset.payment;
    const paymentLink = PAYMENT_LINKS[provider];
    if (paymentLink) {
      window.location.assign(paymentLink);
      return;
    }
    showToast(`Add your ${provider === "mpesa" ? "M-Pesa" : "card"} payment link in app.js before launch.`);
  });
});

const shareDialog = document.querySelector("#share-dialog");
document.querySelector("#share-url").textContent = SITE_URL;
document.querySelector("#share-button").addEventListener("click", () => shareDialog.showModal());
document.querySelector("#share-close").addEventListener("click", () => shareDialog.close());
shareDialog.addEventListener("click", event => {
  if (event.target === shareDialog) shareDialog.close();
});
document.querySelector("#copy-link").addEventListener("click", () => {
  navigator.clipboard.writeText(SITE_URL).then(
    () => showToast("Website link copied."),
    error => {
      console.error("Could not copy the Daywell link.", error);
      showToast("Copy isn’t available here. Select the link to copy it.");
    }
  );
});
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  deferredInstallPrompt = event;
});
document.querySelector("#install-button").addEventListener("click", async () => {
  if (!deferredInstallPrompt) {
    showToast("Open your browser menu and choose “Add to Home screen” to install.");
    return;
  }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
});

formatDate();
renderTasks();
renderHabits();
renderMood();
renderTimer();
