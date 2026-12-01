BEGIN;

-- =====================================================================
-- 1. LÀM SẠCH DỮ LIỆU & RESET SEQUENCE
-- =====================================================================
TRUNCATE TABLE 
    audit_logs, notifications, work_order_parts, asset_bom, inventory_transactions, 
    work_order_checklists, downtime_events, alerts, work_orders, telemetry_logs, 
    asset_thresholds, schedule_parts, maintenance_schedules, spare_parts, 
    asset_details, assets, failure_codes, locations, user_shifts, work_shifts, 
    password_forgets, user_specialties, users, specialties 
RESTART IDENTITY CASCADE;

-- =====================================================================
-- 2. DANH MỤC CHUYÊN MÔN & NHÂN SỰ (20 NHÂN VIÊN ĐA VAI TRÒ)
-- =====================================================================
INSERT INTO specialties (name, is_active) VALUES
('Cơ khí (Mechanical)', true),
('Điện công nghiệp (Electrical)', true),
('Tự động hóa (PLC/SCADA)', true),
('Thủy lực - Khí nén (Hydraulics)', true),
('Điện lạnh (HVAC)', true),
('Công nghệ thông tin (IT Support)', true),
('Hàn & Gia công kim loại (Welding)', false); -- Test chuyên môn đã ngưng hoạt động

INSERT INTO users (employee_code, full_name, email, password_hash, phone, role, is_available, must_change_password, failed_login_attempts, is_active, last_login_at) VALUES
-- Admin & Managers
('ADM001', 'Nguyễn Thành Trung', 'trung.admin@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000001', 'ADMIN', true, false, 0, true, now() - interval '1 hour'),
('MNG001', 'Trần Văn Quản', 'quan.tran@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000002', 'MANAGER', true, false, 0, true, now() - interval '2 hours'),
('MNG002', 'Lê Thị Trưởng', 'truong.le@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000003', 'MANAGER', true, false, 0, true, now() - interval '5 hours'),
-- Technicians (Đa dạng trạng thái rảnh/bận, bị khóa, mới tạo)
('TEC001', 'Phạm Minh Kỹ', 'ky.pham@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000004', 'TECHNICIAN', true, false, 0, true, now() - interval '30 minutes'),
('TEC002', 'Hoàng Văn Máy', 'may.hoang@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000005', 'TECHNICIAN', false, false, 0, true, now() - interval '15 minutes'), -- Đang bận xử lý ca
('TEC003', 'Đặng Quốc Điện', 'dien.dang@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000006', 'TECHNICIAN', true, false, 0, true, now() - interval '3 hours'),
('TEC004', 'Vũ Tự Động', 'dong.vu@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000007', 'TECHNICIAN', true, false, 0, true, now() - interval '1 day'),
('TEC005', 'Đỗ Thủy Lực', 'luc.do@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000008', 'TECHNICIAN', false, false, 0, true, now() - interval '45 minutes'),
('TEC006', 'Ngô Điện Lạnh', 'lanh.ngo@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000009', 'TECHNICIAN', true, true, 0, true, NULL), -- Mới tạo, bắt buộc đổi MK
('TEC007', 'Bùi Cơ Khí', 'khi.bui@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000010', 'TECHNICIAN', true, false, 2, true, now() - interval '2 days'),
('TEC008', 'Lý Bảo Trì', 'tri.ly@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000011', 'TECHNICIAN', true, false, 0, true, now() - interval '4 hours'),
('TEC009', 'Trịnh Công Nghệ', 'nghe.trinh@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000012', 'TECHNICIAN', false, false, 5, false, now() - interval '15 days'), -- Đã nghỉ việc / khóa
-- Inventory Staff
('INV001', 'Bùi Thị Kho', 'kho.bui@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000013', 'INVENTORY_STAFF', true, false, 0, true, now() - interval '1 hour'),
('INV002', 'Phan Vật Tư', 'tu.phan@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000014', 'INVENTORY_STAFF', true, false, 0, true, now() - interval '6 hours'),
-- Operating Staff
('STF001', 'Ngô Vận Hành', 'hanh.ngo@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000015', 'STAFF', true, false, 0, true, now() - interval '20 minutes'),
('STF002', 'Dương Sản Xuất', 'xuat.duong@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000016', 'STAFF', true, false, 0, true, now() - interval '2 hours'),
('STF003', 'Hồ Đóng Gói', 'goi.ho@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000017', 'STAFF', true, false, 0, true, now() - interval '1 day'),
('STF004', 'Võ Dây Chuyền', 'chuyen.vo@risova.vn', '$2a$12$DummyHashStringForPassword', '0901000018', 'STAFF', true, false, 0, true, now() - interval '3 days');

-- Gán kỹ năng chuyên môn (Skill level 1-5) cho Technicians (user_id từ 4 -> 12)
INSERT INTO user_specialties (user_id, specialty_id, skill_level) VALUES
(4, 1, 5), (4, 4, 3),
(5, 1, 4), (5, 2, 2),
(6, 2, 5), (6, 3, 4),
(7, 3, 5), (7, 6, 4),
(8, 4, 5), (8, 1, 3),
(9, 5, 4), (9, 2, 3),
(10, 1, 3), (10, 5, 2),
(11, 2, 4), (11, 6, 5),
(12, 1, 2);

