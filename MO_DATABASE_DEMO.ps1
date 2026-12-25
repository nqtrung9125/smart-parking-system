# Mở sơ đồ và dữ liệu diễn tập từ PostgreSQL trong Docker.
# Chạy ở PowerShell bằng .\MO_DATABASE_DEMO.ps1.
[CmdletBinding()]
param([switch]$NoOpen)

$ErrorActionPreference = 'Stop'
$container = 'smart-parking-postgres'
$database = 'parking_demo'

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw 'Cần cài và mở Docker Desktop trước.'
}
$prevEap = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
try {
    $running = & docker inspect --format '{{.State.Running}}' $container 2>$null
} finally {
    $ErrorActionPreference = $prevEap
}
if ($LASTEXITCODE -ne 0) {
    throw 'Không tìm thấy container PostgreSQL. Mở Docker Desktop và kiểm tra smart-parking-postgres theo DEMO.md.'
}
if ($running -eq 'false') {
    & docker start $container | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Không khởi động được container PostgreSQL.' }
}
$dbUser = & docker exec $container printenv POSTGRES_USER
if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($dbUser)) {
    throw 'Không đọc được tên người dùng PostgreSQL trong container.'
}
foreach ($attempt in 1..30) {
    & docker exec $container pg_isready -q -U $dbUser -d $database
    if ($LASTEXITCODE -eq 0) { break }
    if ($attempt -eq 30) { throw 'PostgreSQL chưa sẵn sàng. Kiểm tra trạng thái container trong Docker Desktop.' }
    Start-Sleep -Milliseconds 500
}

