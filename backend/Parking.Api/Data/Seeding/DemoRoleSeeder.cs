using System.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Parking.Api.Models;
using Parking.Api.Services;

namespace Parking.Api.Data;

/// <summary>Chuẩn bị tài khoản và tình huống diễn tập trên database parking_demo.</summary>
internal static class DemoRoleSeeder
{
    public const string DatabaseName = "parking_demo";
    public const string BankBin = "970422";
    public const string BankAccount = "0000000000";
    public const string BankAccountName = "KIEM THU";
    private const string FundedReference = "NAP DEMO KHOI TAO";
    private const string PendingReference = "NAP DEMO DOI SOAT";

    public static async Task SeedAsync(IServiceProvider services, string? password)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<ParkingDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<IdentityUser>>();
        var pricing = scope.ServiceProvider.GetRequiredService<ParkingPricing>();
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(17301611)");

        var admin = await EnsureAccount(db, users, "admin", "Nguyễn Minh Anh", "+12025550101", "Admin", password);
        var staff = await EnsureAccount(db, users, "staff", "Trần Khánh Linh", "+12025550102", "Staff", password);
        var customer = await EnsureAccount(db, users, "customer", "Lê Hoàng Nam", "+12025550103", null, password);
        var dragon = await CatalogLot(db, "cau-rong");
        var river = await CatalogLot(db, "bach-dang");
        foreach (var lotId in new[] { dragon.Id, river.Id })
            if (!await db.StaffParkingLots.AnyAsync(row => row.UserId == staff.Id && row.ParkingLotId == lotId))
                db.StaffParkingLots.Add(new StaffParkingLot { UserId = staff.Id, ParkingLotId = lotId });

        var now = DateTime.UtcNow;
        var ready = await EnsureVehicle(db, customer.Id, "43-DEMO-01", ParkingSpotType.Motorbike);
        var next = await EnsureVehicle(db, customer.Id, "43-DEMO-02", ParkingSpotType.Car);
        if (!await db.WalletTopUps.AnyAsync(row => row.OwnerId == customer.Id && row.TransferReference == FundedReference))
            await SeedScenarios(db, pricing, customer.Id, admin.Id, dragon.Id, river.Id, now);
        await db.SaveChangesAsync();

