// --- App Configuration & Firebase Setup ---
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_PROJECT_ID.appspot.com",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
};

// Initialize Firebase safely
let auth = null;
let fs = null;

try {
    if (firebaseConfig.apiKey !== "YOUR_API_KEY") {
        firebase.initializeApp(firebaseConfig);
        auth = firebase.auth();
        fs = firebase.firestore();
    } else {
        console.warn("Firebase not configured. Using LocalStorage fallback for demo.");
    }
} catch (err) {
    console.error("Firebase initialization failed:", err);
}

// Admin Credentials (Change these for your security)
const DEFAULT_ADMIN_EMAIL = "admin@shortnote.com";
const DEFAULT_ADMIN_PASS = "admin123";

function getAdminCredentials() {
    const savedPass = localStorage.getItem('shortnote_admin_pass');
    return {
        email: DEFAULT_ADMIN_EMAIL,
        password: savedPass || DEFAULT_ADMIN_PASS
    };
}

// 1. Initialize Dexie Database
const db = new Dexie("StudentNotesDB");
db.version(1).stores({
    notes: '++id, date, subject, topic, createdAt'
});

// DOM Elements
const noteForm = document.getElementById('noteForm');
const noteIdInput = document.getElementById('noteId');
const noteDateInput = document.getElementById('noteDate');
const noteSubjectInput = document.getElementById('noteSubject');
const customSubjectGroup = document.getElementById('customSubjectGroup');
const customSubjectInput = document.getElementById('customSubject');
const noteTopicInput = document.getElementById('noteTopic');
const noteContentInput = document.getElementById('noteContent');
const submitBtn = document.getElementById('submitBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const notesGrid = document.getElementById('notesGrid');
const emptyState = document.getElementById('emptyState');
const statsBadge = document.getElementById('statsBadge');

const filterDate = document.getElementById('filterDate');
const filterSubject = document.getElementById('filterSubject');
const resetFilters = document.getElementById('resetFilters');

const noteModal = document.getElementById('noteModal');
const modalSubject = document.getElementById('modalSubject');
const modalTopic = document.getElementById('modalTopic');
const modalDate = document.getElementById('modalDate');
const modalContent = document.getElementById('modalContent');

const toastContainer = document.getElementById('toastContainer');
const exportPdfBtn = document.getElementById('exportPdf');
const voiceBtn = document.getElementById('voiceBtn');
const voiceLang = document.getElementById('voiceLang');
const filterSearch = document.getElementById('filterSearch');

const scanBtn = document.getElementById('scanBtn');
const cameraInput = document.getElementById('cameraInput');
const scanModal = document.getElementById('scanModal');
const scanProgress = document.getElementById('scanProgress');
const scanStatusText = document.getElementById('scanStatusText');
const scanLang = document.getElementById('scanLang');

// Auth DOM Elements
const authScreen = document.getElementById('authScreen');
const appContainer = document.getElementById('appContainer');
const loginForm = document.getElementById('loginForm');
const loginUsername = document.getElementById('loginUsername');
const loginPassword = document.getElementById('loginPassword');
const adminBtn = document.getElementById('adminBtn');
const adminModal = document.getElementById('adminModal');
const addUserForm = document.getElementById('addUserForm');
const userTableBody = document.getElementById('userTableBody');
const userCountBadge = document.getElementById('userCountBadge');
const logoutBtn = document.getElementById('logoutBtn');
const changeAdminPassForm = document.getElementById('changeAdminPassForm');
const adminNewPass = document.getElementById('adminNewPass');

let studyChart = null;
let isRecording = false;

// Motivational Quotes for Students
const quotes = [
    "Success is the sum of small efforts, repeated day in and day out.",
    "The secret of getting ahead is getting started.",
    "Believe you can and you're halfway there.",
    "Your education is a dress rehearsal for a life that is yours to lead.",
    "Don't let what you cannot do interfere with what you can do.",
    "Education is the most powerful weapon which you can use to change the world.",
    "Strive for progress, not perfection."
];

// 2. Initialize App
document.addEventListener('DOMContentLoaded', () => {
    // Check Auth State
    if (auth) {
        auth.onAuthStateChanged((user) => {
            if (user) {
                setupApp(user);
            } else {
                showLogin();
            }
        });
    } else {
        // No Firebase - allow demo login
        console.log("Running in Demo Mode");
    }

    // Login Form Listener
    loginForm.addEventListener('submit', handleLogin);
    
    // Admin Panel Listeners
    adminBtn.addEventListener('click', openAdminModal);
    logoutBtn.addEventListener('click', () => {
        if (auth) auth.signOut();
        location.reload();
    });
    addUserForm.addEventListener('submit', handleAddUser);
    if (changeAdminPassForm) {
        changeAdminPassForm.addEventListener('submit', handleChangeAdminPass);
    }
});

function setupApp(user) {
    authScreen.classList.add('hidden');
    appContainer.classList.remove('hidden');

    // Show Admin Button if it's the admin
    const adminCreds = getAdminCredentials();
    if (user.email === adminCreds.email) {
        adminBtn.classList.remove('hidden');
    } else {
        adminBtn.classList.add('hidden');
    }

    // Set default date to today
    const today = new Date().toISOString().split('T')[0];
    noteDateInput.value = today;
    filterDate.value = today; // Default filter to today
    
    // Random Quote
    const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
    document.getElementById('quote').textContent = `"${randomQuote}"`;

    // Subject Dropdown Change Listener
    noteSubjectInput.addEventListener('change', (e) => {
        if (e.target.value === 'Other') {
            customSubjectGroup.classList.remove('hidden');
            customSubjectInput.setAttribute('required', 'true');
        } else {
            customSubjectGroup.classList.add('hidden');
            customSubjectInput.removeAttribute('required');
        }
    });

    // Load Notes
    fetchNotes();

    // Export PDF Listener
    exportPdfBtn.addEventListener('click', exportToPDF);

    // Voice Typing Listener
    voiceBtn.addEventListener('click', startVoiceTyping);

    // AI Scan Listener
    scanBtn.addEventListener('click', () => cameraInput.click());
    cameraInput.addEventListener('change', handleImageScan);

    // Register Service Worker for PWA
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./sw.js')
                .then(reg => console.log('Service Worker: Registered'))
                .catch(err => console.log(`Service Worker: Error: ${err}`));
        });
    }
}