# Mọi câu lệnh lấy dữ liệu chạy trong cùng ảnh chụp giao dịch chỉ đọc.
$sql = @'
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
WITH table_keys AS (
    SELECT c.relname AS table_name, a.attname AS column_name, k.contype
    FROM pg_constraint k
    JOIN pg_class c ON c.oid = k.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = ANY(k.conkey)
    WHERE k.contype IN ('p', 'f')
), tables AS (
    SELECT table_name AS name, json_agg(json_build_object(
        'name', column_name, 'type', data_type, 'nullable', is_nullable = 'YES',
        'pk', EXISTS (SELECT 1 FROM table_keys k WHERE k.table_name = col.table_name AND k.column_name = col.column_name AND k.contype = 'p'),
        'fk', EXISTS (SELECT 1 FROM table_keys k WHERE k.table_name = col.table_name AND k.column_name = col.column_name AND k.contype = 'f')
    ) ORDER BY ordinal_position) AS columns
    FROM information_schema.columns col
    WHERE table_schema = 'public'
    GROUP BY table_name
), links AS (
    SELECT child.relname AS "from", fk.attname AS "column", parent.relname AS "to", pk.attname AS "target"
    FROM pg_constraint k
    JOIN pg_class child ON child.oid = k.conrelid
    JOIN pg_namespace n ON n.oid = child.relnamespace AND n.nspname = 'public'
    JOIN pg_class parent ON parent.oid = k.confrelid
    CROSS JOIN LATERAL unnest(k.conkey, k.confkey) AS pair(fk_number, pk_number)
    JOIN pg_attribute fk ON fk.attrelid = child.oid AND fk.attnum = pair.fk_number
    JOIN pg_attribute pk ON pk.attrelid = parent.oid AND pk.attnum = pair.pk_number
    WHERE k.contype = 'f'
), demo_users AS (
    SELECT "Id" FROM "AspNetUsers" WHERE "Id" LIKE 'smartparking-rehearsal-%'
), demo_vehicle AS (
    SELECT * FROM "Vehicles" WHERE "OwnerId" IN (SELECT "Id" FROM demo_users)
)
SELECT json_build_object(
    'source', current_database(),
    'version', current_setting('server_version'),
    'asOf', current_timestamp,
    'metrics', json_build_object(
        'lots', (SELECT count(*) FROM "ParkingLots"),
        'spots', (SELECT count(*) FROM "ParkingSpots"),
        'accounts', (SELECT count(*) FROM demo_users),
        'bookings', (SELECT count(*) FROM "Reservations" WHERE "OwnerId" IN (SELECT "Id" FROM demo_users))
    ),
    'tables', (SELECT json_agg(row_to_json(t) ORDER BY t.name) FROM tables t),
    'links', (SELECT json_agg(row_to_json(l) ORDER BY l."from", l."column") FROM links l),
    'samples', json_build_object(
        'AspNetUsers', (SELECT json_agg(row_to_json(x)) FROM (
            SELECT u."Email", coalesce(r."Name", 'Customer') AS "Role"
            FROM "AspNetUsers" u
            LEFT JOIN "AspNetUserRoles" ur ON ur."UserId" = u."Id"
            LEFT JOIN "AspNetRoles" r ON r."Id" = ur."RoleId"
            WHERE u."Id" IN (SELECT "Id" FROM demo_users)
            ORDER BY u."Email" LIMIT 20
        ) x),
        'ParkingLots', (SELECT json_agg(row_to_json(x)) FROM (
            SELECT l."Id", l."Name", count(s."Id") AS "SpotCount"
            FROM "ParkingLots" l
            LEFT JOIN "ParkingSpots" s ON s."ParkingLotId" = l."Id"
            GROUP BY l."Id", l."Name" ORDER BY l."Id" LIMIT 12
        ) x),
        'ParkingSpots', (SELECT json_agg(row_to_json(x)) FROM (
            SELECT s."Id", l."Name" AS "Lot", s."Code", s."Type", s."IsActive"
            FROM "ParkingSpots" s JOIN "ParkingLots" l ON l."Id" = s."ParkingLotId"
            WHERE s."Id" IN (
                SELECT "ParkingSpotId" FROM "Reservations" WHERE "OwnerId" IN (SELECT "Id" FROM demo_users)
                UNION SELECT "ParkingSpotId" FROM "ParkingSessions" WHERE "VehicleId" IN (SELECT "Id" FROM demo_vehicle)
            )
            ORDER BY l."Name", s."Code" LIMIT 16
        ) x),
        'Vehicles', (SELECT json_agg(row_to_json(x)) FROM (
            SELECT "Id", "PlateNumber", "Type" FROM demo_vehicle ORDER BY "PlateNumber" LIMIT 16
        ) x),
        'Reservations', (SELECT json_agg(row_to_json(x)) FROM (
            SELECT r."Id", v."PlateNumber", s."Code" AS "Spot", r."Status", r."StartUtc", r."EndUtc", r."DepositAmount", r."CapturedDeposit"
            FROM "Reservations" r JOIN demo_vehicle v ON v."Id" = r."VehicleId"
            JOIN "ParkingSpots" s ON s."Id" = r."ParkingSpotId"
            ORDER BY r."CreatedAtUtc" DESC, r."Id" DESC LIMIT 12
        ) x),
        'ParkingSessions', (SELECT json_agg(row_to_json(x)) FROM (
            SELECT p."Id", v."PlateNumber", s."Code" AS "Spot", p."ReservationId", p."CheckInUtc", p."CheckOutUtc",
                p."Fee", p."DepositApplied", p."BankTransferRequestedAtUtc"
            FROM "ParkingSessions" p JOIN demo_vehicle v ON v."Id" = p."VehicleId"
            JOIN "ParkingSpots" s ON s."Id" = p."ParkingSpotId"
            ORDER BY p."CheckInUtc" DESC LIMIT 12
        ) x),
        'Payments', (SELECT json_agg(row_to_json(x)) FROM (
            SELECT t."Id", t."ParkingSessionId", v."PlateNumber", t."Amount", t."Method", t."PaidAtUtc"
            FROM "Payments" t JOIN "ParkingSessions" p ON p."Id" = t."ParkingSessionId"
            JOIN demo_vehicle v ON v."Id" = p."VehicleId"
            ORDER BY t."PaidAtUtc" DESC LIMIT 12
        ) x),
        'ParkingExtensions', (SELECT json_agg(row_to_json(x)) FROM (
            SELECT e."Id", e."ParkingSessionId", v."PlateNumber", e."Status", e."PreviousEndUtc", e."RequestedEndUtc", e."EstimatedFee"
            FROM "ParkingExtensions" e JOIN "ParkingSessions" p ON p."Id" = e."ParkingSessionId"
            JOIN demo_vehicle v ON v."Id" = p."VehicleId"
            ORDER BY e."RequestedAtUtc" DESC LIMIT 12
        ) x),
        'WalletTopUps', (SELECT json_agg(row_to_json(x)) FROM (
            SELECT "Amount", "TransferReference", "CreatedAtUtc", "ApprovedAtUtc" FROM "WalletTopUps"
            WHERE "OwnerId" IN (SELECT "Id" FROM demo_users) ORDER BY "CreatedAtUtc" DESC LIMIT 12
        ) x),
        'StaffParkingLots', (SELECT json_agg(row_to_json(x)) FROM (
            SELECT u."Email", l."Id" AS "ParkingLotId", l."Name" AS "Lot"
            FROM "StaffParkingLots" a JOIN "ParkingLots" l ON l."Id" = a."ParkingLotId"
            JOIN "AspNetUsers" u ON u."Id" = a."UserId" WHERE u."Id" IN (SELECT "Id" FROM demo_users)
            ORDER BY u."Email", l."Name" LIMIT 12
        ) x)
    )
);
COMMIT;
'@