-- Token quên mật khẩu (test cả còn hạn và hết hạn)
INSERT INTO password_forgets (user_id, token_hash, failed_attempts, expires_at, is_used) VALUES
(10, '$2a$12$ResetTokenHashValid123456', 1, now() + interval '4 minutes', false),
(16, '$2a$12$ResetTokenHashExpired9876', 0, now() - interval '10 minutes', false);

-- Ca làm việc & Lịch trực 14 ngày (7 ngày trước -> 7 ngày tới)
INSERT INTO work_shifts (name, start_time, end_time) VALUES
('Ca 1 (Sáng)', '06:00', '14:00'),
('Ca 2 (Chiều)', '14:00', '22:00'),
('Ca 3 (Đêm)', '22:00', '06:00'),
('Ca Hành Chính', '08:00', '17:00');

INSERT INTO user_shifts (user_id, shift_id, work_date)
SELECT 
    u.id,
    ((u.id + d) % 4) + 1,
    current_date + d
FROM users u
CROSS JOIN generate_series(-7, 7) AS d
WHERE u.is_active = true AND u.role IN ('TECHNICIAN', 'INVENTORY_STAFF', 'STAFF');

-- =====================================================================
-- 3. CÂY VỊ TRÍ (2 NHÀ MÁY - 12 NODE) & MÃ LỖI
-- =====================================================================
INSERT INTO locations (id, code, name, location_type, parent_id, description) VALUES
(1,  'PLT-HCM',  'Nhà máy chính TP.HCM', 'PLANT', NULL, 'Cơ sở sản xuất trọng điểm miền Nam'),
(2,  'PLT-BD',   'Nhà máy Bình Dương',   'PLANT', NULL, 'Cơ sở gia công cơ khí & tự động hóa'),
(3,  'ZON-SX1',  'Xưởng Sản Xuất 1',     'ZONE',  1,    'Khu vực lắp ráp linh kiện điện tử'),
(4,  'ZON-DG',   'Xưởng Đóng Gói',       'ZONE',  1,    'Khu vực đóng gói thành phẩm tự động'),
(5,  'ZON-PT',   'Khu Phụ Trợ (Utilities)', 'ZONE', 1,  'Trạm biến áp, máy nén khí trung tâm, Chiller'),
(6,  'ZON-CK',   'Xưởng Gia Công Cơ Khí','ZONE',  2,    'Khu máy CNC và ép thủy lực'),
(7,  'LIN-A',    'Dây chuyền Lắp ráp A', 'LINE',  3,    'Dây chuyền SMT tốc độ cao'),
(8,  'LIN-B',    'Dây chuyền Lắp ráp B', 'LINE',  3,    'Dây chuyền lắp ráp bán tự động'),
(9,  'LIN-PKG1', 'Dây chuyền Đóng gói 1','LINE',  4,    'Đóng thùng carton và dán nhãn tự động'),
(10, 'LIN-PKG2', 'Dây chuyền Đóng gói 2','LINE',  4,    'Quấn màng pallet tự động'),
(11, 'LIN-CNC1', 'Tổ Máy Phay CNC 01',   'LINE',  6,    'Cụm 5 máy phay CNC 5 trục'),
(12, 'LIN-HYD1', 'Tổ Máy Ép Thủy Lực',   'LINE',  6,    'Cụm máy ép 200 tấn');
SELECT setval('locations_id_seq', (SELECT MAX(id) FROM locations));

INSERT INTO failure_codes (code, name, category) VALUES
('ERR-MECH-01', 'Kẹt vòng bi, khô mỡ bôi trơn', 'Cơ khí'),
('ERR-MECH-02', 'Đứt hoặc chùng dây curoa truyền động', 'Cơ khí'),
('ERR-MECH-03', 'Mòn bánh răng hộp giảm tốc', 'Cơ khí'),
('ERR-ELEC-01', 'Nhảy Aptomat (MCB/MCCB) do quá tải', 'Điện'),
('ERR-ELEC-02', 'Cháy bo mạch công suất biến tần (Inverter)', 'Điện'),
('ERR-ELEC-03', 'Chạm chập cuộn dây động cơ 3 pha', 'Điện'),
('ERR-SENS-01', 'Cảm biến quang không nhận tín hiệu / lệch tia', 'Tự động hóa'),
('ERR-SENS-02', 'Mất kết nối truyền thông Modbus/Profinet PLC', 'Tự động hóa'),
('ERR-PNUM-01', 'Rò rỉ khí nén tại phớt xi lanh', 'Khí nén - Thủy lực'),
('ERR-HYD-01',  'Sụt áp bơm thủy lực do nghẹt lọc dầu', 'Khí nén - Thủy lực'),
('ERR-HVAC-01', 'Áp suất gas lạnh thấp / bám tuyết dàn bay hơi', 'Điện lạnh');

