const crypto = require('crypto');

/**
 * Generates 5 realistic Thai sample projects scoped strictly to a specific ownerEmail:
 * 1. Smooth Active (~71% done, 55% budget used)
 * 2. Active with Blocked Tasks & Budget at 85% (Amber warning) + approaching deadline (2 days)
 * 3. Urgent Project Over Budget (112% — Red alert) with 2 blocked tasks & overdue deadline
 * 4. Newly Started (10% done, 9% budget used)
 * 5. Completed Project (100% done, 75% budget used — under budget)
 */

function offsetDate(daysOffset, hoursOffset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  date.setHours(date.getHours() + hoursOffset);
  return date.toISOString();
}

function offsetDateOnly(daysOffset) {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function generateSeedData(ownerEmail = 'demo@jobjob.app') {
  const normalizedOwner = String(ownerEmail || 'demo@jobjob.app').trim().toLowerCase();
  const suffix = crypto.randomBytes(3).toString('hex');
  const pid = (n) => `proj-${n}-${suffix}`;
  const tid = (n) => `task-${n}-${suffix}`;
  const eid = (n) => `exp-${n}-${suffix}`;

  const projects = [
    {
      id: pid('01'),
      ownerEmail: normalizedOwner,
      name: 'ปรับโฉมเว็บไซต์องค์กรและระบบจองคิวออนไลน์',
      description: 'ออกแบบ UI/UX ใหม่ทั้งหมด รองรับมือถือ และเชื่อมต่อระบบจองคิวอัตโนมัติผ่าน LINE OA',
      category: 'พัฒนาซอฟต์แวร์',
      status: 'active',
      budget: 120000,
      deadline: offsetDateOnly(14),
      createdAt: offsetDate(-25),
      updatedAt: offsetDate(-1, -4)
    },
    {
      id: pid('02'),
      ownerEmail: normalizedOwner,
      name: 'แคมเปญเปิดตัวสินค้าคอลเลกชันฤดูหนาว',
      description: 'ผลิตสื่อโฆษณา วิดีโอสั้น อินฟลูเอนเซอร์ และจัดบูธ Pop-up ณ ศูนย์การค้า',
      category: 'การตลาดและแบรนด์',
      status: 'active',
      budget: 200000,
      deadline: offsetDateOnly(2),
      createdAt: offsetDate(-20),
      updatedAt: offsetDate(0, -3)
    },
    {
      id: pid('03'),
      ownerEmail: normalizedOwner,
      name: 'ติดตั้งระบบ POS และปรับปรุงคลังสินค้าสาขา 2',
      description: 'วางระบบเครือข่าย ติดตั้งเครื่องคิดเงิน POS เครื่องยิงบาร์โค้ด และเชื่อมต่อสต็อกแบบเรียลไทม์',
      category: 'โครงสร้างพื้นฐาน',
      status: 'blocked',
      budget: 150000,
      deadline: offsetDateOnly(-2),
      createdAt: offsetDate(-28),
      updatedAt: offsetDate(0, -1)
    },
    {
      id: pid('04'),
      ownerEmail: normalizedOwner,
      name: 'พัฒนาแอปพลิเคชันสะสมแต้มสมาชิก (Loyalty App)',
      description: 'แอปมือถือสำหรับลูกค้าประจำ สะสมแต้มแลกส่วนลด และส่งคูปองวันเกิดอัตโนมัติ',
      category: 'พัฒนาซอฟต์แวร์',
      status: 'active',
      budget: 250000,
      deadline: offsetDateOnly(45),
      createdAt: offsetDate(-7),
      updatedAt: offsetDate(-2)
    },
    {
      id: pid('05'),
      ownerEmail: normalizedOwner,
      name: 'ปรับปรุงห้องประชุมและติดตั้งระบบวิดีโอคอนเฟอเรนซ์',
      description: 'ติดตั้งจอ 4K 75 นิ้ว กล้องและไมโครโฟนตัดเสียงรบกวน พร้อมแผ่นซับเสียงผนังห้องประชุมใหญ่',
      category: 'ปฏิบัติการ',
      status: 'completed',
      budget: 85000,
      deadline: offsetDateOnly(-10),
      createdAt: offsetDate(-40),
      updatedAt: offsetDate(-11)
    }
  ];

  const tasks = [
    // Project 1: 5/7 done (71%)
    { id: tid(101), ownerEmail: normalizedOwner, projectId: pid('01'), title: 'วิเคราะห์ User Flow และวางโครงสร้าง Wireframe', status: 'done', priority: 'high', note: '', dueDate: offsetDateOnly(-18), createdAt: offsetDate(-24), updatedAt: offsetDate(-19) },
    { id: tid(102), ownerEmail: normalizedOwner, projectId: pid('01'), title: 'ออกแบบ Design System และหน้าแรก (Homepage)', status: 'done', priority: 'high', note: '', dueDate: offsetDateOnly(-14), createdAt: offsetDate(-22), updatedAt: offsetDate(-14) },
    { id: tid(103), ownerEmail: normalizedOwner, projectId: pid('01'), title: 'พัฒนาหน้าแบบฟอร์มจองคิวออนไลน์พร้อมเลือกช่วงเวลา', status: 'done', priority: 'high', note: '', dueDate: offsetDateOnly(-8), createdAt: offsetDate(-18), updatedAt: offsetDate(-9) },
    { id: tid(104), ownerEmail: normalizedOwner, projectId: pid('01'), title: 'เชื่อมต่อ LINE Messaging API แจ้งเตือนยืนยันนัดหมาย', status: 'done', priority: 'medium', note: '', dueDate: offsetDateOnly(-4), createdAt: offsetDate(-15), updatedAt: offsetDate(-5) },
    { id: tid(105), ownerEmail: normalizedOwner, projectId: pid('01'), title: 'ทดสอบ Responsive บน iOS และ Android', status: 'done', priority: 'medium', note: '', dueDate: offsetDateOnly(-1), createdAt: offsetDate(-10), updatedAt: offsetDate(-2) },
    { id: tid(106), ownerEmail: normalizedOwner, projectId: pid('01'), title: 'ปรับแต่ง SEO และความเร็วหน้าเว็บ (Core Web Vitals)', status: 'in_progress', priority: 'medium', note: 'กำลังปรับขนาดรูปภาพเป็น WebP และตั้งค่า Cache', dueDate: offsetDateOnly(7), createdAt: offsetDate(-8), updatedAt: offsetDate(-1) },
    { id: tid(107), ownerEmail: normalizedOwner, projectId: pid('01'), title: 'จัดทำคู่มือการใช้งานและอบรมทีมแอดมินหลังบ้าน', status: 'in_progress', priority: 'low', note: '', dueDate: offsetDateOnly(12), createdAt: offsetDate(-6), updatedAt: offsetDate(-1) },

    // Project 2: 4/8 done (50%), 2 blocked, 2 in_progress
    { id: tid(201), ownerEmail: normalizedOwner, projectId: pid('02'), title: 'สรุป Key Message และกลุ่มเป้าหมายหลักของแคมเปญ', status: 'done', priority: 'high', note: '', dueDate: offsetDateOnly(-14), createdAt: offsetDate(-19), updatedAt: offsetDate(-15) },
    { id: tid(202), ownerEmail: normalizedOwner, projectId: pid('02'), title: 'คัดเลือกและเซ็นสัญญาอินฟลูเอนเซอร์ 8 ราย', status: 'done', priority: 'high', note: '', dueDate: offsetDateOnly(-10), createdAt: offsetDate(-18), updatedAt: offsetDate(-10) },
    { id: tid(203), ownerEmail: normalizedOwner, projectId: pid('02'), title: 'ถ่ายทำและตัดต่อวิดีโอโฆษณาหลักความยาว 30 วินาที', status: 'done', priority: 'high', note: '', dueDate: offsetDateOnly(-5), createdAt: offsetDate(-14), updatedAt: offsetDate(-6) },
    { id: tid(204), ownerEmail: normalizedOwner, projectId: pid('02'), title: 'ผลิตชุดภาพกราฟิก Social Media ครบทุกขนาด', status: 'done', priority: 'medium', note: '', dueDate: offsetDateOnly(-2), createdAt: offsetDate(-12), updatedAt: offsetDate(-3) },
    { id: tid(205), ownerEmail: normalizedOwner, projectId: pid('02'), title: 'อนุมัติแบบโครงสร้างบูธ Pop-up จากฝ่ายอาคารศูนย์การค้า', status: 'blocked', priority: 'high', note: 'รอฝ่ายอาคารเซ็นอนุมัติแบบระบบไฟฟ้า ติดตามเร่งด่วนแล้วเมื่อเช้า', dueDate: offsetDateOnly(0), createdAt: offsetDate(-10), updatedAt: offsetDate(0, -4) },
    { id: tid(206), ownerEmail: normalizedOwner, projectId: pid('02'), title: 'รับมอบของพรีเมียมล็อตแรก 500 ชิ้นเข้าคลัง', status: 'blocked', priority: 'high', note: 'โรงงานแจ้งติดคิวสกรีนโลโก้ ล่าช้ากว่ากำหนดเดิม 2 วัน', dueDate: offsetDateOnly(1), createdAt: offsetDate(-9), updatedAt: offsetDate(0, -3) },
    { id: tid(207), ownerEmail: normalizedOwner, projectId: pid('02'), title: 'ตั้งค่าแคมเปญยิงโฆษณา Meta Ads & TikTok Ads', status: 'in_progress', priority: 'high', note: '', dueDate: offsetDateOnly(1), createdAt: offsetDate(-6), updatedAt: offsetDate(-1) },
    { id: tid(208), ownerEmail: normalizedOwner, projectId: pid('02'), title: 'ซักซ้อมสคริปต์และโปรโมชันทีมขายประจำบูธ', status: 'in_progress', priority: 'medium', note: '', dueDate: offsetDateOnly(2), createdAt: offsetDate(-5), updatedAt: offsetDate(-1) },

    // Project 3: 3/6 done (50%), 2 blocked, 1 in_progress (Over budget 112%)
    { id: tid(301), ownerEmail: normalizedOwner, projectId: pid('03'), title: 'เดินสาย LAN และติดตั้ง UPS สำรองไฟจุดแคชเชียร์', status: 'done', priority: 'high', note: '', dueDate: offsetDateOnly(-16), createdAt: offsetDate(-26), updatedAt: offsetDate(-16) },
    { id: tid(302), ownerEmail: normalizedOwner, projectId: pid('03'), title: 'จัดซื้อและติดตั้งเครื่อง POS หน้าเคาน์เตอร์ 2 ชุด', status: 'done', priority: 'high', note: '', dueDate: offsetDateOnly(-10), createdAt: offsetDate(-22), updatedAt: offsetDate(-11) },
    { id: tid(303), ownerEmail: normalizedOwner, projectId: pid('03'), title: 'นำเข้าฐานข้อมูลสินค้า 1,200 SKU และบาร์โค้ด', status: 'done', priority: 'medium', note: '', dueDate: offsetDateOnly(-6), createdAt: offsetDate(-18), updatedAt: offsetDate(-7) },
    { id: tid(304), ownerEmail: normalizedOwner, projectId: pid('03'), title: 'แก้ปัญหาเครื่องพิมพ์ใบเสร็จหลุดการเชื่อมต่อ Wi-Fi', status: 'blocked', priority: 'high', note: 'Firmware รุ่นใหม่ไม่รองรับ Router เดิม ต้องเปลี่ยน Access Point เพิ่มเติม', dueDate: offsetDateOnly(-3), createdAt: offsetDate(-10), updatedAt: offsetDate(0, -2) },
    { id: tid(305), ownerEmail: normalizedOwner, projectId: pid('03'), title: 'เชื่อมต่อ API ตัดสต็อกแบบเรียลไทม์กับคลังสินค้ากลาง', status: 'blocked', priority: 'high', note: 'ติดสิทธิ์ Firewall ฝั่งสำนักงานใหญ่ รอฝ่าย IT อนุมัติเปิดพอร์ต VPN', dueDate: offsetDateOnly(-2), createdAt: offsetDate(-9), updatedAt: offsetDate(0, -1) },
    { id: tid(306), ownerEmail: normalizedOwner, projectId: pid('03'), title: 'อบรมพนักงานหน้าร้านและซ้อมปิดรอบบิลประจำวัน', status: 'in_progress', priority: 'medium', note: 'เตรียมเอกสารคู่มือเสร็จแล้ว รอระบบพร้อมใช้งานจริง', dueDate: offsetDateOnly(1), createdAt: offsetDate(-5), updatedAt: offsetDate(-1) },

    // Project 4: 1/10 done (10%)
    { id: tid(401), ownerEmail: normalizedOwner, projectId: pid('04'), title: 'ประชุม Kick-off และกำหนดเงื่อนไขระดับสมาชิก (Tier)', status: 'done', priority: 'high', note: '', dueDate: offsetDateOnly(-3), createdAt: offsetDate(-7), updatedAt: offsetDate(-3) },
    { id: tid(402), ownerEmail: normalizedOwner, projectId: pid('04'), title: 'ออกแบบ UX/UI หน้าบัตรสมาชิกและประวัติการสะสมแต้ม', status: 'in_progress', priority: 'high', note: '', dueDate: offsetDateOnly(10), createdAt: offsetDate(-6), updatedAt: offsetDate(-2) },
    { id: tid(403), ownerEmail: normalizedOwner, projectId: pid('04'), title: 'ออกแบบฐานข้อมูลแต้มสะสมและคูปองส่วนลด', status: 'in_progress', priority: 'high', note: '', dueDate: offsetDateOnly(14), createdAt: offsetDate(-6), updatedAt: offsetDate(-2) },
    { id: tid(404), ownerEmail: normalizedOwner, projectId: pid('04'), title: 'พัฒนาระบบสมัครสมาชิกด้วยเบอร์โทรและ OTP', status: 'in_progress', priority: 'high', note: '', dueDate: offsetDateOnly(20), createdAt: offsetDate(-5), updatedAt: offsetDate(-5) },
    { id: tid(405), ownerEmail: normalizedOwner, projectId: pid('04'), title: 'พัฒนาหน้าแลกของรางวัลและคูปอง QR Code', status: 'in_progress', priority: 'medium', note: '', dueDate: offsetDateOnly(25), createdAt: offsetDate(-5), updatedAt: offsetDate(-5) },
    { id: tid(406), ownerEmail: normalizedOwner, projectId: pid('04'), title: 'เชื่อมต่อ API สะสมแต้มกับเครื่อง POS หน้าร้าน', status: 'in_progress', priority: 'high', note: '', dueDate: offsetDateOnly(30), createdAt: offsetDate(-5), updatedAt: offsetDate(-5) },
    { id: tid(407), ownerEmail: normalizedOwner, projectId: pid('04'), title: 'ตั้งค่าระบบส่งแจ้งเตือนคูปองวันเกิดอัตโนมัติ', status: 'in_progress', priority: 'medium', note: '', dueDate: offsetDateOnly(34), createdAt: offsetDate(-5), updatedAt: offsetDate(-5) },
    { id: tid(408), ownerEmail: normalizedOwner, projectId: pid('04'), title: 'พัฒนาแดชบอร์ดหลังบ้านสำหรับทีมการตลาด', status: 'in_progress', priority: 'medium', note: '', dueDate: offsetDateOnly(38), createdAt: offsetDate(-5), updatedAt: offsetDate(-5) },
    { id: tid(409), ownerEmail: normalizedOwner, projectId: pid('04'), title: 'ทดสอบระบบความปลอดภัยและความถูกต้องของแต้ม (UAT)', status: 'in_progress', priority: 'high', note: '', dueDate: offsetDateOnly(41), createdAt: offsetDate(-5), updatedAt: offsetDate(-5) },
    { id: tid(410), ownerEmail: normalizedOwner, projectId: pid('04'), title: 'ส่งขึ้น App Store และ Google Play Store', status: 'in_progress', priority: 'medium', note: '', dueDate: offsetDateOnly(45), createdAt: offsetDate(-5), updatedAt: offsetDate(-5) },

    // Project 5: 5/5 done (100%)
    { id: tid(501), ownerEmail: normalizedOwner, projectId: pid('05'), title: 'วัดพื้นที่ห้องประชุมและคัดเลือกสเปกอุปกรณ์ภาพและเสียง', status: 'done', priority: 'high', note: '', dueDate: offsetDateOnly(-32), createdAt: offsetDate(-39), updatedAt: offsetDate(-33) },
    { id: tid(502), ownerEmail: normalizedOwner, projectId: pid('05'), title: 'สั่งซื้อทีวี 4K 75 นิ้ว และชุดประชุมออนไลน์ Logitech Rally', status: 'done', priority: 'high', note: '', dueDate: offsetDateOnly(-26), createdAt: offsetDate(-35), updatedAt: offsetDate(-27) },
    { id: tid(503), ownerEmail: normalizedOwner, projectId: pid('05'), title: 'ติดตั้งแผ่นซับเสียงอะคูสติกและเดินสายซ่อนผนัง', status: 'done', priority: 'medium', note: '', dueDate: offsetDateOnly(-18), createdAt: offsetDate(-28), updatedAt: offsetDate(-19) },
    { id: tid(504), ownerEmail: normalizedOwner, projectId: pid('05'), title: 'ทดสอบเสียงและภาพผ่าน Zoom, Google Meet และ Teams', status: 'done', priority: 'medium', note: '', dueDate: offsetDateOnly(-13), createdAt: offsetDate(-20), updatedAt: offsetDate(-14) },
    { id: tid(505), ownerEmail: normalizedOwner, projectId: pid('05'), title: 'ส่งมอบงานและจัดเก็บเอกสารรับประกันอุปกรณ์ทั้งหมด', status: 'done', priority: 'low', note: '', dueDate: offsetDateOnly(-10), createdAt: offsetDate(-15), updatedAt: offsetDate(-11) }
  ];

  const expenses = [
    // Project 1: 66,000 / 120,000 = 55%
    { id: eid(101), ownerEmail: normalizedOwner, projectId: pid('01'), title: 'ค่าออกแบบ UI/UX และ Interactive Prototype', category: 'ค่าจ้าง/บริการ', amount: 35000, date: offsetDateOnly(-18), note: 'ชำระงวดที่ 1 และ 2 ตามสัญญาเรียบร้อย', receiptUrl: '', createdAt: offsetDate(-18) },
    { id: eid(102), ownerEmail: normalizedOwner, projectId: pid('01'), title: 'ค่าเช่า Cloud Server, SSL และโดเมนรายปี', category: 'ซอฟต์แวร์/ระบบ', amount: 14500, date: offsetDateOnly(-12), note: 'แพ็กเกจ Production 12 เดือน', receiptUrl: '', createdAt: offsetDate(-12) },
    { id: eid(103), ownerEmail: normalizedOwner, projectId: pid('01'), title: 'ค่าบริการ LINE Official Account แพ็กเกจ Pro', category: 'ซอฟต์แวร์/ระบบ', amount: 6500, date: offsetDateOnly(-6), note: 'รองรับข้อความแจ้งเตือน 15,000 ข้อความ/เดือน', receiptUrl: '', createdAt: offsetDate(-6) },
    { id: eid(104), ownerEmail: normalizedOwner, projectId: pid('01'), title: 'ค่าถ่ายภาพทีมงานและสำนักงานสำหรับหน้าเว็บไซต์', category: 'การตลาด', amount: 10000, date: offsetDateOnly(-3), note: 'รวมไฟล์ปรับสีและรีทัช 40 ภาพ', receiptUrl: '', createdAt: offsetDate(-3) },

    // Project 2: 170,000 / 200,000 = 85%
    { id: eid(201), ownerEmail: normalizedOwner, projectId: pid('02'), title: 'ค่าจ้างอินฟลูเอนเซอร์รีวิวสินค้า 8 ราย (งวดแรก)', category: 'การตลาด', amount: 65000, date: offsetDateOnly(-10), note: 'มัดจำ 50% ก่อนเริ่มถ่ายทำคอนเทนต์', receiptUrl: '', createdAt: offsetDate(-10) },
    { id: eid(202), ownerEmail: normalizedOwner, projectId: pid('02'), title: 'ค่าโปรดักชันถ่ายทำและตัดต่อวิดีโอโฆษณาหลัก', category: 'ค่าจ้าง/บริการ', amount: 48000, date: offsetDateOnly(-7), note: 'รวมสตูดิโอ ไฟ และทีมกล้อง 1 วันเต็ม', receiptUrl: '', createdAt: offsetDate(-7) },
    { id: eid(203), ownerEmail: normalizedOwner, projectId: pid('02'), title: 'ค่ามัดจำผลิตโครงสร้างบูธ Pop-up และป้าย Display', category: 'อุปกรณ์/ฮาร์ดแวร์', amount: 39000, date: offsetDateOnly(-4), note: 'ผู้รับเหมา บจก. สเปซคราฟต์ ดีไซน์', receiptUrl: '', createdAt: offsetDate(-4) },
    { id: eid(204), ownerEmail: normalizedOwner, projectId: pid('02'), title: 'ค่าขนส่งอุปกรณ์จัดแสดงและของตกแต่งเข้าพื้นที่', category: 'ค่าเดินทาง/ขนส่ง', amount: 18000, date: offsetDateOnly(-1), note: 'รถกระบะตู้ทึบ 2 เที่ยว พร้อมทีมขนย้าย', receiptUrl: '', createdAt: offsetDate(-1, -2) },

    // Project 3: 168,000 / 150,000 = 112%
    { id: eid(301), ownerEmail: normalizedOwner, projectId: pid('03'), title: 'จัดซื้อเครื่อง POS พร้อมลิ้นชักและเครื่องสแกนบาร์โค้ด 2 ชุด', category: 'อุปกรณ์/ฮาร์ดแวร์', amount: 84000, date: offsetDateOnly(-14), note: 'รวมประกัน Onsite Service 2 ปี', receiptUrl: '', createdAt: offsetDate(-14) },
    { id: eid(302), ownerEmail: normalizedOwner, projectId: pid('03'), title: 'ค่าไลเซนส์ซอฟต์แวร์ระบบจัดการคลังสินค้า (รายปี)', category: 'ซอฟต์แวร์/ระบบ', amount: 36000, date: offsetDateOnly(-9), note: 'รองรับ 3 สาขาและเชื่อมต่อ API', receiptUrl: '', createdAt: offsetDate(-9) },
    { id: eid(303), ownerEmail: normalizedOwner, projectId: pid('03'), title: 'ค่าช่างเดินสายระบบเครือข่ายและเพิ่มจุดปลั๊กไฟฉุกเฉิน', category: 'ค่าจ้าง/บริการ', amount: 32500, date: offsetDateOnly(-5), note: 'มีงานเดินสายเพิ่มเติมจากแผนเดิมเนื่องจากโครงสร้างฝ้าเพดาน', receiptUrl: '', createdAt: offsetDate(-5) },
    { id: eid(304), ownerEmail: normalizedOwner, projectId: pid('03'), title: 'ค่าเดินทางทีมช่างเทคนิคและจัดซื้อ Access Point สำรอง', category: 'ค่าเดินทาง/ขนส่ง', amount: 15500, date: offsetDateOnly(0), note: 'เบิกเร่งด่วนเพื่อแก้ปัญหาเครื่องพิมพ์ใบเสร็จ', receiptUrl: '', createdAt: offsetDate(0, -1) },

    // Project 4: 22,500 / 250,000 = 9%
    { id: eid(401), ownerEmail: normalizedOwner, projectId: pid('04'), title: 'ค่าลิขสิทธิ์ Figma Organization และเครื่องมือออกแบบ', category: 'ซอฟต์แวร์/ระบบ', amount: 12500, date: offsetDateOnly(-5), note: 'สำหรับทีมดีไซเนอร์ 3 ที่นั่ง', receiptUrl: '', createdAt: offsetDate(-5) },
    { id: eid(402), ownerEmail: normalizedOwner, projectId: pid('04'), title: 'ค่าจัดเวิร์กชอปสำรวจความต้องการลูกค้าประจำ', category: 'อื่นๆ', amount: 10000, date: offsetDateOnly(-2), note: 'ค่าของว่างและบัตรกำนัลขอบคุณผู้ร่วมสัมภาษณ์ 15 ท่าน', receiptUrl: '', createdAt: offsetDate(-2) },

    // Project 5: 63,750 / 85,000 = 75%
    { id: eid(501), ownerEmail: normalizedOwner, projectId: pid('05'), title: 'ทีวี 4K Smart TV ขนาด 75 นิ้ว พร้อมขาแขวนผนัง', category: 'อุปกรณ์/ฮาร์ดแวร์', amount: 34500, date: offsetDateOnly(-25), note: 'ได้ราคาส่วนลดองค์กร 12%', receiptUrl: '', createdAt: offsetDate(-25) },
    { id: eid(502), ownerEmail: normalizedOwner, projectId: pid('05'), title: 'ชุดกล้อง 4K และไมโครโฟนประชุมออนไลน์ Logitech Rally', category: 'อุปกรณ์/ฮาร์ดแวร์', amount: 19750, date: offsetDateOnly(-22), note: '', receiptUrl: '', createdAt: offsetDate(-22) },
    { id: eid(503), ownerEmail: normalizedOwner, projectId: pid('05'), title: 'ค่าช่างติดตั้งระบบและแผ่นซับเสียงอะคูสติก', category: 'ค่าจ้าง/บริการ', amount: 9500, date: offsetDateOnly(-16), note: 'รวมเก็บงานสายไฟเรียบร้อย', receiptUrl: '', createdAt: offsetDate(-16) }
  ];

  return { projects, tasks, expenses };
}

module.exports = { generateSeedData };
