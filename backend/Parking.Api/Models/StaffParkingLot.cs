using Microsoft.AspNetCore.Identity;

namespace Parking.Api.Models;

/// <summary>Model: Bảng phân công nhân viên phụ trách từng bãi đỗ xe.</summary>
public sealed class StaffParkingLot
{
    public string UserId { get; set; } = string.Empty;
    public IdentityUser User { get; set; } = null!;
    public int ParkingLotId { get; set; }
    public ParkingLot ParkingLot { get; set; } = null!;
}