-- =====================================================================
-- 4. KHO VẬT TƯ (20 MÃ VẬT TƯ ĐA DẠNG MỨC TỒN KHO)
-- =====================================================================
INSERT INTO spare_parts (part_code, name, unit, quantity_in_stock, reserved_quantity, min_stock_level, unit_price, is_active) VALUES
('BRG-6205', 'Vòng bi cầu SKF 6205-2Z', 'Cái', 150, 0, 20, 120000, true),
('BRG-6206', 'Vòng bi cầu NSK 6206-DDU', 'Cái', 85, 0, 15, 145000, true),
('BRG-22210','Vòng bi tang trống SKF 22210', 'Cái', 12, 0, 10, 680000, true),
('BLT-A45',  'Dây curoa thang Mitsuboshi A45', 'Sợi', 50, 0, 10, 85000, true),
('BLT-HTD',  'Dây đai răng đồng bộ HTD 8M', 'Sợi', 4, 0, 8, 320000, true), -- Sắp hết hàng (Low stock)
('SNS-OMR',  'Cảm biến quang Omron E3Z-D61', 'Cái', 25, 0, 5, 450000, true),
('SNS-PRX',  'Cảm biến tiệm cận Autonics PR18', 'Cái', 30, 0, 6, 280000, true),
('SNS-PT100','Đầu dò nhiệt độ PT100 3 dây', 'Cái', 18, 0, 5, 350000, true),
('LUB-CST',  'Mỡ bôi trơn chịu nhiệt Castrol Spheerol', 'Hộp', 40, 0, 10, 250000, true),
('OIL-HYD46','Dầu thủy lực Shell Tellus S2 MX 46', 'Can 20L', 15, 0, 5, 1450000, true),
('VLV-PNU',  'Van điện từ khí nén SMC SY5120', 'Cái', 15, 0, 5, 800000, true),
('CYL-SMC',  'Xi lanh khí nén SMC CDQ2B40', 'Cái', 3, 0, 4, 1250000, true), -- Sắp hết hàng
('INV-DEL',  'Biến tần Delta VFD-EL 2.2kW', 'Cái', 5, 0, 2, 2850000, true),
('MCB-SCH',  'Aptomat 3 pha Schneider 32A', 'Cái', 22, 0, 5, 420000, true),
('CNT-MIT',  'Khởi động từ Mitsubishi S-T25', 'Cái', 16, 0, 4, 510000, true),
('FLT-AIR',  'Lọc tách dầu máy nén khí Atlas Copco', 'Cái', 2, 0, 3, 2100000, true), -- Sắp hết hàng
('GAS-R410', 'Gas lạnh R410A Ấn Độ', 'Bình', 8, 0, 3, 1850000, true),
('PLC-S712', 'Module mở rộng I/O Siemens SM1223', 'Cái', 2, 0, 1, 4500000, true),
('GSK-VIT',  'Bộ phớt chắn dầu Viton chịu nhiệt', 'Bộ', 35, 0, 10, 190000, true),
('OLD-PART', 'Rơ-le nhiệt đời cũ (Ngưng sử dụng)', 'Cái', 0, 0, 0, 150000, false);

-- =====================================================================
-- 5. CÂY TÀI SẢN 3 TẦNG (80 TÀI SẢN: 15 HỆ THỐNG -> 35 CỤM -> 30 THIẾT BỊ CON)
-- =====================================================================
DO $$
DECLARE
    loc_arr int[] := ARRAY[5, 7, 8, 9, 10, 11, 12];
    spec_arr int[] := ARRAY[1, 2, 3, 4, 5];
    i int;
    v_parent int;