// 3. Save / Update Note
noteForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const id = noteIdInput.value;
    const finalSubject = noteSubjectInput.value === 'Other' ? customSubjectInput.value : noteSubjectInput.value;
    
    const noteData = {
        date: noteDateInput.value,
        subject: finalSubject,
        topic: noteTopicInput.value,
        content: noteContentInput.value,
        createdAt: new Date().getTime()
    };

    try {
        if (id) {
            // Update
            await db.notes.update(parseInt(id), noteData);
            showToast('Note updated successfully!', 'success');
        } else {
            // Add
            await db.notes.add(noteData);
            showToast('Note saved successfully!', 'success');
        }

        resetForm();
        fetchNotes();
    } catch (error) {
        console.error("Database Error:", error);
        showToast('Failed to save note.', 'error');
    }
});

// 4. Fetch and Display Notes
async function fetchNotes() {
    let collection = db.notes.orderBy('createdAt').reverse();

    // Apply Filters
    const dateVal = filterDate.value;
    const subjectVal = filterSubject.value;
    const searchVal = filterSearch.value.toLowerCase();

    let notes = await collection.toArray();

    if (dateVal) {
        notes = notes.filter(n => n.date === dateVal);
    }
    if (subjectVal) {
        notes = notes.filter(n => n.subject === subjectVal);
    }
    if (searchVal) {
        notes = notes.filter(n => 
            n.topic.toLowerCase().includes(searchVal) || 
            n.content.toLowerCase().includes(searchVal)
        );
    }

    renderNotes(notes);
    updateChart(notes);
}

