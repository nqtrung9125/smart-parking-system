using System.ComponentModel.DataAnnotations;

namespace Parking.Api.Models;

/// <summary>Model: Thông tin bãi đỗ xe (tên, địa chỉ, sức chứa).</summary>
public class ParkingLot
{
    public int Id { get; set; }

    [Required]
    [MaxLength(120)]
    public string Name { get; set; } = string.Empty;

    [Required]
    [MaxLength(255)]
    public string Address { get; set; } = string.Empty;

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}