BEGIN
    -- Tầng 1: 15 Hệ thống chính (ID 1..15)
    FOR i IN 1..15 LOOP
        INSERT INTO assets (asset_code, name, location_id, parent_asset_id, priority, required_specialty_id, status, current_meter, meter_unit, qr_code_url, installed_date, warranty_expiry)
        VALUES (
            'SYS-' || to_char(i, 'FM000'),
            'Hệ thống ' || (ARRAY['Băng tải trung tâm', 'Máy nén khí trục vít', 'Trạm bơm tăng áp', 'Robot gắp sản phẩm', 'Lò sấy hồng ngoại', 'Chiller làm mát nước', 'Máy phay CNC 5 trục', 'Máy ép thủy lực 200T'])[((i-1)%8)+1] || ' #' || i,
            loc_arr[((i-1)%7)+1],
            NULL,
            (ARRAY['HIGH', 'CRITICAL', 'CRITICAL', 'MEDIUM']::priority[])[((i-1)%4)+1],
            spec_arr[((i-1)%5)+1],
            (ARRAY['ACTIVE', 'ACTIVE', 'ACTIVE', 'MAINTENANCE', 'BROKEN']::asset_status[])[((i-1)%5)+1],
            round((random() * 8000 + 1000)::numeric, 2),
            'HOURS',
            'https://risova.vn/qr/SYS-' || to_char(i, 'FM000'),
            current_date - (700 + i * 20),
            current_date + (i * 30 - 150) -- Có máy còn bảo hành, có máy hết bảo hành
        );
    END LOOP;

    -- Tầng 2: 35 Cụm thiết bị thuộc Hệ thống (ID 16..50)
    FOR i IN 16..50 LOOP
        v_parent := ((i - 16) % 15) + 1;
        INSERT INTO assets (asset_code, name, location_id, parent_asset_id, priority, required_specialty_id, status, current_meter, meter_unit, qr_code_url, installed_date, warranty_expiry)
        VALUES (
            'UNT-' || to_char(i, 'FM000'),
            (ARRAY['Cụm động cơ truyền động', 'Tủ điện điều khiển PLC', 'Cụm van thủy lực', 'Đầu nén khí cao áp', 'Dàn trao đổi nhiệt', 'Trục chính Spindle'])[((i-16)%6)+1] || ' #' || i,
            (SELECT location_id FROM assets WHERE id = v_parent),
            v_parent,
            (ARRAY['MEDIUM', 'HIGH', 'LOW', 'CRITICAL']::priority[])[((i-16)%4)+1],
            spec_arr[((i-16)%5)+1],
            (ARRAY['ACTIVE', 'ACTIVE', 'ACTIVE', 'ACTIVE', 'MAINTENANCE', 'BROKEN']::asset_status[])[((i-16)%6)+1],
            round((random() * 6000 + 500)::numeric, 2),
            'HOURS',
            'https://risova.vn/qr/UNT-' || to_char(i, 'FM000'),
            current_date - (500 + i * 10),
            current_date + (i * 15 - 200)
        );
    END LOOP;

    -- Tầng 3: 30 Linh kiện / Thiết bị con (ID 51..80)
    FOR i IN 51..80 LOOP
        v_parent := ((i - 51) % 35) + 16;
        INSERT INTO assets (asset_code, name, location_id, parent_asset_id, priority, required_specialty_id, status, current_meter, meter_unit, qr_code_url, installed_date)
        VALUES (
            'CMP-' || to_char(i, 'FM000'),
            (ARRAY['Biến tần điều tốc', 'Cảm biến áp suất đường ống', 'Bơm dầu bôi trơn', 'Xi lanh kẹp phôi', 'Quạt giải nhiệt tủ điện'])[((i-51)%5)+1] || ' #' || i,
            (SELECT location_id FROM assets WHERE id = v_parent),
            v_parent,
            'LOW',
            spec_arr[((i-51)%5)+1],
            CASE WHEN i >= 78 THEN 'RETIRED'::asset_status ELSE 'ACTIVE'::asset_status END, -- Test thiết bị đã thanh lý
            round((random() * 4000 + 200)::numeric, 2),
            'HOURS',
            'https://risova.vn/qr/CMP-' || to_char(i, 'FM000'),
            current_date - (300 + i * 5)
        );
    END LOOP;
END $$;

-- Thông số kỹ thuật chi tiết & BOM định mức
INSERT INTO asset_details (asset_id, manufacturer, model, serial_number, description, purchase_date, purchase_price, image_url, document_url)
SELECT 
    id,
    (ARRAY['Siemens', 'ABB', 'Mitsubishi', 'Atlas Copco', 'Omron', 'Schneider', 'Festo'])[((id-1)%7)+1],
    'MOD-' || upper(substr(md5(id::text), 1, 6)),
    'SN-2025-' || to_char(id, 'FM00000'),
    'Thiết bị công nghiệp tiêu chuẩn ISO, vận hành liên tục 3 ca tại nhà máy.',
    installed_date - 15,
    round((random() * 150000000 + 5000000)::numeric, 2),
    'https://cdn.risova.vn/assets/img_' || id || '.jpg',
    'https://cdn.risova.vn/manuals/doc_' || id || '.pdf'
FROM assets;

INSERT INTO asset_bom (asset_id, part_id, standard_quantity)
SELECT a.id, p.id, ((a.id + p.id) % 4) + 1
FROM assets a
CROSS JOIN spare_parts p
WHERE p.is_active = true AND ((a.id * 7 + p.id * 3) % 11) = 0;

-- =====================================================================
-- 6. NGƯỠNG CẢNH BÁO IOT & 20.000 DỮ LIỆU TELEMETRY (CÓ CẢ IOT & MANUAL)
-- =====================================================================
INSERT INTO asset_thresholds (asset_id, metric_type, unit, warning_limit, danger_limit)
SELECT id, 'TEMPERATURE', 'Celsius', 70.0, 85.0 FROM assets WHERE id <= 50;

INSERT INTO asset_thresholds (asset_id, metric_type, unit, warning_limit, danger_limit)
SELECT id, 'VIBRATION', 'mm/s', 4.5, 7.1 FROM assets WHERE id <= 35;

INSERT INTO asset_thresholds (asset_id, metric_type, unit, warning_limit, danger_limit)
SELECT id, 'PRESSURE', 'Bar', 8.5, 10.0 FROM assets WHERE id % 4 = 0 AND id <= 40;

