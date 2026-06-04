# Roundmates MERN Project - Backend

This is the backend repository for roundmates, built using the MERN stack (Node.js, Express).

## Prerequisites

Before running the project, ensure you have the following installed:
- [Node.js](https://nodejs.org/) (v14+ recommended)
- [npm](https://www.npmjs.com/) (comes with Node.js)

## Getting Started

Follow these steps to set up and run the backend locally:

### 1. Clone the Repository
If you haven't already, clone this repository to your local machine:
```bash
git clone <repository-url>
cd <backend-folder-name>
```

### 2. Install Dependencies
Run the following command to install all necessary packages specified in `package.json` (such as Express and Nodemon):
```bash
npm install
```

### 3. Run the Development Server
To start the backend server with auto-reload enabled (via Nodemon), run:
```bash
npm run dev
```
The server should now be running, typically at `http://localhost:3000` (or the port specified in `index.js`).

### 4. Production Start
If you want to start the server normally without auto-reload:
```bash
npm start
```

## Project Structure
- `index.js` - The main entry point of our Express application.
- `package.json` - Contains project metadata, dependencies, and scripts.
- `.gitignore` - Specifies intentionally untracked files that Git should ignore (e.g., `node_modules`).

to run db use docker:

run -d --name mongo -p 27017:27017 -v mongo-data:/data/db mongo:7