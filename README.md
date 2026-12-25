# FinTrack

![TypeScript](https://img.shields.io/badge/TypeScript-Frontend-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-Vite-61DAFB?logo=react&logoColor=black)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?logo=fastapi&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

> A personal finance management application for tracking income, expenses, budgets, and recurring transactions in one place.

## Features

-   **User accounts** --- Sign up and log in to access an individual
    account.
-   **Dashboard** --- View a summary of your financial activity.
-   **Transactions** --- Record and manage income and expenses.
-   **Categories** --- Organize transactions by category.
-   **Budgets** --- Set and monitor spending limits.
-   **Recurring transactions** --- Track transactions that repeat.
-   **Analytics** --- Review income and expense trends.
-   **CSV support** --- Import or work with transaction data through the
    application's CSV functionality.
-   **Settings** --- Manage application preferences.

## Tech Stack

### Frontend

-   React
-   TypeScript
-   Vite
-   CSS
-   React Router
-   Axios
-   Recharts
-   Lucide React

### Backend

-   Python
-   FastAPI
-   SQLAlchemy
-   Alembic
-   SQLite for local development

## Project Structure

``` text
FinTrack/
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   ├── main.py
│   │   ├── models.py
│   │   ├── schemas.py
│   │   ├── database.py
│   │   └── security.py
│   ├── migrations/
│   ├── alembic.ini
│   └── requirements.txt
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
├── .gitignore
├── LICENSE
└── README.md
```

## Getting Started

Follow these steps to run the project locally.

### Prerequisites

Install the following:

-   Python 3.10 or later
-   Node.js and npm
-   Git

### 1. Clone the repository

``` bash
git clone https://github.com/Lucky21vr/FinTrack.git
cd FinTrack
```

### 2. Set up the backend

Open a terminal in the project root:

``` bash
cd backend
```

Create and activate a virtual environment.

**Windows PowerShell:**

``` powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

**macOS / Linux:**

``` bash
python -m venv venv
source venv/bin/activate
```

Install the Python dependencies:

``` bash
pip install -r requirements.txt
```

Configure the environment variables and database settings required by
`backend/app/config.py` before starting the server. Do not commit
secrets or local environment files.

Start the FastAPI development server from the `backend` directory:

``` bash
uvicorn app.main:app --reload
```

The API is typically available at `http://127.0.0.1:8000`. If enabled by
the application, interactive API documentation is available at
`http://127.0.0.1:8000/docs`.

### 3. Set up the frontend

Open another terminal:

``` bash
cd frontend
npm install
```

Configure the frontend API base URL in the frontend's API configuration
(`src/api.ts`) so it points to your running backend.

Start the development server:

``` bash
npm run dev
```

Vite will print the local URL in the terminal (commonly
`http://localhost:5173`).

## Configuration and Security

-   Keep passwords, secret keys, database credentials, and API tokens in
    environment variables or an untracked local `.env` file.
-   Never commit `.env` files, virtual environments, local database
    files, or real personal financial data.
-   Use sample or anonymized transaction data when sharing screenshots
    or demonstrations.
-   Review the backend and frontend configuration before deploying to a
    public environment. The local development commands above are not a
    production deployment guide.

## License

This project is licensed under the MIT License. See the
[LICENSE](LICENSE) file for details.

## Author

**Vijay Raj**

GitHub: [@Lucky21vr](https://github.com/Lucky21vr)
