
# InsightFlow — Interactive Data Analytics Dashboard

InsightFlow is a full-stack, browser-based exploratory data analysis (EDA) application. Upload a CSV file and receive an automatic data-quality report, descriptive statistics, categorical distributions, numeric histograms, correlations, and plain-language observations.

> **Project scope:** This version uses transparent, rule-based analytical observations. It does not call an external LLM or claim generative-AI analysis. The project is suitable as a portfolio foundation; review the code, run the tests, and add your own improvements before presenting it as your independent work.

## Features

- CSV upload with file-size and row/column safeguards
- Dataset overview: rows, columns, duplicate rows, and missing cells
- Column-level data types, missing counts, unique counts, and descriptive statistics
- Numeric summaries: mean, median, standard deviation, minimum, quartiles, and maximum
- Categorical frequency tables
- Numeric histograms and correlation matrix
- Rule-based observations for missing data, duplicates, skew, and high correlations
- Download a cleaned CSV (optional missing-value handling and duplicate removal)
- Responsive React dashboard with Recharts visualisations
- FastAPI backend with automatic OpenAPI docs

## Architecture

```text
Browser (React + Vite)
       |
       | multipart/form-data CSV upload
       v
FastAPI REST API
       |
       v
Pandas / NumPy analysis
       |
       +--> Dataset profile JSON
       +--> Chart-ready distributions
       +--> Rule-based observations
       +--> Cleaned CSV download
```

## Requirements

- Python 3.10+
- Node.js 18+
- npm

## Run locally (Windows PowerShell)

### 1. Start the backend

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload
```

Backend: `http://127.0.0.1:8000`  
API documentation: `http://127.0.0.1:8000/docs`

If PowerShell blocks activation, run this once in the current terminal:
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

### 2. Start the frontend (new terminal)

```powershell
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

### 3. Try the sample dataset

Upload `sample_data/sales_sample.csv` from the project folder.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/analyze` | Analyze an uploaded CSV |
| POST | `/api/clean` | Return a cleaned CSV based on selected options |

## GitHub publishing

Create an empty GitHub repository named `insightflow-data-analytics-dashboard`, then run these commands from the project root:

```bash
git init
git add .
git commit -m "Build InsightFlow data analytics dashboard"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/insightflow-data-analytics-dashboard.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your GitHub username. Do not commit virtual environments, `.env` files, private datasets, or sensitive data.

## Suggested portfolio description

**InsightFlow — Interactive Data Analytics Dashboard**

- **Challenge:** Make exploratory data analysis easier by allowing users to inspect an unfamiliar dataset without manually writing repetitive profiling code.
- **Approach:** Built a React interface and FastAPI backend using Pandas and NumPy to profile uploaded CSV files, identify missing values and duplicates, calculate descriptive statistics, and generate chart-ready distributions and correlations.
- **Impact:** Provides a single workflow for dataset inspection, data-quality assessment, visual exploration, and CSV cleaning. (Describe this as a functional portfolio application; do not claim measured business impact unless you evaluate it.)

## Important limitations

- CSV files only; Excel and database connectors are not included.
- Analysis runs in memory; this is intended for small/medium portfolio datasets, not production-scale data.
- The app does not persist uploaded datasets.
- Rule-based observations are descriptive, not causal explanations or predictive AI.
- Validate findings and cleaning decisions before using results in a real business process.
