using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Parking.Api.Migrations
{
    /// <inheritdoc />
    public partial class HardenIntegrityConstraints : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_ParkingSessions_ReservationId",
                table: "ParkingSessions");

            migrationBuilder.CreateIndex(
                name: "IX_WalletTopUps_ApprovedById",
                table: "WalletTopUps",
                column: "ApprovedById");

            migrationBuilder.CreateIndex(
                name: "IX_WalletTopUps_BankTransactionCode",
                table: "WalletTopUps",
                column: "BankTransactionCode",
                unique: true,
                filter: "\"BankTransactionCode\" IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "CK_WalletTopUps_Amount",
                table: "WalletTopUps",
                sql: "\"Amount\" > 0");

            migrationBuilder.AddCheckConstraint(
                name: "CK_WalletTopUps_Approval",
                table: "WalletTopUps",
                sql: "(\"ApprovedAtUtc\" IS NULL) = (\"ApprovedById\" IS NULL)");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Reservations_Deposit",
                table: "Reservations",
                sql: "\"DepositAmount\" >= 0 AND (\"CapturedDeposit\" IS NULL OR (\"CapturedDeposit\" >= 0 AND \"CapturedDeposit\" <= \"DepositAmount\"))");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Reservations_DepositSettled",
                table: "Reservations",
                sql: "(\"DepositSettledUtc\" IS NULL) = (\"CapturedDeposit\" IS NULL)");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Reservations_Status",
                table: "Reservations",
                sql: "\"Status\" BETWEEN 1 AND 7");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Reservations_TimeOrder",
                table: "Reservations",
                sql: "\"EndUtc\" > \"StartUtc\"");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Payments_Amount",
                table: "Payments",
                sql: "\"Amount\" >= 0");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Payments_Method",
                table: "Payments",
                sql: "\"Method\" BETWEEN 1 AND 5");

            migrationBuilder.CreateIndex(
                name: "IX_ParkingSessions_ReservationId",
                table: "ParkingSessions",
                column: "ReservationId",
                unique: true,
                filter: "\"ReservationId\" IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "CK_ParkingSessions_Amounts",
                table: "ParkingSessions",
                sql: "\"DepositApplied\" >= 0 AND (\"Fee\" IS NULL OR \"Fee\" >= 0)");

            migrationBuilder.AddCheckConstraint(
                name: "CK_ParkingSessions_TimeOrder",
                table: "ParkingSessions",
                sql: "\"CheckOutUtc\" IS NULL OR \"CheckOutUtc\" >= \"CheckInUtc\"");

            migrationBuilder.CreateIndex(
                name: "IX_ParkingExtensions_ReviewedById",
                table: "ParkingExtensions",
                column: "ReviewedById");

            migrationBuilder.AddCheckConstraint(
                name: "CK_ParkingExtensions_Amounts",
                table: "ParkingExtensions",
                sql: "\"AccruedLateDays\" >= 0 AND \"AccruedLateFee\" >= 0 AND \"EstimatedFee\" >= 0");

            migrationBuilder.AddCheckConstraint(
                name: "CK_ParkingExtensions_Status",
                table: "ParkingExtensions",
                sql: "\"Status\" BETWEEN 1 AND 4");

            migrationBuilder.AddCheckConstraint(
                name: "CK_ParkingExtensions_TimeOrder",
                table: "ParkingExtensions",
                sql: "\"RequestedEndUtc\" > \"PreviousEndUtc\"");

            migrationBuilder.AddCheckConstraint(
                name: "CK_ForecastObservations_TimeOrder",
                table: "ForecastObservations",
                sql: "\"TargetUtc\" > \"ObservedUtc\"");

            migrationBuilder.AddCheckConstraint(
                name: "CK_BankReceipts_CodeFormat",
                table: "BankReceipts",
                sql: "btrim(\"Code\") <> '' AND \"Code\" = upper(btrim(\"Code\")) AND strpos(\"Code\", ' ') = 0");

            migrationBuilder.AddForeignKey(
                name: "FK_ParkingExtensions_AspNetUsers_ReviewedById",
                table: "ParkingExtensions",
                column: "ReviewedById",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_WalletTopUps_AspNetUsers_ApprovedById",
                table: "WalletTopUps",
                column: "ApprovedById",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ParkingExtensions_AspNetUsers_ReviewedById",
                table: "ParkingExtensions");

            migrationBuilder.DropForeignKey(
                name: "FK_WalletTopUps_AspNetUsers_ApprovedById",
                table: "WalletTopUps");

            migrationBuilder.DropIndex(
                name: "IX_WalletTopUps_ApprovedById",
                table: "WalletTopUps");

            migrationBuilder.DropIndex(
                name: "IX_WalletTopUps_BankTransactionCode",
                table: "WalletTopUps");

            migrationBuilder.DropCheckConstraint(
                name: "CK_WalletTopUps_Amount",
                table: "WalletTopUps");

            migrationBuilder.DropCheckConstraint(
                name: "CK_WalletTopUps_Approval",
                table: "WalletTopUps");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Reservations_Deposit",
                table: "Reservations");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Reservations_DepositSettled",
                table: "Reservations");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Reservations_Status",
                table: "Reservations");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Reservations_TimeOrder",
                table: "Reservations");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Payments_Amount",
                table: "Payments");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Payments_Method",
                table: "Payments");

            migrationBuilder.DropIndex(
                name: "IX_ParkingSessions_ReservationId",
                table: "ParkingSessions");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ParkingSessions_Amounts",
                table: "ParkingSessions");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ParkingSessions_TimeOrder",
                table: "ParkingSessions");

            migrationBuilder.DropIndex(
                name: "IX_ParkingExtensions_ReviewedById",
                table: "ParkingExtensions");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ParkingExtensions_Amounts",
                table: "ParkingExtensions");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ParkingExtensions_Status",
                table: "ParkingExtensions");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ParkingExtensions_TimeOrder",
                table: "ParkingExtensions");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ForecastObservations_TimeOrder",
                table: "ForecastObservations");

            migrationBuilder.DropCheckConstraint(
                name: "CK_BankReceipts_CodeFormat",
                table: "BankReceipts");

            migrationBuilder.CreateIndex(
                name: "IX_ParkingSessions_ReservationId",
                table: "ParkingSessions",
                column: "ReservationId");
        }
    }
}