function renderNotes(notes) {
    notesGrid.innerHTML = '';
    statsBadge.textContent = `${notes.length} Note${notes.length !== 1 ? 's' : ''} Found`;

    if (notes.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }

    emptyState.classList.add('hidden');

    notes.forEach(note => {
        const card = document.createElement('div');
        card.className = 'note-card bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col animate-fade-in';
        
        // Subject Badge Class
        const badgeClass = `badge-${note.subject.replace(/\s+/g, '')}`;
        const safeBadgeClass = document.querySelector(`.${badgeClass}`) ? badgeClass : 'badge-Other';

        card.innerHTML = `
            <div class="flex justify-between items-start mb-3">
                <span class="px-2.5 py-1 text-xs font-bold rounded-lg ${safeBadgeClass}">${note.subject}</span>
                <span class="text-xs text-slate-400 font-medium">${note.date}</span>
            </div>
            <h3 class="text-xl font-bold text-slate-800 mb-2 line-clamp-1">${note.topic}</h3>
            <p class="text-slate-500 text-sm mb-6 line-clamp-3 leading-relaxed flex-grow">
                ${note.content}
            </p>
            <div class="flex items-center justify-between pt-4 border-t border-slate-50">
                <button onclick="readMore(${note.id})" class="text-indigo-600 hover:text-indigo-800 text-sm font-bold flex items-center transition-colors">
                    Read More <i class="fas fa-chevron-right ml-1 text-[10px]"></i>
                </button>
                <div class="flex gap-2">
                    <button onclick="editNote(${note.id})" class="p-2 text-slate-400 hover:text-amber-500 hover:bg-amber-50 rounded-lg transition-all" title="Edit">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button onclick="deleteNote(${note.id})" class="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all" title="Delete">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </div>
            </div>
        `;
        notesGrid.appendChild(card);
    });
}

// 5. Delete Action
async function deleteNote(id) {
    if (confirm("Are you sure you want to delete this short note?")) {
        try {
            await db.notes.delete(id);
            showToast('Note deleted successfully.', 'info');
            fetchNotes();
        } catch (error) {
            showToast('Error deleting note.', 'error');
        }
    }
}

