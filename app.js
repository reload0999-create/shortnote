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

    // Register Service Worker for PWA
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./sw.js')
                .then(reg => console.log('Service Worker: Registered'))
                .catch(err => console.log(`Service Worker: Error: ${err}`));
        });
    }
});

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
    
    // Check if subject is standard or custom
    const standardSubjects = ["Mathematics", "Science", "Sinhala", "English", "History", "Buddhism", "Geography", "ICT", "Art"];
    if (standardSubjects.includes(note.subject)) {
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
    doc.text("PREMIUM STUDY LOG & DAILY SUMMARY", margin, 32);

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
            'Mathematics': [99, 102, 241], // Indigo
            'Science': [16, 185, 129],    // Emerald
            'Sinhala': [245, 158, 11],     // Amber
            'English': [139, 92, 246],    // Violet
            'History': [249, 115, 22],    // Orange
            'Buddhism': [217, 70, 239],   // Fuchsia
            'Geography': [3, 169, 244],   // Light Blue
            'ICT': [6, 182, 212],         // Cyan
            'Art': [100, 116, 139],       // Slate
            'Other': [244, 63, 94]        // Rose
        };
        const color = subjectColors[note.subject] || subjectColors['Other'];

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
    doc.text(`Short Note App  |  Page ${currPage}  |  Keep Learning!`, pageWidth / 2, pageHeight - 10, { align: 'center' });
    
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
