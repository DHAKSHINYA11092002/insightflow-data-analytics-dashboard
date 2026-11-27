
from __future__ import annotations

from io import BytesIO
from typing import Any
import math

import numpy as np
import pandas as pd
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

app = FastAPI(
    title="InsightFlow API",
    description="CSV profiling and exploratory data analysis API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MAX_FILE_BYTES = 10 * 1024 * 1024
MAX_ROWS = 100_000
MAX_COLUMNS = 100


def json_safe(value: Any) -> Any:
    if value is None:
        return None
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating, float)):
        return None if not math.isfinite(float(value)) else round(float(value), 4)
    if isinstance(value, (np.bool_, bool)):
        return bool(value)
    if pd.isna(value):
        return None
    return value.item() if hasattr(value, "item") else value


async def read_csv_upload(file: UploadFile) -> pd.DataFrame:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a .csv file.")
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds the 10 MB limit.")
    try:
        df = pd.read_csv(BytesIO(content))
    except UnicodeDecodeError:
        try:
            df = pd.read_csv(BytesIO(content), encoding="latin-1")
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Could not read CSV: {exc}")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read CSV: {exc}")

    if df.empty:
        raise HTTPException(status_code=400, detail="The CSV has no data rows.")
    if len(df) > MAX_ROWS or len(df.columns) > MAX_COLUMNS:
        raise HTTPException(
            status_code=413,
            detail=f"Dataset limit is {MAX_ROWS:,} rows and {MAX_COLUMNS} columns.",
        )
    if df.columns.duplicated().any():
        df.columns = [f"{c}_{i}" if list(df.columns).count(c) > 1 else c
                      for i, c in enumerate(df.columns)]
    return df