// 6. Edit Action
async function editNote(id) {
    const note = await db.notes.get(id);
    if (!note) return;

    noteIdInput.value = note.id;
    noteDateInput.value = note.date;
    
    // Check if subject exists in the dropdown options
    const subjectOptions = Array.from(noteSubjectInput.options).map(opt => opt.value);
    
    if (subjectOptions.includes(note.subject) && note.subject !== 'Other' && note.subject !== '') {
        noteSubjectInput.value = note.subject;
        customSubjectGroup.classList.add('hidden');
        customSubjectInput.value = '';
    } else {
        noteSubjectInput.value = 'Other';
        customSubjectGroup.classList.remove('hidden');
        customSubjectInput.value = note.subject;
    }

    noteTopicInput.value = note.topic;
    noteContentInput.value = note.content;

    submitBtn.innerHTML = '<i class="fas fa-sync-alt mr-2"></i> Update Note';
    submitBtn.classList.replace('bg-indigo-600', 'bg-amber-500');
    submitBtn.classList.replace('hover:bg-indigo-700', 'hover:bg-amber-600');
    cancelEditBtn.classList.remove('hidden');
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

cancelEditBtn.addEventListener('click', () => {
    resetForm();
});

function resetForm() {
    noteForm.reset();
    noteIdInput.value = '';
    noteDateInput.value = new Date().toISOString().split('T')[0];
    customSubjectGroup.classList.add('hidden');
    
    submitBtn.innerHTML = '<i class="fas fa-save mr-2"></i> Save Note';
    submitBtn.classList.replace('bg-amber-500', 'bg-indigo-600');
    submitBtn.classList.replace('hover:bg-amber-600', 'hover:bg-indigo-700');
    cancelEditBtn.classList.add('hidden');
}

// 7. Filter Actions
filterDate.addEventListener('input', fetchNotes);
filterSubject.addEventListener('change', fetchNotes);
filterSearch.addEventListener('input', fetchNotes);
resetFilters.addEventListener('click', () => {
    filterDate.value = '';
    filterSubject.value = '';
    filterSearch.value = '';
    fetchNotes();
});

// 8. Modal Management
async function readMore(id) {
    const note = await db.notes.get(id);
    if (!note) return;

    modalSubject.textContent = note.subject;
    modalTopic.textContent = note.topic;
    modalDate.textContent = `Created on: ${note.date}`;
    modalContent.textContent = note.content;

    noteModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeModal() {
    noteModal.classList.add('hidden');
    document.body.style.overflow = 'auto';
}

// Close modal on background click
noteModal.addEventListener('click', (e) => {
    if (e.target === noteModal) closeModal();
});

// 9. Toast Notifications
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast flex items-center p-4 min-w-[300px] rounded-2xl shadow-2xl border bg-white ${type === 'success' ? 'border-emerald-100 text-emerald-800' : type === 'error' ? 'border-rose-100 text-rose-800' : 'border-indigo-100 text-indigo-800'}`;
    
    const icon = type === 'success' ? 'fa-check-circle text-emerald-500' : type === 'error' ? 'fa-exclamation-circle text-rose-500' : 'fa-info-circle text-indigo-500';
    
    toast.innerHTML = `
        <div class="mr-3 text-xl"><i class="fas ${icon}"></i></div>
        <div class="flex-grow font-semibold text-sm">${message}</div>
        <button onclick="this.parentElement.remove()" class="ml-4 text-slate-400 hover:text-slate-600"><i class="fas fa-times"></i></button>
    `;

    toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('toast-exit');
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// 10. Analytics (Chart.js)
function updateChart(notes) {
    const ctx = document.getElementById('subjectChart').getContext('2d');
    
    // Aggregate data by subject
    const subjectCounts = {};
    notes.forEach(note => {
        subjectCounts[note.subject] = (subjectCounts[note.subject] || 0) + 1;
    });

    const labels = Object.keys(subjectCounts);
    const data = Object.values(subjectCounts);

    if (studyChart) {
        studyChart.destroy();
    }

    studyChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: [
                    '#6366f1', '#a855f7', '#f43f5e', '#fbbf24', 
                    '#10b981', '#3b82f6', '#f97316', '#64748b'
                ],
                borderWidth: 0,
                hoverOffset: 20
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        usePointStyle: true,
                        padding: 20,
                        font: { family: 'Outfit', size: 12 }
                    }
                }
            },
            cutout: '75%',
            animation: {
                animateScale: true,
                animateRotate: true
            }
        }
    });
}

// 11. PREMIUM PDF Export (jsPDF)
async function exportToPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    const contentWidth = pageWidth - (margin * 2);
    
    showToast('Crafting your study report...', 'info');

    const notes = await db.notes.toArray();
    
    if (notes.length === 0) {
        showToast('No notes to export!', 'error');
        return;
    }

    // --- Elegant Header ---
    doc.setFillColor(30, 41, 59); // Dark Slate 800
    doc.rect(0, 0, pageWidth, 45, 'F');

    // Decorative Accent Line
    doc.setFillColor(99, 102, 241); // Indigo 500
    doc.rect(0, 45, pageWidth, 2, 'F');

    // Title & Brand
    doc.setFont("helvetica", "bold");
    doc.setFontSize(28);
    doc.setTextColor(255, 255, 255);
    doc.text("Short Note", margin, 22);
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(200, 210, 230);
    doc.text("PREMIUM STUDY LOG  |  Created by DIYANA", margin, 32);

    // Meta Stats Header
    doc.setFontSize(9);
    doc.setTextColor(160, 175, 190);
    doc.text(`TOTAL NOTES: ${notes.length}`, pageWidth - margin - 35, 22);
    doc.text(`DATE GENERATED: ${new Date().toLocaleDateString()}`, pageWidth - margin - 35, 28);

    let y = 60; 
    
    // Sort by date descending
    notes.sort((a, b) => new Date(b.date) - new Date(a.date)).forEach((note, index) => {
        // Define Subject Colors for PDF
        const subjectColors = {
            'ගණිතය': [99, 102, 241],
            'විද්යාව': [16, 185, 129],
            'සිංහල': [245, 158, 11],
            'ඉතිහාසය': [249, 115, 22],
            'ඉංග්රීසි': [139, 92, 246],
            'A/L': [30, 41, 59],
            'Tech': [6, 182, 212]
        };
        
        let color = [100, 116, 139]; // Default Slate
        for (const key in subjectColors) {
            if (note.subject.includes(key)) {
                color = subjectColors[key];
                break;
            }
        }

        // Prepare content
        doc.setFont("helvetica", "bold");
        doc.setFontSize(14);
        const topicLines = doc.splitTextToSize(`${note.topic.toUpperCase()}`, contentWidth - 10);
        
        doc.setFont("helvetica", "normal");
        doc.setFontSize(11);
        const contentLines = doc.splitTextToSize(note.content, contentWidth - 15);
        
        const noteHeight = (topicLines.length * 7) + (contentLines.length * 6) + 25;

        // Check for page break
        if (y + noteHeight > pageHeight - 30) {
            drawFooter(doc, pageWidth, pageHeight);
            doc.addPage();
            y = 30; // Better starting Y on new page
        }

        // --- Note Container (Card Look) ---
        // Left Color Bar
        doc.setFillColor(color[0], color[1], color[2]);
        doc.rect(margin, y - 5, 2, noteHeight - 10, 'F');

        // Background Box
        doc.setFillColor(248, 250, 252);
        doc.rect(margin + 2, y - 5, contentWidth - 2, noteHeight - 10, 'F');
        
        // Topic Title
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.setTextColor(15, 23, 42); // Slate 900
        doc.text(topicLines, margin + 8, y + 5);
        y += (topicLines.length * 7) + 2;

        // Subject & Date Badge Label
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(color[0], color[1], color[2]);
        doc.text(note.subject.toUpperCase(), margin + 8, y + 2);
        
        doc.setFont("helvetica", "normal");
        doc.setTextColor(100, 116, 139);
        doc.text(` |  ${note.date}`, margin + 8 + doc.getTextWidth(note.subject), y + 2);
        y += 8;

        // Content Body
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10.5);
        doc.setTextColor(51, 65, 85); // Slate 700
        doc.text(contentLines, margin + 8, y + 2);
        
        y += (contentLines.length * 6) + 12; // Dynamic spacing
    });

    drawFooter(doc, pageWidth, pageHeight);

    doc.save(`Short_Note_Summary_${new Date().toISOString().split('T')[0]}.pdf`);
    showToast('Premium Study Report Downloaded!', 'success');
}

function drawFooter(doc, pageWidth, pageHeight) {
    const pageCount = doc.internal.getNumberOfPages();
    const currPage = doc.internal.getCurrentPageInfo().pageNumber;
    
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184); // Slate 400
    doc.text(`Short Note App  |  Created by DIYANA  |  Page ${currPage}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
    
    // Bottom Accent line
    doc.setFillColor(241, 245, 249);
    doc.rect(20, pageHeight - 15, pageWidth - 40, 0.5, 'F');
}

// 12. Voice Recognition (Speech-to-Text)
function startVoiceTyping() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        showToast('Your browser does not support voice typing.', 'error');
        return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = voiceLang.value; // Use the selected language (si-LK or en-US)
    recognition.interimResults = false;

    if (!isRecording) {
        try {
            recognition.start();
            isRecording = true;
            
            // Visual Feedback
            voiceBtn.classList.add('recording-active');
            voiceBtn.innerHTML = '<i class="fas fa-microphone-alt animate-pulse"></i>';
            showToast('Listening... Speak now.', 'info');
        } catch (err) {
            console.error(err);
            showToast('Could not start microphone.', 'error');
        }
    } else {
        recognition.stop();
        isRecording = false;
        resetVoiceBtn();
        return;
    }

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        noteContentInput.value += (noteContentInput.value ? ' ' : '') + transcript;
        showToast('Voice typing finished.', 'success');
        isRecording = false;
        resetVoiceBtn();
    };

    recognition.onerror = (event) => {
        console.error('Speech recognition error', event.error);
        if (event.error === 'not-allowed') {
            showToast('Microphone access denied.', 'error');
        } else {
            showToast('Voice typing failed. Try again.', 'error');
        }
        isRecording = false;
        resetVoiceBtn();
    };

    recognition.onend = () => {
        isRecording = false;
        resetVoiceBtn();
    };
}

