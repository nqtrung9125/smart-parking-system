using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Parking.Api.Controllers;

public sealed record AuthenticatorChange(
    [Required, StringLength(256)] string Password,
    [RegularExpression("^[0-9]{6}$")] string? Code);

/// <summary>Quản lý xác thực hai bước bằng ứng dụng cho tài khoản đang đăng nhập.</summary>
[ApiController, Authorize, EnableRateLimiting("Account")]
[Route("api/security/authenticator")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class SecurityController(UserManager<IdentityUser> users) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Status()
    {
        var user = await users.GetUserAsync(User);
        if (user is null) return Unauthorized();
        return Ok(new { Enabled = user.TwoFactorEnabled, RecoveryCodesLeft = await users.CountRecoveryCodesAsync(user) });
    }

    [HttpPost("setup")]
    public async Task<IActionResult> Setup(AuthenticatorChange request)
    {
        var (user, error) = await VerifyPassword(request.Password);
        if (error is not null) return error;
        if (user!.TwoFactorEnabled) return Conflict("Xác thực hai bước đã bật.");
        var key = await users.GetAuthenticatorKeyAsync(user);
        if (string.IsNullOrEmpty(key))
        {
            var reset = await users.ResetAuthenticatorKeyAsync(user);
            if (!reset.Succeeded) return Conflict("Không thể tạo khóa xác thực. Vui lòng thử lại.");
            key = await users.GetAuthenticatorKeyAsync(user);
        }

        return Ok(new { SharedKey = key });
    }

    [HttpPost("enable")]
    public async Task<IActionResult> Enable(AuthenticatorChange request)
    {
        var (user, error) = await VerifyPassword(request.Password);
        if (error is not null) return error;
        if (user!.TwoFactorEnabled) return Conflict("Xác thực hai bước đã bật.");
        if (!await VerifyCode(user, request.Code))
            return await users.IsLockedOutAsync(user)
                ? StatusCode(StatusCodes.Status423Locked, "Tài khoản đang tạm khóa do nhập sai nhiều lần.")
                : BadRequest("Mã xác thực không hợp lệ hoặc đã hết hạn.");

        var codes = await users.GenerateNewTwoFactorRecoveryCodesAsync(user, 10);
        if (codes is null) return Conflict("Không thể tạo mã khôi phục. Vui lòng thử lại.");
        var enabled = await users.SetTwoFactorEnabledAsync(user, true);
        if (!enabled.Succeeded) return Conflict("Không thể bật xác thực hai bước. Vui lòng thử lại.");
        return Ok(new { RecoveryCodes = codes });
    }

    [HttpPost("disable")]
    public async Task<IActionResult> Disable(AuthenticatorChange request)
    {
        var (user, error) = await VerifyPassword(request.Password);
        if (error is not null) return error;
        if (!user!.TwoFactorEnabled) return NoContent();
        if (!await VerifyCode(user, request.Code))
            return await users.IsLockedOutAsync(user)
                ? StatusCode(StatusCodes.Status423Locked, "Tài khoản đang tạm khóa do nhập sai nhiều lần.")
                : BadRequest("Mã xác thực không hợp lệ hoặc đã hết hạn.");

        var disabled = await users.SetTwoFactorEnabledAsync(user, false);
        if (!disabled.Succeeded) return Conflict("Không thể tắt xác thực hai bước. Vui lòng thử lại.");
        await users.ResetAuthenticatorKeyAsync(user);
        return NoContent();
    }

    private async Task<(IdentityUser? User, IActionResult? Error)> VerifyPassword(string password)
    {
        var user = await users.GetUserAsync(User);
        if (user is null) return (null, Unauthorized("Mật khẩu không đúng."));
        if (await users.IsLockedOutAsync(user))
            return (null, StatusCode(StatusCodes.Status423Locked, "Tài khoản đang tạm khóa do nhập sai nhiều lần."));
        if (!await users.CheckPasswordAsync(user, password))
        {
            await users.AccessFailedAsync(user);
            return (null, Unauthorized("Mật khẩu không đúng."));
        }
        await users.ResetAccessFailedCountAsync(user);
        return (user, null);
    }

    private async Task<bool> VerifyCode(IdentityUser user, string? code)
    {
        if (await users.IsLockedOutAsync(user)) return false;
        if (code is null)
        {
            await users.AccessFailedAsync(user);
            return false;
        }
        var valid = await users.VerifyTwoFactorTokenAsync(user, users.Options.Tokens.AuthenticatorTokenProvider, code);
        if (!valid)
        {
            await users.AccessFailedAsync(user);
            return false;
        }
        await users.ResetAccessFailedCountAsync(user);
        return true;
    }
}