def profile_dataframe(df: pd.DataFrame, filename: str) -> dict[str, Any]:
    numeric_cols = df.select_dtypes(include=np.number).columns.tolist()
    categorical_cols = [c for c in df.columns if c not in numeric_cols]
    missing_total = int(df.isna().sum().sum())
    duplicate_rows = int(df.duplicated().sum())

    columns = []
    for col in df.columns:
        series = df[col]
        item = {
            "name": str(col),
            "dtype": str(series.dtype),
            "missing": int(series.isna().sum()),
            "missing_percent": round(float(series.isna().mean() * 100), 2),
            "unique": int(series.nunique(dropna=True)),
            "sample_values": [json_safe(x) for x in series.dropna().head(4).tolist()],
        }
        if col in numeric_cols:
            desc = series.describe()
            item["statistics"] = {k: json_safe(v) for k, v in desc.items()}
            item["median"] = json_safe(series.median())
            item["skewness"] = json_safe(series.skew()) if series.notna().sum() > 2 else None
        else:
            counts = series.astype("string").fillna("(Missing)").value_counts().head(8)
            item["top_values"] = [
                {"label": str(k), "count": int(v)} for k, v in counts.items()
            ]
        columns.append(item)

    distributions = {}
    for col in numeric_cols[:8]:
        values = pd.to_numeric(df[col], errors="coerce").dropna()
        if not values.empty:
            counts, edges = np.histogram(values, bins=min(12, max(5, int(np.sqrt(len(values))))))
            distributions[col] = [
                {"range": f"{edges[i]:.2f}–{edges[i+1]:.2f}", "count": int(counts[i])}
                for i in range(len(counts))
            ]

    categorical_charts = {}
    for col in categorical_cols[:8]:
        counts = df[col].astype("string").fillna("(Missing)").value_counts().head(10)
        categorical_charts[col] = [
            {"label": str(k), "count": int(v)} for k, v in counts.items()
        ]

    corr = {}
    if len(numeric_cols) >= 2:
        matrix = df[numeric_cols].corr(numeric_only=True).round(3).replace(
            {np.nan: None}
        )
        corr = {
            "columns": numeric_cols,
            "rows": [[json_safe(v) for v in row] for row in matrix.values.tolist()],
        }

    observations = []
    if missing_total:
        observations.append({
            "type": "warning",
            "title": "Missing values detected",
            "detail": f"{missing_total:,} cells ({missing_total / (len(df) * len(df.columns)) * 100:.1f}% of the dataset) are missing. Review the affected columns before modelling."
        })
    else:
        observations.append({
            "type": "success",
            "title": "No missing cells",
            "detail": "Every cell in this dataset has a recorded value."
        })
    if duplicate_rows:
        observations.append({
            "type": "warning",
            "title": "Duplicate rows found",
            "detail": f"{duplicate_rows:,} fully duplicated rows were detected. Check whether they are genuine repeated records before removing them."
        })
    else:
        observations.append({
            "type": "success",
            "title": "No fully duplicated rows",
            "detail": "No exact duplicate rows were detected."
        })
    for col in numeric_cols:
        skew = df[col].skew()
        if pd.notna(skew) and abs(skew) >= 1:
            direction = "right" if skew > 0 else "left"
            observations.append({
                "type": "info",
                "title": f"Potentially skewed: {col}",
                "detail": f"The distribution is strongly {direction}-skewed (skewness {skew:.2f}). Consider robust summaries or a transformation if appropriate."
            })
    if len(numeric_cols) >= 2:
        c = df[numeric_cols].corr(numeric_only=True).abs()
        pairs = []
        for i, a in enumerate(numeric_cols):
            for b in numeric_cols[i+1:]:
                value = c.loc[a, b]
                if pd.notna(value) and value >= 0.8:
                    pairs.append((a, b, float(value)))
        for a, b, value in pairs[:5]:
            observations.append({
                "type": "info",
                "title": "Strong numeric correlation",
                "detail": f"{a} and {b} have an absolute correlation of {value:.2f}. Correlation does not imply causation."
            })

    preview = [
        {str(k): json_safe(v) for k, v in row.items()}
        for row in df.head(8).to_dict(orient="records")
    ]

    return {
        "filename": filename,
        "overview": {
            "rows": int(df.shape[0]),
            "columns": int(df.shape[1]),
            "numeric_columns": len(numeric_cols),
            "categorical_columns": len(categorical_cols),
            "missing_cells": missing_total,
            "duplicate_rows": duplicate_rows,
            "memory_kb": round(float(df.memory_usage(deep=True).sum() / 1024), 1),
        },
        "columns": columns,
        "numeric_columns": numeric_cols,
        "categorical_columns": categorical_cols,
        "numeric_distributions": distributions,
        "categorical_distributions": categorical_charts,
        "correlation": corr,
        "observations": observations,
        "preview": preview,
    }


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "InsightFlow API", "version": "1.0.0"}


@app.post("/api/analyze")
async def analyze(file: UploadFile = File(...)):
    df = await read_csv_upload(file)
    return profile_dataframe(df, file.filename or "dataset.csv")


@app.post("/api/clean")
async def clean_csv(
    file: UploadFile = File(...),
    drop_duplicates: bool = Form(False),
    fill_numeric: bool = Form(False),
    fill_categorical: bool = Form(False),
):
    df = await read_csv_upload(file)
    if drop_duplicates:
        df = df.drop_duplicates()
    if fill_numeric:
        for col in df.select_dtypes(include=np.number).columns:
            if df[col].isna().any():
                df[col] = df[col].fillna(df[col].median())
    if fill_categorical:
        for col in df.select_dtypes(exclude=np.number).columns:
            if df[col].isna().any():
                mode = df[col].mode(dropna=True)
                replacement = mode.iloc[0] if not mode.empty else "Unknown"
                df[col] = df[col].fillna(replacement)
    output = BytesIO()
    df.to_csv(output, index=False)
    output.seek(0)
    return StreamingResponse(
        output,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="insightflow_cleaned.csv"'},
    )