INSERT INTO telemetry_logs (asset_id, metric_type, unit, value, source, recorded_by, recorded_at)
SELECT 
    t.asset_id,
    t.metric_type,
    t.unit,
    -- Tạo phân phối giá trị thực tế: phần lớn bình thường, một số vượt warning/danger
    round((
        CASE 
            WHEN random() < 0.05 THEN t.danger_limit + random() * 10
            WHEN random() < 0.15 THEN t.warning_limit + random() * (t.danger_limit - t.warning_limit)
            ELSE t.warning_limit * (0.5 + random() * 0.45)
        END
    )::numeric, 2),
    CASE WHEN g % 10 = 0 THEN 'MANUAL'::telemetry_source ELSE 'IOT_SENSOR'::telemetry_source END,
    CASE WHEN g % 10 = 0 THEN (ARRAY[4, 5, 6, 15, 16])[((g/10)%5)+1] ELSE NULL END,
    now() - (random() * 60 || ' days')::interval
FROM generate_series(1, 20000) AS g
JOIN asset_thresholds t ON t.id = ((g - 1) % (SELECT MAX(id) FROM asset_thresholds)) + 1;

-- =====================================================================
-- 7. LỊCH BẢO DƯỠNG ĐỊNH KỲ (60 LỊCH: TIME_BASED, METER_BASED, HYBRID)
-- =====================================================================
INSERT INTO maintenance_schedules (
    asset_id, title, schedule_type, assigned_specialty_id, 
    frequency_days, last_completed_date, next_due_date, generate_lead_days,
    meter_interval, last_pm_meter, next_due_meter, generate_lead_meter,
    estimated_duration_hours, is_active
)
SELECT 
    a.id,
    'Bảo dưỡng định kỳ ' || a.name,
    CASE 
        WHEN a.id % 3 = 1 THEN 'TIME_BASED'::schedule_type
        WHEN a.id % 3 = 2 THEN 'METER_BASED'::schedule_type
        ELSE 'HYBRID'::schedule_type
    END,
    a.required_specialty_id,
    -- Time-based fields
    CASE WHEN a.id % 3 <> 2 THEN (ARRAY[30, 60, 90, 180])[((a.id)%4)+1] ELSE NULL END,
    now() - interval '35 days',
    -- Cố tình tạo một số lịch sắp đến hạn trong 1-5 ngày tới để test Auto-Generate WO
    CASE WHEN a.id % 3 <> 2 THEN now() + ((a.id % 25) - 3 || ' days')::interval ELSE NULL END,
    7,
    -- Meter-based fields
    CASE WHEN a.id % 3 <> 1 THEN 500.0 ELSE NULL END,
    GREATEST(0, a.current_meter - 460.0),
    CASE WHEN a.id % 3 <> 1 THEN GREATEST(0, a.current_meter - 460.0) + 500.0 ELSE NULL END, -- Chỉ còn 40h là tới hạn (trong lead_meter = 50)
    CASE WHEN a.id % 3 <> 1 THEN 50.0 ELSE NULL END,
    round((1.5 + (a.id % 4) * 0.5)::numeric, 1),
    a.status <> 'RETIRED'
FROM assets a
WHERE a.id <= 60;

-- Vật tư chuẩn cho từng lịch bảo dưỡng (schedule_parts)
INSERT INTO schedule_parts (schedule_id, part_id, quantity)
SELECT ms.id, p.id, ((ms.id + p.id) % 3) + 1
FROM maintenance_schedules ms
JOIN spare_parts p ON p.id = ((ms.id * 3) % 18) + 1
WHERE p.is_active = true;

-- =====================================================================
-- 8. 1.500 PHIẾU CÔNG VIỆC (WORK ORDERS) PHỦ KÍN 7 TRẠNG THÁI & CHECKLIST
-- =====================================================================
DO $$
DECLARE
    i int;
    v_asset int;
    v_sched int;
    v_type wo_type;
    v_stat wo_status;
    v_prio priority;
    v_tech int;
    v_created timestamp;
    v_sched_start timestamp;
    v_actual_start timestamp;
    v_actual_end timestamp;
    v_labor numeric;
