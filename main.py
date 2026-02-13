"""
FastAPI AI Model Server
=======================
Serves ML models via REST API. Zero licensing costs.
- FastAPI (MIT License)
- scikit-learn (BSD License)  
- uvicorn (BSD License)

This example trains a bicycle demand prediction model on startup
and exposes prediction + model info endpoints.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import numpy as np
import joblib
import os
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.preprocessing import PolynomialFeatures, StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.model_selection import cross_val_score
from datetime import datetime

# ──────────────────────────────────────────────
# App Setup
# ──────────────────────────────────────────────
app = FastAPI(
    title="AI Model Server",
    description="Free & Open Source ML model serving with FastAPI",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, restrict this
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ──────────────────────────────────────────────
# Schemas
# ──────────────────────────────────────────────
class BikePredictionRequest(BaseModel):
    """Input features for bicycle demand prediction."""
    temperature: float = Field(..., ge=-20, le=50, description="Temperature in Celsius")
    humidity: float = Field(..., ge=0, le=100, description="Humidity percentage")
    wind_speed: float = Field(..., ge=0, le=80, description="Wind speed in km/h")
    hour: int = Field(..., ge=0, le=23, description="Hour of day (0-23)")
    is_weekend: bool = Field(False, description="Whether it's a weekend")
    is_holiday: bool = Field(False, description="Whether it's a holiday")
    season: int = Field(..., ge=1, le=4, description="Season: 1=Spring, 2=Summer, 3=Fall, 4=Winter")

class PredictionResponse(BaseModel):
    predicted_demand: float
    confidence_lower: float
    confidence_upper: float
    model_version: str
    inference_time_ms: float

class ModelInfoResponse(BaseModel):
    model_name: str
    model_type: str
    features: list[str]
    training_samples: int
    cv_score_r2: float
    cv_score_rmse: float
    last_trained: str
    license: str

class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    uptime_seconds: float

class BatchPredictionRequest(BaseModel):
    """Multiple predictions in one call."""
    predictions: list[BikePredictionRequest]

class BatchPredictionResponse(BaseModel):
    results: list[PredictionResponse]
    total_inference_time_ms: float

# ──────────────────────────────────────────────
# Model Training (on startup)
# ──────────────────────────────────────────────
MODEL = None
MODEL_INFO = {}
START_TIME = datetime.now()

def generate_synthetic_bike_data(n_samples: int = 5000):
    """Generate realistic synthetic bicycle demand data."""
    rng = np.random.RandomState(42)
    
    temperature = rng.uniform(-5, 40, n_samples)
    humidity = rng.uniform(10, 100, n_samples)
    wind_speed = rng.uniform(0, 60, n_samples)
    hour = rng.randint(0, 24, n_samples)
    is_weekend = rng.binomial(1, 2/7, n_samples)
    is_holiday = rng.binomial(1, 0.05, n_samples)
    season = rng.randint(1, 5, n_samples)
    
    # Realistic demand formula with non-linear relationships
    demand = (
        200
        + 8 * temperature
        - 0.15 * temperature**2  # Too hot reduces demand
        - 1.5 * humidity
        + 0.5 * wind_speed
        - 0.02 * wind_speed**2  # High wind reduces demand
        + 30 * np.sin(np.pi * hour / 12)  # Peak at noon
        + 50 * is_weekend
        - 30 * is_holiday
        + 20 * np.where(season == 2, 1, 0)  # Summer boost
        - 40 * np.where(season == 4, 1, 0)  # Winter penalty
        + rng.normal(0, 25, n_samples)  # Noise
    )
    demand = np.maximum(demand, 0)  # No negative demand
    
    X = np.column_stack([temperature, humidity, wind_speed, hour, is_weekend, is_holiday, season])
    return X, demand

def train_model():
    """Train the bicycle demand model."""
    global MODEL, MODEL_INFO
    
    X, y = generate_synthetic_bike_data(5000)
    
    pipeline = Pipeline([
        ('scaler', StandardScaler()),
        ('poly', PolynomialFeatures(degree=2, interaction_only=True, include_bias=False)),
        ('regressor', GradientBoostingRegressor(
            n_estimators=200,
            max_depth=5,
            learning_rate=0.1,
            random_state=42,
            subsample=0.8,
        ))
    ])
    
    # Cross-validation
    cv_r2 = cross_val_score(pipeline, X, y, cv=5, scoring='r2')
    cv_rmse = cross_val_score(pipeline, X, y, cv=5, scoring='neg_root_mean_squared_error')
    
    # Final training on all data
    pipeline.fit(X, y)
    
    MODEL = pipeline
    MODEL_INFO = {
        "model_name": "BikeDemandPredictor",
        "model_type": "GradientBoosting + PolynomialFeatures(degree=2)",
        "features": ["temperature", "humidity", "wind_speed", "hour", "is_weekend", "is_holiday", "season"],
        "training_samples": len(X),
        "cv_score_r2": round(float(np.mean(cv_r2)), 4),
        "cv_score_rmse": round(float(-np.mean(cv_rmse)), 2),
        "last_trained": datetime.now().isoformat(),
        "license": "All components BSD/MIT - Zero cost",
    }
    
    # Save model artifact
    os.makedirs("models", exist_ok=True)
    joblib.dump(pipeline, "models/bike_demand_model.joblib")
    
    print(f"✅ Model trained | R²={MODEL_INFO['cv_score_r2']} | RMSE={MODEL_INFO['cv_score_rmse']}")

@app.on_event("startup")
async def startup():
    train_model()

# ──────────────────────────────────────────────
# Endpoints
# ──────────────────────────────────────────────
@app.get("/health", response_model=HealthResponse)
async def health_check():
    return HealthResponse(
        status="healthy",
        model_loaded=MODEL is not None,
        uptime_seconds=(datetime.now() - START_TIME).total_seconds(),
    )

@app.get("/model/info", response_model=ModelInfoResponse)
async def model_info():
    if not MODEL_INFO:
        raise HTTPException(status_code=503, detail="Model not loaded")
    return ModelInfoResponse(**MODEL_INFO)

@app.post("/predict", response_model=PredictionResponse)
async def predict(request: BikePredictionRequest):
    if MODEL is None:
        raise HTTPException(status_code=503, detail="Model not loaded")
    
    start = datetime.now()
    
    features = np.array([[
        request.temperature,
        request.humidity,
        request.wind_speed,
        request.hour,
        int(request.is_weekend),
        int(request.is_holiday),
        request.season,
    ]])
    
    prediction = float(MODEL.predict(features)[0])
    
    # Estimate confidence interval using individual tree predictions
    gb = MODEL.named_steps['regressor']
    scaler = MODEL.named_steps['scaler']
    poly = MODEL.named_steps['poly']
    
    X_transformed = poly.transform(scaler.transform(features))
    tree_predictions = np.array([
        tree[0].predict(X_transformed)[0] 
        for tree in gb.estimators_
    ])
    std = float(np.std(tree_predictions)) * 2  # ~95% CI approximation
    
    inference_ms = (datetime.now() - start).total_seconds() * 1000
    
    return PredictionResponse(
        predicted_demand=round(max(prediction, 0), 1),
        confidence_lower=round(max(prediction - std, 0), 1),
        confidence_upper=round(prediction + std, 1),
        model_version="1.0.0",
        inference_time_ms=round(inference_ms, 2),
    )

@app.post("/predict/batch", response_model=BatchPredictionResponse)
async def predict_batch(request: BatchPredictionRequest):
    start = datetime.now()
    results = []
    for item in request.predictions:
        result = await predict(item)
        results.append(result)
    
    total_ms = (datetime.now() - start).total_seconds() * 1000
    return BatchPredictionResponse(results=results, total_inference_time_ms=round(total_ms, 2))

@app.post("/model/retrain")
async def retrain_model():
    """Re-train the model (could be triggered by CI/CD or scheduled)."""
    train_model()
    return {"status": "retrained", "info": MODEL_INFO}

# ──────────────────────────────────────────────
# Entry point
# ──────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