function resetVoiceBtn() {
    voiceBtn.classList.remove('recording-active');
    voiceBtn.innerHTML = '<i class="fas fa-microphone"></i>';
}

// 13. AI OCR (Image to Text)
async function handleImageScan(event) {
    const file = event.target.files[0];
    if (!file) return;

    // Show Scan Modal
    scanModal.classList.remove('hidden');
    scanProgress.style.width = '0%';
    const selectedLang = scanLang.value;
    scanStatusText.textContent = `Initializing AI for ${scanLang.options[scanLang.selectedIndex].text}...`;

    try {
        const worker = await Tesseract.createWorker(selectedLang, 1, {
            logger: m => {
                if (m.status === 'recognizing text') {
                    const progress = Math.round(m.progress * 100);
                    scanProgress.style.width = `${progress}%`;
                    scanStatusText.textContent = `Analyzing ${selectedLang.toUpperCase()}: ${progress}%`;
                }
            }
        });

        const { data: { text } } = await worker.recognize(file);
        await worker.terminate();

        if (text && text.trim().length > 0) {
            noteContentInput.value += (noteContentInput.value ? '\n\n' : '') + text.trim();
            showToast('AI Scan successful!', 'success');
        } else {
            showToast('Could not find any clear text in the image.', 'error');
        }

    } catch (error) {
        console.error("OCR Error:", error);
        showToast('AI Scanning failed. Check internet.', 'error');
    } finally {
        closeScanModal();
        cameraInput.value = ''; // Reset input
    }
}