BEGIN
    FOR i IN 1..1500 LOOP
        v_asset := ((i * 13) % 77) + 1; -- Chỉ gán cho các máy chưa RETIRED
        v_type := (ARRAY['PREVENTIVE', 'PREVENTIVE', 'REPAIR', 'REPAIR', 'EMERGENCY']::wo_type[])[(i % 5) + 1];
        v_prio := (ARRAY['LOW', 'MEDIUM', 'MEDIUM', 'HIGH', 'CRITICAL']::priority[])[(i % 5) + 1];
        
        -- Phân bổ trạng thái thực tế: ~65% đã hoàn thành/đóng, ~35% đang vận hành/mở/tạm hoãn/hủy
        v_stat := (ARRAY[
            'CLOSED', 'CLOSED', 'CLOSED', 'CLOSED', 'CLOSED',
            'COMPLETED', 'COMPLETED',
            'IN_PROGRESS', 'IN_PROGRESS',
            'ASSIGNED', 'OPEN', 'ON_HOLD', 'CANCELLED'
        ]::wo_status[])[(i % 13) + 1];

        v_sched := CASE WHEN v_type = 'PREVENTIVE' THEN (SELECT id FROM maintenance_schedules WHERE asset_id = v_asset LIMIT 1) ELSE NULL END;
        v_tech := ((i % 8) + 4); -- Technician IDs 4..11
        
        v_created := now() - (random() * 180 + 1 || ' days')::interval;
        v_sched_start := v_created + (random() * 48 || ' hours')::interval;
        v_actual_start := v_sched_start + (random() * 12 || ' hours')::interval;
        v_labor := round((random() * 8 + 0.5)::numeric, 2);
        v_actual_end := v_actual_start + (v_labor || ' hours')::interval;

        INSERT INTO work_orders (
            wo_code, asset_id, schedule_id, title, description, wo_type, priority, status,
            failure_code_id, root_cause, resolution_notes, hold_reason, cancel_reason,
            reported_by, assigned_to, verified_by,
            scheduled_start, scheduled_end, actual_start, actual_end,
            labor_hours, estimated_cost, actual_cost, created_at, closed_at
        ) VALUES (
            'WO-2026-' || to_char(i, 'FM00000'),
            v_asset,
            v_sched,
            CASE v_type 
                WHEN 'PREVENTIVE' THEN 'Bảo dưỡng định kỳ - ' || (SELECT name FROM assets WHERE id = v_asset)
                WHEN 'REPAIR' THEN 'Sửa chữa sự cố - ' || (SELECT name FROM assets WHERE id = v_asset)
                ELSE 'XỬ LÝ KHẨN CẤP - ' || (SELECT name FROM assets WHERE id = v_asset)
            END,
            'Phiếu công việc được tạo tự động/thủ công trên hệ thống Risova CMMS.',
            v_type,
            v_prio,
            v_stat,
            CASE WHEN v_type <> 'PREVENTIVE' AND v_stat IN ('COMPLETED', 'CLOSED', 'IN_PROGRESS') THEN ((i % 11) + 1) ELSE NULL END,
            CASE WHEN v_type <> 'PREVENTIVE' AND v_stat IN ('COMPLETED', 'CLOSED') THEN 'Linh kiện hao mòn tự nhiên sau thời gian dài vận hành liên tục.' ELSE NULL END,
            CASE WHEN v_stat IN ('COMPLETED', 'CLOSED') THEN 'Đã kiểm tra thông số, thay thế vật tư đạt chuẩn và chạy thử ổn định.' ELSE NULL END,
            CASE WHEN v_stat = 'ON_HOLD' THEN (ARRAY['Chờ nhập vật tư thay thế từ nhà cung cấp', 'Dây chuyền đang chạy đơn hàng gấp, chưa thể dừng máy', 'Chờ chuyên gia hãng hỗ trợ kỹ thuật'])[(i%3)+1] ELSE NULL END,
            CASE WHEN v_stat = 'CANCELLED' THEN (ARRAY['Tạo trùng phiếu yêu cầu', 'Sự cố tự khắc phục sau khi reset hệ thống'])[(i%2)+1] ELSE NULL END,
            (ARRAY[15, 16, 17, 18])[(i % 4) + 1],
            CASE WHEN v_stat = 'OPEN' THEN NULL ELSE v_tech END,
            CASE WHEN v_stat = 'CLOSED' THEN (ARRAY[2, 3])[(i % 2) + 1] ELSE NULL END,
            v_sched_start,
            v_sched_start + interval '8 hours',
            CASE WHEN v_stat IN ('IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CLOSED') THEN v_actual_start ELSE NULL END,
            CASE WHEN v_stat IN ('COMPLETED', 'CLOSED') THEN v_actual_end ELSE NULL END,
            CASE WHEN v_stat IN ('COMPLETED', 'CLOSED') THEN v_labor ELSE 0 END,
            round((random() * 3000000 + 200000)::numeric, 2),
            CASE WHEN v_stat IN ('COMPLETED', 'CLOSED') THEN round((random() * 3500000 + 250000)::numeric, 2) ELSE NULL END,
            v_created,
            CASE WHEN v_stat = 'CLOSED' THEN v_actual_end + interval '2 hours' ELSE NULL END
        );
    END LOOP;
END $$;

-- Checklist thực hiện công việc (3-4 bước mỗi WO)
INSERT INTO work_order_checklists (work_order_id, completed_by, step_number, task_description, is_completed, evidence_image_url, completed_at, note)
SELECT 
    w.id,
    CASE WHEN w.status IN ('COMPLETED', 'CLOSED') OR (w.status = 'IN_PROGRESS' AND s <= 2) THEN w.assigned_to ELSE NULL END,
    s,
    CASE s
        WHEN 1 THEN 'Ngắt nguồn điện, khóa an toàn LOTO và treo biển cảnh báo'
        WHEN 2 THEN 'Kiểm tra tình trạng cơ khí, đo thông số điện áp/nhiệt độ'
        WHEN 3 THEN 'Vệ sinh công nghiệp, tra mỡ chịu nhiệt / thay thế linh kiện'
        ELSE 'Chạy thử không tải và có tải, nghiệm thu bàn giao vận hành'
    END,
    CASE WHEN w.status IN ('COMPLETED', 'CLOSED') OR (w.status = 'IN_PROGRESS' AND s <= 2) THEN true ELSE false END,
    CASE WHEN (w.status IN ('COMPLETED', 'CLOSED') AND s = 4) THEN 'https://cdn.risova.vn/evidence/wo_' || w.id || '.jpg' ELSE NULL END,
    CASE WHEN w.status IN ('COMPLETED', 'CLOSED') OR (w.status = 'IN_PROGRESS' AND s <= 2) THEN w.actual_start + (s * 20 || ' minutes')::interval ELSE NULL END,
    CASE WHEN w.status IN ('COMPLETED', 'CLOSED') AND s = 4 THEN 'Thông số vận hành đạt chuẩn nhà sản xuất' ELSE NULL END
