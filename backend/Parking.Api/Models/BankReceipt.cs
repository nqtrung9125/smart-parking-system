namespace Parking.Api.Models;

/// <summary>Model: Biên lai giao dịch ngân hàng dùng để đối chiếu và chống ghi nhận trùng.</summary>
public sealed class BankReceipt
{
    public string Code { get; set; } = string.Empty;
}
