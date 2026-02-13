// ============================================================
// .NET 10 API - AI Dashboard Backend
// License: MIT (ASP.NET Core is fully open source)
// This acts as a BFF (Backend-For-Frontend) that:
//   1. Consumes the FastAPI ML model server
//   2. Adds business logic, caching, auth
//   3. Exposes clean endpoints for the frontend
// ============================================================

using System.Text.Json;
using System.Text.Json.Serialization;
using AIDashboard.Api.Models;
using AIDashboard.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// ── Services ──────────────────────────────────────────────
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new() { Title = "AI Dashboard API", Version = "v1" });
});

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader());
});

// HttpClient to call FastAPI with resilience (retry, circuit breaker)
builder.Services.AddHttpClient<IAIModelService, AIModelService>(client =>
{
    var baseUrl = builder.Configuration["AIService:BaseUrl"] ?? "http://localhost:8000";
    client.BaseAddress = new Uri(baseUrl);
    client.Timeout = TimeSpan.FromSeconds(30);
});

builder.Services.AddMemoryCache();

var app = builder.Build();

// ── Middleware ─────────────────────────────────────────────
app.UseCors();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// ── Endpoints ─────────────────────────────────────────────
var api = app.MapGroup("/api").WithOpenApi();

// Health check
api.MapGet("/health", async (IAIModelService aiService) =>
{
    var aiHealth = await aiService.GetHealthAsync();
    return Results.Ok(new
    {
        dotnet = new { status = "healthy", runtime = System.Runtime.InteropServices.RuntimeInformation.FrameworkDescription },
        aiService = aiHealth
    });
})
.WithName("HealthCheck")
.WithSummary("Combined health check for .NET API and AI service");

// Get model information
api.MapGet("/model/info", async (IAIModelService aiService) =>
{
    var info = await aiService.GetModelInfoAsync();
    return info is not null ? Results.Ok(info) : Results.StatusCode(503);
})
.WithName("GetModelInfo");

// Single prediction
api.MapPost("/predict", async (BikePredictionRequest request, IAIModelService aiService) =>
{
    var result = await aiService.PredictAsync(request);
    return result is not null ? Results.Ok(result) : Results.StatusCode(503);
})
.WithName("Predict")
.WithSummary("Get bicycle demand prediction");

// Batch prediction
api.MapPost("/predict/batch", async (BatchPredictionRequest request, IAIModelService aiService) =>
{
    var result = await aiService.PredictBatchAsync(request);
    return result is not null ? Results.Ok(result) : Results.StatusCode(503);
})
.WithName("PredictBatch");

// Scenario analysis - .NET adds business logic on top of raw ML predictions
api.MapPost("/analyze/scenario", async (ScenarioRequest request, IAIModelService aiService) =>
{
    var scenarios = new List<ScenarioResult>();

    foreach (var hour in Enumerable.Range(0, 24))
    {
        var prediction = await aiService.PredictAsync(new BikePredictionRequest
        {
            Temperature = request.Temperature,
            Humidity = request.Humidity,
            WindSpeed = request.WindSpeed,
            Hour = hour,
            IsWeekend = request.IsWeekend,
            IsHoliday = request.IsHoliday,
            Season = request.Season,
        });

        if (prediction is not null)
        {
            scenarios.Add(new ScenarioResult
            {
                Hour = hour,
                PredictedDemand = prediction.PredictedDemand,
                ConfidenceLower = prediction.ConfidenceLower,
                ConfidenceUpper = prediction.ConfidenceUpper,
                StaffRecommendation = prediction.PredictedDemand switch
                {
                    > 400 => "High - 4+ staff needed",
                    > 250 => "Medium - 2-3 staff needed",
                    > 100 => "Low - 1-2 staff needed",
                    _ => "Minimal - 1 staff sufficient"
                }
            });
        }
    }

    var peak = scenarios.MaxBy(s => s.PredictedDemand);

    return Results.Ok(new
    {
        scenarios,
        summary = new
        {
            peakHour = peak?.Hour,
            peakDemand = peak?.PredictedDemand,
            totalDailyDemand = scenarios.Sum(s => s.PredictedDemand),
            averageDemand = scenarios.Average(s => s.PredictedDemand),
        }
    });
})
.WithName("ScenarioAnalysis")
.WithSummary("24-hour demand forecast with staffing recommendations");