        // Bổ sung lịch đến cho lần diễn tập sau khi lịch trước đã hết hiệu lực hoặc đã dùng.
        await EnsureArrival(db, pricing, ready, dragon.Id, now.AddMinutes(-1), now.AddHours(2), now);
        await EnsureArrival(db, pricing, next, river.Id, now.AddHours(3), now.AddHours(7), now);
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        Console.WriteLine("Đã nạp dữ liệu diễn tập cho Admin, Staff và Khách hàng.");
    }

    private static async Task<IdentityUser> EnsureAccount(ParkingDbContext db, UserManager<IdentityUser> users,
        string key, string name, string phone, string? role, string? password)
    {
        var id = $"smartparking-rehearsal-{key}";
        var email = $"{key}.demo@example.test";
        var user = await users.FindByEmailAsync(email);
        if (user is null)
        {
            if (string.IsNullOrWhiteSpace(password))
                throw new InvalidOperationException("Nhập DemoSeed:Password để tạo tài khoản diễn tập lần đầu.");
            user = new IdentityUser { Id = id, Email = email, UserName = email, EmailConfirmed = true };
            RequireSuccess(await users.CreateAsync(user, password));
        }
        else if (user.Id != id)
        {
            throw new InvalidOperationException($"Email {email} đã thuộc một tài khoản khác.");
        }

        if (role is not null && !await users.IsInRoleAsync(user, role))
            RequireSuccess(await users.AddToRoleAsync(user, role));

        if (!await db.AccountProfiles.AnyAsync(profile => profile.UserId == id))
            db.AccountProfiles.Add(new AccountProfile
            {
                UserId = id, DisplayName = name, ContactPhone = phone, LoginPhone = phone,
                Address = "Hải Châu, Đà Nẵng"
            });
        return user;
    }

    private static void RequireSuccess(IdentityResult result)
    {
        if (!result.Succeeded)
            throw new InvalidOperationException(string.Join(" ", result.Errors.Select(error => error.Description)));
    }

    private static Task<ParkingLot> CatalogLot(ParkingDbContext db, string key)
    {
        var entry = DaNangDemoSeeder.Catalog.Single(lot => lot.Key == key);
        return db.ParkingLots.SingleAsync(lot => lot.Name == entry.Name && lot.Address == entry.Address);
    }

    private static async Task<Vehicle> EnsureVehicle(ParkingDbContext db, string ownerId, string plate, ParkingSpotType type)
    {
        var vehicle = await db.Vehicles.SingleOrDefaultAsync(row => row.PlateNumber == plate);
        if (vehicle is null)
        {
            vehicle = new Vehicle { PlateNumber = plate, OwnerId = ownerId, Type = type };
            db.Vehicles.Add(vehicle);
        }
        else if (vehicle.OwnerId != ownerId || vehicle.Type != type)
        {
            throw new InvalidOperationException($"Biển số diễn tập {plate} đang được sử dụng.");
        }
        return vehicle;
    }

    private static IQueryable<ParkingSpot> FreeSpots(ParkingDbContext db, int lotId, ParkingSpotType type,
        DateTime start, DateTime end, DateTime now)
    {
        var holds = db.Reservations.HoldingBetween(start, end, now);
        return db.ParkingSpots.Where(spot => spot.ParkingLotId == lotId && spot.Type == type && spot.IsActive &&
            !db.ParkingSessions.Any(session => session.ParkingSpotId == spot.Id && session.CheckOutUtc == null) &&
            !holds.Any(booking => booking.ParkingSpotId == spot.Id)).OrderBy(spot => spot.Code);
    }

    private static async Task EnsureArrival(ParkingDbContext db, ParkingPricing pricing, Vehicle vehicle, int lotId,
        DateTime start, DateTime end, DateTime now)
    {
        if (await db.ParkingSessions.AnyAsync(session => session.VehicleId == vehicle.Id && session.CheckOutUtc == null) ||
            await db.Reservations.CancellableAt(now).AnyAsync(booking => booking.VehicleId == vehicle.Id))
            return;
        var spot = await FreeSpots(db, lotId, vehicle.Type, start, end, now).FirstOrDefaultAsync();
        if (spot is null) return;
        var rate = pricing.For(vehicle.Type);
        if (await db.WalletBalanceAsync(vehicle.OwnerId, CancellationToken.None) < rate.HourlyRate) return;
        db.Reservations.Add(CreateBooking(vehicle, spot, rate, start, end, ReservationStatus.Active, now));
        // Giữ tiền cọc trước khi xét số dư cho lịch tiếp theo.
        await db.SaveChangesAsync();
    }

    private static async Task SeedScenarios(ParkingDbContext db, ParkingPricing pricing, string ownerId, string adminId,
        int dragonId, int riverId, DateTime now)
    {
        const string initialReceipt = "DEMO-NAP-KHOI-TAO";
        var bikeRate = pricing.For(ParkingSpotType.Motorbike);
        var carRate = pricing.For(ParkingSpotType.Car);
        var recent = now.AddMinutes(-10);
        db.WalletTopUps.AddRange(
            new WalletTopUp
            {
                OwnerId = ownerId, Amount = 300_000m, BankBin = BankBin, AccountNumber = BankAccount,
                AccountName = BankAccountName, TransferReference = FundedReference, CreatedAtUtc = now.AddDays(-2),
                ApprovedAtUtc = now.AddDays(-2).AddMinutes(5), ApprovedById = adminId, BankTransactionCode = initialReceipt
            },
            new WalletTopUp
            {
                OwnerId = ownerId, Amount = 50_000m, BankBin = BankBin, AccountNumber = BankAccount,
                AccountName = BankAccountName, TransferReference = PendingReference, CreatedAtUtc = recent
            });
        db.BankReceipts.Add(new BankReceipt { Code = initialReceipt });

        var car = await EnsureVehicle(db, ownerId, "43-DEMO-03", ParkingSpotType.Car);
        var carSpot = await FreeSpots(db, dragonId, car.Type, now.AddHours(-28), now.AddHours(28), now).FirstAsync();
        var longStay = CreateBooking(car, carSpot, carRate, now.AddHours(-28), now.AddHours(4), ReservationStatus.Used, now);
        db.ParkingSessions.Add(new ParkingSession
        {
            Vehicle = car, ParkingSpot = carSpot, Reservation = longStay, CheckInUtc = now.AddHours(-28)
        });

        var bike = await EnsureVehicle(db, ownerId, "43-DEMO-04", ParkingSpotType.Motorbike);
        var bikeSpot = await FreeSpots(db, riverId, bike.Type, now.AddHours(-3), now.AddHours(4), now).FirstAsync();
        var overdue = CreateBooking(bike, bikeSpot, bikeRate, now.AddHours(-3), now.AddHours(-1), ReservationStatus.Used, now);
        var active = new ParkingSession { Vehicle = bike, ParkingSpot = bikeSpot, Reservation = overdue, CheckInUtc = overdue.StartUtc };
        db.ParkingSessions.Add(active);
        var chargeBefore = ParkingPricing.Calculate(bikeRate, active.CheckInUtc, now, overdue.EndUtc);
        var extendedEnd = now.AddHours(6);
        var chargeAfter = ParkingPricing.Calculate(bikeRate, active.CheckInUtc, extendedEnd);
        db.ParkingExtensions.Add(new ParkingExtension
        {
            ParkingSession = active, PreviousEndUtc = overdue.EndUtc, RequestedEndUtc = extendedEnd,
            RequestedAtUtc = now, Status = ParkingExtensionStatus.Pending, AccruedLateDays = chargeBefore.LateDays,
            AccruedLateFee = chargeBefore.LateFee, EstimatedFee = chargeAfter.Total + chargeBefore.LateFee
        });

        var billBike = await EnsureVehicle(db, ownerId, "43-DEMO-05", ParkingSpotType.Motorbike);
        var billSpot = await FreeSpots(db, dragonId, billBike.Type, recent.AddHours(-3), now, now).FirstAsync();
        var bill = CloseBooking(db, billBike, billSpot, bikeRate, recent.AddHours(-3), recent.AddHours(-1), recent);
        bill.BankTransferRequestedAtUtc = now.AddMinutes(-5);

        var paidCar = await EnsureVehicle(db, ownerId, "43-DEMO-06", ParkingSpotType.Car);
        var paidSpot = await FreeSpots(db, riverId, paidCar.Type, recent.AddHours(-4), now, now).FirstAsync();
        var paid = CloseBooking(db, paidCar, paidSpot, carRate, recent.AddHours(-4), recent.AddHours(1), recent);
        db.Payments.Add(new Payment
        {
            ParkingSession = paid, Amount = paid.Fee!.Value - paid.DepositApplied,
            Method = PaymentMethod.Balance, PaidAtUtc = recent
        });
    }

    private static Reservation CreateBooking(Vehicle vehicle, ParkingSpot spot, ParkingRate rate,
        DateTime start, DateTime end, ReservationStatus status, DateTime now)
    {
        var bookedAt = (start < now ? start : now).AddMinutes(-30);
        return new Reservation
        {
            OwnerId = vehicle.OwnerId, Vehicle = vehicle, ParkingSpot = spot, Status = status,
            StartUtc = start, EndUtc = end, CreatedAtUtc = bookedAt, ReviewedAtUtc = bookedAt,
            BookingRequestId = Guid.NewGuid(), ArrivalDeadlineUtc = start.AddMinutes(ReservationQueries.ArrivalGraceMinutes),
            DepositAmount = rate.HourlyRate, BookedHourlyRate = rate.HourlyRate, BookedEarlyExitFee = rate.EarlyExitFee,
            BookedLateDailyFee = rate.LateDailyFee, BookedSurcharge = rate.Surcharge,
            EstimatedFee = ParkingPricing.Calculate(rate, start, end, end).Total
        };
    }

    private static ParkingSession CloseBooking(ParkingDbContext db, Vehicle vehicle, ParkingSpot spot, ParkingRate rate,
        DateTime start, DateTime scheduledEnd, DateTime checkout)
    {
        var reservation = CreateBooking(vehicle, spot, rate, start, scheduledEnd, ReservationStatus.Used, checkout);
        var charge = ParkingPricing.Calculate(rate, start, checkout, scheduledEnd);
        var deposit = Math.Min(reservation.DepositAmount, charge.Total);
        reservation.CapturedDeposit = deposit;
        reservation.DepositSettledUtc = checkout;
        var session = new ParkingSession
        {
            Vehicle = vehicle, ParkingSpot = spot, Reservation = reservation, CheckInUtc = start,
            CheckOutUtc = checkout, Fee = charge.Total, DepositApplied = deposit, BaseFee = charge.BaseFee,
            BillableHours = charge.BillableHours, EarlyExitFee = charge.EarlyExitFee, LateFee = charge.LateFee,
            LateDays = charge.LateDays, Surcharge = charge.Surcharge
        };
        db.ParkingSessions.Add(session);
        return session;
    }
}
