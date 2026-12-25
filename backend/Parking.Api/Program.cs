using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Npgsql;
using Parking.Api.Data;
using Parking.Api.Services;
using Parking.Api.Features.Accounts;
using Parking.Api.Features.Assistant;
using System.Security.Claims;
using System.Threading.RateLimiting;
var seedDaNang = args.Contains("--seed-da-nang", StringComparer.Ordinal);
var seedDemoRoles = args.Contains("--seed-demo-roles", StringComparer.Ordinal);
var builder = WebApplication.CreateBuilder(args.Where(arg => arg is not ("--seed-da-nang" or "--seed-demo-roles")).ToArray());
builder.Services.AddControllers();
builder.Services.AddProblemDetails();
builder.Services.AddSingleton<OccupancyDataset>();
builder.Services.AddScoped<ParkingForecasts>();
builder.Services.AddHostedService<ForecastObservationWorker>();
builder.Services.AddHostedService<ReservationExpiryWorker>();
builder.Services.AddSingleton<ParkingPricing>();
builder.Services.AddOpenApi();
var connectionString = builder.Configuration.GetConnectionString("ParkingDb")
    ?? throw new InvalidOperationException("Missing ParkingDb connection string.");
var demoDatabase = builder.Environment.IsDevelopment() &&
    new NpgsqlConnectionStringBuilder(connectionString).Database == DemoRoleSeeder.DatabaseName;
if (seedDemoRoles && !demoDatabase)
    throw new InvalidOperationException("Dữ liệu ba vai trò chỉ được nạp ở môi trường Development vào database parking_demo.");
if (demoDatabase)
{
    // Database diễn tập luôn dùng thông tin QR mẫu, kể cả máy có cấu hình VietQR thật.
    builder.Configuration["VietQr:BankBin"] = DemoRoleSeeder.BankBin;
    builder.Configuration["VietQr:BankName"] = "Ngân hàng kiểm thử";
    builder.Configuration["VietQr:AccountNumber"] = DemoRoleSeeder.BankAccount;
    builder.Configuration["VietQr:AccountName"] = DemoRoleSeeder.BankAccountName;
}
builder.Services.AddDbContext<ParkingDbContext>(options =>
    options.UseNpgsql(connectionString));
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.ForwardLimit = 1;
});
var keyRingPath = builder.Configuration["DataProtection:KeyDirectory"];
var keyDir = string.IsNullOrWhiteSpace(keyRingPath)
    ? Path.Combine(builder.Environment.ContentRootPath, "App_Data", "DataProtection-Keys")
    : Path.GetFullPath(keyRingPath, builder.Environment.ContentRootPath);
Directory.CreateDirectory(keyDir);
builder.Services.AddDataProtection()
    .SetApplicationName("SmartParking")
    .PersistKeysToFileSystem(new DirectoryInfo(keyDir));
var configuredOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>();
var frontendOrigins = configuredOrigins is { Length: > 0 }
    ? configuredOrigins
    : builder.Environment.IsDevelopment()
        ? new[] { "http://localhost:5173", "http://localhost:5174" }
        : Array.Empty<string>();
builder.Services.AddCors(options => options.AddPolicy("ReactDev", policy =>
    policy.WithOrigins(frontendOrigins).AllowAnyHeader().AllowAnyMethod()));

builder.Services.AddParkingAccounts();
builder.Services.AddHttpClient<GeminiIntentClient>(client =>
{
    client.BaseAddress = new Uri("https://generativelanguage.googleapis.com/");
    client.Timeout = TimeSpan.FromSeconds(20);
});
builder.Services.AddRateLimiter(options => options.AddPolicy("Assistant", context =>
    RateLimitPartition.GetSlidingWindowLimiter(
        context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anonymous",
        _ => new SlidingWindowRateLimiterOptions
        {
            PermitLimit = 10, Window = TimeSpan.FromMinutes(1), SegmentsPerWindow = 2
        })));
var app = builder.Build();
var demoWebRoot = app.Configuration["Demo:WebRoot"];
if (seedDaNang && !app.Environment.IsDevelopment())
    throw new InvalidOperationException("Demo seeding requires Development.");

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseExceptionHandler(new ExceptionHandlerOptions
{
    ExceptionHandler = context => Results.Problem(
        title: "Máy chủ gặp lỗi khi xử lý yêu cầu.",
        statusCode: StatusCodes.Status500InternalServerError,
        extensions: new Dictionary<string, object?> { ["traceId"] = context.TraceIdentifier })
        .ExecuteAsync(context)
});
app.UseForwardedHeaders();

if (string.IsNullOrWhiteSpace(demoWebRoot))
{
    app.UseHttpsRedirection();
}
else
{
    // Tailscale Serve cấp HTTPS và chuyển tiếp về cổng loopback của ứng dụng.
    var webRoot = Path.GetFullPath(demoWebRoot, app.Environment.ContentRootPath);
    if (!File.Exists(Path.Combine(webRoot, "index.html")))
        throw new InvalidOperationException("Demo:WebRoot phải trỏ tới thư mục frontend/dist đã build.");
    var files = new PhysicalFileProvider(webRoot);
    app.Lifetime.ApplicationStopped.Register(files.Dispose);
    app.UseStaticFiles(new StaticFileOptions { FileProvider = files });
    app.MapFallback("/api/{**path}", context => Results.NotFound().ExecuteAsync(context));
    app.MapFallbackToFile("index.html", new StaticFileOptions { FileProvider = files });
}
app.UseCors("ReactDev");
app.Use(async (context, next) =>
{
    var requestAborted = context.RequestAborted;
    try
    {
        await next(context);
    }
    catch (OperationCanceledException) when (requestAborted.IsCancellationRequested)
    {
        // Khi trình duyệt hủy yêu cầu, chỉ đặt mã 499 nếu máy chủ chưa gửi tiêu đề phản hồi.
        if (!context.Response.HasStarted)
            context.Response.StatusCode = StatusCodes.Status499ClientClosedRequest;
    }
});
app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();
app.MapParkingAccounts();
app.MapControllers();
await IdentitySeeder.SeedAsync(app, bootstrapAdmin: !demoDatabase);
if (seedDemoRoles)
{
    await DaNangDemoSeeder.SeedAsync(app.Services);
    await DemoRoleSeeder.SeedAsync(app.Services, app.Configuration["DemoSeed:Password"]);
    return;
}
if (seedDaNang)
{
    await DaNangDemoSeeder.SeedAsync(app.Services);
    return;
}
app.Run();
