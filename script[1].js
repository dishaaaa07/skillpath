let currentUser = null;
let authMode = 'login';
let roadmapData = null;

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast visible ${type}`;
    setTimeout(() => {
        toast.className = 'toast hidden';
    }, 2600);
}

function setAuthMode(mode) {
    authMode = mode;
    document.getElementById('login-tab').className = mode === 'login' ? 'active' : '';
    document.getElementById('signup-tab').className = mode === 'signup' ? 'active' : '';
    document.getElementById('auth-btn').innerText = mode === 'login' ? 'Log In' : 'Create account';
}

function getUsers() {
    return JSON.parse(localStorage.getItem('skillpath_users')) || [];
}

function saveUsers(users) {
    localStorage.setItem('skillpath_users', JSON.stringify(users));
}

function handleAuth() {
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();
    const users = getUsers();

    if (!username || !password) {
        showToast('Please enter both username and password.', 'error');
        return;
    }

    if (authMode === 'login') {
        const user = users.find(u => u.name === username && u.pass === password);
        if (!user) {
            showToast('Invalid credentials. Try again.', 'error');
            return;
        }
        currentUser = { ...user };
        sessionStorage.setItem('activeSession', JSON.stringify({ name: currentUser.name }));
        location.href = 'dashboard.html';
    } else {
        if (users.some(u => u.name.toLowerCase() === username.toLowerCase())) {
            showToast('This username is already taken.', 'error');
            return;
        }

        const newUser = {
            name: username,
            pass: password,
            streak: 1,
            progress: 0,
            completed: [],
            bookmarks: [],
            welcomeSeen: false
        };
        users.push(newUser);
        saveUsers(users);
        showToast('Account created! Please log in.', 'success');
        setAuthMode('login');
    }
}

function login(user) {
    currentUser = { ...user };
    const app = document.getElementById('app-container');
    if (app) {
        app.style.display = 'flex';
    }
    updateUI();
}

function highlightNav(navId) {
    document.querySelectorAll('.sidebar li').forEach(item => item.classList.remove('active'));
    if (!navId) return;
    const active = document.getElementById(navId);
    if (active) active.classList.add('active');
}

async function loadRoadmaps() {
    try {
        const response = await fetch('roadmap.json');
        roadmapData = await response.json();
        const streamSelect = document.getElementById('stream-select');
        if (streamSelect) {
            streamSelect.innerHTML = Object.keys(roadmapData).map(stream => `
                <option value="${stream}">${stream}</option>
            `).join('');
        }
    } catch (error) {
        showToast('Failed to load roadmap data.', 'error');
    }
}

function findCurrentUser() {
    const users = getUsers();
    return users.find(u => u.name === currentUser.name) || currentUser;
}

function saveData() {
    const users = getUsers();
    const index = users.findIndex(u => u.name === currentUser.name);
    if (index >= 0) {
        users[index] = currentUser;
        saveUsers(users);
    }
}

function isNewUser() {
    return currentUser && !currentUser.welcomeSeen && currentUser.completed.length === 0;
}

function showOnboardingChoice() {
    const overlay = document.getElementById('onboarding-overlay');
    if (!overlay) return;
    overlay.style.display = 'grid';
    overlay.classList.remove('hidden');
}

function hideOnboardingChoice() {
    const overlay = document.getElementById('onboarding-overlay');
    if (!overlay) return;
    overlay.style.display = 'none';
    overlay.classList.add('hidden');
    if (currentUser && !currentUser.welcomeSeen) {
        currentUser.welcomeSeen = true;
        saveData();
    }
}

function selectOnboarding(option) {
    if (currentUser) {
        currentUser.welcomeSeen = true;
    }
    hideOnboardingChoice();
    if (option === 'quiz') {
        showQuiz();
    } else {
        showPage('discovery', 'nav-discovery');
    }
}

function prepareQuizStreams() {
    const streamSelect = document.getElementById('quiz-stream');
    if (!streamSelect) return;
    const streams = Object.keys(roadmapData || {});
    streamSelect.innerHTML = streams.length
        ? streams.map(stream => `<option value="${stream}">${stream}</option>`).join('')
        : '<option value="">No paths available</option>';
}

function showQuiz() {
    if (!roadmapData) {
        loadRoadmaps().then(prepareQuizStreams);
    } else {
        prepareQuizStreams();
    }
    showPage('quiz');
    highlightNav(null);
}

function submitQuiz() {
    const stream = document.getElementById('quiz-stream').value;
    const experience = document.getElementById('quiz-experience').value;
    const pace = document.getElementById('quiz-pace').value;
    const recommendedLevel = experience === 'none'
        ? 'beginner'
        : experience === 'some'
            ? (pace === 'fast' ? 'intermediate' : 'intermediate')
            : 'advanced';

    document.getElementById('stream-select').value = stream;
    document.getElementById('level-select').value = recommendedLevel;
    document.getElementById('view-select').value = pace === 'fast' ? 'week-wise' : 'month-wise';
    showToast('Here is your recommended learning path!', 'success');
    showPage('discovery', 'nav-discovery');
    generateRoadmap();
}

function calculateProgress(totalTasks) {
    if (!totalTasks) return 0;
    const done = currentUser.completed.filter(id => id.startsWith(`${currentUser.activePath || ''}`)).length;
    return Math.round((done / totalTasks) * 100);
}

function updateUI() {
    document.getElementById('display-name').innerText = currentUser.name;
    document.getElementById('streak-val').innerText = currentUser.streak;
    document.getElementById('completed-count').innerText = currentUser.completed.length;
    document.getElementById('prof-user').innerText = currentUser.name;
    document.getElementById('prof-tasks').innerText = currentUser.completed.length;
    const progress = currentUser.progress || 0;
    document.getElementById('prog-val').innerText = progress;
    renderBookmarks();
}

function renderBookmarks() {
    const list = document.getElementById('bookmark-list');
    list.innerHTML = '';
    if (!currentUser.bookmarks?.length) {
        list.innerHTML = '<div class="bookmark-card"><p>No saved resources yet. Generate a roadmap and save your favorites.</p></div>';
        return;
    }
    currentUser.bookmarks.forEach(resource => {
        const encoded = encodeURIComponent(resource);
        const card = document.createElement('div');
        card.className = 'bookmark-card';
        card.innerHTML = `
            <div>
                <p>${resource}</p>
            </div>
            <button onclick="removeBookmark('${encoded}')">Remove</button>
        `;
        list.appendChild(card);
    });
}

function removeBookmark(resource) {
    const decoded = decodeURIComponent(resource);
    currentUser.bookmarks = currentUser.bookmarks.filter(item => item !== decoded);
    saveData();
    updateUI();
    showToast('Resource removed.', 'success');
}

function showPage(id, navId = null) {
    document.querySelectorAll('.page').forEach(section => section.style.display = 'none');
    const overlay = document.getElementById('onboarding-overlay');
    if (overlay) {
        overlay.style.display = 'none';
        overlay.classList.add('hidden');
    }
    document.getElementById(id).style.display = 'block';
    if (navId !== null) {
        highlightNav(navId);
        return;
    }
    const map = {
        dashboard: 'nav-dashboard',
        discovery: 'nav-discovery',
        profile: 'nav-profile'
    };
    highlightNav(map[id] || 'nav-dashboard');
}

function notify(message, type = 'success') {
    showToast(message, type);
}

function startQuiz() {
    showToast('Try the roadmap generator to set your next learning sprint!', 'success');
}

function toggleTask(taskId) {
    const taskIndex = currentUser.completed.indexOf(taskId);
    if (taskIndex === -1) {
        currentUser.completed.push(taskId);
        showToast('Nice work! Task marked complete.', 'success');
    } else {
        currentUser.completed.splice(taskIndex, 1);
        showToast('Task marked incomplete.', 'error');
    }
    const totalTasks = parseInt(document.body.dataset.totalTasks, 10) || 0;
    currentUser.progress = Math.round((currentUser.completed.filter(id => id.startsWith(`${currentUser.activePath || ''}`)).length / totalTasks) * 100) || 0;
    saveData();
    updateUI();
    generateRoadmap();
}

function saveBookmark(resource) {
    const decoded = decodeURIComponent(resource);
    if (!currentUser.bookmarks.includes(decoded)) {
        currentUser.bookmarks.push(decoded);
        saveData();
        updateUI();
        showToast('Resource saved to your profile.', 'success');
    } else {
        showToast('Resource already saved.', 'error');
    }
}

async function generateRoadmap() {
    if (!roadmapData) {
        await loadRoadmaps();
    }

    const stream = document.getElementById('stream-select').value;
    const level = document.getElementById('level-select').value;
    const view = document.getElementById('view-select').value;
    const output = document.getElementById('roadmap-output');
    output.innerHTML = '';

    if (!roadmapData?.[stream]?.levels?.[level]) {
        output.innerHTML = '<div class="roadmap-card"><p>Selected path is not available yet. Please choose another stream or level.</p></div>';
        return;
    }

    const roadmap = roadmapData[stream].levels[level];
    currentUser.activePath = `${stream}|${level}`;
    const totalTasks = roadmap.items.length;
    document.body.dataset.totalTasks = totalTasks;

    const timeline = view === 'month-wise'
        ? `Stretch this plan over ${Math.max(1, Math.ceil(roadmap.duration_weeks / 4))} months.`
        : `Complete this plan over ${roadmap.duration_weeks} weeks.`;

    const summaryCard = document.createElement('div');
    summaryCard.className = 'roadmap-card';
    summaryCard.innerHTML = `
        <h3>${stream} — ${level.charAt(0).toUpperCase() + level.slice(1)}</h3>
        <p>${roadmap.description}</p>
        <div class="summary-card">
            <p><strong>Duration:</strong> ${roadmap.duration_weeks} weeks</p>
            <p><strong>${timeline}</strong></p>
            <p><strong>Milestones:</strong></p>
            <ul>${roadmap.milestones.map(item => `<li>${item}</li>`).join('')}</ul>
            <p><strong>Projects:</strong></p>
            <ul>${roadmap.projects.map(item => `<li>${item}</li>`).join('')}</ul>
        </div>
    `;
    output.appendChild(summaryCard);

    const itemsCard = document.createElement('div');
    itemsCard.className = 'roadmap-card';
    itemsCard.innerHTML = `<h4>Skills to master</h4>`;
    roadmap.items.forEach((item, index) => {
        const taskId = `${stream}|${level}|item-${index}`;
        const completed = currentUser.completed.includes(taskId);
        const taskRow = document.createElement('div');
        taskRow.className = `roadmap-task ${completed ? 'completed' : ''}`;
        taskRow.innerHTML = `
            <div>${item}</div>
            <button onclick="toggleTask('${taskId}')">${completed ? 'Undo' : 'Complete'}</button>
        `;
        itemsCard.appendChild(taskRow);
    });
    output.appendChild(itemsCard);

    const resourcesCard = document.createElement('div');
    resourcesCard.className = 'roadmap-card';
    resourcesCard.innerHTML = `
        <h4>Suggested resources</h4>
        <ul>${roadmap.resources.map(resource => {
            const encoded = encodeURIComponent(resource);
            return `<li>${resource} <button onclick="saveBookmark('${encoded}')">Save</button></li>`;
        }).join('')}</ul>
    `;
    output.appendChild(resourcesCard);

    currentUser.progress = Math.round((currentUser.completed.filter(id => id.startsWith(currentUser.activePath)).length / totalTasks) * 100);
    saveData();
    updateUI();
}

function logout() {
    sessionStorage.removeItem('activeSession');
    location.href = 'index.html';
}

window.onload = async () => {
    await loadRoadmaps();
    const session = sessionStorage.getItem('activeSession');
    const path = window.location.pathname.toLowerCase();
    const onAuthPage = path.endsWith('index.html') || path.endsWith('/') || path.endsWith('\\');

    if (!session) {
        if (!onAuthPage) {
            location.href = 'index.html';
        }
        return;
    }

    const { name } = JSON.parse(session);
    if (onAuthPage) {
        location.href = 'dashboard.html';
        return;
    }
    const user = getUsers().find(u => u.name === name);
    if (!user) {
        sessionStorage.removeItem('activeSession');
        location.href = 'index.html';
        return;
    }

    login(user);
    if (path.endsWith('dashboard.html')) {
        showPage('dashboard');
        highlightNav('nav-dashboard');
        if (isNewUser()) {
            showOnboardingChoice();
        }
    }
    if (path.endsWith('profile.html')) {
        highlightNav('nav-profile');
    }
};