$previousOutputEncoding = $OutputEncoding
$previousConsoleEncoding = [Console]::OutputEncoding
try {
    $utf8 = [Text.UTF8Encoding]::new($false)
    $OutputEncoding = $utf8
    [Console]::OutputEncoding = $utf8
    $snapshot = ($sql | & docker exec -e PGCLIENTENCODING=UTF8 -i $container psql -X -qAt -v ON_ERROR_STOP=1 -U $dbUser -d $database) -join "`n"
    if ($LASTEXITCODE -ne 0 -or !$snapshot) {
        throw 'Chưa đọc được parking_demo. Chạy migration và nạp dữ liệu diễn tập theo DEMO.md.'
    }
} finally {
    [Console]::OutputEncoding = $previousConsoleEncoding
    $OutputEncoding = $previousOutputEncoding
}
$snapshot = $snapshot.Replace('<', '\u003c')
$html = @'
<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Database Smart Parking</title>
<style>
:root { color-scheme: light; --ink:#14313f; --muted:#4a6471; --line:#ccdee2; --teal:#09675c; --tint:#e3f4ef; --paper:#fff; --canvas:#f4f9f9; }
* { box-sizing:border-box; }
body { margin:0; min-width:0; font:16px/1.5 "Segoe UI",system-ui,sans-serif; color:var(--ink); background:#edf4f5; }
header { background:#102e3e; color:#fff; }
.wrap { width:min(1240px, calc(100% - 40px)); margin-inline:auto; }
.hero { padding-block:32px; display:flex; align-items:center; justify-content:space-between; gap:24px; flex-wrap:wrap; }
h1,h2,h3,p { margin:0; }
h1 { font-size:clamp(32px,4.2vw,58px); line-height:1.05; letter-spacing:-.045em; }
h2 { font-size:24px; letter-spacing:-.02em; }
h3 { font-size:17px; }
.hero p { color:#d0e5e8; margin-top:10px; }
.source { border:1px solid #63808d; border-radius:12px; background:#173a4a; padding:12px 16px; min-width:230px; }
.source strong { color:#b1f1d4; font-size:18px; }
.source small { display:block; color:#e0ecef; }
main { padding-block:20px 42px; }
.metrics { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; margin:0 0 18px; }
.metrics div { padding:12px 16px; border:1px solid var(--line); border-radius:12px; background:var(--paper); }
.metrics dt { color:var(--muted); font-size:14px; }
.metrics dd { margin:0; font-size:25px; font-weight:750; font-variant-numeric:tabular-nums; }
.panel { padding:18px; border:1px solid var(--line); border-radius:15px; background:var(--paper); margin-top:16px; }
.heading { display:flex; align-items:end; justify-content:space-between; flex-wrap:wrap; gap:12px; margin-bottom:14px; }
.heading p,.muted { color:var(--muted); font-size:14px; }
select,button { font:inherit; color:inherit; }
select { min-height:40px; max-width:100%; padding:5px 8px; border:1px solid #8cadb5; border-radius:8px; background:white; }
label { display:flex; flex-wrap:wrap; gap:8px; align-items:center; font-size:14px; }
.table-actions { display:flex; flex-wrap:wrap; gap:12px; align-items:center; }
.table-actions a { color:var(--teal); font-size:14px; font-weight:650; }
:focus-visible { outline:3px solid #057e90; outline-offset:3px; }
.scroll { overflow:auto; border:1px solid var(--line); border-radius:10px; }
.graph { position:relative; display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:24px 34px; min-width:770px; padding:20px; background-color:var(--canvas); background-image:radial-gradient(#a8bcc2 .65px,transparent .65px); background-size:12px 12px; }
.graph canvas { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
.node { z-index:1; min-width:0; min-height:75px; text-align:left; padding:10px 12px; border:1px solid #aac8cd; border-radius:9px; background:#fff; cursor:pointer; }
.node strong,.node span { display:block; overflow-wrap:anywhere; }
.node span { color:var(--muted); font-size:13px; }
.node[aria-pressed="true"] { border:2px solid var(--teal); background:var(--tint); }
.node.related { border-color:#55878a; }
.legend { color:var(--muted); font-size:13px; margin-top:10px; }
.detail-grid { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:18px; margin:14px 0; }
.detail-grid h3 { margin:0 0 8px; }
ul { margin:0; padding-left:20px; }
code { color:#164b56; overflow-wrap:anywhere; }
table { border-collapse:collapse; width:100%; font-size:14px; }
th,td { text-align:left; white-space:nowrap; padding:8px 10px; border-bottom:1px solid #e0ebed; }
th { color:#254857; background:#edf5f6; }
tbody tr:last-child td { border:0; }
tbody tr:nth-child(even) { background:#f8fbfb; }
.samples-title { margin:0 0 9px; }
.empty { color:var(--muted); padding:13px; }
@media(max-width:700px) { .wrap { width:calc(100% - 24px); } .metrics { grid-template-columns:repeat(2,minmax(0,1fr)); } .detail-grid { grid-template-columns:minmax(0,1fr); } .panel { padding:12px; } }
</style>
</head>
<body>
<header><div class="wrap hero">
  <div><h1>Database Smart Parking</h1><p>Sơ đồ khóa ngoại và dữ liệu diễn tập từ PostgreSQL trong Docker.</p></div>
  <div class="source"><strong id="source"></strong><small id="captured"></small></div>
</div></header>
<main class="wrap">
  <dl id="metrics" class="metrics"></dl>
  <section class="panel" aria-labelledby="graph-heading">
    <div class="heading">
      <div><h2 id="graph-heading">Sơ đồ quan hệ</h2><p>Chọn một bảng để xem cột, khóa ngoại và các bản ghi mẫu.</p></div>
      <div class="table-actions"><label>Danh mục bảng <select id="table-picker"></select></label><a href="#chi-tiet">Xem dữ liệu</a></div>
    </div>
    <div class="scroll" role="region" aria-label="Sơ đồ bảng dữ liệu" tabindex="0">
      <div class="graph" id="graph"><canvas id="links" aria-hidden="true"></canvas></div>
    </div>
    <p class="legend">Mũi tên đi từ bảng có khóa ngoại đến bảng được tham chiếu. PK là khóa chính. FK là khóa ngoại.</p>
  </section>
  <section class="panel" id="chi-tiet" aria-labelledby="detail-name">
    <div class="heading"><div><h2 id="detail-name"></h2><p id="detail-label"></p></div></div>
    <h3 class="samples-title">Bản ghi mẫu</h3>
    <div class="scroll" id="records" tabindex="0" aria-label="Bản ghi mẫu"></div>
    <div class="detail-grid">
      <div><h3>Các cột</h3><div id="columns" class="scroll" tabindex="0" aria-label="Danh sách cột"></div></div>
      <div><h3>Quan hệ khóa ngoại</h3><ul id="relations"></ul></div>
    </div>
  </section>
</main>
<script id="snapshot" type="application/json">__SNAPSHOT__</script>
<script>
const data = JSON.parse(document.getElementById('snapshot').textContent);
const labels = {
  AspNetUsers:'Tài khoản', Vehicles:'Xe', Reservations:'Lịch giữ chỗ', ParkingSessions:'Lượt gửi thực tế',
  StaffParkingLots:'Nhân viên phụ trách', ParkingLots:'Bãi đỗ', ParkingSpots:'Ô đỗ', Payments:'Phiếu thanh toán',
  AccountProfiles:'Hồ sơ', WalletTopUps:'Nạp số dư', ForecastObservations:'Quan sát công suất',
  ParkingExtensions:'Gia hạn', BankReceipts:'Mã đối soát', AspNetRoles:'Vai trò'
};
const graphOrder = [
  'AspNetUsers','Vehicles','Reservations','ParkingSessions',
  'StaffParkingLots','ParkingLots','ParkingSpots','Payments',
  'AccountProfiles','WalletTopUps','ForecastObservations','ParkingExtensions'
];
const tableMap = new Map(data.tables.map(table => [table.name,table]));
const tableLinks = data.links || [];
const picker = document.getElementById('table-picker');
const graph = document.getElementById('graph');
const canvas = document.getElementById('links');
const nodes = new Map();
let selected = tableMap.has('Reservations') ? 'Reservations' : data.tables[0].name;

function element(tag, value) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
}

const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  timeZone:'Asia/Ho_Chi_Minh', dateStyle:'short', timeStyle:'short'
});
document.getElementById('source').textContent = data.source + ' · PostgreSQL ' + data.version.split(' ')[0];
document.getElementById('captured').textContent = 'Chỉ đọc · ' + dateFormat.format(new Date(data.asOf)) + ' giờ Việt Nam';
const metrics = document.getElementById('metrics');
for (const [key,label] of [['lots','Bãi đỗ'],['spots','Ô đỗ'],['accounts','Tài khoản diễn tập'],['bookings','Lịch đặt diễn tập']]) {
  const item = element('div');
  item.append(element('dt',label),element('dd',new Intl.NumberFormat('vi-VN').format(data.metrics[key])));
  metrics.append(item);
}
for (const {name} of data.tables) {
  const option = element('option', labels[name] ? labels[name] + ' · ' + name : name);
  option.value = name;
  picker.append(option);
}
picker.addEventListener('change', () => show(picker.value));
for (const name of graphOrder.filter(name => tableMap.has(name))) {
  const node = element('button');
  node.type = 'button';
  node.className = 'node';
  node.append(element('strong',name),element('span',labels[name]));
  node.addEventListener('click', () => show(name));
  graph.append(node);
  nodes.set(name,node);
}

function buildTable(headers, rows) {
  const table = element('table');
  const head = table.createTHead().insertRow();
  for (const title of headers) head.append(element('th',title));
  const body = table.createTBody();
  for (const row of rows) {
    const line = body.insertRow();
    for (const value of row) line.insertCell().textContent = value;
  }
  return table;
}

const columnLabels = {
  PlateNumber:'Biển số', Spot:'Ô đỗ', Lot:'Bãi', SpotCount:'Số ô',
  Type:'Loại xe', Code:'Mã ô', Name:'Tên', Status:'Trạng thái',
  StartUtc:'Giờ đến', EndUtc:'Giờ hẹn lấy', PreviousEndUtc:'Giờ hẹn cũ', RequestedEndUtc:'Đề xuất giờ lấy',
  CheckInUtc:'Giờ vào', CheckOutUtc:'Giờ ra', CreatedAtUtc:'Giờ tạo', ApprovedAtUtc:'Giờ duyệt',
  PaidAtUtc:'Giờ thu', Fee:'Tổng phí', Amount:'Số tiền', Method:'Phương thức',
  BankTransferRequestedAtUtc:'Chờ đối soát từ', TransferReference:'Nội dung chuyển', EstimatedFee:'Phí dự kiến',
  DepositApplied:'Đã trừ cọc', CapturedDeposit:'Cọc thực thu', DepositAmount:'Tiền cọc', IsActive:'Hoạt động', Role:'Vai trò'
};
const reservationStates = ['','Đã xác nhận','Đã hủy','Đã nhận xe','Chờ duyệt','Từ chối','Hết hạn','Vắng mặt'];
const extensionStates = ['','Chờ duyệt','Đã duyệt','Từ chối','Đã hủy'];
const methods = ['','Tiền mặt','Thẻ mô phỏng','VietQR','Số dư','Cọc'];
const moneyFields = new Set(['Fee','Amount','DepositApplied','CapturedDeposit','DepositAmount','EstimatedFee']);
function format(key,value) {
  if (value === null) return '—';
  if (key.endsWith('Utc')) return dateFormat.format(new Date(value));
  if (moneyFields.has(key)) return new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(value);
  if (key === 'Status') return (selected === 'Reservations' ? reservationStates : extensionStates)[value] || value;
  if (key === 'Method') return methods[value] || value;
  if (key === 'Type') return value === 1 ? 'Xe máy' : value === 2 ? 'Ô tô' : value;
  if (typeof value === 'boolean') return value ? 'Có' : 'Không';
  return value;
}

function show(name) {
  if (!tableMap.has(name)) return;
  selected = name;
  picker.value = name;
  const table = tableMap.get(name);
  const connected = tableLinks.filter(link => link.from === name || link.to === name);
  for (const [key,node] of nodes) {
    node.setAttribute('aria-pressed',String(key === name));
    node.classList.toggle('related',connected.some(link => link.from === key || link.to === key));
  }
  document.getElementById('detail-name').textContent = name;
  document.getElementById('detail-label').textContent = (labels[name] ? labels[name] + ' · ' : '') + table.columns.length + ' cột';
  document.getElementById('columns').replaceChildren(buildTable(
    ['Tên cột','Kiểu dữ liệu','Khóa','Cho phép trống'],
    table.columns.map(column => [column.name,column.type,[column.pk && 'PK',column.fk && 'FK'].filter(Boolean).join(' · ') || '—',column.nullable ? 'Có' : 'Không'])
  ));
  const relations = document.getElementById('relations');
  relations.replaceChildren(...connected.map(link => {
    const row = element('li');
    row.append(element('code',link.from + '.' + link.column),document.createTextNode(' → '),element('code',link.to + '.' + link.target));
    return row;
  }));
  if (!connected.length) relations.append(element('li','Bảng không có khóa ngoại trong sơ đồ.'));
  const records = document.getElementById('records');
  const rows = data.samples[name] || [];
  if (rows.length) {
    const keys = Object.keys(rows[0]);
    records.replaceChildren(buildTable(keys.map(key => columnLabels[key] || key),rows.map(row => keys.map(key => format(key,row[key])))));
  } else {
    const empty = element('p','Chưa có bản ghi diễn tập để trình bày cho bảng này.');
    empty.className = 'empty';
    records.replaceChildren(empty);
  }
  drawConnections();
}

function drawConnections() {
  const bounds = graph.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = bounds.width * scale;
  canvas.height = bounds.height * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale,scale);
  const edges = tableLinks.filter(link => nodes.has(link.from) && nodes.has(link.to));
  const touching = link => link.from === selected || link.to === selected;
  edges.sort((a,b) => Number(touching(a))-Number(touching(b)));
  for (const edge of edges) {
    const a = nodes.get(edge.from).getBoundingClientRect();
    const b = nodes.get(edge.to).getBoundingClientRect();
    const sameRow = Math.abs(a.top - b.top) < 5;
    const sameColumn = Math.abs(a.left - b.left) < 5;
    const bypassRow = sameRow && Math.abs(a.left - b.left) > a.width * 1.8;
    const bypassColumn = sameColumn && Math.abs(a.top - b.top) > a.height * 2;
    // Các liên kết dài đi vòng qua khoảng trống để đường nối không bị thẻ ở giữa che.
    const horizontal = bypassColumn || (!bypassRow && (sameRow || Math.abs(a.left-b.left) > Math.abs(a.top-b.top) * 1.35));
    const forward = horizontal ? b.left > a.left : b.top > a.top;
    const direction = forward ? 1 : -1;
    const x1 = (horizontal ? (bypassColumn || !forward ? a.left : a.right) : a.left + a.width / 2) - bounds.left;
    const y1 = (horizontal ? a.top + a.height / 2 : (bypassRow || !forward ? a.top : a.bottom)) - bounds.top;
    const x2 = (horizontal ? (bypassColumn || forward ? b.left : b.right) : b.left + b.width / 2) - bounds.left;
    const y2 = (horizontal ? b.top + b.height / 2 : (bypassRow || forward ? b.top : b.bottom)) - bounds.top;
    const control = horizontal ? (x1+x2)/2 : (y1+y2)/2;
    ctx.beginPath();
    ctx.lineWidth = touching(edge) ? 2.2 : 1.3;
    ctx.strokeStyle = touching(edge) ? '#0d7368' : '#97adb6';
    ctx.moveTo(x1,y1);
    if (bypassRow) {
      const lane = y1 - (Math.abs(x1 - x2) > a.width * 2.5 ? 15 : 8);
      ctx.lineTo(x1,lane);
      ctx.lineTo(x2,lane);
      ctx.lineTo(x2,y2);
    } else if (bypassColumn) {
      ctx.lineTo(x1-9,y1);
      ctx.lineTo(x2-9,y2);
      ctx.lineTo(x2,y2);
    } else if (horizontal) ctx.bezierCurveTo(control,y1,control,y2,x2,y2);
    else ctx.bezierCurveTo(x1,control,x2,control,x2,y2);
    ctx.stroke();
    const dx = horizontal ? (bypassColumn ? 1 : direction) : 0;
    const dy = horizontal ? 0 : (bypassRow ? 1 : direction);
    ctx.beginPath();
    ctx.moveTo(x2,y2);
    ctx.lineTo(x2-7*dx+4*dy,y2-7*dy-4*dx);
    ctx.lineTo(x2-7*dx-4*dy,y2-7*dy+4*dx);
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fill();
  }
}
new ResizeObserver(drawConnections).observe(graph);
show(selected);
</script>
</body>
</html>
'@

$viewPath = Join-Path ([IO.Path]::GetTempPath()) 'SmartParking-Database-Demo.html'
Set-Content -LiteralPath $viewPath -Value $html.Replace('__SNAPSHOT__', $snapshot) -Encoding UTF8
if (-not $NoOpen) { Invoke-Item -LiteralPath $viewPath }
Write-Output $viewPath