FROM work_orders w
CROSS JOIN generate_series(1, 4) AS s
WHERE w.status <> 'CANCELLED';

-- =====================================================================
-- 9. SỰ KIỆN DỪNG MÁY (DOWNTIME EVENTS) CHO CÁC WO SỬA CHỮA / KHẨN CẤP
-- =====================================================================
INSERT INTO downtime_events (asset_id, work_order_id, started_at, ended_at)
SELECT 
    asset_id,
    id,
    COALESCE(actual_start, created_at) - interval '20 minutes',
    actual_end -- Nếu đang IN_PROGRESS hoặc ON_HOLD thì ended_at = NULL (máy vẫn đang dừng)
FROM work_orders
WHERE wo_type IN ('REPAIR', 'EMERGENCY') 
  AND status IN ('IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CLOSED');

-- =====================================================================
-- 10. CẢNH BÁO IOT (ALERTS - TUÂN THỦ UNIQUE ACTIVE PER THRESHOLD)
-- =====================================================================
-- Tạo cảnh báo RESOLVED trong quá khứ
INSERT INTO alerts (asset_id, threshold_id, level, status, trigger_value, triggered_at, acknowledged_by, acknowledged_at, resolved_at, work_order_id)
SELECT 
    t.asset_id,
    t.id,
    'DANGER'::alert_level,
    'RESOLVED'::alert_status,
    t.danger_limit + 6.5,
    w.created_at - interval '10 minutes',
    2,
    w.created_at - interval '5 minutes',
    w.actual_end,
    w.id
FROM asset_thresholds t
JOIN work_orders w ON w.asset_id = t.asset_id AND w.wo_type = 'EMERGENCY' AND w.status = 'CLOSED'
WHERE t.id <= 40;

-- Tạo tối đa 1 cảnh báo đang mở (OPEN hoặc ACKNOWLEDGED) cho mỗi cặp (asset_id, threshold_id)
INSERT INTO alerts (asset_id, threshold_id, level, status, trigger_value, triggered_at, acknowledged_by, acknowledged_at, work_order_id)
SELECT 
    t.asset_id,
    t.id,
    CASE WHEN t.id % 2 = 0 THEN 'DANGER'::alert_level ELSE 'WARNING'::alert_level END,
    CASE WHEN t.id % 3 = 0 THEN 'ACKNOWLEDGED'::alert_status ELSE 'OPEN'::alert_status END,
    CASE WHEN t.id % 2 = 0 THEN t.danger_limit + 4.2 ELSE t.warning_limit + 3.8 END,
    now() - (t.id * 15 || ' minutes')::interval,
    CASE WHEN t.id % 3 = 0 THEN 2 ELSE NULL END,
    CASE WHEN t.id % 3 = 0 THEN now() - (t.id * 10 || ' minutes')::interval ELSE NULL END,
    CASE WHEN t.id % 2 = 0 THEN (SELECT id FROM work_orders WHERE asset_id = t.asset_id AND status IN ('OPEN', 'ASSIGNED', 'IN_PROGRESS') LIMIT 1) ELSE NULL END
FROM asset_thresholds t
WHERE t.id <= 25;

-- =====================================================================
-- 11. VẬT TƯ TRONG PHIẾU CÔNG VIỆC & SỔ CÁI XUẤT NHẬP KHO ĐỒNG BỘ
-- =====================================================================
-- 11.1. Gán vật tư cho Work Orders theo đúng trạng thái thực tế
INSERT INTO work_order_parts (work_order_id, part_id, quantity_needed, quantity_issued, quantity_consumed, status, approved_by, approved_at)
SELECT 
    w.id,
    ((w.id * 5) % 19) + 1,
    ((w.id % 3) + 1)::numeric(12,3),
    CASE 
        WHEN w.status IN ('IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CLOSED') THEN ((w.id % 3) + 1)::numeric(12,3)
        ELSE 0
    END,
    CASE 
        WHEN w.status IN ('COMPLETED', 'CLOSED') THEN ((w.id % 3) + 1)::numeric(12,3)
        ELSE 0
    END,
    CASE 
        WHEN w.status IN ('COMPLETED', 'CLOSED') THEN 'CONSUMED'::wo_part_status
        WHEN w.status IN ('IN_PROGRESS', 'ON_HOLD') THEN 'ISSUED'::wo_part_status
        WHEN w.status IN ('OPEN', 'ASSIGNED') THEN 'RESERVED'::wo_part_status
        ELSE 'RELEASED'::wo_part_status
    END,
    CASE WHEN w.status <> 'OPEN' AND w.status <> 'CANCELLED' THEN 13 ELSE NULL END,
    CASE WHEN w.status <> 'OPEN' AND w.status <> 'CANCELLED' THEN w.created_at + interval '1 hour' ELSE NULL END
