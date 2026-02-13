# 🚲 Full-Stack AI Application — Zero Licensing Cost

> **.NET 10 + FastAPI + React** — Predicción de demanda de bicicletas con Machine Learning

## 🏗️ Arquitectura

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Frontend   │────▶│   .NET 10 API    │────▶│  FastAPI + ML   │
│   React      │     │   (BFF Layer)    │     │  scikit-learn   │
│   Recharts   │◀────│  Business Logic  │◀────│  Model Serving  │
└─────────────┘     └──────────────────┘     └─────────────────┘
    :3000               :5000                     :8000
```

## 💰 Desglose de Costos de Licencias

| Componente | Licencia | Costo |
|---|---|---|
| .NET 10 SDK + Runtime | MIT | **$0** |
| ASP.NET Core | MIT | **$0** |
| Python 3.13 | PSF | **$0** |
| FastAPI | MIT | **$0** |
| scikit-learn | BSD | **$0** |
| React | MIT | **$0** |
| PostgreSQL | PostgreSQL License | **$0** |
| Docker Engine | Apache 2.0 | **$0** |
| Ubuntu Server | Free | **$0** |
| VS Code | MIT | **$0** |
| GitHub (repos privados) | Free tier | **$0** |
| Let's Encrypt SSL | Free | **$0** |
| **TOTAL LICENCIAS** | | **$0** |

### Costos de infraestructura en producción (NO son licencias)

| Servicio | Opción económica | Opción gratuita |
|---|---|---|
| Servidor | VPS ~$5-20/mes (Hetzner, DigitalOcean) | Railway/Render free tier |
| GPU (modelos grandes) | ~$30-100/mes | CPU-only con modelos pequeños |
| Dominio | ~$12/año | Subdominios gratuitos |
| CI/CD | GitHub Actions gratis (2000 min/mes) | ✅ |
| Monitoring | Grafana self-hosted | ✅ |

**Mínimo viable en producción: ~$5/mes** (VPS básico sin GPU)

## 🚀 Inicio Rápido

### Prerrequisitos (todos gratuitos)
- .NET 10 SDK
- Python 3.11+
- Node.js 22+
- Docker (opcional, para despliegue)

### 1. FastAPI AI Service
```bash
cd backend-ai
python -m venv venv
source venv/bin/activate  # Linux/Mac
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
→ Swagger: http://localhost:8000/docs

### 2. .NET 10 API
```bash
cd backend-dotnet
dotnet run
```
→ Swagger: http://localhost:5000/swagger

### 3. Frontend (React)
```bash
cd frontend
npm install
npm run dev
```
→ Dashboard: http://localhost:3000

### Con Docker Compose (todo junto)
```bash
docker compose up --build
```

## 📡 API Endpoints

### FastAPI (ML Service - :8000)
| Method | Endpoint | Descripción |
|---|---|---|
| GET | `/health` | Health check |
| GET | `/model/info` | Información del modelo |
| POST | `/predict` | Predicción individual |
| POST | `/predict/batch` | Predicciones en lote |
| POST | `/model/retrain` | Re-entrenar modelo |

### .NET 10 API (BFF - :5000)
| Method | Endpoint | Descripción |
|---|---|---|
| GET | `/api/health` | Health combinado |
| GET | `/api/model/info` | Info del modelo |
| POST | `/api/predict` | Predicción |
| POST | `/api/predict/batch` | Batch predictions |
| POST | `/api/analyze/scenario` | Análisis 24h |
| POST | `/api/analyze/sensitivity` | Análisis de sensibilidad |

## 🧠 Modelo ML

- **Algoritmo**: Gradient Boosting + Polynomial Features (degree=2)
- **Features**: temperatura, humedad, viento, hora, fin de semana, festivo, estación
- **Métricas**: R² = 0.93+, RMSE ≈ 22
- **Entrenamiento**: On-startup con datos sintéticos (reemplazar con datos reales)

## 📦 Estructura del Proyecto

```
fullstack-ai/
├── backend-ai/              # 🐍 FastAPI ML Service
│   ├── main.py              # API + modelo
│   ├── requirements.txt
│   └── Dockerfile
├── backend-dotnet/          # 🔵 .NET 10 BFF API
│   ├── Program.cs           # Minimal API
│   ├── AIDashboard.Api.csproj
│   ├── appsettings.json
│   └── Dockerfile
├── frontend/                # 🎨 React Dashboard
│   └── (Vite + React app)
├── docker-compose.yml       # 🐳 Orchestration
└── README.md
```

## 🔄 Para Producción

1. **Reemplazar datos sintéticos** con dataset real de Kaggle o datos propios
2. **Agregar autenticación** (JWT con ASP.NET Identity — gratuito)
3. **Agregar PostgreSQL** para persistir predicciones y usuarios
4. **Configurar HTTPS** con Let's Encrypt (gratuito)
5. **Deploy** con Docker en cualquier VPS ($5/mes)
6. **Monitoreo** con Grafana + Prometheus (self-hosted, gratuito)

## Alternativas Gratuitas de Hosting

| Proveedor | Free Tier | Limitaciones |
|---|---|---|
| Railway | 500 hrs/mes | Sleep después de inactividad |
| Render | Web services | Sleep después de 15 min |
| Fly.io | 3 VMs compartidas | 256MB RAM |
| Oracle Cloud | 2 VMs ARM always-free | Solo Oracle Cloud |
| GitHub Pages | Estáticos ilimitados | Solo frontend |

---

**Conclusión**: En 2026, es posible construir y desplegar una aplicación completa de AI en producción con **$0 en licencias de software**. Los únicos costos son de infraestructura (servidores), que pueden ser tan bajos como $5/mes o incluso gratuitos con free tiers.
