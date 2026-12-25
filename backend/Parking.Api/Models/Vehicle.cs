using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Identity;

namespace Parking.Api.Models;

/// <summary>Model: Phương tiện đã đăng ký của khách hàng (biển số, loại xe).</summary>
public class Vehicle
{
    public int Id { get; set; }
    public string OwnerId { get; set; } = string.Empty;
    public IdentityUser Owner { get; set; } = null!;

    [MaxLength(15)]
    public string PlateNumber { get; set; } = string.Empty;

    public ParkingSpotType Type { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