FROM work_orders w
WHERE w.id % 2 = 0;

-- 11.2. Nhập kho đầu kỳ lớn để đảm bảo đủ hàng cho lịch sử xuất
INSERT INTO inventory_transactions (part_id, transaction_type, quantity, performed_by, supplier_name, created_at)
SELECT 
    id,
    'RECEIPT'::inventory_txn_type,
    500.000,
    13,
    (ARRAY['Công ty TNHH SKF Việt Nam', 'Nhà phân phối Thiết bị Điện Schneider', 'Công ty Tự động hóa Omron VN'])[(id % 3) + 1],
    now() - interval '200 days'
FROM spare_parts
WHERE is_active = true;

-- 11.3. Ghi nhận giao dịch XUẤT KHO (ISSUE) cho các phiếu đã xuất vật tư
INSERT INTO inventory_transactions (part_id, work_order_id, transaction_type, quantity, performed_by, created_at)
SELECT 
    wop.part_id,
    wop.work_order_id,
    'ISSUE'::inventory_txn_type,
    -wop.quantity_issued,
    13,
    COALESCE(w.actual_start, w.created_at + interval '2 hours')
FROM work_order_parts wop
JOIN work_orders w ON w.id = wop.work_order_id
WHERE wop.quantity_issued > 0;

-- 11.4. Ghi nhận một số giao dịch TRẢ KHO (RETURN) và KIỂM KÊ ĐIỀU CHỈNH (ADJUSTMENT)
INSERT INTO inventory_transactions (part_id, work_order_id, transaction_type, quantity, performed_by, created_at)
SELECT 
    wop.part_id,
    wop.work_order_id,
    'RETURN'::inventory_txn_type,
    1.000,
    14,
    w.actual_end + interval '30 minutes'
FROM work_order_parts wop
JOIN work_orders w ON w.id = wop.work_order_id
WHERE wop.status = 'CONSUMED' AND wop.quantity_consumed >= 2
LIMIT 40;

INSERT INTO inventory_transactions (part_id, transaction_type, quantity, performed_by, supplier_name, created_at)
VALUES 
(1, 'ADJUSTMENT', -2.000, 13, 'Kiểm kê định kỳ Q3/2026 - Hư hỏng bao bì', now() - interval '15 days'),
(4, 'ADJUSTMENT', 3.000, 14, 'Kiểm kê định kỳ Q3/2026 - Tìm thấy lô tồn bổ sung', now() - interval '15 days');

-- 11.5. Đồng bộ ngược lại quantity_in_stock và reserved_quantity trên bảng spare_parts để số liệu khớp 100%
UPDATE spare_parts sp
SET 
    quantity_in_stock = COALESCE((
        SELECT SUM(quantity) FROM inventory_transactions it WHERE it.part_id = sp.id
    ), 0),
    reserved_quantity = COALESCE((
        SELECT SUM(quantity_needed) FROM work_order_parts wop 
        WHERE wop.part_id = sp.id AND wop.status = 'RESERVED'
    ), 0)
WHERE sp.is_active = true;

-- =====================================================================
-- 12. THÔNG BÁO (NOTIFICATIONS) & NHẬT KÝ HỆ THỐNG (AUDIT LOGS)
-- =====================================================================
INSERT INTO notifications (user_id, title, body, type, ref_type, ref_id, is_read, created_at, read_at)
SELECT 
    COALESCE(w.assigned_to, 2),
    CASE w.wo_type 
        WHEN 'EMERGENCY' THEN 'Cảnh báo khẩn cấp: ' || w.wo_code
        ELSE 'Phân công công việc mới: ' || w.wo_code
    END,
    'Bạn được giao xử lý phiếu "' || w.title || '" mức độ ưu tiên ' || w.priority,
    CASE WHEN w.wo_type = 'EMERGENCY' THEN 'ALERT_WO' ELSE 'WO_ASSIGNED' END,
    'WORK_ORDER',
    w.id,
    w.status IN ('COMPLETED', 'CLOSED'),
    w.created_at,
    CASE WHEN w.status IN ('COMPLETED', 'CLOSED') THEN w.created_at + interval '15 minutes' ELSE NULL END
FROM work_orders w
LIMIT 600;

INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_value, new_value, ip_address, created_at)
SELECT 
    COALESCE(w.verified_by, w.assigned_to, 1),
    'UPDATE_WO_STATUS',
    'work_orders',
    w.id::text,
    '{"status": "IN_PROGRESS"}'::jsonb,
    jsonb_build_object('status', w.status, 'wo_code', w.wo_code),
    '192.168.1.' || ((w.id % 250) + 1),
    COALESCE(w.closed_at, w.actual_end, w.updated_at)
FROM work_orders w
WHERE w.status IN ('COMPLETED', 'CLOSED', 'ON_HOLD', 'CANCELLED')
LIMIT 800;

COMMIT;