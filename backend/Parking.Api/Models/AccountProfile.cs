using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Identity;

namespace Parking.Api.Models;

/// <summary>Model: Hồ sơ mở rộng của tài khoản (họ tên, số điện thoại, địa chỉ, CCCD mã hóa).</summary>
public sealed class AccountProfile
{
    public string UserId { get; set; } = "";
    public IdentityUser User { get; set; } = null!;
    [MaxLength(80)]
    public string? DisplayName { get; set; }
    [MaxLength(20)]
    public string? ContactPhone { get; set; }
    [MaxLength(255)]
    public string? Address { get; set; }
    [MaxLength(16)]
    public string? LoginPhone { get; set; }
    public string? ProtectedCitizenId { get; set; }
}