function closeScanModal() {
    scanModal.classList.add('hidden');
}

// --- Authentication & Admin Logic ---

async function handleLogin(e) {
    e.preventDefault();
    const btn = document.getElementById('loginBtn');
    const inputVal = loginUsername.value.trim();
    const password = loginPassword.value;

    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Authenticating...';

    // 1. MASTER ADMIN BYPASS
    const adminCreds = getAdminCredentials();
    if (inputVal === adminCreds.email || inputVal === "admin") {
        if (password === adminCreds.password) {
            showToast('Admin Logged In', 'info');
            setupApp({ email: adminCreds.email, displayName: 'Master Admin' });
            return;
        }
    }

    // 2. CHECK STORED USERS (Firestore or LocalStorage)
    try {
        let studentUser = null;
        if (fs) {
            // Check Firestore
            const userRef = fs.collection('users_list').doc(inputVal);
            const doc = await userRef.get();
            if (doc.exists && doc.data().password === password) {
                studentUser = doc.data();
            }
        } else {
            // Check LocalStorage
            const localUsers = JSON.parse(localStorage.getItem('shortnote_users') || '[]');
            studentUser = localUsers.find(u => u.username === inputVal && u.password === password);
        }

        if (studentUser) {
            showToast(`Welcome, ${studentUser.username}!`, 'success');
            setupApp({ email: studentUser.email, displayName: studentUser.username });
            return;
        }

        // 3. FALLBACK TO FIREBASE AUTH (if configured)
        if (auth) {
            const email = inputVal.includes('@') ? inputVal : `${inputVal}@student.com`;
            await auth.signInWithEmailAndPassword(email, password);
            showToast('Login Successful!', 'success');
            return;
        }

        throw new Error("Invalid credentials");

    } catch (error) {
        console.error("Login Error:", error);
        showToast('Invalid Username or Password.', 'error');
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Access App';
    }
}

function showLogin() {
    authScreen.classList.remove('hidden');
    appContainer.classList.add('hidden');
    adminBtn.classList.add('hidden');
}

function openAdminModal() {
    adminModal.classList.remove('hidden');
    fetchUsers();
}

function closeAdminModal() {
    adminModal.classList.add('hidden');
}

