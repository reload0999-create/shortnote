# Project Name: Student Daily Short Note App (Keti Satahan Potha)

## 1. Project Overview
A lightweight, offline-first web application designed for Sri Lankan school students to record and manage their daily short notes. The system allows students to add, view, edit, and delete notes categorized by date and subject.

## 2. Business Requirements (BR)
* **Target Audience:** School students (Grades 1 to 13).
* **Core Functionality:**
    * Users must be able to select a specific date.
    * Users must be able to select a subject from a predefined list (e.g., Mathematics, Science, Sinhala, English, History, Buddhism/Religion, etc.) or add a custom subject.
    * Users must be able to write a topic and the short note content.
    * Users must be able to save the note.
* **Note Management:**
    * Users must be able to view previously saved notes.
    * Users must be able to filter notes by Date or Subject.
    * Users must be able to edit or delete existing notes.
* **Performance & Accessibility:**
    * The system must work completely offline.
    * The UI must be simple, clean, and mobile-responsive (as many students might use tablets or smartphones).
    * Data should not be lost when the browser is closed.

## 3. Technical Requirements (TR)

### 3.1 Technology Stack
* **Frontend Structure:** HTML5
* **Styling:** Tailwind CSS (via CDN for rapid development, or CLI setup)
* **Logic & DOM Manipulation:** Vanilla JavaScript (ES6+)
* **Local Database:** Dexie.js (Wrapper for IndexedDB)
* **Icons:** FontAwesome or Heroicons (via CDN)

### 3.2 Database Schema (Dexie.js)
* **Database Name:** `StudentNotesDB`
* **Table:** `notes`
* **Fields:**
    * `id` (Auto-incremented Primary Key)
    * `date` (String, format: YYYY-MM-DD) - *Indexed for filtering*
    * `subject` (String) - *Indexed for filtering*
    * `topic` (String)
    * `content` (Text)
    * `createdAt` (Timestamp)

*Dexie.js Initialization Example:*
`db.version(1).stores({ notes: '++id, date, subject' });`

### 3.3 User Interface (UI) Components
* **Header:** App title and maybe a simple motivational quote.
* **Input Section (Add Note Form):**
    * Date Picker (`<input type="date">`). Default value should be today's date.
    * Subject Dropdown (`<select>`) with an "Other" option that triggers a text input for custom subjects.
    * Topic Input (`<input type="text">`).
    * Note Area (`<textarea>`).
    * Save Button.
* **Filter/Search Section:**
    * Filter by Date (Date picker).
    * Filter by Subject (Dropdown).
    * Reset Filters Button.
* **Display Section (Notes Grid/List):**
    * Cards displaying: Subject (as a badge), Date, Topic, and a preview of the content.
    * "Read More", "Edit", and "Delete" buttons on each card.

### 3.4 Functional Logic & App Flow
1.  **On Load:** Initialize Dexie.js database. Fetch and display all notes for the *current day* by default.
2.  **Save Action:** Validate inputs (ensure date, subject, and content are not empty). Insert data into Dexie.js `notes` table. Clear the form. Refresh the display section. Provide a success notification (Tailwind styled toast/alert).
3.  **Delete Action:** Prompt a confirmation dialog ("Are you sure you want to delete this note?"). If confirmed, remove from Dexie.js by `id` and refresh the display.
4.  **Edit Action:** Load the selected note's data back into the Input Section form. Change the "Save" button to "Update". Once updated, modify the record in Dexie.js and refresh the display.
5.  **Filter Action:** Query Dexie.js using `.where('date').equals(selectedDate)` or `.where('subject').equals(selectedSubject)`.

### 3.5 System Constraints
* Ensure all scripts are loaded properly (Tailwind CDN, Dexie CDN, custom JS).
* Use standard browser confirmation dialogs or custom Tailwind modals for delete actions to prevent accidental data loss.