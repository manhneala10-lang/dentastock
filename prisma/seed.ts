/**
 * Dữ liệu mẫu theo SRS 11.1. Mọi tên, số liệu là giả định.
 * Tồn đầu kỳ được ghi qua postDocument (phiếu OPENING) để sổ cái và giá vốn nhất quán.
 */
import bcrypt from 'bcryptjs';
import { prisma } from '../src/server/db';
import { postDocument } from '../src/server/posting';
import { nextDocNo } from '../src/server/sequence';
import { DEFAULT_ROLES } from '../src/server/permissions';

const DAY = 86_400_000;
const today = new Date();
today.setHours(0, 0, 0, 0);
const inDays = (n: number, h = 0, m = 0) => new Date(today.getTime() + n * DAY + h * 3_600_000 + m * 60_000);

async function main() {
  // Xóa sạch theo thứ tự phụ thuộc
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(',')} RESTART IDENTITY CASCADE`);

  // ===== Tổ chức =====
  const cn1 = await prisma.branch.create({ data: { code: 'CN01', name: 'Chi nhánh Trung tâm', address: '[Địa chỉ CN01]' } });
  const cn2 = await prisma.branch.create({ data: { code: 'CN02', name: 'Chi nhánh 2', address: '[Địa chỉ CN02]' } });
  const wh = async (branchId: string, code: string, name: string, type: 'MAIN' | 'SUB' | 'QUARANTINE' | 'IN_TRANSIT') =>
    prisma.warehouse.create({ data: { branchId, code, name, type } });
  const main1 = await wh(cn1.id, 'CN01-MAIN', 'Kho tổng', 'MAIN');
  const g1 = await wh(cn1.id, 'CN01-GHE01', 'Ghế 01', 'SUB');
  await wh(cn1.id, 'CN01-GHE02', 'Ghế 02', 'SUB');
  const g3 = await wh(cn1.id, 'CN01-GHE03', 'Ghế 03', 'SUB');
  const q1 = await wh(cn1.id, 'CN01-QUAR', 'Kho cách ly', 'QUARANTINE');
  await wh(cn1.id, 'CN01-TRANSIT', 'Hàng đang chuyển', 'IN_TRANSIT');
  const main2 = await wh(cn2.id, 'CN02-MAIN', 'Kho tổng', 'MAIN');
  await wh(cn2.id, 'CN02-QUAR', 'Kho cách ly', 'QUARANTINE');
  await wh(cn2.id, 'CN02-TRANSIT', 'Hàng đang chuyển', 'IN_TRANSIT');

  const roles: Record<string, string> = {};
  for (const [code, r] of Object.entries(DEFAULT_ROLES)) roles[code] = (await prisma.role.create({ data: { code, name: r.name, permissions: r.permissions } })).id;
  const hash = await bcrypt.hash('Demo@123', 10);
  const mkUser = async (email: string, fullName: string, role: string, branchId: string | null) => {
    const u = await prisma.user.create({ data: { email, fullName, passwordHash: hash } });
    await prisma.userBranchRole.create({ data: { userId: u.id, roleId: roles[role]!, branchId } });
    return u;
  };
  const admin = await mkUser('admin@dentastock.local', 'Quản trị viên', 'ADM', null);
  await mkUser('owner@dentastock.local', 'Chủ doanh nghiệp', 'OWN', null);
  await mkUser('quanly@dentastock.local', 'Quản lý CN01', 'BM', cn1.id);
  const thukho = await mkUser('thukho@dentastock.local', 'Thủ kho CN01', 'WH', cn1.id);
  const bs1 = await mkUser('bacsi@dentastock.local', 'BS. Minh', 'DR', cn1.id);
  const bs2 = await mkUser('bacsi2@dentastock.local', 'BS. Lan', 'DR', cn1.id);
  const trothu = await mkUser('trothu@dentastock.local', 'Trợ thủ CN01', 'AS', cn1.id);
  await mkUser('ketoan@dentastock.local', 'Kế toán', 'ACC', null);
  await mkUser('letan@dentastock.local', 'Lễ tân CN01', 'REC', cn1.id);

  // ===== Danh mục =====
  const catNames: [string, string][] = [['IMP', 'Implant'], ['ABU', 'Abutment và linh kiện'], ['SU', 'Sứ, phục hình'], ['TRA', 'Composite'], ['THU', 'Thuốc tê'], ['TIE', 'Tiêu hao'], ['LAY', 'Lấy dấu'], ['CNH', 'Chỉnh nha'], ['DC', 'Dụng cụ']];
  const cat: Record<string, string> = {};
  for (const [code, name] of catNames) cat[code] = (await prisma.itemCategory.create({ data: { code, name } })).id;

  type ItemDef = { sku: string; name: string; cat: string; uom: string; track: 'NONE' | 'LOT' | 'SERIAL'; exp?: boolean; implant?: [string, number, number]; buy?: [string, number]; abc?: string; gtin?: string };
  const defs: ItemDef[] = [
    { sku: 'VT-IMP-0001', name: 'Implant [Hãng A] Ø3.5 × 10 mm', cat: 'IMP', uom: 'cái', track: 'SERIAL', implant: ['Hãng A', 3.5, 10], abc: 'A' },
    { sku: 'VT-IMP-0002', name: 'Implant [Hãng A] Ø3.5 × 11,5 mm', cat: 'IMP', uom: 'cái', track: 'SERIAL', implant: ['Hãng A', 3.5, 11.5], abc: 'A' },
    { sku: 'VT-IMP-0003', name: 'Implant [Hãng A] Ø4.0 × 10 mm', cat: 'IMP', uom: 'cái', track: 'SERIAL', implant: ['Hãng A', 4.0, 10], abc: 'A', gtin: '08712345678906' },
    { sku: 'VT-IMP-0004', name: 'Implant [Hãng A] Ø4.5 × 11,5 mm', cat: 'IMP', uom: 'cái', track: 'SERIAL', implant: ['Hãng A', 4.5, 11.5], abc: 'A' },
    { sku: 'VT-ABU-0007', name: 'Healing abutment [Hãng A] Ø4.5', cat: 'ABU', uom: 'cái', track: 'LOT', abc: 'B' },
    { sku: 'VT-SU-0004', name: 'Sứ Zirconia phôi 98 × 14 mm', cat: 'SU', uom: 'phôi', track: 'LOT', abc: 'A' },
    { sku: 'VT-TRA-0012', name: 'Composite A2 nano 4 g', cat: 'TRA', uom: 'tuýp', track: 'LOT', abc: 'B' },
    { sku: 'VT-THU-0001', name: 'Thuốc tê Articaine 4% 1,7 ml', cat: 'THU', uom: 'ống', track: 'LOT', buy: ['hộp', 50], abc: 'A' },
    { sku: 'VT-TIE-0021', name: 'Găng tay vô khuẩn size M', cat: 'TIE', uom: 'đôi', track: 'LOT', buy: ['hộp', 50], abc: 'C' },
    { sku: 'VT-TIE-0030', name: 'Chỉ khâu PGA 4-0', cat: 'TIE', uom: 'sợi', track: 'LOT', buy: ['hộp', 12], abc: 'C' },
    { sku: 'VT-TIE-0040', name: 'Bộ khăn trải vô khuẩn', cat: 'TIE', uom: 'bộ', track: 'LOT', abc: 'C' },
    { sku: 'VT-TIE-0050', name: 'Cồn sát khuẩn tay 500 ml', cat: 'TIE', uom: 'chai', track: 'LOT', abc: 'C' },
    { sku: 'VT-LAY-0002', name: 'Bột lấy dấu Alginate 450 g', cat: 'LAY', uom: 'gói', track: 'LOT', abc: 'C' },
    { sku: 'VT-CNH-0005', name: 'Mắc cài sứ (bộ 20)', cat: 'CNH', uom: 'bộ', track: 'LOT', abc: 'B' },
    { sku: 'VT-DC-0007', name: 'Mũi khoan implant (bộ, khấu hao 5 ca)', cat: 'DC', uom: 'bộ', track: 'NONE', exp: false, abc: 'B' },
  ];
  const item: Record<string, Awaited<ReturnType<typeof prisma.item.create>>> = {};
  for (const d of defs) {
    item[d.sku] = await prisma.item.create({
      data: {
        sku: d.sku, name: d.name, categoryId: cat[d.cat]!, baseUom: d.uom, trackingType: d.track, hasExpiry: d.exp ?? true,
        isImplant: !!d.implant, implantBrand: d.implant?.[0], diameterMm: d.implant?.[1], lengthMm: d.implant?.[2], abcClass: d.abc, gtin: d.gtin,
        barcode: d.sku.replace(/\D/g, '').padStart(13, '89'),
        uoms: d.buy ? { create: [{ uom: d.buy[0], factor: d.buy[1], isPurchaseDefault: true }] } : undefined,
      },
    });
  }

  const sup1 = await prisma.supplier.create({ data: { code: 'NCC-001', name: '[Nhà cung cấp implant]', taxCode: '0100000001', paymentTermDays: 30, leadTimeDays: 5 } });
  await prisma.supplier.create({ data: { code: 'NCC-002', name: '[Nhà cung cấp vật tư tiêu hao]', taxCode: '0100000002', paymentTermDays: 15, leadTimeDays: 2 } });
  await prisma.supplier.create({ data: { code: 'NCC-003', name: '[Nhà cung cấp thuốc]', taxCode: '0100000003', paymentTermDays: 30, leadTimeDays: 3 } });

  const lab1 = await prisma.lab.create({ data: { code: 'LAB-01', name: '[Labo 1]', services: { create: [
    { code: 'ZIR', name: 'Mão Zirconia', restorationType: 'Mão', material: 'Zirconia', price: 1_800_000, standardDays: 5 },
    { code: 'EMX', name: 'Veneer Emax', restorationType: 'Veneer', material: 'Emax', price: 2_500_000, standardDays: 6 },
    { code: 'INL', name: 'Inlay sứ', restorationType: 'Inlay/Onlay', material: 'Emax', price: 1_500_000, standardDays: 5 },
  ] } }, include: { services: true } });
  const lab2 = await prisma.lab.create({ data: { code: 'LAB-02', name: '[Labo 2]', services: { create: [
    { code: 'CAU', name: 'Cầu răng sứ', restorationType: 'Cầu', material: 'Kim loại sứ', price: 1_200_000, standardDays: 6 },
    { code: 'MANG', name: 'Máng chống nghiến', restorationType: 'Máng', material: 'PMMA', price: 900_000, standardDays: 4 },
    { code: 'HTL', name: 'Hàm tháo lắp bán phần', restorationType: 'Hàm tháo lắp', material: 'Nhựa', price: 3_500_000, standardDays: 10 },
    { code: 'EMXM', name: 'Mão Emax', restorationType: 'Mão', material: 'Emax', price: 2_200_000, standardDays: 6 },
  ] } }, include: { services: true } });
  const svc = (lab: typeof lab1, code: string) => lab.services.find((s) => s.code === code)!;

  const implantProc = await prisma.procedure.create({ data: { code: 'TT-IMP1', name: 'Cấy 1 implant', boms: { create: [
    { itemId: item['VT-IMP-0003']!.id, qty: 1, perTooth: true },
    { itemId: item['VT-ABU-0007']!.id, qty: 1, perTooth: true },
    { itemId: item['VT-THU-0001']!.id, qty: 2, perTooth: true },
    { itemId: item['VT-TIE-0030']!.id, qty: 1, perTooth: true },
    { itemId: item['VT-TIE-0040']!.id, qty: 1, perTooth: true, toleranceQty: 1 },
    { itemId: item['VT-TIE-0021']!.id, qty: 2, perTooth: true },
    { itemId: item['VT-DC-0007']!.id, qty: 0.2, perTooth: true },
  ] } } });
  const fillProc = await prisma.procedure.create({ data: { code: 'TT-TRAM', name: 'Trám composite', boms: { create: [
    { itemId: item['VT-TRA-0012']!.id, qty: 0.25, perTooth: true },
    { itemId: item['VT-THU-0001']!.id, qty: 1, perTooth: false },
    { itemId: item['VT-TIE-0021']!.id, qty: 1, perTooth: false },
  ] } } });
  await prisma.procedure.create({ data: { code: 'TT-MAO', name: 'Mão sứ Zirconia', boms: { create: [
    { itemId: item['VT-THU-0001']!.id, qty: 1, perTooth: true },
    { itemId: item['VT-LAY-0002']!.id, qty: 0.5, perTooth: false },
    { itemId: item['VT-TIE-0021']!.id, qty: 1, perTooth: false },
  ] } } });

  // ===== Tồn đầu kỳ qua phiếu OPENING =====
  type Open = { sku: string; wh: string; qty: number; price: number; lot?: string; exp?: Date; serials?: string[] };
  const opens: Open[] = [
    { sku: 'VT-IMP-0001', wh: main1.id, qty: 3, price: 6_500_000, lot: 'LOT81', exp: inDays(700), serials: ['IA35100-81001', 'IA35100-81002', 'IA35100-81003'] },
    { sku: 'VT-IMP-0003', wh: g3.id, qty: 3, price: 6_800_000, lot: 'LOT88', exp: inDays(760), serials: ['IA40100-88213', 'IA40100-88214', 'IA40100-88215'] },
    { sku: 'VT-IMP-0004', wh: g3.id, qty: 3, price: 7_100_000, lot: 'LOT90', exp: inDays(800), serials: ['IA45115-90011', 'IA45115-90012', 'IA45115-90013'] },
    { sku: 'VT-ABU-0007', wh: g3.id, qty: 6, price: 1_150_000, lot: 'HA2207', exp: inDays(900) },
    { sku: 'VT-SU-0004', wh: main1.id, qty: 6, price: 3_200_000, lot: 'ZR2301', exp: inDays(1000) },
    { sku: 'VT-TRA-0012', wh: main1.id, qty: 6, price: 420_000, lot: 'CP2405', exp: inDays(8) },
    { sku: 'VT-TRA-0012', wh: main1.id, qty: 12, price: 420_000, lot: 'CP2501', exp: inDays(400) },
    { sku: 'VT-THU-0001', wh: g3.id, qty: 3, price: 14_500, lot: 'AR5501', exp: inDays(70) },
    { sku: 'VT-THU-0001', wh: g3.id, qty: 35, price: 14_500, lot: 'AR5530', exp: inDays(420) },
    { sku: 'VT-TIE-0021', wh: g3.id, qty: 120, price: 6_200, lot: 'GL0901', exp: inDays(1000) },
    { sku: 'VT-TIE-0021', wh: main1.id, qty: 300, price: 6_200, lot: 'GL0912', exp: inDays(1100) },
    { sku: 'VT-TIE-0030', wh: g3.id, qty: 24, price: 38_000, lot: 'SU8812', exp: inDays(21) },
    { sku: 'VT-TIE-0040', wh: g3.id, qty: 40, price: 45_000, lot: 'DR3320', exp: inDays(600) },
    { sku: 'VT-TIE-0050', wh: main1.id, qty: 10, price: 95_000, lot: 'HS1103', exp: inDays(27) },
    { sku: 'VT-LAY-0002', wh: q1.id, qty: 3, price: 185_000, lot: 'AL7701', exp: inDays(300) },
    { sku: 'VT-CNH-0005', wh: main1.id, qty: 1, price: 2_450_000, lot: 'MC0101', exp: inDays(-3) },
    { sku: 'VT-DC-0007', wh: g3.id, qty: 2, price: 9_000_000 },
    { sku: 'VT-THU-0001', wh: main2.id, qty: 200, price: 14_000, lot: 'AR5530', exp: inDays(420) },
  ];
  const branchOf = new Map([[main1.id, cn1], [g1.id, cn1], [g3.id, cn1], [q1.id, cn1], [main2.id, cn2]]);
  for (const o of opens) {
    const br = branchOf.get(o.wh)!;
    await prisma.$transaction(async (tx) => {
      const docNo = await nextDocNo(tx, 'DK', br.code, inDays(-30));
      const it = item[o.sku]!;
      const doc = await tx.stockDocument.create({
        data: { docNo, type: 'OPENING', branchId: br.id, warehouseId: o.wh, docDate: inDays(-30), createdById: admin.id,
          lines: { create: [{ itemId: it.id, uom: it.baseUom, qty: o.qty, baseQty: o.qty, unitPrice: o.price, lotNo: o.lot ?? null, expiryDate: o.exp ?? null, serialNos: o.serials ?? [] }] } },
      });
      await postDocument(tx, doc.id, admin.id);
    });
  }
  // Lô hết hạn đánh dấu EXPIRED
  await prisma.lot.updateMany({ where: { expiryDate: { lt: today } }, data: { status: 'EXPIRED' } });

  // Mức tồn min/max
  const rules: [string, string, number, number][] = [
    ['VT-IMP-0003', g3.id, 4, 12], ['VT-IMP-0004', g3.id, 2, 8], ['VT-ABU-0007', g3.id, 8, 20], ['VT-THU-0001', g3.id, 100, 400],
    ['VT-TIE-0021', main1.id, 200, 800], ['VT-TIE-0030', g3.id, 20, 80], ['VT-TRA-0012', main1.id, 10, 40], ['VT-SU-0004', main1.id, 3, 10],
    ['VT-LAY-0002', main1.id, 2, 8], ['VT-CNH-0005', main1.id, 1, 4],
  ];
  for (const [sku, w, min, max] of rules) await prisma.reorderRule.create({ data: { itemId: item[sku]!.id, warehouseId: w, minQty: min, maxQty: max } });

  // ===== Khách, ca điều trị =====
  const names = ['Nguyễn Văn An', 'Trần Thị Hoa', 'Lê Quang Minh', 'Phạm Thu Lan', 'Nguyễn Thị Kim', 'Võ Hoàng Phúc', 'Đặng Thị Ngọc', 'Phan Văn Tài', 'Hoàng Minh Quân', 'Bùi Thị Linh', 'Cao Thị Ánh', 'Đỗ Văn Hùng'];
  const pts: { id: string }[] = [];
  for (let i = 0; i < names.length; i++) pts.push(await prisma.patient.create({ data: { code: `BN${String(123 + i * 7).padStart(4, '0')}`, fullName: names[i]!, phone: `09000000${String(i).padStart(2, '0')}` } }));
  let caseSeq = 318;
  const mkCase = (patient: number, procId: string, teeth: string[], doctor: string, chair: string, whId: string, minutesAgo: number, status: 'PLANNED' | 'IN_PROGRESS', revenue: number | null) =>
    prisma.treatmentCase.create({ data: { caseNo: `XC-CN01-${String(today.getFullYear()).slice(2)}${String(today.getMonth() + 1).padStart(2, '0')}-${String(caseSeq++).padStart(4, '0')}`, branchId: cn1.id, patientId: pts[patient]!.id, procedureId: procId, doctorId: doctor, assistantId: trothu.id, chairCode: chair, warehouseId: whId, toothNos: teeth, status, performedAt: new Date(Date.now() - minutesAgo * 60_000), revenue } });
  const implantCase = await mkCase(0, implantProc.id, ['36', '46'], bs1.id, 'Ghế 03', g3.id, 60, 'IN_PROGRESS', 50_000_000);
  await mkCase(3, fillProc.id, ['16'], bs2.id, 'Ghế 03', g3.id, 120, 'IN_PROGRESS', 800_000);
  await mkCase(5, fillProc.id, ['25', '26'], bs2.id, 'Ghế 03', g3.id, 180, 'IN_PROGRESS', 1_500_000);
  await mkCase(7, implantProc.id, ['46'], bs1.id, 'Ghế 03', g3.id, -120, 'PLANNED', 25_000_000);

  // ===== Đơn Labo (các trạng thái khác nhau) =====
  let labSeq = 31;
  const mkLab = async (o: { p: number; lab: typeof lab1; svc: string; teeth: string[]; status: string; due: Date; appt: Date | null; tryIn?: boolean; round?: number; files?: number; qc?: string; delivered?: Date; doctor?: string; urgent?: boolean }) => {
    const s = svc(o.lab, o.svc);
    const units = Math.max(1, o.teeth.length);
    return prisma.labOrder.create({
      data: {
        orderNo: `LB-CN01-${String(today.getFullYear()).slice(2)}${String(today.getMonth() + 1).padStart(2, '0')}-${String(labSeq++).padStart(4, '0')}`,
        branchId: cn1.id, labId: o.lab.id, patientId: pts[o.p]!.id, doctorId: o.doctor ?? bs1.id, status: o.status as never, hasTryIn: !!o.tryIn,
        priority: o.urgent ? 'URGENT' : 'NORMAL', sentAt: inDays(-5), dueDate: o.due, appointmentAt: o.appt, deliveredAt: o.delivered ?? null, roundNo: o.round ?? 1,
        fileCount: o.files ?? 0, qcFailReason: o.qc ?? null, totalPrice: s.price * units,
        items: { create: [{ labServiceId: s.id, serviceName: s.name, toothNos: o.teeth, material: s.material, shade: 'A2', units, unitPrice: s.price }] },
        events: { create: [{ toStatus: o.status, actorId: thukho.id, actorType: 'STAFF', note: 'Dữ liệu mẫu' }] },
      },
    });
  };
  await mkLab({ p: 10, lab: lab1, svc: 'EMX', teeth: ['12', '22'], status: 'ACCEPTED', due: inDays(-2), appt: inDays(5, 8, 30), delivered: inDays(-2) });
  await mkLab({ p: 2, lab: lab1, svc: 'ZIR', teeth: ['46'], status: 'ACCEPTED', due: inDays(-1), appt: inDays(1, 10, 30), delivered: inDays(-1) });
  await mkLab({ p: 8, lab: lab2, svc: 'EMXM', teeth: ['11'], status: 'QC_FAILED', due: inDays(-1), appt: inDays(3, 9), delivered: inDays(-1), qc: 'sai màu' });
  await mkLab({ p: 6, lab: lab2, svc: 'HTL', teeth: [], status: 'TRY_IN', due: inDays(4), appt: inDays(8, 15), tryIn: true, round: 2 });
  await mkLab({ p: 1, lab: lab2, svc: 'CAU', teeth: ['44', '45', '46'], status: 'IN_PRODUCTION', due: inDays(-1), appt: inDays(3, 14) });
  await mkLab({ p: 7, lab: lab1, svc: 'INL', teeth: ['16'], status: 'DELIVERED', due: inDays(-1), appt: inDays(2, 16), delivered: inDays(-1) });
  await mkLab({ p: 0, lab: lab1, svc: 'EMX', teeth: ['11', '21'], status: 'IN_PRODUCTION', due: inDays(0, 17), appt: inDays(1, 9), files: 3 });
  await mkLab({ p: 2, lab: lab1, svc: 'ZIR', teeth: ['36', '46'], status: 'RECEIVED_BY_LAB', due: inDays(1), appt: inDays(4, 10, 30) });
  await mkLab({ p: 4, lab: lab1, svc: 'ZIR', teeth: ['26'], status: 'SENT', due: inDays(6), appt: inDays(8, 9) });
  await mkLab({ p: 5, lab: lab2, svc: 'MANG', teeth: [], status: 'SENT', due: inDays(3), appt: inDays(4, 14), urgent: true });

  // Một phiếu nhập chờ duyệt (do Thủ kho tạo) để demo luồng duyệt
  await prisma.$transaction(async (tx) => {
    const docNo = await nextDocNo(tx, 'NK', cn1.code, today);
    await tx.stockDocument.create({
      data: { docNo, type: 'RECEIPT', status: 'PENDING_APPROVAL', branchId: cn1.id, warehouseId: g3.id, supplierId: sup1.id, docDate: today, invoiceNo: '0001284', invoiceDate: inDays(-1), createdById: thukho.id,
        totalAmount: 2_760_000, vatAmount: 138_000, needsApproval: true, approvalReason: 'Dòng 1 có hạn dùng còn 62 ngày, dưới ngưỡng 90 ngày',
        lines: { create: [{ itemId: item['VT-THU-0001']!.id, uom: 'hộp', qty: 4, baseQty: 200, unitPrice: 690_000, lotNo: 'AR5540', expiryDate: inDays(62), vatRate: 5 }] } },
    });
  });

  await prisma.setting.upsert({ where: { key: 'seed_done' }, update: { value: true }, create: { key: 'seed_done', value: true } });
  console.log(`Seed xong: ${implantCase.caseNo} và các dữ liệu mẫu. Đăng nhập: thukho@dentastock.local / Demo@123`);
}

main().then(() => prisma.$disconnect()).catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