async function handleAddUser(e) {
    e.preventDefault();
    console.log("Add User Triggered");
    
    const username = document.getElementById('newUsername').value;
    const email = document.getElementById('newEmail').value || `${username}@student.com`;
    const password = document.getElementById('newPassword').value;

    if (password.length < 6) {
        showToast('Password must be at least 6 characters.', 'error');
        return;
    }

    const userData = {
        username: username,
        email: email,
        password: password,
        createdAt: new Date().toISOString(),
        isActive: true
    };

    try {
        if (fs) {
            // Use Firebase
            const userRef = fs.collection('users_list').doc(username);
            const doc = await userRef.get();
            if (doc.exists) {
                showToast('Username already exists!', 'error');
                return;
            }
            await userRef.set({
                ...userData,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            showToast('Student added to Cloud!', 'success');
        } else {
            // Use LocalStorage Fallback
            let localUsers = JSON.parse(localStorage.getItem('shortnote_users') || '[]');
            if (localUsers.find(u => u.username === username)) {
                showToast('Username already exists (Demo)!', 'error');
                return;
            }
            localUsers.push(userData);
            localStorage.setItem('shortnote_users', JSON.stringify(localUsers));
            showToast('Student added (Demo Mode)!', 'success');
        }

        addUserForm.reset();
        fetchUsers();

    } catch (error) {
        console.error("Error adding user:", error);
        showToast('Failed to save student.', 'error');
    }
}

async function fetchUsers() {
    userTableBody.innerHTML = '<tr><td colspan="4" class="py-10 text-center text-slate-400">Loading directory...</td></tr>';
    
    try {
        let users = [];
        if (fs) {
            const snapshot = await fs.collection('users_list').orderBy('createdAt', 'desc').get();
            snapshot.forEach(doc => users.push({ id: doc.id, ...doc.data() }));
        } else {
            users = JSON.parse(localStorage.getItem('shortnote_users') || '[]');
            users.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        }

        userTableBody.innerHTML = '';
        userCountBadge.textContent = `${users.length} Students`;

        if (users.length === 0) {
            userTableBody.innerHTML = '<tr><td colspan="4" class="py-10 text-center text-slate-400">No students yet.</td></tr>';
            return;
        }

        users.forEach(data => {
            const row = document.createElement('tr');
            row.className = "border-b border-slate-50 hover:bg-slate-50 transition-colors";
            row.innerHTML = `
                <td class="py-4 font-bold text-slate-700">${data.username}</td>
                <td class="py-4">
                    <code class="bg-slate-100 px-2 py-1 rounded text-indigo-600 font-mono">${data.password}</code>
                </td>
                <td class="py-4 text-center">
                    <span class="px-2 py-1 text-[10px] font-bold rounded-full ${data.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}">
                        ${data.isActive ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                </td>
                <td class="py-4 text-right">
                    <button onclick="deleteUser('${data.username || data.id}')" class="text-slate-300 hover:text-rose-500 transition-colors">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </td>
            `;
            userTableBody.appendChild(row);
        });
    } catch (error) {
        console.error("Error fetching users:", error);
        userTableBody.innerHTML = '<tr><td colspan="4" class="py-10 text-center text-rose-500">Error loading directory.</td></tr>';
    }
}

async function deleteUser(id) {
    if (confirm(`Remove student ${id}?`)) {
        try {
            if (fs) {
                await fs.collection('users_list').doc(id).delete();
            } else {
                let localUsers = JSON.parse(localStorage.getItem('shortnote_users') || '[]');
                localUsers = localUsers.filter(u => u.username !== id);
                localStorage.setItem('shortnote_users', JSON.stringify(localUsers));
            }
            showToast('Student removed.', 'info');
            fetchUsers();
        } catch (error) {
            showToast('Delete failed.', 'error');
        }
    }
}

async function handleChangeAdminPass(e) {
    e.preventDefault();
    const newPass = adminNewPass.value;

    if (newPass.length < 6) {
        showToast('Security Key must be at least 6 characters.', 'error');
        return;
    }

    try {
        if (fs) {
            // Also save to Firestore if available for cross-device admin sync
            await fs.collection('settings').doc('admin_config').set({
                admin_password: newPass,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        }
        
        localStorage.setItem('shortnote_admin_pass', newPass);
        showToast('Admin Security Key updated!', 'success');
        changeAdminPassForm.reset();
        
    } catch (error) {
        console.error("Error updating admin pass:", error);
        showToast('Failed to update Admin Key.', 'error');
    }
}
