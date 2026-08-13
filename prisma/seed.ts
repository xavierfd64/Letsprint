import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "password123";

async function upsertUser(email: string, name: string, role: "ADMIN" | "STAFF" | "PRODUCTION" | "CUSTOMER") {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  return prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name, role, passwordHash },
  });
}

async function createWorkflowTemplate(name: string, stageNames: string[], qcStageName: string) {
  const existing = await prisma.productionWorkflowTemplate.findUnique({ where: { name } });
  if (existing) return existing;

  return prisma.productionWorkflowTemplate.create({
    data: {
      name,
      stages: {
        create: stageNames.map((stageName, index) => ({
          name: stageName,
          sequenceOrder: index + 1,
          requiresQC: stageName === qcStageName,
        })),
      },
    },
  });
}

async function main() {
  console.log("Seeding demo users...");
  const admin = await upsertUser("admin@demo.com", "Ana Admin", "ADMIN");
  const staff = await upsertUser("staff@demo.com", "Sam Staff", "STAFF");
  const production = await upsertUser("production@demo.com", "Pat Production", "PRODUCTION");
  const customerUser = await upsertUser("customer@demo.com", "Cara Customer", "CUSTOMER");

  console.log("Seeding workflow templates...");
  const jerseyTemplate = await createWorkflowTemplate(
    "Jersey",
    ["Design", "Printing", "Pressing", "Sewing", "QC", "Sorting", "Packing"],
    "QC"
  );
  const tarpTemplate = await createWorkflowTemplate(
    "Tarp",
    ["Design", "Printing", "Finishing", "QC", "Packing"],
    "QC"
  );

  console.log("Seeding demo customer...");
  const customer = await prisma.customer.upsert({
    where: { userId: customerUser.id },
    update: {},
    create: {
      userId: customerUser.id,
      name: "Cara Customer",
      company: "Cara's Sports Co.",
      contactInfo: "cara@example.com / 0917-000-0000",
    },
  });

  const existingQuotation = await prisma.quotation.findUnique({ where: { quotationNo: "QTN-0001" } });
  if (existingQuotation) {
    console.log("Demo order data already seeded, skipping.");
    return;
  }

  console.log("Seeding demo quotation -> approved order -> job orders...");
  const quotation = await prisma.quotation.create({
    data: {
      quotationNo: "QTN-0001",
      customerId: customer.id,
      status: "APPROVED",
      totalAmount: 45000,
      createdById: staff.id,
      approvedAt: new Date(),
      items: {
        create: [
          {
            productType: "Jersey",
            description: "Full sublimation basketball jersey set (25 pcs)",
            quantity: 25,
            unitPrice: 900,
            subtotal: 22500,
          },
          {
            productType: "Tarp",
            description: "Event tarpaulin banner 10ft x 4ft",
            quantity: 5,
            unitPrice: 4500,
            subtotal: 22500,
          },
        ],
      },
    },
  });

  const order = await prisma.order.create({
    data: {
      orderNo: "ORD-0001",
      customerId: customer.id,
      quotationId: quotation.id,
      status: "IN_PRODUCTION",
      paymentTermType: "STANDARD",
      approvedAt: new Date(),
    },
  });

  await prisma.payment.create({
    data: {
      orderId: order.id,
      amount: 22500,
      type: "PARTIAL",
      method: "Bank transfer",
      status: "VERIFIED",
      recordedById: staff.id,
      verifiedAt: new Date(),
    },
  });

  // Job order 1: Jersey, mid-way through production (Design + Printing done, Pressing in progress).
  const jerseyStages = await prisma.productionStageTemplate.findMany({
    where: { workflowTemplateId: jerseyTemplate.id },
    orderBy: { sequenceOrder: "asc" },
  });

  const jerseyJobOrder = await prisma.jobOrder.create({
    data: {
      jobOrderNo: "JO-0001",
      orderId: order.id,
      productType: "Jersey",
      description: "Full sublimation basketball jersey set (25 pcs)",
      quantity: 25,
      workflowTemplateId: jerseyTemplate.id,
      status: "IN_PRODUCTION",
      currentStageId: jerseyStages[2].id, // Pressing
      deadline: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
  });

  for (const [index, stage] of jerseyStages.entries()) {
    let status: "LOCKED" | "READY" | "IN_PROGRESS" | "COMPLETED" = "LOCKED";
    if (index < 2) status = "COMPLETED";
    else if (index === 2) status = "IN_PROGRESS";
    else if (index === 3) status = "READY";

    await prisma.jobOrderStageProgress.create({
      data: {
        jobOrderId: jerseyJobOrder.id,
        stageTemplateId: stage.id,
        status,
        assignedUserId: status !== "LOCKED" ? production.id : null,
        startedAt: status === "COMPLETED" || status === "IN_PROGRESS" ? new Date() : null,
        completedAt: status === "COMPLETED" ? new Date() : null,
      },
    });
  }

  // Job order 2: Tarp, just started (Design ready).
  const tarpStages = await prisma.productionStageTemplate.findMany({
    where: { workflowTemplateId: tarpTemplate.id },
    orderBy: { sequenceOrder: "asc" },
  });

  const tarpJobOrder = await prisma.jobOrder.create({
    data: {
      jobOrderNo: "JO-0002",
      orderId: order.id,
      productType: "Tarp",
      description: "Event tarpaulin banner 10ft x 4ft",
      quantity: 5,
      workflowTemplateId: tarpTemplate.id,
      status: "PENDING",
      currentStageId: tarpStages[0].id, // Design
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  for (const [index, stage] of tarpStages.entries()) {
    await prisma.jobOrderStageProgress.create({
      data: {
        jobOrderId: tarpJobOrder.id,
        stageTemplateId: stage.id,
        status: index === 0 ? "READY" : "LOCKED",
      },
    });
  }

  await prisma.auditLog.create({
    data: {
      userId: admin.id,
      action: "SEED",
      entityType: "System",
      entityId: "seed",
      changes: { note: "Demo data seeded" },
    },
  });

  console.log("Seed complete.");
  console.log(`Demo login password for all accounts: ${DEMO_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