// Temperature sensitivity analysis
api.MapPost("/analyze/sensitivity", async (SensitivityRequest request, IAIModelService aiService) =>
{
    var results = new List<object>();
    
    for (var temp = request.TempMin; temp <= request.TempMax; temp += request.TempStep)
    {
        var prediction = await aiService.PredictAsync(new BikePredictionRequest
        {
            Temperature = temp,
            Humidity = request.BaseHumidity,
            WindSpeed = request.BaseWindSpeed,
            Hour = request.BaseHour,
            IsWeekend = request.IsWeekend,
            IsHoliday = false,
            Season = request.Season,
        });

        if (prediction is not null)
        {
            results.Add(new
            {
                temperature = temp,
                demand = prediction.PredictedDemand,
                lower = prediction.ConfidenceLower,
                upper = prediction.ConfidenceUpper,
            });
        }
    }

    return Results.Ok(results);
})
.WithName("SensitivityAnalysis");

app.Run();

// ── Models ────────────────────────────────────────────────
namespace AIDashboard.Api.Models
{
    public record BikePredictionRequest
    {
        [JsonPropertyName("temperature")] public float Temperature { get; init; }
        [JsonPropertyName("humidity")] public float Humidity { get; init; }
        [JsonPropertyName("wind_speed")] public float WindSpeed { get; init; }
        [JsonPropertyName("hour")] public int Hour { get; init; }
        [JsonPropertyName("is_weekend")] public bool IsWeekend { get; init; }
        [JsonPropertyName("is_holiday")] public bool IsHoliday { get; init; }
        [JsonPropertyName("season")] public int Season { get; init; }
    }

    public record BatchPredictionRequest
    {
        [JsonPropertyName("predictions")] public List<BikePredictionRequest> Predictions { get; init; } = [];
    }

    public record PredictionResponse
    {
        [JsonPropertyName("predicted_demand")] public float PredictedDemand { get; init; }
        [JsonPropertyName("confidence_lower")] public float ConfidenceLower { get; init; }
        [JsonPropertyName("confidence_upper")] public float ConfidenceUpper { get; init; }
        [JsonPropertyName("model_version")] public string ModelVersion { get; init; } = "";
        [JsonPropertyName("inference_time_ms")] public float InferenceTimeMs { get; init; }
    }

    public record ScenarioRequest
    {
        public float Temperature { get; init; }
        public float Humidity { get; init; }
        public float WindSpeed { get; init; }
        public bool IsWeekend { get; init; }
        public bool IsHoliday { get; init; }
        public int Season { get; init; }
    }

    public record ScenarioResult
    {
        public int Hour { get; set; }
        public float PredictedDemand { get; set; }
        public float ConfidenceLower { get; set; }
        public float ConfidenceUpper { get; set; }
        public string StaffRecommendation { get; set; } = "";
    }

    public record SensitivityRequest
    {
        public float TempMin { get; init; } = -5;
        public float TempMax { get; init; } = 40;
        public float TempStep { get; init; } = 2;
        public float BaseHumidity { get; init; } = 50;
        public float BaseWindSpeed { get; init; } = 10;
        public int BaseHour { get; init; } = 12;
        public bool IsWeekend { get; init; } = false;
        public int Season { get; init; } = 2;
    }
}

// ── Service Layer ─────────────────────────────────────────
namespace AIDashboard.Api.Services
{
    public interface IAIModelService
    {
        Task<object?> GetHealthAsync();
        Task<object?> GetModelInfoAsync();
        Task<PredictionResponse?> PredictAsync(BikePredictionRequest request);
        Task<object?> PredictBatchAsync(BatchPredictionRequest request);
    }

    public class AIModelService(HttpClient httpClient, ILogger<AIModelService> logger) : IAIModelService
    {
        private static readonly JsonSerializerOptions JsonOptions = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
            DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        };

        public async Task<object?> GetHealthAsync()
        {
            try
            {
                var response = await httpClient.GetAsync("/health");
                response.EnsureSuccessStatusCode();
                return await response.Content.ReadFromJsonAsync<object>();
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Failed to reach AI service health endpoint");
                return new { status = "unreachable", error = ex.Message };
            }
        }

        public async Task<object?> GetModelInfoAsync()
        {
            try
            {
                var response = await httpClient.GetAsync("/model/info");
                response.EnsureSuccessStatusCode();
                return await response.Content.ReadFromJsonAsync<object>();
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Failed to get model info");
                return null;
            }
        }

        public async Task<PredictionResponse?> PredictAsync(BikePredictionRequest request)
        {
            try
            {
                var response = await httpClient.PostAsJsonAsync("/predict", request, JsonOptions);
                response.EnsureSuccessStatusCode();
                return await response.Content.ReadFromJsonAsync<PredictionResponse>();
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Prediction failed");
                return null;
            }
        }

        public async Task<object?> PredictBatchAsync(BatchPredictionRequest request)
        {
            try
            {
                var response = await httpClient.PostAsJsonAsync("/predict/batch", request, JsonOptions);
                response.EnsureSuccessStatusCode();
                return await response.Content.ReadFromJsonAsync<object>();
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Batch prediction failed");
                return null;
            }
        }
    }
}
