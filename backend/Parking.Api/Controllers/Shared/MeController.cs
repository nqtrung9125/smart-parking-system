using System.ComponentModel.DataAnnotations;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.DataProtection;
using Npgsql;
using Parking.Api.Services;
using Microsoft.EntityFrameworkCore;
using Parking.Api.Data;
using Parking.Api.Models;

namespace Parking.Api.Controllers;

/// <summary>Controller [Shared]: Đọc và cập nhật thông tin hồ sơ của tài khoản đang đăng nhập.</summary>
[ApiController, Authorize]
[Route("api/me")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class MeController(UserManager<IdentityUser> users, ParkingDbContext db, IDataProtectionProvider protection) : ControllerBase
{
    private readonly IDataProtector citizenIds = protection.CreateProtector("Parking.AccountProfile.CitizenId.v1");
    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var user = await users.GetUserAsync(User);
        if (user is null) return Unauthorized();
        var profile = await db.AccountProfiles.AsNoTracking().SingleOrDefaultAsync(p => p.UserId == user.Id, ct);
        return await Result(user, profile);
    }

    [HttpPut]
    public async Task<IActionResult> Update(ProfileRequest request, CancellationToken ct)
    {
        var user = await users.GetUserAsync(User);
        if (user is null) return Unauthorized();
        var name = string.IsNullOrWhiteSpace(request.DisplayName) ? null : request.DisplayName.Trim();
        var phone = string.IsNullOrWhiteSpace(request.ContactPhone) ? null : request.ContactPhone.Trim();
        var address = string.IsNullOrWhiteSpace(request.Address) ? null : request.Address.Trim();
        var loginPhone = ProfilePhone.Normalize(phone);
        var previous = await db.AccountProfiles.AsNoTracking().SingleOrDefaultAsync(p => p.UserId == user.Id, ct);
        if (phone is not null && loginPhone is null && phone != previous?.ContactPhone)
            return BadRequest("Nhập số điện thoại Việt Nam hoặc số quốc tế có mã quốc gia.");
        if (request.CitizenId is not null && previous?.ProtectedCitizenId is string existing &&
            ReadCitizenIdLast4(existing) is null)
            return Conflict("Hãy dùng máy đã lưu CCCD hoặc cấu hình bộ khóa chung trước khi sửa CCCD.");
        var protectedId = string.IsNullOrEmpty(request.CitizenId) ? null : citizenIds.Protect(request.CitizenId);
        // Ghi theo khóa tài khoản để hai thẻ trình duyệt cùng lưu lần đầu vẫn chỉ tạo một hồ sơ.
        try
        {
            var updated = await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO "AccountProfiles" ("UserId", "DisplayName", "ContactPhone", "Address", "LoginPhone", "ProtectedCitizenId")
                VALUES ({user.Id}, {name}, {phone}, {address}, {loginPhone}, {protectedId})
                ON CONFLICT ("UserId") DO UPDATE
                SET "DisplayName" = EXCLUDED."DisplayName", "ContactPhone" = EXCLUDED."ContactPhone",
                    "LoginPhone" = CASE WHEN "AccountProfiles"."ContactPhone" IS NOT DISTINCT FROM EXCLUDED."ContactPhone"
                        THEN "AccountProfiles"."LoginPhone" ELSE EXCLUDED."LoginPhone" END,
                    "ProtectedCitizenId" = CASE WHEN {request.CitizenId is not null} THEN EXCLUDED."ProtectedCitizenId" ELSE "AccountProfiles"."ProtectedCitizenId" END,
                    "Address" = CASE WHEN {request.Address is not null} THEN EXCLUDED."Address" ELSE "AccountProfiles"."Address" END
                WHERE {request.CitizenId is null} OR
                    "AccountProfiles"."ProtectedCitizenId" IS NOT DISTINCT FROM {previous?.ProtectedCitizenId}
                """, ct);
            if (updated == 0) return Conflict("CCCD vừa được thay đổi. Hãy tải lại hồ sơ.");
        }
        catch (PostgresException e) when (ProfilePhone.IsDuplicate(e))
        {
            return Conflict("Số điện thoại này đã được sử dụng.");
        }
        var profile = await db.AccountProfiles.AsNoTracking().SingleAsync(p => p.UserId == user.Id, ct);
        return await Result(user, profile);
    }

    private async Task<IActionResult> Result(IdentityUser user, AccountProfile? profile)
    {
        var roles = await users.GetRolesAsync(user);
        var encrypted = profile?.ProtectedCitizenId;
        var citizenIdLast4 = encrypted is null ? null : ReadCitizenIdLast4(encrypted);
        return Ok(new { user.Id, user.Email, Roles = roles, user.EmailConfirmed,
            user.TwoFactorEnabled, profile?.DisplayName, profile?.ContactPhone, profile?.Address,
            phoneLoginEnabled = profile?.LoginPhone is not null, citizenIdLast4,
            citizenIdUnavailable = encrypted is not null && citizenIdLast4 is null });
    }

    private string? ReadCitizenIdLast4(string encrypted)
    {
        try
        {
            var plain = citizenIds.Unprotect(encrypted);
            return plain.Length == 12 ? plain[^4..] : null;
        }
        catch (CryptographicException)
        {
            // Một máy khác có thể dùng bộ khóa riêng. Hồ sơ vẫn mở được và CCCD đã mã hóa được giữ nguyên.
            return null;
        }
    }
}

public sealed record ProfileRequest(
    [StringLength(80)] string? DisplayName,
    [StringLength(20), RegularExpression(@"^\+?[0-9][0-9 .()\-]{5,18}[0-9]$")] string? ContactPhone,
    [StringLength(255)] string? Address,
    [RegularExpression(@"^[0-9]{12}$", ErrorMessage = "CCCD phải gồm đúng 12 chữ số.")] string? CitizenId);
